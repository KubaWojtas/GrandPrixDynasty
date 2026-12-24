import { Component } from '@angular/core';
import * as rules from '../domain/storylines';
import type { LetterPart, RunningStory, StoryOption, StoryPromise } from '../domain/storylines';
import { ACADEMY_STORIES, AGENT_BONUS, brokenJuniorPromise, JUNIOR_PROMISES, RESERVE_COST, SEAT_SEASONS, TEST_DAY_COST, type AcademyFacts, type JuniorPromiseType } from '../domain/academy-stories';
import type { AppComponent } from '../app.component';
import type { AcademyDriver } from '../app.models';

const clamp = (value: number) => Math.max(0, Math.min(100, value));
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
  juniorFree(this: AppComponent, junior: AcademyDriver): boolean { return !junior.loan && !junior.promotionPlan && !this.rivalAcademyOffers.some(offer => offer.juniorId === junior.id && offer.status === 'pending'); }

  /** Good enough for the reserve place, whether or not somebody can be moved today. */
  juniorCanBeReserve(this: AppComponent, junior: AcademyDriver): boolean { return !junior.loan && junior.role !== 'reserve' && this.academyReserveCount < 2 && junior.rating >= 55 && this.academyPathwayReadiness(junior) >= 48; }

  academyStoryStarts(this: AppComponent, kind: string): Start[] {
    if (this.seasonComplete || this.careerDismissed || this.completedRaces.length < 4 || this.racesLeftThisSeason() < 4) return [];
    const free = this.academyRoster.filter(junior => this.juniorFree(junior) && !this.openJuniorPromises(junior.name).length && !this.storylines.running.some(story => story.other === junior.name)).sort((a, b) => b.rating - a.rating);
    if (kind === 'academy-seat') {
      const slowest = Math.min(...this.storyDrivers().map(asset => asset.rating));
      return free.filter(junior => junior.age >= 18 && junior.rating >= 60).flatMap(junior => {
        const cause = junior.rating >= slowest - 6 ? 'ready' : junior.academySeasons >= 2 || this.seasonYear - junior.recruitedYear >= 2 ? 'waiting' : '';
        return cause ? [{ person: junior.name, cause }] : [];
      });
    }
    if (kind === 'academy-agent') return free.filter(junior => junior.agent && junior.rating >= 50).sort((a, b) => a.agent!.mood - b.agent!.mood)
      .flatMap(junior => junior.agent!.contractYearsRemaining <= 1 ? [{ person: junior.name, cause: 'contract' }] : junior.agent!.mood < 60 ? [{ person: junior.name, cause: 'unhappy' }] : []);
    const pairs = free.flatMap((junior, index) => free.slice(index + 1).filter(other => junior.rating - other.rating <= 8).map(other => ({ junior, other })));
    const ready = pairs.find(({ junior, other }) => this.juniorCanBeReserve(junior) && this.juniorCanBeReserve(other)), pair = ready ?? pairs.find(({ junior }) => junior.rating >= 50);
    return pair ? [{ person: pair.junior.name, other: pair.other.name, cause: ready ? 'reserve' : 'attention' }] : [];
  }

  academyStoryFits(this: AppComponent, story: RunningStory): boolean {
    const junior = this.juniorByName(story.person), other = story.kind === 'academy-rivals' ? this.juniorByName(story.other ?? '') : junior;
    if (this.seasonComplete || !junior || !other) return false;
    if (story.waitingFor === 'them') return true;
    return this.juniorFree(junior) && this.juniorFree(other) && (story.cause !== 'reserve' || junior.role !== 'reserve' && other.role !== 'reserve' && this.academyReserveCount < 2);
  }

  academyStoryFacts(this: AppComponent, story: Pick<RunningStory, 'id' | 'person' | 'other' | 'answers' | 'about' | 'amount'>): AcademyFacts {
    const junior = this.juniorByName(story.person)!, other = this.juniorByName(story.other ?? ''), reserve = junior.role === 'reserve';
    const slowest = [...this.storyDrivers()].sort((a, b) => a.rating - b.rating)[0], word = this.storyWordKept(junior.name);
    const rivals = this.constructors.filter(team => team.name !== this.selectedCareerConstructorName);
    // On a test day the faster one usually wins.
    const second = story.about ? story.about === other?.name : story.answers[0] === 'second' || story.answers[0] === 'test' && !!other && this.hash(`story|${this.careerSaveId}|${story.id}|test day`) % 100 < 50 + (other.rating - junior.rating) * 5;
    return {
      name: junior.name, age: junior.age, rating: junior.rating, driver: slowest ? this.driverName(slowest) : '', seasons: junior.academySeasons, motivation: junior.motivation ?? 60, mood: junior.agent?.mood ?? 60, reserve,
      canSeat: junior.rating >= 62 && junior.potential >= 66 && junior.age >= 17, canReserve: this.juniorCanBeReserve(junior), canPractice: reserve && this.racesLeftThisSeason() >= rules.UPGRADE_PROMISE_RACES,
      canPromiseReserve: this.juniorCanBeReserve(junior),
      seatYear: this.seasonYear + SEAT_SEASONS, other: other?.name ?? '', winner: (second ? other?.name : junior.name) ?? '', loser: (second ? junior.name : other?.name) ?? '',
      rival: rivals[this.hash(`${this.careerSaveId}|${this.seasonYear}|${junior.id}|junior rival`) % rivals.length].name, fee: story.amount,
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
    const moves = key === 'reserve' || story.cause === 'reserve' && ['first', 'second', 'test'].includes(key);
    return moves && !this.canPromoteToReserve(this.juniorByName(story.person)!) ? 'A reserve driver can only be appointed between race weekends.' : '';
  }

  /** What changes at once: money, and who is reserve driver. */
  applyAcademyAnswer(this: AppComponent, story: RunningStory, key: string): void {
    const junior = this.juniorByName(story.person)!;
    if (key === 'reserve') this.promoteAcademyToReserve(junior);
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
    this.agentReplyMailId = this.sendAcademyMail(story, script.letter(story.cause, ending, facts));
    this.agentReplyArrived = true;
    this.closeStory(story, ending);
    this.applyAcademyStory(story, ending, facts);
  }

  // ---- What an ending changes -------------------------------------------------------------------------------

  juniorMood(this: AppComponent, junior: AcademyDriver | undefined, motivation: number, agent = 0): void {
    if (!junior) return;
    junior.motivation = clamp((junior.motivation ?? 60) + motivation);
    if (junior.agent) junior.agent.mood = clamp(junior.agent.mood + agent);
  }

  applyAcademyStory(this: AppComponent, story: RunningStory, ending: string, facts: AcademyFacts): void {
    const junior = this.juniorByName(story.person)!, other = this.juniorByName(facts.other);
    const promise = (type: JuniorPromiseType) => {
      this.addStoryPromise(junior.name, type, type === 'junior-seat' ? `${JUNIOR_PROMISES[type]} by the start of ${facts.seatYear}` : JUNIOR_PROMISES[type], 0);
      if (junior.agent && type !== 'junior-practice') Object.assign(junior.agent, { promise: type === 'junior-seat' ? 'f1-pathway' : 'reserve-seat', promiseYear: this.seasonYear });
    };
    switch (`${story.kind} ${ending}`) {
      case 'academy-seat promised': this.juniorMood(junior, 12, 10); promise('junior-seat'); break;
      case 'academy-seat reserve': this.juniorMood(junior, 10, 8); break;
      case 'academy-seat practice': this.juniorMood(junior, 6, 4); promise('junior-practice'); break;
      case 'academy-seat waits': this.juniorMood(junior, -5, -4); break;
      case 'academy-seat gone': case 'academy-agent gone': this.juniorLeaves(junior, facts.rival); break;
      case 'academy-agent paid': this.recordFinance(`Agent of ${junior.name}`, AGENT_BONUS, 'expense'); this.juniorMood(junior, 4, 15); Object.assign(junior.agent!, { annualSupport: junior.agent!.annualSupport + 100_000, contractYearsRemaining: junior.agent!.contractYearsRemaining + 2, lastNegotiationYear: this.seasonYear }); break;
      case 'academy-agent promised': this.juniorMood(junior, 8, 10); promise(story.answers.includes('step-reserve') ? 'junior-reserve' : 'junior-seat'); break;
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
