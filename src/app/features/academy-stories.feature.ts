import { Component } from '@angular/core';
import * as rules from '../domain/storylines';
import type { LetterPart, RunningStory, StoryOption, StoryPromise } from '../domain/storylines';
import { ACADEMY_STORIES, AGENT_BONUS, brokenJuniorPromise, JUNIOR_PROMISES, promiseAlreadyKept, RESERVE_COST, SEAT_SEASONS, TEST_DAY_COST, type AcademyFacts, type JuniorPromiseType } from '../domain/academy-stories';
import type { AppComponent } from '../app.component';
import type { AcademyDriver } from '../app.models';

const clamp = (value: number, least = 0) => Math.max(least, Math.min(100, value));
/** The answers that are a promise. */
const PROMISED: Record<string, JuniorPromiseType> = { plan: 'junior-seat', 'step-seat': 'junior-seat', 'step-reserve': 'junior-reserve', practice: 'junior-practice' };
type Start = Pick<RunningStory, 'person' | 'cause' | 'other'>;

/** The three academy stories in the game. In a story `person` is the junior and `other` the junior he competes with. */
@Component({ template: '' })
export class AcademyStoriesFeature {
  // ---- When a story fits ------------------------------------------------------------------------------------

  juniorByName(this: AppComponent, name: string): AcademyDriver | undefined { return this.academyRoster.find(junior => junior.name === name); }

  startAcademyStory(this: AppComponent, kind: string): boolean {
    const start = this.academyStoryStarts(kind).find(item => rules.canStart(this.storylines, { kind, person: item.person, year: this.seasonYear }));
    if (!start) return false;
    // What another team pays for him is fixed now, also when he becomes better before you answer.
    const junior = this.juniorByName(start.person)!, amount = Math.round((250_000 + junior.rating * 18_000 + junior.potential * 9_000) / 100_000) * 100_000;
    const story = this.openStory({ kind, year: this.seasonYear, amount, ...start }), facts = this.academyStoryFacts(story), script = ACADEMY_STORIES[kind];
    this.sendAcademyMail(story, script.opening(story.cause, facts), script.options(story.cause, facts));
    return true;
  }

  /** Here, and not busy with another future. */
  juniorFree(this: AppComponent, junior: AcademyDriver): boolean { return !junior.loan && !this.isBorrowedDriver(junior) && !junior.promotionPlan && !this.rivalAcademyOffers.some(offer => offer.juniorId === junior.id && offer.status === 'pending') && !this.transferRules.choices.some(choice => choice.kind === 'crb' && choice.driver === junior.id); }

  /** One of the academy stories is about him now. */
  juniorInStory(this: AppComponent, name: string): boolean { return this.storylines.running.some(story => story.kind in ACADEMY_STORIES && (story.person === name || story.other === name)); }

  /** Good enough for a reserve place that nobody else has or was promised, whether or not somebody can be moved today. */
  juniorCanBeReserve(this: AppComponent, junior: AcademyDriver): boolean {
    const promised = this.storylines.promises.filter(item => item.status === 'open' && item.type === 'junior-reserve' && item.person !== junior.name).length;
    return !junior.loan && junior.role !== 'reserve' && this.academyReserveCount + promised < 2 && junior.rating >= 55 && this.academyPathwayReadiness(junior) >= 48;
  }

  academyStoryStarts(this: AppComponent, kind: string): Start[] {
    if (this.seasonComplete || this.careerDismissed || this.completedRaces.length < 4 || this.racesLeftThisSeason() < 4) return [];
    const free = this.academyRoster.filter(junior => this.juniorFree(junior) && !this.openJuniorPromises(junior.name).length && !this.juniorInStory(junior.name)).sort((a, b) => b.rating - a.rating);
    if (kind === 'academy-seat') {
      const slowest = Math.min(...this.storyDrivers().map(asset => asset.rating));
      return free.filter(junior => junior.age >= 18 && junior.rating >= 60).flatMap(junior => {
        const cause = junior.rating >= slowest - 6 ? 'ready' : junior.academySeasons >= 2 || this.seasonYear - junior.recruitedYear >= 2 ? 'waiting' : '';
        return cause ? [{ person: junior.name, cause }] : [];
      });
    }
    if (kind === 'academy-agent') return free.filter(junior => junior.agent && junior.rating >= 50 && junior.agent.contractYearsRemaining > 0 && junior.agent.lastNegotiationYear !== this.seasonYear).sort((a, b) => a.agent!.mood - b.agent!.mood)
      .flatMap(junior => junior.agent!.contractYearsRemaining === 1 ? [{ person: junior.name, cause: 'contract' }] : junior.agent!.mood < 60 ? [{ person: junior.name, cause: 'unhappy' }] : []);
    const pairs = free.flatMap((junior, index) => free.slice(index + 1).filter(other => junior.rating - other.rating <= 8).map(other => ({ junior, other })));
    // Two free places are no reason to fight.
    const ready = this.academyReserveCount === 1 ? pairs.find(({ junior, other }) => this.juniorCanBeReserve(junior) && this.juniorCanBeReserve(other)) : undefined, pair = ready ?? pairs.find(({ junior }) => junior.rating >= 50);
    return pair ? [{ person: pair.junior.name, other: pair.other.name, cause: ready ? 'reserve' : 'attention' }] : [];
  }

  academyStoryFits(this: AppComponent, story: RunningStory): boolean {
    const junior = this.juniorByName(story.person), other = story.kind === 'academy-rivals' ? this.juniorByName(story.other ?? '') : junior;
    if (this.seasonComplete || !junior || !other) return false;
    // A junior with a planned promotion has no reason left to leave.
    if (story.waitingFor === 'them') return story.kind === 'academy-rivals' || !junior.promotionPlan || PROMISED[story.answers[story.answers.length - 1]] !== undefined;
    return this.juniorFree(junior) && this.juniorFree(other) && (story.cause !== 'reserve' || junior.role !== 'reserve' && other.role !== 'reserve' && this.academyReserveCount < 2);
  }

  academyStoryFacts(this: AppComponent, story: Pick<RunningStory, 'id' | 'person' | 'other' | 'answers' | 'about' | 'amount'>): AcademyFacts {
    const junior = this.juniorByName(story.person)!, other = this.juniorByName(story.other ?? ''), reserve = junior.role === 'reserve';
    const slowest = [...this.storyDrivers()].sort((a, b) => a.rating - b.rating)[0], word = this.storyWordKept(junior.name);
    const rivals = this.constructors.map(team => team.name).filter(name => name !== this.selectedCareerConstructorName), first = this.storyDice(`${this.careerSaveId}|${this.seasonYear}|${junior.id}|junior rival`, rivals.length);
    // The next one in line when the first is a friend, so the name stays the same while the story runs.
    const inLine = [...rivals.slice(first), ...rivals.slice(0, first)];
    // On a test day the faster one usually wins.
    const second = story.about ? story.about === other?.name : story.answers[0] === 'second' || story.answers[0] === 'test' && !!other && this.hash(`story|${this.careerSaveId}|${story.id}|test day`) % 100 < 50 + (other.rating - junior.rating) * 5;
    return {
      name: junior.name, age: junior.age, rating: junior.rating, driver: slowest ? this.driverName(slowest) : '', seasons: junior.academySeasons, motivation: junior.motivation ?? 60, mood: junior.agent?.mood ?? 60, reserve,
      canSeat: junior.rating >= 62 && junior.potential >= 66 && junior.age >= 17, canReserve: this.juniorCanBeReserve(junior), canPractice: reserve && this.racesLeftThisSeason() >= rules.UPGRADE_PROMISE_RACES,
      canPromiseReserve: this.juniorCanBeReserve(junior),
      seatYear: this.seasonYear + SEAT_SEASONS, other: other?.name ?? '', winner: (second ? other?.name : junior.name) ?? '', loser: (second ? junior.name : other?.name) ?? '',
      rival: inLine.find(team => this.teamsAfterYou([team], 'junior').length) ?? inLine[0], fee: story.amount,
      brokenYear: word.brokenYear, keptYear: word.keptYear,
    };
  }

  // ---- The mails --------------------------------------------------------------------------------------------

  sendAcademyMail(this: AppComponent, story: RunningStory, parts: LetterPart[], options?: StoryOption[]): string {
    const mail = this.sendStoryMail(story, parts, options);
    if (story.kind === 'academy-agent') mail.sender = `Agent of ${story.person}`;
    if (story.kind === 'academy-rivals') mail.sender = 'Academy director';
    return mail.id;
  }

  academyAnswerCost(this: AppComponent, story: RunningStory, key: string): number {
    const place = story.cause === 'reserve' ? RESERVE_COST : 0;
    return key === 'pay' ? AGENT_BONUS : key === 'reserve' ? RESERVE_COST : key === 'test' ? TEST_DAY_COST + place : ['first', 'second'].includes(key) ? place : 0;
  }

  /** Why this answer is not possible now, or ''. */
  academyAnswerProblem(this: AppComponent, story: RunningStory, key: string): string {
    if (this.careerBudget < this.academyAnswerCost(story, key)) return 'The budget is too low for this. Choose another answer.';
    if (key === 'reserve' && this.juniorByName(story.person)!.role === 'reserve') return 'He is already reserve driver. Choose another answer.';
    if (key === 'reserve' && this.academyReserveCount >= 2) return 'Both reserve places are taken. Choose another answer.';
    const moves = key === 'reserve' || story.cause === 'reserve' && ['first', 'second', 'test'].includes(key);
    return moves && !this.canPromoteToReserve(this.juniorByName(story.person)!) ? 'A reserve driver can only be appointed between race weekends.' : '';
  }

  /** What changes at once: money, who is reserve driver, and what you promised. */
  applyAcademyAnswer(this: AppComponent, story: RunningStory, key: string): void {
    const junior = this.juniorByName(story.person)!;
    if (key === 'reserve') this.promoteAcademyToReserve(junior);
    if (PROMISED[key]) this.promiseJunior(junior, PROMISED[key]);
    if (key === 'test') this.recordFinance('Academy test day', TEST_DAY_COST, 'expense');
    if (!['first', 'second', 'test'].includes(key)) return;
    // Remembered, so that training in the next days does not change who won.
    story.about = this.academyStoryFacts({ ...story, answers: [key] }).winner;
    const winner = this.juniorByName(story.about);
    if (winner && story.cause === 'reserve') this.promoteAcademyToReserve(winner);
  }

  academyStoryReply(this: AppComponent, story: RunningStory): void {
    const script = ACADEMY_STORIES[story.kind], facts = this.academyStoryFacts(story), reply = script.reply?.(story.cause, story.answers, facts);
    if (reply) { this.sendAcademyMail(story, reply.letter, reply.options); return; }
    const ending = script.ending(story.cause, story.answers, facts, this.storyRoll(story));
    const promised = PROMISED[story.answers[story.answers.length - 1]], done = !!promised && this.storyPromisesFor(story.person).filter(item => item.type === promised).at(-1)?.status === 'kept';
    this.agentReplyMailId = this.sendAcademyMail(story, done ? promiseAlreadyKept() : script.letter(story.cause, ending, facts));
    this.agentReplyArrived = true;
    this.closeStory(story, ending);
    this.applyAcademyStory(story, ending, facts);
  }

  // ---- What an ending changes -------------------------------------------------------------------------------

  juniorMood(this: AppComponent, junior: AcademyDriver | undefined, motivation: number, agent = 0): void {
    if (!junior) return;
    junior.motivation = clamp((junior.motivation ?? 60) + motivation, 20);
    if (junior.agent) junior.agent.mood = clamp(junior.agent.mood + agent, 5);
  }

  applyAcademyStory(this: AppComponent, story: RunningStory, ending: string, facts: AcademyFacts): void {
    const junior = this.juniorByName(story.person)!, other = this.juniorByName(facts.other);
    switch (`${story.kind} ${ending}`) {
      case 'academy-seat promised': this.juniorMood(junior, 12, 10); break;
      case 'academy-seat reserve': this.juniorMood(junior, 10, 8); break;
      case 'academy-seat practice': this.juniorMood(junior, 6, 4); break;
      case 'academy-seat waits': this.juniorMood(junior, -5, -4); break;
      case 'academy-seat gone': case 'academy-agent gone': this.juniorLeaves(junior, facts.rival); break;
      case 'academy-agent paid': this.recordFinance(`Agent of ${junior.name}`, AGENT_BONUS, 'expense'); this.juniorMood(junior, 4, 15); Object.assign(junior.agent!, { annualSupport: junior.agent!.annualSupport + 100_000, contractYearsRemaining: junior.agent!.contractYearsRemaining + 2, lastNegotiationYear: this.seasonYear }); break;
      case 'academy-agent promised': this.juniorMood(junior, 8, 10); break;
      case 'academy-agent calmed': this.juniorMood(junior, 5, 6); break;
      case 'academy-agent angry': this.juniorMood(junior, -6, -15); break;
      case 'academy-agent stays': this.juniorMood(junior, -4, -12); break;
      case 'academy-agent sold': this.recordFinance(`${junior.name} to ${facts.rival}`, facts.fee, 'income'); this.juniorLeaves(junior, facts.rival); break;
      case 'academy-rivals chosen': case 'academy-rivals test': this.juniorMood(this.juniorByName(facts.winner), 8, 5); this.juniorMood(this.juniorByName(facts.loser), ending === 'test' ? -3 : -12, ending === 'test' ? 0 : -8); break;
      case 'academy-rivals peace': for (const item of [junior, other]) { this.juniorMood(item, 6); if (item) item.rivalry = 0; } break;
      case 'academy-rivals feud': for (const item of [junior, other]) { this.juniorMood(item, -8); if (item) item.confidence = clamp((item.confidence ?? 60) - 5); }
    }
  }

  juniorLeaves(this: AppComponent, junior: AcademyDriver, team: string): void {
    this.academyRoster = this.academyRoster.filter(item => item !== junior);
    this.rivalAcademyOffers = this.rivalAcademyOffers.filter(offer => offer.juniorId !== junior.id || offer.status !== 'pending');
    this.pushAcademyNews(`${junior.name} has left the academy for ${team}.`);
  }

  // ---- Promises ---------------------------------------------------------------------------------------------

  /** It counts from your answer on, so you can keep it before he replies. */
  promiseJunior(this: AppComponent, junior: AcademyDriver, type: JuniorPromiseType): void {
    this.addStoryPromise(junior.name, type, type === 'junior-seat' ? `${JUNIOR_PROMISES[type]} by the start of ${this.seasonYear + SEAT_SEASONS}` : JUNIOR_PROMISES[type], 0);
    if (junior.agent && type !== 'junior-practice') Object.assign(junior.agent, { promise: type === 'junior-seat' ? 'f1-pathway' : 'reserve-seat', promiseYear: this.seasonYear });
  }

  openJuniorPromises(this: AppComponent, name: string): StoryPromise[] { return this.storyPromisesFor(name).filter(item => item.status === 'open' && item.type in JUNIOR_PROMISES); }

  /** After a race and after a Friday practice: what is kept, and what took too long? */
  checkJuniorPromises(this: AppComponent, practiced = ''): void {
    const racing = this.storyDrivers().map(asset => this.driverName(asset));
    for (const promise of this.storylines.promises.filter(item => item.status === 'open' && item.type in JUNIOR_PROMISES)) {
      const junior = this.juniorByName(promise.person), races = racing.includes(promise.person);
      // A race seat is more than any other promise.
      const kept = races || promise.type === 'junior-reserve' && junior?.role === 'reserve' || promise.type === 'junior-practice' && practiced === promise.person;
      const late = promise.type === 'junior-seat' ? this.seasonYear >= promise.year + SEAT_SEASONS : this.storylines.races >= promise.dueRace;
      if (kept) { promise.status = 'kept'; this.juniorMood(junior, 8, 8); }
      else if (late && junior && !practiced) this.breakJuniorPromise(promise, junior);
    }
  }

  breakJuniorPromise(this: AppComponent, promise: StoryPromise, junior: AcademyDriver): void {
    promise.status = 'broken';
    const letter = this.storyText({ id: `${promise.person}|${this.storylines.races}`, person: promise.person }, brokenJuniorPromise(promise.type as JuniorPromiseType));
    this.addCareerMail('drivers', promise.person, letter.subject, letter.body);
    if (promise.type !== 'junior-seat') { this.juniorMood(junior, -14, -15); return; }
    this.juniorLeaves(junior, 'another team');
  }

  /** For the market page: what you promised him and how long you have. */
  juniorPromiseLines(this: AppComponent, name: string): string[] {
    return this.openJuniorPromises(name).map(item => {
      const left = Math.max(0, item.dueRace - this.storylines.races);
      return item.type === 'junior-seat' ? item.text : `${item.text}, ${left} race${left === 1 ? '' : 's'} left`;
    });
  }
}
