import { Component } from '@angular/core';
import { CAR_STORIES, STORY_COSTS } from '../domain/car-stories';
import { OWNER_STORIES } from '../domain/owner-stories';
import { ACADEMY_STORIES, JUNIOR_PROMISES } from '../domain/academy-stories';
import { RARE_STORIES } from '../domain/rare-stories';
import { SPONSOR_STORIES } from '../domain/sponsor-stories';
import { STAFF_PROMISES, STAFF_STORIES } from '../domain/staff-stories';
import { DRIVER_STORIES } from '../domain/driver-stories';
import { SIMULATOR_COST } from '../domain/story-confidence';
import { addDays } from '../domain/agent-talks';
import { endsWithSeason } from '../domain/contract-expiry';
import { salaryForRating } from '../domain/pricing';
import * as rules from '../domain/storylines';
import type { LetterPart, PastStory, RunningStory, StoryOption, StoryPromise } from '../domain/storylines';
import * as noRenewal from '../domain/story-no-renewal';
import type { NoRenewalFacts } from '../domain/story-no-renewal';
import type { AppComponent } from '../app.component';
import type { CareerMail, FantasyAsset } from '../app.models';

/** Mails about his contract that would contradict a story about his contract. */
const CONTRACT_MAILS = ['driver-demand', 'driver-release-request', 'rival-driver-approach', 'rival-driver-offer', 'star-retention-choice', 'driver-contract-counteroffer'];
/** Stories about whether he still drives for you next year. */
const CONTRACT_STORIES = ['no-renewal', 'veteran'];
const clamp = (value: number) => Math.max(0, Math.min(100, value));

/** Storylines in the game: starting them, sending the mails, and what an answer or a promise leads to. */
@Component({ template: '' })
export class StorylinesFeature {
  // ---- After a race and every day ---------------------------------------------------------------------------

  /** Counts the race, ends stories and promises that no longer apply, and starts at most one new story. */
  updateStoriesAfterRace(this: AppComponent): void {
    if (!this.careerStarted) return;
    this.storylines.races++;
    this.finishOneCarRace();
    if (this.seasonComplete) this.settleOwnerTargets();
    this.storylines.effects = this.activeStoryEffects();
    this.settleSponsorAgreements();
    this.checkJuniorPromises();
    this.closeStaleStories();
    // An assistant who does the job of the boss does not walk away before that is over.
    const standsIn = (name: string) => this.staffRoleCards.some(role => this.staffStandIn(role.key)?.name === name);
    for (const promise of this.storylines.promises) if (promise.status === 'open' && (promise.type === 'upgrade' || promise.type in STAFF_PROMISES && !standsIn(promise.person)) && this.storylines.races >= promise.dueRace) this.settleStoryPromise(promise, false);
    this.checkLeadPromises(true);
    // Before the other stories, because the game has already made this offer.
    this.evaluateStaffOutsideInterest(this.completedRaces.length);
    const seed = `story|${this.careerSaveId}|${this.seasonYear}|${this.completedRaces.length}`;
    // A reason does not lead to a mail at once, so the first moment is different in every career.
    if (this.hash(`${seed}|start`) % 3) return;
    // The story this career saw least goes first.
    const seen = (kind: string) => [...this.storylines.past, ...this.storylines.running].filter(story => story.kind === kind).length;
    const mixed = (list: string[]) => list.sort((a, b) => this.hash(`${seed}|${a}`) - this.hash(`${seed}|${b}`));
    const kinds = mixed(['no-renewal', ...Object.keys(DRIVER_STORIES), ...Object.keys(CAR_STORIES), ...Object.keys(OWNER_STORIES), ...Object.keys(STAFF_STORIES), ...Object.keys(SPONSOR_STORIES), ...Object.keys(ACADEMY_STORIES), ...Object.keys(RARE_STORIES)]).sort((a, b) => seen(a) - seen(b));
    const own = mixed(this.storyDrivers().map(asset => this.driverName(asset))), former = mixed(this.formerDrivers());
    kinds.some(kind => kind in CAR_STORIES ? this.startCarStory(kind) : kind in OWNER_STORIES ? this.startOwnerStory(kind) : kind in STAFF_STORIES ? this.startStaffStory(kind) : kind in SPONSOR_STORIES ? this.startSponsorStory(kind) : kind in ACADEMY_STORIES ? this.startAcademyStory(kind) : kind in RARE_STORIES ? this.rareStoryDue(kind) && this.startRareStory(kind) : (kind === 'comeback' ? former : own).some(name => this.startStory(name, kind)));
  }

  /** Replies that are due today. */
  processStoryReplies(this: AppComponent): void {
    this.lapseInvestorOffer();
    this.decideOwnershipSale();
    if (!this.storylines.running.length) return;
    this.closeStaleStories();
    for (const story of [...this.storylines.running]) {
      if (story.waitingFor !== 'them' || story.replyIso > this.careerCalendarDateIso) continue;
      const car = CAR_STORIES[story.kind];
      if (car) {
        const reply = car.reply?.(story.cause, story.answers, this.carStoryFacts(story));
        if (reply) this.sendStoryMail(story, reply.letter, reply.options);
        else { this.agentReplyMailId = this.endCarStory(story); this.agentReplyArrived = true; }
        continue;
      }
      const owner = OWNER_STORIES[story.kind];
      if (owner) {
        const reply = owner.reply?.(story.cause, story.answers, this.ownerStoryFacts(story));
        if (reply) this.sendStoryMail(story, reply.letter, reply.options);
        else { this.agentReplyMailId = this.endOwnerStory(story); this.agentReplyArrived = true; }
        continue;
      }
      if (story.kind in STAFF_STORIES) { this.staffStoryReply(story); continue; }
      if (story.kind in SPONSOR_STORIES) { this.sponsorStoryReply(story); continue; }
      if (story.kind in ACADEMY_STORIES) { this.academyStoryReply(story); continue; }
      if (story.kind in RARE_STORIES) { this.rareStoryReply(story); continue; }
      const script = DRIVER_STORIES[story.kind];
      if (script) {
        const reply = script.reply?.(story.cause, story.answers, this.driverStoryFacts(story.person));
        if (reply) this.sendStoryMail(story, reply.letter, reply.options);
        else this.endDriverStory(story);
        continue;
      }
      const facts = this.noRenewalFacts(story.person, story.amount);
      const last = story.answers[story.answers.length - 1];
      if (story.answers.length === 1 && last !== 'accept') this.sendStoryMail(story, noRenewal.replyLetter(story.cause, last, facts), noRenewal.secondOptions(story.cause, facts));
      else this.endNoRenewal(story, facts);
    }
  }

  openContractMails(this: AppComponent, name: string): CareerMail[] {
    return this.careerMail.filter(mail => mail.action && !mail.action.resolved && mail.action.targetId === name && CONTRACT_MAILS.includes(mail.action.kind));
  }

  /** Talks, a mail or a choice about his contract is waiting: a story about his future would contradict it. */
  contractBusinessOpen(this: AppComponent, name: string): boolean {
    return !!this.agentTalkBlock(name) || this.negotiationFlow?.target === name || this.openContractMails(name).length > 0
      || this.transferRules.choices.some(choice => choice.driver === name && ['team-option', 'performance-clause'].includes(choice.kind));
  }

  /** The two regular race drivers: a stand-in for an injured driver has no contract of his own. */
  storyDrivers(this: AppComponent): FantasyAsset[] { return this.regularRaceSeatAssets.filter(asset => asset.type.startsWith('DRIVER')); }

  /** His contract runs out this season, and nothing about his seat is settled yet. With `leaving` he may go already: then it is about who comes. */
  storySeatOpen(this: AppComponent, name: string, leaving = false): boolean {
    const seat = this.storyDrivers().findIndex(asset => this.driverName(asset) === name), driver = this.storyDrivers()[seat];
    return !!driver && endsWithSeason(this.contractState(driver).racesRemaining, this.racesLeftThisSeason()) && (leaving || !this.departureAccepted(driver))
      && (this.contractState(driver).contractOption ?? 'none') === 'none' && !this.academySuccessorForSeat(seat) && !this.hasPreContractForSeat(seat);
  }

  /** Ends stories about people who left the team or whose seat is settled, and drops promises to them. */
  closeStaleStories(this: AppComponent): void {
    const stale = (story: RunningStory) => { if (story.kind in RARE_STORIES && this.rareStoryOutOfTime(story)) return; if (story.kind in CAR_STORIES) this.refundCarStory(story); if (story.kind in STAFF_STORIES) this.refundStaffStory(story); this.refundSponsorStory(story); this.closeStory(story, 'cut-short'); };
    const here = new Set(this.storyDrivers().map(asset => this.driverName(asset)));
    for (const story of [...this.storylines.running]) if (story.year !== this.seasonYear || !(story.kind in CAR_STORIES ? this.carStoryFits(story) : story.kind in OWNER_STORIES ? this.ownerStoryFits(story) : story.kind in STAFF_STORIES ? this.staffStoryFits(story) : story.kind in SPONSOR_STORIES ? this.sponsorStoryFits(story) : story.kind in ACADEMY_STORIES ? this.academyStoryFits(story) : story.kind in RARE_STORIES ? this.rareStoryFits(story) : story.kind in DRIVER_STORIES ? this.driverStoryFits(story) : here.has(story.person) && this.storySeatOpen(story.person))) stale(story);
    for (const person of [...Object.values(this.staffRoster), ...this.staffProteges]) if (person) here.add(person.name);
    for (const deal of this.sponsorContracts) here.add(deal.name);
    for (const junior of this.academyRoster) here.add(junior.name);
    this.storylines.promises = this.storylines.promises.filter(promise => promise.status !== 'open' || here.has(promise.person) || promise.type === 'sponsor-driver' || promise.type === 'sponsor-race');
  }

  /** A new employer: the conversations stop, the memory stays, and so do the promises to juniors, who come with you. */
  endAllStories(this: AppComponent): void {
    for (const story of [...this.storylines.running]) this.closeStory(story, 'cut-short');
    this.storylines.promises = this.storylines.promises.filter(promise => promise.status !== 'open' || promise.type in JUNIOR_PROMISES);
    this.storylines.effects = [];
    this.storylines.agreements = [];
  }

  closeStory(this: AppComponent, story: RunningStory, ending: string): void {
    const mail = this.careerMail.find(item => item.id === story.mailId);
    if (mail?.action && !mail.action.resolved) { mail.action.resolved = true; mail.action.result = 'This no longer needs an answer.'; }
    this.storylines.running = this.storylines.running.filter(item => item !== story);
    if (story.kind in STAFF_STORIES) this.storylines.effects = this.storylines.effects.filter(effect => effect.type !== 'stand-in' || effect.area !== story.about);
    this.storylines.past.push({ kind: story.kind, person: story.person, cause: story.cause, year: story.year, answers: story.answers, ending, ...(story.other ? { other: story.other } : {}) });
  }

  // ---- The mails --------------------------------------------------------------------------------------------

  sendStoryMail(this: AppComponent, story: RunningStory, parts: LetterPart[], options?: StoryOption[]): CareerMail {
    const car = story.kind in CAR_STORIES;
    // The post can change hands while a story runs.
    if (car) story.person = this.carStorySender();
    const texts = this.storyText(story, parts);
    const eventKey = `story-${story.id}-${story.answers.length}`;
    if (options) this.addCareerActionMail(eventKey, story.person, texts.subject, texts.body, { kind: 'story', targetId: story.person, label: 'Answer', options });
    else this.addCareerMail('management', story.person, texts.subject, texts.body);
    const mail = this.careerMail[0];
    mail.category = car ? 'technical' : story.kind in OWNER_STORIES ? 'board' : story.kind in STAFF_STORIES ? 'staff' : story.kind in SPONSOR_STORIES ? 'commercial' : 'drivers';
    if (story.thread.length) mail.thread = [...story.thread];
    // Two race weekends to answer, but the only new part has to go on a car before the next race.
    if (options) mail.respondByRound = story.kind === 'new-part' ? this.nextRound : Math.min(this.seasonRaceCount, this.nextRound + 1);
    story.thread.push({ from: 'them', text: texts.body });
    story.mailId = mail.id;
    story.waitingFor = 'you';
    return mail;
  }

  storyText(this: AppComponent, story: { id: string; person: string }, parts: LetterPart[]): { subject: string; body: string } {
    const chosen = parts.map(part => part.versions[rules.pickText(this.storylines.uses, part.key, part.versions.length, this.hash(`story|${story.id}|${part.key}`))]);
    return { subject: chosen[0].subject ?? story.person, body: chosen.map(item => item.body).join('\n\n') };
  }

  answerStory(this: AppComponent, mailId: string, key: string): void {
    if (this.lowerLeague) { this.answerLeagueStory(mailId, key); return; }
    // Something may have changed since this morning.
    this.closeStaleStories();
    const mail = this.careerMail.find(item => item.id === mailId), action = mail?.action;
    const story = this.storylines.running.find(item => item.mailId === mailId && item.waitingFor === 'you');
    const option = action?.options?.find(item => item.key === key);
    if (!story || !action || action.resolved || !option) return;
    if (key === 'simulator') {
      if (this.careerBudget < SIMULATOR_COST) { this.toast = 'The budget is too low for extra simulator work.'; return; }
      this.recordFinance(`Extra simulator work · ${story.person}`, SIMULATOR_COST, 'expense');
    }
    const part = this.developmentProjects.find(item => item.id === story.about);
    if (story.kind === 'new-part' && (this.pendingRace || this.liveRaceActive)) { this.toast = 'The race has started, so the part stays in the garage.'; return; }
    if (key === 'tests' && part?.tested) { this.toast = 'Extra tests are already planned for this part. Choose another answer.'; return; }
    if (key === 'save') {
      if (this.costCapLeft < story.amount) { this.toast = 'There is too little left under the spending limit to save this on the car. Choose another answer.'; return; }
      this.lowerCarLimit(story.amount);
    }
    const price = story.kind in CAR_STORIES ? STORY_COSTS[key] : undefined;
    if (price) {
      if (price.car ? !this.canSpendOnCar(price.cost) : this.careerBudget < price.cost) { this.toast = price.car ? this.carSpendingProblem(price.cost) : 'The budget is too low for this.'; return; }
      if (price.car) this.recordCarSpending(price.label, price.cost); else this.recordFinance(price.label, price.cost, 'expense');
    }
    const staff = story.kind in STAFF_STORIES, sponsor = story.kind in SPONSOR_STORIES, academy = story.kind in ACADEMY_STORIES, rare = story.kind in RARE_STORIES, problem = staff ? this.staffAnswerProblem(story, key) : sponsor ? this.sponsorAnswerProblem(story, key) : academy ? this.academyAnswerProblem(story, key) : rare ? this.rareAnswerProblem(story, key) : '';
    if (problem) { this.toast = problem; return; }
    if (key === 'tests' && part) this.planExtraTests(part);
    action.resolved = true;
    action.result = `Your answer: ${option.label}. ${story.kind === 'new-part' ? 'You hear more after the race.' : staff && ['trial', 'rest'].includes(key) ? 'It starts now, and you hear more when it is over.' : key === 'pause' ? 'The logo comes off now, and you hear more after two races.' : staff || sponsor || academy || rare || story.kind in CAR_STORIES || story.kind in OWNER_STORIES ? 'You hear more in a few days.' : 'His reply comes in a few days.'}`;
    if (staff) this.applyStaffAnswer(story, key);
    if (sponsor) this.applySponsorAnswer(story, key);
    if (academy) this.applyAcademyAnswer(story, key);
    if (rare) this.payRareAnswer(story, key);
    this.takeStoryAnswer(story, key, option.label);
    this.save();
  }

  /** No answer before the deadline is an answer too. */
  storyIgnored(this: AppComponent, mail: CareerMail): void {
    if (this.lowerLeague) { this.answerLeagueStory(mail.id); return; }
    const story = this.storylines.running.find(item => item.mailId === mail.id && item.waitingFor === 'you');
    if (story) this.takeStoryAnswer(story, 'silence', 'You did not answer.');
  }

  takeStoryAnswer(this: AppComponent, story: RunningStory, key: string, text: string): void {
    story.answers.push(key);
    story.thread.push({ from: 'you', text });
    story.waitingFor = 'them';
    story.replyIso = addDays(this.careerCalendarDateIso, 2 + this.hash(`story|${story.id}|days|${story.answers.length}`) % 3);
    if (story.kind === 'sponsor-scandal' && key === 'pause') story.replyIso = this.sponsorPauseEnd();
    if (story.kind === 'new-part') this.handOutNewPart(story, key);
  }

  /** Starts this story with this person when it fits. */
  startStory(this: AppComponent, name: string, kind = 'no-renewal'): boolean {
    if (kind === 'no-renewal') return this.startNoRenewal(name);
    if (kind in CAR_STORIES) return this.startCarStory(kind);
    if (kind in OWNER_STORIES) return this.startOwnerStory(kind);
    if (kind in STAFF_STORIES) return this.startStaffStory(kind);
    if (kind in SPONSOR_STORIES) return this.startSponsorStory(kind);
    if (kind in ACADEMY_STORIES) return this.startAcademyStory(kind);
    if (kind in RARE_STORIES) return this.startRareStory(kind);
    const script = DRIVER_STORIES[kind], wish = { kind, person: name, year: this.seasonYear };
    const cause = rules.canStart(this.storylines, wish) ? this.driverStoryCause(kind, name) : '';
    if (!cause) return false;
    const facts = this.driverStoryFacts(name);
    const story = this.openStory({ ...wish, cause, amount: 0, ...(['number-one', 'fallout'].includes(kind) ? { other: facts.teammate } : {}) });
    this.sendStoryMail(story, script.opening(cause, facts), script.options(cause, facts));
    return true;
  }

  openStory(this: AppComponent, start: Pick<RunningStory, 'kind' | 'person' | 'year' | 'cause' | 'amount' | 'other' | 'about'>): RunningStory {
    const story: RunningStory = { ...start, id: `${this.seasonYear}-${this.storylines.races}-${start.person.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, waitingFor: 'you', answers: [], thread: [], mailId: '', replyIso: '' };
    this.storylines.running.push(story);
    this.storylines.lastStart = this.storylines.races;
    return story;
  }

  // ---- He does not want to renew ----------------------------------------------------------------------------

  startNoRenewal(this: AppComponent, name: string): boolean {
    const driver = this.storyDrivers().find(asset => this.driverName(asset) === name);
    const wish = { kind: 'no-renewal', person: name, year: this.seasonYear };
    const racesLeft = this.racesLeftThisSeason();
    if (!driver || this.seasonComplete || racesLeft < 8 || this.completedRaces.length < Math.ceil(this.seasonRaceCount / 3) || !rules.canStart(this.storylines, wish)) return false;
    if (!this.storySeatOpen(name) || this.contractBusinessOpen(name)) return false;
    const amount = Math.ceil(Math.max(salaryForRating(driver.rating), this.contractState(driver).annualSalary * 1.1) / 100_000) * 100_000;
    const facts = this.noRenewalFacts(name, amount), cause = noRenewal.causes(facts)[0];
    if (!cause) return false;
    const story = this.openStory({ ...wish, cause, amount });
    this.sendStoryMail(story, noRenewal.openingLetter(cause, facts), noRenewal.firstOptions(cause, facts, this.hash(`story|${this.careerSaveId}|${story.id}|offers`)));
    return true;
  }

  noRenewalFacts(this: AppComponent, name: string, offerSalary: number): NoRenewalFacts {
    const drivers = this.storyDrivers(), seat = drivers.findIndex(asset => this.driverName(asset) === name), driver = drivers[seat];
    const contract = this.contractState(driver), relation = this.driverRelation(name);
    const teammate = drivers[1 - seat] ? this.driverName(drivers[1 - seat]) : '';
    const favoured = this.teamOrderPolicy === 'driver1-priority' ? 0 : this.teamOrderPolicy === 'driver2-priority' ? 1 : -1;
    const word = this.storyWordKept(name);
    return {
      name, team: this.selectedCareerConstructorName, teammate,
      position: this.finalFantasyStanding?.position ?? 1,
      ambition: relation.ambition, carRating: this.effectiveConstructorRating, driverRating: driver.rating,
      salary: contract.annualSalary, marketSalary: salaryForRating(driver.rating), offerSalary,
      numberOne: contract.role === 'number-one', numberTwo: contract.role === 'number-two', teammateFavoured: favoured >= 0 && favoured !== seat,
      points: this.fantasyDriverPoints(name), teammatePoints: this.fantasyDriverPoints(teammate),
      loyalty: relation.loyalty, morale: this.driverMoraleValue(name),
      ...word, brokenRecently: word.brokenYear >= this.seasonYear - 1,
    };
  }

  /** The promises you kept and broke with him: how many, and the last year of each (0 is never). */
  storyWordKept(this: AppComponent, name: string): { brokenYear: number; keptYear: number; kept: number; broken: number } {
    const memories = this.driverLoyaltyMemoriesFor(name), promises = this.storyPromisesFor(name);
    const lastYear = (kind: 'kept' | 'broken') => Math.max(0, ...[...memories.filter(item => item.kind === `promise-${kind}`), ...promises.filter(item => item.status === kind)].map(item => item.year));
    const times = (kind: 'kept' | 'broken') => Math.max(memories.filter(item => item.kind === `promise-${kind}`).length, promises.filter(item => item.status === kind).length);
    return { brokenYear: lastYear('broken'), keptYear: lastYear('kept'), kept: times('kept'), broken: times('broken') };
  }

  /** The dice for his decision, 0 to 99. */
  /** The low bits of the hash of two similar texts follow each other, so these dice use the high ones. */
  storyDice(this: AppComponent, text: string, sides: number): number { return (this.hash(text) >>> 16) % sides; }
  storyRoll(this: AppComponent, story: RunningStory): number { return this.hash(`story|${this.careerSaveId}|${story.id}|${story.answers.join()}`) % 100; }

  endNoRenewal(this: AppComponent, story: RunningStory, facts: NoRenewalFacts): void {
    const ending = noRenewal.ending(story.cause, story.answers, facts, this.storyRoll(story));
    const driver = this.storyDrivers().find(asset => this.driverName(asset) === story.person)!;
    const relation = this.driverRelation(story.person);
    const mail = this.sendStoryMail(story, noRenewal.endingLetter(story.cause, ending, facts));
    this.closeStory(story, ending);
    if (ending === 'open' || ending === 'condition') relation.loyalty = clamp(relation.loyalty + 4);
    else this.contractState(driver).departureAcceptedYear = this.seasonYear;
    if (ending === 'condition') this.addStoryPromise(story.person, noRenewal.needFor(story.cause), noRenewal.promiseText(story.cause, facts), story.amount);
    if (ending === 'angry') {
      relation.loyalty = clamp(relation.loyalty - 10);
      this.driverMorale[story.person] = clamp(this.driverMoraleValue(story.person) - 12);
      const news = this.storyText(story, noRenewal.angryNews(story.cause, facts));
      this.addCareerMail('paddock', 'The Paddock Insider', news.subject, news.body);
    }
    this.agentReplyMailId = mail.id;
    this.agentReplyArrived = true;
  }

  /** Why he does not talk about a contract now, or ''. */
  storyTalkBlock(this: AppComponent, name: string): string {
    const story = this.storylines.running.find(item => item.person === name && CONTRACT_STORIES.includes(item.kind));
    if (story && this.careerMail.some(mail => mail.id === story.mailId && mail.arrivesIso)) return `${name} is not ready to talk about a contract now.`;
    if (story) return story.waitingFor === 'you' ? `${name} does not want to talk about a contract now. Answer his mail first.` : `${name} is thinking about your mail. Wait for his reply first.`;
    if (this.veteranDecision(name) === 'last') return `${name} will end his career after this season.`;
    if (this.comebackEnding(name) === 'elsewhere') return `${name} has chosen another direction this season.`;
    return this.leftAfterStory(name) ? `${name} has decided to leave after this season.` : '';
  }

  leftAfterStory(this: AppComponent, name: string): boolean {
    return this.storylines.past.some(item => item.person === name && item.year === this.seasonYear && (item.kind === 'no-renewal' ? ['good', 'angry'] : item.kind === 'veteran' ? ['last'] : []).includes(item.ending));
  }

  /** His contract is the subject of a story this season, so the standard mails about it stay away. */
  storyCoversContract(this: AppComponent, name: string): boolean {
    return [...this.storylines.running, ...this.storylines.past].some(item => item.person === name && CONTRACT_STORIES.includes(item.kind) && item.year === this.seasonYear);
  }

  // ---- Promises ---------------------------------------------------------------------------------------------

  addStoryPromise(this: AppComponent, person: string, type: StoryPromise['type'], text: string, amount: number, area?: string): void {
    this.storylines.promises.push({ person, type, text, year: this.seasonYear, dueRace: this.storylines.races + (type === 'lead' ? rules.LEAD_PROMISE_RACES : rules.UPGRADE_PROMISE_RACES), amount, status: 'open', ...(area ? { area } : {}) });
  }

  storyPromisesFor(this: AppComponent, name: string): StoryPromise[] { return this.storylines.promises.filter(item => item.person === name); }

  /** For the contract talks: what this contract has to contain. */
  storyPromiseNote(this: AppComponent, name: string): string {
    const promise = this.storyPromisesFor(name).find(item => item.status === 'open' && ['pay', 'number-one'].includes(item.type));
    return promise ? `You promised him: ${promise.text.charAt(0).toLowerCase()}${promise.text.slice(1)}. A contract without it breaks your promise.` : '';
  }

  storyPromiseState(this: AppComponent, promise: StoryPromise): string {
    if (promise.status !== 'open') return promise.status === 'kept' ? `Kept · made in ${promise.year}` : `Broken · made in ${promise.year}`;
    if (['pay', 'number-one'].includes(promise.type)) return 'Goes into his new contract';
    if (promise.type === 'junior-seat') return 'Open';
    const left = Math.max(0, promise.dueRace - this.storylines.races);
    if (promise.type === 'lead' && !left) return 'He is still ahead: give him the status before the next race';
    return `${left} race${left === 1 ? '' : 's'} left`;
  }

  /** A new part for this area is on the car. */
  storyPartFitted(this: AppComponent, area: string): void {
    // You promised it, but his reply is still on its way: remember it in `amount` until the promise is made.
    for (const story of this.storylines.running) if (story.kind === 'car-say' && story.cause === area && story.answers[0] === 'promise') story.amount = 1;
    for (const promise of this.storylines.promises) if (promise.status === 'open' && promise.type === 'upgrade' && (!promise.area || promise.area === area)) this.settleStoryPromise(promise, true);
  }

  /** He signed: is what you promised in the contract? */
  checkStoryPromisesAtSigning(this: AppComponent, name: string): void {
    const contract = this.contractStateByName(name);
    this.checkLeadPromises();
    for (const promise of this.storyPromisesFor(name)) {
      if (promise.status !== 'open' || !['pay', 'number-one'].includes(promise.type)) continue;
      this.settleStoryPromise(promise, promise.type === 'pay' ? contract.annualSalary >= promise.amount : contract.role === 'number-one');
    }
  }

  settleStoryPromise(this: AppComponent, promise: StoryPromise, kept: boolean): void {
    if (promise.type in STAFF_PROMISES) { this.settleStaffPromise(promise, kept); return; }
    promise.status = kept ? 'kept' : 'broken';
    const relation = this.driverRelation(promise.person);
    relation.loyalty = clamp(relation.loyalty + (kept ? 6 : -10));
    this.recordDriverMemory(promise.person, kept ? 'promise-kept' : 'promise-broken', `${kept ? 'You kept your promise' : 'You broke your promise'}: ${promise.text.charAt(0).toLowerCase()}${promise.text.slice(1)}.`, kept ? 'positive' : 'negative');
    if (kept) return;
    const letter = this.storyText({ id: `${promise.person}|${this.storylines.races}`, person: promise.person }, noRenewal.brokenPromiseLetter(promise.person, promise.text));
    this.addCareerMail('drivers', promise.person, letter.subject, letter.body);
  }

  // ---- Driver page ------------------------------------------------------------------------------------------

  finishedStoriesFor(this: AppComponent, name: string): (PastStory & { title: string; reason: string })[] {
    return this.storylines.past.filter(item => item.person === name).map(item => {
      const script = DRIVER_STORIES[item.kind] ?? ACADEMY_STORIES[item.kind] ?? RARE_STORIES[item.kind];
      return { ...item, title: script ? script.endings[item.ending] ?? '' : noRenewal.endingLabel(item.ending), reason: script ? `${script.causes[item.cause]}.` : `He did not want to renew: ${noRenewal.causeLabel(item.cause)}.` };
    }).filter(item => item.title).reverse();
  }
}
