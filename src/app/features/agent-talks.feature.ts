import { Component } from '@angular/core';
import * as talks from '../domain/agent-talks';
import type { AnswerBy, PendingTalk, TalkKind } from '../domain/agent-talks';
import type { AppComponent } from '../app.component';
import type { CareerMarketDriver, MarketCompetingOffer } from '../app.models';

/** Fields that make up an open talk: the market panel, the contract modal and the clauses chosen for it. */
const TALK_FIELDS = ['negotiationFlow', 'contractTalk', 'talkAnswerBy', 'talkTeammatePromise', 'talkOption', 'talkPerformanceClause', 'talkBuyout', 'talkMeeting'];
const clone = <T>(value: T): T => (value === undefined ? value : JSON.parse(JSON.stringify(value)));

/**
 * Agents who take time to answer (GPD-23). Offers to drivers and staff are sent, and the answer arrives by mail a
 * few days later: ready to sign, a counter-offer, or the end of the talks. The agent's thinking itself is the
 * existing talk logic (submitMarketNegotiationOffer, submitContractOffer); this feature runs it on the day of the
 * answer, against the world as it is then. A rival team can sign the driver while you wait, a driver can wait to
 * see what a bigger team does, and young drivers can have an idol or a dream team.
 */
@Component({ template: '' })
export class AgentTalksFeature {
  // ---- The talk as a saved picture -------------------------------------------------------------------------

  talkStateKeys(this: AppComponent): string[] {
    return [...Object.keys(this).filter(key => key.startsWith('marketNegotiation')), ...TALK_FIELDS];
  }

  captureTalkState(this: AppComponent): Record<string, unknown> {
    const self = this as unknown as Record<string, unknown>;
    return Object.fromEntries(this.talkStateKeys().map(key => [key, clone(self[key])]));
  }

  applyTalkState(this: AppComponent, state: Record<string, unknown>): void {
    const self = this as unknown as Record<string, unknown>;
    for (const [key, value] of Object.entries(state)) if (key in self) self[key] = clone(value);
  }

  /** Runs `work` on a saved talk without losing the talk that is open on the screen. Returns the talk afterwards. */
  withSavedTalk(this: AppComponent, state: Record<string, unknown>, work: () => void): Record<string, unknown> {
    const onScreen = this.captureTalkState();
    this.applyTalkState(state);
    try {
      work();
      return this.captureTalkState();
    } finally {
      this.applyTalkState(onScreen);
    }
  }

  // ---- Lookups ---------------------------------------------------------------------------------------------

  pendingTalkFor(this: AppComponent, name: string): PendingTalk | undefined {
    return this.agentTalks.pending.find(talk => talk.target === name);
  }

  /** Why talks with this person cannot open now, or ''. */
  agentTalkBlock(this: AppComponent, name: string): string {
    const story = this.storyTalkBlock(name);
    if (story) return story;
    const talk = this.pendingTalkFor(name);
    if (talk) return talk.status === 'waiting' || talk.status === 'waiting-week'
      ? `You are waiting for ${name}'s answer. Withdraw the offer first to make a new one.`
      : `${name}'s answer is in your inbox.`;
    if (this.preContractAgreements.some(item => item.driverName === name && item.status === 'pending')) return `${name} has already agreed to join you next season.`;
    const deal = this.agentTalks.rivalDeals.find(item => item.driver === name && item.year > this.seasonYear);
    return deal ? `${name} has agreed to join ${deal.team} next season.` : '';
  }

  /** Dates in the calendar: when an answer is expected, and when an open offer lapses. */
  agentTalkCalendarEvents(this: AppComponent): { date: string; title: string; detail: string }[] {
    return this.agentTalks.pending.map(talk => talk.kind === 'match'
      ? { date: talk.replyIso, title: `Match ${talk.team}'s offer for ${talk.target}?`, detail: `Last day to match ${talk.team}'s offer, or ${talk.target} leaves at the end of the season.` }
      : talk.status === 'waiting' || talk.status === 'waiting-week'
        ? { date: talk.replyIso, title: talk.status === 'waiting' ? `Answer from ${talk.target}` : `${talk.target} wants your answer`, detail: this.agentTalkLine(talk) }
        : { date: talk.replyIso, title: `Offer to ${talk.target} lapses`, detail: 'Answer the mail before this day, or the offer lapses.' });
  }

  /** The answer mail waiting longest for you, for the next step on Home. */
  agentAnswerWaiting(this: AppComponent): { mailId: string; target: string; kind: TalkKind } | null {
    const talk = this.agentTalks.pending.filter(item => (item.status === 'ready' || item.status === 'counter') && item.mailId).sort((a, b) => a.replyIso.localeCompare(b.replyIso))[0];
    return talk?.mailId ? { mailId: talk.mailId, target: talk.target, kind: talk.kind } : null;
  }

  agentTalksWaiting(this: AppComponent): PendingTalk[] {
    return [...this.agentTalks.pending].sort((a, b) => a.replyIso.localeCompare(b.replyIso));
  }

  agentTalkWhen(this: AppComponent, talk: PendingTalk): string {
    return talks.replyWhenLabel(this.careerCalendarDateIso, talk.replyIso);
  }

  /** "22 March". */
  agentTalkDateLabel(this: AppComponent, iso: string): string {
    return new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
  }

  agentTalkKindLabel(this: AppComponent, talk: PendingTalk): string {
    return talk.kind === 'staff' ? 'Staff' : talk.kind === 'renewal' ? 'New contract' : talk.kind === 'match' ? 'Match a rival offer' : 'Driver';
  }

  /** One line about the talk for the list of open talks. */
  agentTalkLine(this: AppComponent, talk: PendingTalk): string {
    if (talk.kind === 'match') return `${talk.team} want him next season. Match their offer ${this.agentTalkWhen(talk) === 'today' ? 'today' : `by ${this.agentTalkDateLabel(talk.replyIso)}`}, or he goes.`;
    if (talk.status === 'ready') return 'Ready to sign. The answer is in your inbox.';
    if (talk.status === 'counter') return 'They came back with a counter-offer. It is in your inbox.';
    if (talk.status === 'waiting-week') return `Waiting a week for your answer, as you asked. You decide ${this.agentTalkWhen(talk)}.`;
    const rumour = talk.rumour ? ` ${this.agentRumourLine(talk)}` : '';
    return `Thinking it over. Expect an answer ${this.agentTalkWhen(talk)}.${rumour}`;
  }

  agentRumourLine(this: AppComponent, talk: PendingTalk): string {
    if (!talk.rumour) return '';
    const base = `${talk.rumour.team} are said to be interested.`;
    if (!this.agentCanCheckRumour(talk.target)) return base;
    return talk.rumour.real ? `${base} Your scout believes it is real.` : `${base} Your scout thinks the agent made it up to push the price.`;
  }

  /** Scouts and press contacts can tell a real rumour from a bluff once the driver has been scouted or a scout is hired. */
  agentCanCheckRumour(this: AppComponent, name: string): boolean {
    const market = this.careerDriverMarket.find(driver => driver.name === name);
    return this.careerScouts.length > 0 || (!!market && !!this.driverScoutReport(market));
  }

  // ---- Wishes and idols (step C) ---------------------------------------------------------------------------

  teamDriverNames(this: AppComponent, team: string): string[] {
    if (team === this.selectedCareerConstructorName) return this.fantasyDriverAssets.map(asset => asset.displayName || asset.name);
    return this.constructors.find(item => item.name === team)?.drivers.map(driver => driver.name) ?? [];
  }

  driverWishFor(this: AppComponent, name: string): talks.DriverWish {
    const onGrid = new Set([...this.constructors.flatMap(team => team.drivers.map(driver => driver.name)), ...this.fantasyDriverAssets.map(asset => asset.displayName || asset.name)]);
    return talks.driverWish({
      name,
      age: this.driverCareerProfile(name).age,
      seed: this.hash(`${this.careerSaveId}|${name}|wish`),
      idolsOnGrid: talks.IDOLS.filter(idol => onGrid.has(idol) && !this.driverCareerProfile(idol).retired),
      teams: this.constructors.map(team => team.name),
    });
  }

  /** The wish shows once you have made an offer or scouted the driver. */
  driverWishKnown(this: AppComponent, name: string): boolean {
    const market = this.careerDriverMarket.find(driver => driver.name === name);
    return this.agentTalks.revealedWishes.includes(name) || (!!market && !!this.driverScoutReport(market));
  }

  driverWishText(this: AppComponent, name: string): string {
    return this.driverWishKnown(name) ? talks.wishLine(name, this.driverWishFor(name)) : '';
  }

  /** How much the driver's wish pulls towards a team, plus a written teammate promise from your team. */
  driverWishPull(this: AppComponent, name: string, team: string): number {
    const wish = this.driverWishFor(name);
    const promise = team === this.selectedCareerConstructorName && this.talkTeammatePromise && this.canPromiseIdolTeammate(name) ? talks.PROMISE_BONUS : 0;
    return talks.wishBonus(wish, team, this.teamDriverNames(team)) + promise;
  }

  /** A promise to race alongside the idol can only be made when the idol drives for you. */
  canPromiseIdolTeammate(this: AppComponent, name: string): boolean {
    const wish = this.driverWishFor(name);
    return !!wish && wish.kind === 'idol' && this.driverWishKnown(name) && this.teamDriverNames(this.selectedCareerConstructorName).includes(wish.name);
  }

  idolName(this: AppComponent, name: string): string {
    const wish = this.driverWishFor(name);
    return wish?.kind === 'idol' ? wish.name : '';
  }

  /** Checks the teammate promises: they break when the idol leaves your team before the end of the promise. */
  checkTeammatePromises(this: AppComponent): void {
    const mine = this.teamDriverNames(this.selectedCareerConstructorName);
    const keep: talks.TeammatePromise[] = [];
    for (const promise of this.agentTalks.promises) {
      if (this.seasonYear > promise.untilYear) {
        this.recordDriverMemory(promise.driver, 'promise-kept', `Raced alongside ${promise.idol}, as promised.`, 'positive');
        continue;
      }
      if (this.seasonYear < promise.startYear) { keep.push(promise); continue; }
      if (!mine.includes(promise.driver)) continue;
      if (mine.includes(promise.idol)) { keep.push(promise); continue; }
      const agent = this.driverAgentProfile(promise.driver);
      agent.brokenPromises += 1;
      const relation = this.driverRelation(promise.driver);
      relation.loyalty = Math.max(0, relation.loyalty - 10);
      this.driverMorale[promise.driver] = Math.max(0, this.driverMoraleValue(promise.driver) - 10);
      this.recordDriverMemory(promise.driver, 'promise-broken', `You promised he would race alongside ${promise.idol}, but ${promise.idol} left.`, 'negative');
      this.addCareerMail('management', 'Driver management', `${promise.driver}: a promise broken`, `${promise.driver} signed because you promised he would race alongside ${promise.idol} until ${promise.untilYear}. ${promise.idol} has left the team. Loyalty and morale have dropped, and his agent will remember it.`);
    }
    this.agentTalks.promises = keep;
  }

  // ---- Sending offers --------------------------------------------------------------------------------------

  nextTalkId(this: AppComponent): string {
    this.agentTalks.sequence += 1;
    return `talk-${this.seasonYear}-${this.agentTalks.sequence}`;
  }

  /** Sends the offer in the market panel. The agent answers by mail in a few days. */
  sendMarketOffer(this: AppComponent): void {
    const target = this.marketNegotiationDriver;
    if (!target || !this.marketNegotiationStep || !['offer', 'rejected'].includes(this.marketNegotiationStep)) return;
    const taken = this.isPreContractTarget(target) ? this.seatSignedForNextSeason(this.marketNegotiationSeat, target.name) : '';
    const blocked = this.agentTalkBlock(target.name) || this.marketLicenceBlock(target) || (taken ? `${taken} has already signed for seat ${this.marketNegotiationSeat + 1} next season. Choose the other seat.` : '');
    if (blocked) { this.showTalkToast(blocked); return; }
    const meetingCost = this.meetingCost(this.talkMeeting);
    if (this.careerBudget < meetingCost) { this.showTalkToast(`${this.meetingLabel(this.talkMeeting)} costs ${this.shortMoney(meetingCost)}; the budget is too low.`); return; }
    if (meetingCost) this.recordFinance(`Meeting with ${target.name}`, meetingCost, 'expense');
    this.prepareMarketCompetition(target);
    this.ensureMarketNegotiationTalk(target);
    const agent = this.driverAgentProfile(target.name);
    const seed = this.hash(`${this.careerSaveId}|${target.name}|${this.careerCalendarDateIso}|reply`);
    const star = target.rating >= 85;
    const generous = this.marketNegotiationOfferAnnual >= this.marketAgentAsk(target);
    let days = talks.replyDelayDays({ kind: 'market', generous, hardBargain: agent.style === 'hard-bargain', star, seed });
    const rumour = this.marketRumour(target);
    let waitingFor: string | undefined;
    const limit = talks.answerByDays(this.talkAnswerBy);
    if (limit !== null) days = Math.min(days, limit);
    else if (rumour?.real && !generous) { waitingFor = rumour.team; days = Math.max(days, talks.rivalWaitDays(seed >> 3)); }
    const talk: PendingTalk = {
      id: this.nextTalkId(), kind: 'market', target: target.name, team: target.currentTeam,
      sentIso: this.careerCalendarDateIso, replyIso: talks.addDays(this.careerCalendarDateIso, days), status: 'waiting',
      snapshot: this.captureTalkState(), answerBy: this.talkAnswerBy, rumour, waitingFor,
    };
    this.agentTalks.pending = [...this.agentTalks.pending, talk];
    this.revealDriverWish(target.name);
    this.maybeLeakTalks(target, this.marketNegotiationSeat, this.talkAnswerBy, this.meetingLeakShift(this.talkMeeting));
    agent.lastContactYear = this.seasonYear;
    agent.lastContactRound = this.nextRound;
    this.talkAnswerBy = 'none';
    this.talkTeammatePromise = false;
    this.resetTalkTerms();
    this.cancelMarketNegotiation();
    this.showTalkToast(`Offer sent. ${target.name}'s agent will come back to you ${this.agentTalkWhen(talk)}.${rumour ? ` ${this.agentRumourLine(talk)}` : ''}`);
    this.save();
  }

  /** Talk of interest from a bigger team: real when a rival bid exists, sometimes made up by a hard-bargain agent. */
  marketRumour(this: AppComponent, target: CareerMarketDriver): talks.TalkRumour | undefined {
    const ours = this.rivalPaddockCards.find(team => team.name === this.selectedCareerConstructorName)?.rating ?? this.teamReputation;
    const bid = this.marketNegotiationCompetingOffers.filter(offer => offer.source === 'rival-bid' && offer.teamRating > ours).sort((a, b) => b.teamRating - a.teamRating)[0];
    if (bid) return { team: bid.team, real: true };
    if (this.driverAgentProfile(target.name).style !== 'hard-bargain' || this.hash(`${this.careerSaveId}|${target.name}|${this.seasonYear}|bluff`) % 2) return undefined;
    const bigger = this.rivalPaddockCards.filter(team => team.name !== target.currentTeam && team.name !== this.selectedCareerConstructorName && team.rating > ours).sort((a, b) => b.rating - a.rating)[0];
    return bigger ? { team: bigger.name, real: false } : undefined;
  }

  revealDriverWish(this: AppComponent, name: string): void {
    if (!this.agentTalks.revealedWishes.includes(name)) this.agentTalks.revealedWishes = [...this.agentTalks.revealedWishes, name].slice(-200);
  }

  /** Sends the offer in the contract modal for a driver renewal or a staff contract. Sponsors still answer at once. */
  sendContractOffer(this: AppComponent): void {
    const flow = this.negotiationFlow, talk = this.contractTalk;
    if (!flow || !talk || flow.phase !== 'opening') return;
    if (flow.kind !== 'driver-contract' && flow.kind !== 'staff-contract') { this.submitContractOffer(); return; }
    const cost = this.contractTalkSigningCost(flow, talk.offerSalary);
    if (this.careerBudget < cost) { this.showTalkToast(`Signing at this salary needs €${cost.toLocaleString('en-GB')} upfront; the budget is too low.`); return; }
    const blocked = this.agentTalkBlock(flow.target);
    if (blocked) { this.showTalkToast(blocked); return; }
    if (flow.kind === 'driver-contract') this.marketNegotiationYears = talk.offerYears;
    const kind: TalkKind = flow.kind === 'staff-contract' ? 'staff' : 'renewal';
    const agent = kind === 'renewal' ? this.driverAgentProfile(flow.target) : null;
    const driver = this.fantasyDriverAssets.find(asset => (asset.displayName || asset.name) === flow.target);
    const days = talks.replyDelayDays({
      kind, generous: talk.offerSalary >= this.contractAskFor(talk.offerYears), hardBargain: agent?.style === 'hard-bargain',
      star: (driver?.rating ?? 0) >= 85, seed: this.hash(`${this.careerSaveId}|${flow.target}|${this.careerCalendarDateIso}|reply`),
    });
    const pending: PendingTalk = {
      id: this.nextTalkId(), kind, target: flow.target, sentIso: this.careerCalendarDateIso,
      replyIso: talks.addDays(this.careerCalendarDateIso, days), status: 'waiting', snapshot: this.captureTalkState(), answerBy: 'none',
    };
    this.agentTalks.pending = [...this.agentTalks.pending, pending];
    this.closeNegotiation();
    this.showTalkToast(`Offer sent to ${flow.target}. Expect an answer ${this.agentTalkWhen(pending)}.`);
    this.save();
  }

  showTalkToast(this: AppComponent, message: string): void {
    this.toast = message;
    setTimeout(() => { if (this.toast === message) this.toast = ''; }, 4500);
  }

  // ---- While you wait --------------------------------------------------------------------------------------

  /** Asks for an answer tomorrow. The agent gives way less, and remembers the pressure. */
  pushAgentTalk(this: AppComponent, id: string): void {
    const talk = this.agentTalks.pending.find(item => item.id === id);
    if (!talk || talk.status !== 'waiting' || talk.pushed) return;
    talk.pushed = true;
    talk.waitingFor = undefined;
    const tomorrow = talks.addDays(this.careerCalendarDateIso, 1);
    if (talk.replyIso > tomorrow) talk.replyIso = tomorrow;
    if (talk.kind !== 'staff') {
      const agent = this.driverAgentProfile(talk.target);
      agent.demandMultiplier = Math.min(1.5, agent.demandMultiplier + 0.01);
      agent.lastOutcome = 'Your team pushed for a quick answer.';
    }
    this.showTalkToast(`You pushed for an answer. ${talk.target} will reply tomorrow.`);
    this.save();
  }

  withdrawAgentTalk(this: AppComponent, id: string): void {
    const talk = this.agentTalks.pending.find(item => item.id === id);
    if (!talk) return;
    this.agentTalks.pending = this.agentTalks.pending.filter(item => item.id !== id);
    this.resolveTalkMail(talk, 'You withdrew the offer.');
    if (talk.kind !== 'staff') this.driverAgentProfile(talk.target).lastOutcome = 'Your team withdrew its offer.';
    this.showTalkToast(`Offer to ${talk.target} withdrawn.`);
    this.save();
  }

  // ---- The day of the answer -------------------------------------------------------------------------------

  /** Runs each calendar day: answers that are due arrive, open offers that were not taken lapse. */
  processAgentReplies(this: AppComponent): void {
    this.checkTeammatePromises();
    this.checkRivalOffersForYourDrivers();
    const today = this.careerCalendarDateIso;
    for (const talk of [...this.agentTalks.pending]) {
      if (talk.replyIso > today) continue;
      if (talk.kind === 'match') this.driverLeavesForRival(talk);
      else if (talk.status === 'waiting') this.agentAnswers(talk);
      else if (talk.status === 'waiting-week') this.agentAfterWaitWeek(talk);
      else this.agentOfferLapses(talk);
    }
  }

  // ---- Leaks and rival offers for your own drivers ---------------------------------------------------------

  /** Talks with a replacement can leak. The driver whose seat it is hears about it, and it hurts. */
  maybeLeakTalks(this: AppComponent, target: CareerMarketDriver, seat: number, answerBy: AnswerBy, placeShift = 0): void {
    const agent = this.driverAgentProfile(target.name);
    const chance = Math.max(2, Math.min(75, talks.leakChance({ leakRisk: agent.publicLeakRisk, answerBy }) + placeShift));
    if (this.hash(`${this.careerSaveId}|${target.name}|${this.careerCalendarDateIso}|leak`) % 100 >= chance) return;
    const seatDriver = this.fantasyDriverAssets[seat];
    const name = seatDriver ? seatDriver.displayName || seatDriver.name : '';
    const leaving = !!seatDriver && (this.departureAccepted(seatDriver) || this.driverReleased(seatDriver));
    if (name && name !== target.name) {
      const relation = this.driverRelation(name);
      relation.loyalty = Math.max(0, relation.loyalty - (leaving ? 1 : 4));
      this.driverMorale[name] = Math.max(0, this.driverMoraleValue(name) - (leaving ? 2 : 6));
    }
    const story = `Reports say ${this.selectedCareerConstructorName} are in talks with ${target.name}${name && name !== target.name ? ` about ${name}'s seat` : ''}.`;
    this.driverAgentNews = [story, ...this.driverAgentNews].slice(0, 12);
    this.careerCalendarNews.unshift({ date: this.careerCalendarDateIso, title: `Talks with ${target.name} leak`, detail: story, kind: 'market' });
    this.addCareerMail('management', 'Paddock press office', `Talks with ${target.name} leak to the press`, `${story} ${name && name !== target.name ? (leaving ? `${name} is leaving anyway, but did not enjoy reading it.` : `${name} read it in the papers. His morale and trust in the team have taken a hit.`) : 'The paddock is talking about it.'}`);
  }

  /**
   * A rival offers one of your drivers a contract for next season while his own runs out. His agent asks whether
   * you will match it within a week. Checked once per race weekend, at most once per driver each season.
   */
  checkRivalOffersForYourDrivers(this: AppComponent): void {
    if (!this.canManageTeamOrders || this.racesLeftThisSeason() < 2) return;
    for (const asset of this.driversLeavingAfterSeason()) {
      const name = asset.displayName || asset.name;
      const eventKey = `rival-match-${this.seasonYear}-${name}`;
      if (this.departureAccepted(asset) || this.driverReleased(asset) || this.pendingTalkFor(name) || this.storyTalkBlock(name) || this.agentTalks.matchedKeys.includes(eventKey)) continue;
      const chance = talks.rivalMatchChance({ rating: asset.rating, loyalty: this.driverRelation(name).loyalty });
      if (this.hash(`${this.careerSaveId}|${eventKey}|round-${this.nextRound}`) % 100 >= chance) continue;
      const ours = this.rivalPaddockCards.find(team => team.name === this.selectedCareerConstructorName)?.rating ?? this.teamReputation;
      const rivals = this.rivalPaddockCards.filter(team => team.name !== this.selectedCareerConstructorName && team.rating >= ours - 6).sort((a, b) => b.rating - a.rating);
      if (!rivals.length) continue;
      const rival = rivals[this.hash(`${eventKey}|team`) % Math.min(3, rivals.length)].name;
      this.offerToMatch(asset, rival, eventKey);
      return;
    }
  }

  offerToMatch(this: AppComponent, asset: AppComponent['fantasyDriverAssets'][number], rival: string, eventKey: string): void {
    const name = asset.displayName || asset.name;
    const contract = this.contractState(asset);
    const salary = Math.round(contract.annualSalary * (1.15 + (this.hash(`${eventKey}|salary`) % 21) / 100) / 100_000) * 100_000;
    const years = 2 + (this.hash(`${eventKey}|years`) % 2);
    // The renewal at the rival's terms, ready to sign if you match.
    const snapshot = this.withSavedTalk({}, () => {
      const bonus = contract.annualSalary ? Math.round((contract.annualPerformanceBonus ?? 0) / contract.annualSalary * 100) : 10;
      this.marketNegotiationRole = contract.role ?? 'equal';
      this.marketNegotiationBonusPct = [0, 5, 10, 20].reduce((best, value) => (Math.abs(value - bonus) < Math.abs(best - bonus) ? value : best), 10);
      this.marketNegotiationTarget = contract.performanceTarget ?? 'podium';
      this.marketNegotiationExitClause = 'none';
      this.marketNegotiationDevelopmentPromise = 'none';
      this.marketNegotiationRaceStartGuarantee = 'none';
      this.marketNegotiationUpgradePriority = 'shared';
      this.marketNegotiationNumberOnePath = 'none';
      this.marketNegotiationYears = years;
      this.negotiationFlow = { kind: 'driver-contract', phase: 'response', target: name };
      this.contractTalk = { demand: salary, floor: 1, preferredYears: years, maxYears: 5, concession: 0, patience: 3, finalWarning: false, offerSalary: salary, offerYears: years, offers: 1, tone: 'accepted', agreed: { salary, years } };
    });
    const talk: PendingTalk = {
      id: this.nextTalkId(), kind: 'match', target: name, team: rival, sentIso: this.careerCalendarDateIso,
      replyIso: talks.addDays(this.careerCalendarDateIso, 7), status: 'ready', snapshot, answerBy: 'week',
    };
    this.agentTalks.pending = [...this.agentTalks.pending, talk];
    this.agentTalks.matchedKeys = [...this.agentTalks.matchedKeys, eventKey].slice(-40);
    const agent = this.driverAgentProfile(name);
    if (!agent.competingTeams.includes(rival)) agent.competingTeams = [...agent.competingTeams, rival].slice(-5);
    this.talkMail(talk, `${name}: ${rival} offer a contract`, `${rival} have offered ${name} ${this.formatContractSalary(salary)} a year for ${years} years from next season. His contract with you runs out this season. His agent asks whether you will match it by ${this.agentTalkDateLabel(talk.replyIso)}. If you do not, he signs with ${rival}. ${this.storyPromiseNote(name)}`.trim());
  }

  /** You did not match: he signs for the rival and leaves at the end of the season. */
  driverLeavesForRival(this: AppComponent, talk: PendingTalk): void {
    this.dropTalk(talk);
    const asset = this.fantasyDriverAssets.find(item => (item.displayName || item.name) === talk.target);
    const team = talk.team ?? 'a rival team';
    this.resolveTalkMail(talk, `You did not match. ${talk.target} signs with ${team}.`);
    if (!asset) return;
    this.contractState(asset).departureAcceptedYear = this.seasonYear;
    this.agentTalks.rivalDeals = [...this.agentTalks.rivalDeals.filter(deal => deal.driver !== talk.target), { driver: talk.target, team, year: this.seasonYear + 1 }];
    this.recordAgentOutcome(talk.target, `Signed with ${team} for next season after ${this.selectedCareerConstructorName} did not match.`, 'rival-interest');
    const story = `${talk.target} will join ${team} next season. ${this.selectedCareerConstructorName} did not match their offer.`;
    this.driverMarketNews = [story, ...this.driverMarketNews].slice(0, 12);
    this.careerCalendarNews.unshift({ date: this.careerCalendarDateIso, title: `${talk.target} signs with ${team}`, detail: story, kind: 'market' });
    this.talkMail(null, `${talk.target} signs with ${team}`, `${story} He races for you until the end of this season.`);
  }

  dropTalk(this: AppComponent, talk: PendingTalk): void {
    this.agentTalks.pending = this.agentTalks.pending.filter(item => item.id !== talk.id);
  }

  /** Sends the answer mail and links it to the talk. */
  talkMail(this: AppComponent, talk: PendingTalk | null, subject: string, body: string): void {
    const sender = talk?.kind === 'staff' ? 'Head of staff' : 'Driver management';
    this.addCareerMail('management', sender, subject, body);
    const mail = this.careerMail[0];
    if (talk && mail?.subject === subject) {
      mail.action = { kind: 'agent-reply', targetId: talk.id, label: 'Answer' };
      talk.mailId = mail.id;
    }
    this.agentReplyMailId = mail?.id ?? '';
    this.agentReplyArrived = true;
  }

  resolveTalkMail(this: AppComponent, talk: PendingTalk, result: string): void {
    const mail = this.careerMail.find(item => item.id === talk.mailId);
    if (mail?.action && !mail.action.resolved) { mail.action.resolved = true; mail.action.result = result; }
  }

  agentAnswers(this: AppComponent, talk: PendingTalk): void {
    if (talk.kind === 'market') this.marketAgentAnswers(talk);
    else this.contractAgentAnswers(talk);
  }

  /** The market driver's answer, against the world as it is today. */
  marketAgentAnswers(this: AppComponent, talk: PendingTalk): void {
    const target = this.careerDriverMarket.find(driver => driver.name === talk.target);
    if (!target || target.currentTeam !== talk.team || this.driverAlreadyOnMyTeam(target) || this.driverCareerProfile(target.name).retired) {
      this.dropTalk(talk);
      this.talkMail(null, `${talk.target}: no longer available`, `${talk.target} is no longer on the market${target && target.currentTeam !== talk.team ? `: he is now with ${target.currentTeam}` : ''}. Your offer has lapsed.`);
      return;
    }
    const offers = (talk.snapshot['marketNegotiationCompetingOffers'] as MarketCompetingOffer[] | undefined) ?? [];
    // He waited to see what the bigger team would do. If its package beats yours, he signs there.
    if (talk.waitingFor) {
      const bid = offers.find(offer => offer.team === talk.waitingFor);
      let rivalWins = false;
      this.withSavedTalk(talk.snapshot, () => { rivalWins = !!bid && this.marketCompetingOfferScore(bid) >= this.marketUserPackageScore() + 4; });
      if (bid && rivalWins) { this.driverSignsWithRival(talk, target, bid.team, bid.years); return; }
    }
    const snapshot = clone(talk.snapshot);
    // An answer-by date means he cannot wait for the rival: their bid has not come yet.
    if (talk.answerBy !== 'none') snapshot['marketNegotiationCompetingOffers'] = offers.filter(offer => offer.source !== 'rival-bid');
    let walked = false, step: string | null = null, message = '';
    const after = this.withSavedTalk(snapshot, () => {
      const agentTalk = this.ensureMarketNegotiationTalk(target);
      if (talk.pushed) agentTalk.patience = Math.max(1, agentTalk.patience - 1);
      const offered = this.marketNegotiationOfferAnnual;
      const premium = talks.rushPremium(talk.answerBy, target.rating >= 85);
      if (premium) this.marketNegotiationOfferAnnual = Math.round(offered / (1 + premium));
      this.submitMarketNegotiationOffer();
      walked = this.marketNegotiationStep === null;
      if (!walked) this.marketNegotiationOfferAnnual = offered;
      step = this.marketNegotiationStep;
      message = this.marketNegotiationMessage.replace(/ ?Confirm the full package or revise it\.?/, '').replace(/ ?Confirm the transfer[^.]*\./, '');
    });
    this.toast = '';
    if (walked) {
      this.dropTalk(talk);
      this.talkMail(null, `${talk.target}: talks ended`, `${talk.target}'s agent has ended the talks after repeated low offers. You can try again after the next race weekend.`);
      return;
    }
    talk.snapshot = after;
    talk.status = step === 'ready' ? 'ready' : 'counter';
    talk.replyIso = talks.addDays(this.careerCalendarDateIso, talks.OFFER_OPEN_DAYS);
    const wish = this.driverWishText(talk.target);
    const rumour = talk.rumour ? ` ${this.agentRumourLine(talk)}` : '';
    if (talk.status === 'ready') {
      this.talkMail(talk, `${talk.target} is ready to sign`, `${talk.target}'s agent says he is ready to sign for ${this.selectedCareerConstructorName}. ${message}${rumour} ${wish} Accept to sign him, decline, or ask him to wait a week. The offer stays open for a week.`.replace(/\s+/g, ' ').trim());
    } else {
      this.talkMail(talk, `${talk.target}: a counter-offer`, `${message}${rumour} ${wish} Accept the counter-offer, make a new offer, or decline. It stays open for a week.`.replace(/\s+/g, ' ').trim());
    }
  }

  /** A rival team agreed terms while you waited. His current team extends his contract; another team signs him for next season. */
  driverSignsWithRival(this: AppComponent, talk: PendingTalk, target: CareerMarketDriver, team: string, years: number): void {
    this.dropTalk(talk);
    this.resolveTalkMail(talk, `${target.name} signed with ${team}.`);
    if (team === target.currentTeam) {
      const extra = this.seasonRaceCount * Math.max(1, years);
      target.racesRemaining += extra;
      const contract = this.driverContracts[target.name];
      if (contract) { contract.racesRemaining += extra; contract.contractEndYear = (contract.contractEndYear ?? this.seasonYear) + Math.max(1, years); }
    } else {
      this.agentTalks.rivalDeals = [...this.agentTalks.rivalDeals.filter(deal => deal.driver !== target.name), { driver: target.name, team, year: this.seasonYear + 1 }];
    }
    const story = team === target.currentTeam ? `${target.name} has signed a new contract with ${team}.` : `${target.name} has agreed to join ${team} next season.`;
    this.driverMarketNews = [`${story} ${this.selectedCareerConstructorName} were also in talks.`, ...this.driverMarketNews].slice(0, 12);
    this.recordAgentOutcome(target.name, `Chose ${team} while ${this.selectedCareerConstructorName} waited for an answer.`, 'rival-interest');
    this.talkMail(null, `${target.name} chose ${team}`, `${story} While you waited for an answer, ${team} made their move and he took it.`);
  }

  /** Puts a rival's deal into effect for the new season: the driver takes the place of their weakest driver. */
  applyRivalDriverDeals(this: AppComponent, year: number): void {
    const due = this.agentTalks.rivalDeals.filter(deal => deal.year === year);
    this.agentTalks.rivalDeals = this.agentTalks.rivalDeals.filter(deal => deal.year > year);
    for (const deal of due) {
      const team = this.constructors.find(item => item.name === deal.team);
      const incoming = this.careerDriverMarket.find(driver => driver.name === deal.driver);
      if (!team || !incoming || team.name === this.selectedCareerConstructorName || this.driverAlreadyOnMyTeam(incoming) || this.driverCareerProfile(incoming.name).retired || team.drivers.some(driver => driver.name === incoming.name)) continue;
      const seat = team.drivers.reduce((low, driver, index) => (driver.rating < team.drivers[low].rating ? index : low), 0);
      const outgoing = team.drivers[seat];
      const oldTeam = this.constructors.find(item => item.name === incoming.currentTeam && item.name !== this.selectedCareerConstructorName);
      const drivers = [...team.drivers];
      drivers[seat] = { name: incoming.name, rating: incoming.rating, team: team.name };
      team.drivers = drivers as typeof team.drivers;
      const outgoingMarket = this.careerDriverMarket.find(driver => driver.name === outgoing.name);
      if (outgoingMarket) { outgoingMarket.currentTeam = 'Free Agent'; outgoingMarket.racesRemaining = 0; }
      let swapped = false;
      if (oldTeam) {
        // His old team signs the best free driver: the driver he replaced does not get his seat as a free promotion.
        this.fillVacatedSeat(oldTeam, incoming.name, year, outgoing.name);
        if (oldTeam.drivers.some(driver => driver.name === incoming.name)) {
          // Nobody free: then the two drivers swap, so every team keeps two drivers.
          oldTeam.drivers = oldTeam.drivers.map(driver => driver.name === incoming.name ? { name: outgoing.name, rating: outgoing.rating, team: oldTeam.name } : driver) as typeof oldTeam.drivers;
          if (outgoingMarket) { outgoingMarket.currentTeam = oldTeam.name; outgoingMarket.racesRemaining = this.seasonRaceCount; }
          swapped = true;
        }
      }
      const years = this.rivalContractYears(team, incoming.name, `deal-${year}`);
      incoming.currentTeam = team.name;
      incoming.racesRemaining = this.seasonRaceCount * years;
      this.driverContracts[incoming.name] = { driverName: incoming.name, annualSalary: incoming.annualSalary, racesRemaining: this.seasonRaceCount * years, originalTermRaces: this.seasonRaceCount * years, renewals: 0, termYears: years, contractEndYear: year + years - 1 };
      this.driverMarketNews = [`${incoming.name} joins ${team.name} for ${year}, as agreed last season. ${outgoing.name} ${swapped && oldTeam ? `moves to ${oldTeam.name}` : 'leaves the team'}.`, ...this.driverMarketNews].slice(0, 12);
    }
  }

  /** The answer on a driver renewal or a staff contract. */
  contractAgentAnswers(this: AppComponent, talk: PendingTalk): void {
    const flow = talk.snapshot['negotiationFlow'] as AppComponent['negotiationFlow'];
    if (!flow || !this.contractTalkStillPossible(talk)) {
      this.dropTalk(talk);
      this.talkMail(null, `${talk.target}: offer lapsed`, `${talk.target} is no longer available, so your offer has lapsed.`);
      return;
    }
    // A good staff member on the market can be taken by a rival while you wait.
    if (talk.kind === 'staff' && flow.staffHireId) {
      const candidate = this.staffOffers.find(offer => offer.id === flow.staffHireId);
      const rival = this.rivalPaddockCards.filter(team => team.name !== this.selectedCareerConstructorName)[this.hash(`${talk.id}|staff-rival`) % Math.max(1, this.rivalPaddockCards.length - 1)];
      if (candidate && rival && candidate.rating >= 80 && this.hash(`${this.careerSaveId}|${talk.id}|staff-snipe`) % 100 < (talk.pushed ? 10 : 20)) {
        this.staffOffers = this.staffOffers.filter(offer => offer.id !== candidate.id);
        this.dropTalk(talk);
        this.staffNews = [`${candidate.name} joined ${rival.name} while ${this.selectedCareerConstructorName} waited for an answer.`, ...this.staffNews].slice(0, 10);
        this.talkMail(null, `${candidate.name} joined ${rival.name}`, `While you waited for an answer, ${rival.name} offered ${candidate.name} a job and ${candidate.name} took it.`);
        return;
      }
    }
    let tone = '', reply = '';
    const after = this.withSavedTalk(talk.snapshot, () => {
      if (talk.pushed && this.contractTalk) this.contractTalk.patience = Math.max(1, this.contractTalk.patience - 1);
      this.submitContractOffer();
      tone = this.contractTalk?.tone ?? '';
      if (this.negotiationFlow) reply = this.contractReplyLine(this.negotiationFlow);
    });
    if (tone === 'walked-away' || !tone) {
      this.dropTalk(talk);
      if (talk.kind === 'staff') this.talkMail(null, `${talk.target}: talks ended`, `${reply || `${talk.target} ended the talks.`} You can talk again after the next race weekend.`);
      return;
    }
    talk.snapshot = after;
    talk.status = tone === 'accepted' ? 'ready' : 'counter';
    talk.replyIso = talks.addDays(this.careerCalendarDateIso, talks.OFFER_OPEN_DAYS);
    const who = talk.kind === 'staff' ? talk.target : `${talk.target}'s agent`;
    if (talk.status === 'ready') this.talkMail(talk, `${talk.target} is ready to sign`, `${who} answered: ${reply} Accept to sign, decline, or ask for a week to think. The offer stays open for a week.`);
    else this.talkMail(talk, `${talk.target}: a counter-offer`, `${who} answered: ${reply} Accept the counter-offer, make a new offer, or decline. It stays open for a week.`);
  }

  contractTalkStillPossible(this: AppComponent, talk: PendingTalk): boolean {
    const flow = talk.snapshot['negotiationFlow'] as AppComponent['negotiationFlow'];
    if (!flow) return false;
    if (talk.kind === 'renewal') return this.fantasyDriverAssets.some(asset => (asset.displayName || asset.name) === talk.target);
    if (flow.staffHireId) return this.staffOffers.some(offer => offer.id === flow.staffHireId);
    return !!flow.staffRole && this.staffRoster[flow.staffRole]?.name === talk.target;
  }

  /** After the week you asked for: a rival may have signed him; otherwise the offer is back in your inbox. */
  agentAfterWaitWeek(this: AppComponent, talk: PendingTalk): void {
    if (talk.kind === 'market') {
      const target = this.careerDriverMarket.find(driver => driver.name === talk.target);
      const offers = (talk.snapshot['marketNegotiationCompetingOffers'] as MarketCompetingOffer[] | undefined) ?? [];
      const bid = offers.find(offer => offer.source === 'rival-bid');
      const chance = talks.waitWeekRivalChance({ rivalBid: !!bid, realRumour: !!talk.rumour?.real, star: (target?.rating ?? 0) >= 85 });
      if (target && (bid || talk.rumour?.real) && this.hash(`${this.careerSaveId}|${talk.id}|wait-week`) % 100 < chance) {
        this.driverSignsWithRival(talk, target, bid?.team ?? talk.rumour!.team, bid?.years ?? 2);
        return;
      }
      if (!target || target.currentTeam !== talk.team) { this.dropTalk(talk); this.talkMail(null, `${talk.target}: no longer available`, `${talk.target} did not wait any longer. Your offer has lapsed.`); return; }
    } else if (!this.contractTalkStillPossible(talk)) {
      this.dropTalk(talk);
      this.talkMail(null, `${talk.target}: offer lapsed`, `${talk.target} is no longer available, so the offer has lapsed.`);
      return;
    }
    talk.status = 'ready';
    talk.replyIso = talks.addDays(this.careerCalendarDateIso, 3);
    this.talkMail(talk, `${talk.target} wants your answer`, `${talk.target} waited a week, as you asked. He wants your answer now: accept or decline. The offer lapses in 3 days.`);
  }

  agentOfferLapses(this: AppComponent, talk: PendingTalk): void {
    this.dropTalk(talk);
    this.resolveTalkMail(talk, 'No answer was given, so the offer lapsed.');
    if (talk.kind !== 'staff') this.driverAgentProfile(talk.target).lastOutcome = `${this.selectedCareerConstructorName} let the offer lapse.`;
    this.talkMail(null, `${talk.target}: the offer lapsed`, `You did not answer ${talk.target} in time, so the offer has lapsed.`);
  }

  // ---- Your answer, from the mail --------------------------------------------------------------------------

  talkForMail(this: AppComponent, mailId: string): PendingTalk | undefined {
    const mail = this.careerMail.find(item => item.id === mailId);
    return mail?.action?.kind === 'agent-reply' ? this.agentTalks.pending.find(talk => talk.id === mail.action!.targetId) : undefined;
  }

  /** Terms in the answer, for the buttons: "€4.5m a year for 3 years". */
  agentReplyTerms(this: AppComponent, talk: PendingTalk): string {
    const s = talk.snapshot;
    if (talk.kind === 'market') {
      const counter = talk.status === 'counter';
      const salary = Number(counter ? s['marketNegotiationCounterAnnual'] : s['marketNegotiationOfferAnnual']) || 0;
      const years = Number(counter ? (s['marketNegotiationTalk'] as { counterYears?: number } | null)?.counterYears || s['marketNegotiationYears'] : s['marketNegotiationYears']) || 1;
      return `${this.formatContractSalary(salary)} a year for ${years} year${years === 1 ? '' : 's'}`;
    }
    const contract = s['contractTalk'] as AppComponent['contractTalk'];
    const terms = talk.status === 'counter' ? contract?.counter : contract?.agreed;
    return terms ? `${this.formatContractSalary(terms.salary)} a year for ${terms.years} year${terms.years === 1 ? '' : 's'}` : '';
  }

  /** Signs: the agreed offer, or their counter-offer. */
  acceptAgentReply(this: AppComponent, mailId: string): void {
    const talk = this.talkForMail(mailId);
    if (!talk || (talk.status !== 'ready' && talk.status !== 'counter')) return;
    let outcome: 'signed' | 'rejected' | 'blocked' = 'blocked', message = '';
    const counter = talk.status === 'counter';
    let signed = { annual: 0, years: 0 };
    this.withSavedTalk(talk.snapshot, () => {
      if (talk.kind === 'market') {
        if (counter) this.acceptMarketCounteroffer();
        const years = this.marketNegotiationYears;
        signed = { annual: this.marketNegotiationOfferAnnual, years };
        const target = this.marketNegotiationDriver;
        const preContract = !!target && this.isPreContractTarget(target);
        this.completeMarketNegotiation();
        if (!this.marketNegotiationDriverId) {
          outcome = 'signed';
          if (this.talkTeammatePromise && this.canPromiseIdolTeammate(talk.target)) {
            const startYear = this.seasonYear + (preContract ? 1 : 0);
            this.agentTalks.promises = [...this.agentTalks.promises.filter(item => item.driver !== talk.target), { driver: talk.target, idol: this.idolName(talk.target), startYear, untilYear: startYear + years - 1 }];
          }
        } else if (this.marketNegotiationStep === 'rejected') { outcome = 'rejected'; message = this.marketNegotiationMessage; }
      } else {
        if (counter) this.acceptContractCounter(); else this.signContractTalk();
        if (!this.negotiationFlow) outcome = 'signed';
      }
    });
    if (outcome === 'blocked') { this.showTalkToast(this.toast || 'This deal cannot be completed right now: check the budget and the free seat.'); return; }
    if (talk.kind === 'market' && outcome === 'signed') this.afterMarketSigning(talk, signed);
    if (talk.kind === 'match') {
      const relation = this.driverRelation(talk.target);
      relation.loyalty = Math.min(100, relation.loyalty + 6);
      this.driverMarketNews = [`${talk.target} stays with ${this.selectedCareerConstructorName}: the team matched ${talk.team}'s offer.`, ...this.driverMarketNews].slice(0, 12);
    }
    this.dropTalk(talk);
    this.resolveTalkMail(talk, outcome === 'signed' ? `Signed: ${this.agentReplyTerms(talk)}.` : message);
    this.save();
  }

  declineAgentReply(this: AppComponent, mailId: string): void {
    const talk = this.talkForMail(mailId);
    if (!talk) return;
    if (talk.kind === 'match') { this.driverLeavesForRival(talk); this.save(); return; }
    this.dropTalk(talk);
    this.resolveTalkMail(talk, 'You declined.');
    if (talk.kind !== 'staff') this.driverAgentProfile(talk.target).lastOutcome = `${this.selectedCareerConstructorName} declined the deal.`;
    this.save();
  }

  /** Asks him to wait a week. It costs patience, and a rival can strike in that week. Only once. */
  askAgentToWait(this: AppComponent, mailId: string): void {
    const talk = this.talkForMail(mailId);
    if (!talk || talk.status !== 'ready' || talk.waitedWeek) return;
    talk.waitedWeek = true;
    talk.status = 'waiting-week';
    talk.replyIso = talks.addDays(this.careerCalendarDateIso, 7);
    const agentTalk = talk.snapshot['marketNegotiationTalk'] as { patience: number } | null | undefined;
    if (agentTalk) agentTalk.patience = Math.max(1, agentTalk.patience - 1);
    const contract = talk.snapshot['contractTalk'] as { patience: number } | null | undefined;
    if (contract) contract.patience = Math.max(1, contract.patience - 1);
    if (talk.kind !== 'staff') this.driverAgentProfile(talk.target).lastOutcome = `${this.selectedCareerConstructorName} asked for a week to decide.`;
    this.resolveTalkMail(talk, 'You asked for a week to decide. He is not happy about it, and other teams may move in.');
    this.save();
  }

  /** Back to the table with their counter-offer: opens the talk again with the figures from the answer. */
  reviseAgentReply(this: AppComponent, mailId: string): void {
    const talk = this.talkForMail(mailId);
    if (!talk || talk.status !== 'counter') return;
    this.dropTalk(talk);
    this.resolveTalkMail(talk, 'You went back to the table with a new offer.');
    this.applyTalkState(talk.snapshot);
    if (talk.kind === 'market') {
      this.reviseMarketOffer();
      this.navigateDock('team', 'market');
      this.activeTab = 'market';
      setTimeout(() => document.querySelector('.market-negotiation-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    } else this.reviseContractOffer();
    this.save();
  }

  setTalkAnswerBy(this: AppComponent, value: AnswerBy): void {
    this.talkAnswerBy = value;
  }
}
