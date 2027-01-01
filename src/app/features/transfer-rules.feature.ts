import { Component } from '@angular/core';
import * as rules from '../domain/transfer-rules';
import type { AnnounceWhen, ContractOption, MeetingPlace, Rumour, SignedClauses, StaffArrival, TransferChoice } from '../domain/transfer-rules';
import { addDays, daysBetween } from '../domain/agent-talks';
import type { PendingTalk } from '../domain/agent-talks';
import { prospectLicencePoints, SUPER_LICENCE_MIN_AGE, SUPER_LICENCE_MIN_POINTS } from '../domain/super-licence';
import type { AppComponent } from '../app.component';
import type { CareerMarketDriver, FantasyAsset, RivalStaffTarget } from '../app.models';

/** One seat on next season's grid, for the board. */
export type GridSeat = { driver: string; status: 'signed' | 'option' | 'open' | 'incoming' | 'leaving'; note: string };
export type GridRow = { team: string; own: boolean; seats: GridSeat[] };

/**
 * The rules around driver and staff moves (GPD-23), modelled on real Formula 1: gardening leave for staff from a
 * rival, contract options, performance clauses and buyout prices, the super licence, the Contract Recognition Board,
 * the rookie Friday practice rule, agents' commission and personal sponsors. Around it, the paddock: journalists
 * who are more or less reliable, the choice of when to announce a signing, where you meet a driver, press
 * conference questions, and a board with next season's grid.
 */
@Component({ template: '' })
export class TransferRulesFeature {
  // ---- Daily ---------------------------------------------------------------------------------------------------

  /** Runs each calendar day after the agents' answers. Round-based events run once per round. */
  processTransferRules(this: AppComponent): void {
    const state = this.transferRules;
    // A save from before the rookie rule, part-way through a season, is not fined for races already run.
    if (state.rookieOutings.year === 0 && this.completedRaces.length > 0) state.rookieOutings = { year: this.seasonYear, seats: [rules.ROOKIE_SESSIONS_PER_CAR, rules.ROOKIE_SESSIONS_PER_CAR] };
    else if (state.rookieOutings.year !== this.seasonYear) state.rookieOutings = { year: this.seasonYear, seats: [0, 0] };
    this.startArrivedStaff();
    this.expireTransferChoices();
    this.createAnnouncementChoices();
    this.announceDueSignings();
    if (!this.careerStarted || this.seasonComplete) return;
    const round = this.nextRound;
    this.onceTransferEvent(`rumour-${this.seasonYear}-${round}`, () => this.writePaddockRumour());
    if (this.completedRaces.length >= Math.floor(this.seasonRaceCount * 0.35)) this.onceTransferEvent(`rival-move-${this.seasonYear}-${round}`, () => this.maybePlanRivalMove());
    this.onceTransferEvent(`rival-announce-${this.seasonYear}-${round}`, () => this.announceRivalMoves());
    if (this.completedRaces.length >= Math.floor(this.seasonRaceCount / 2)) this.onceTransferEvent(`silly-${this.seasonYear}-${Math.floor(daysBetween(`${this.seasonYear}-01-01`, this.careerCalendarDateIso) / 7)}`, () => this.writeSillySeasonMail());
    if (this.racesLeftThisSeason() <= 2) this.onceTransferEvent(`bonus-warning-${this.seasonYear}`, () => this.warnUnpaidSigningBonuses());
    if (!this.canManageTeamOrders) return;
    this.onceTransferEvent(`announce-leak-${this.seasonYear}-${round}`, () => this.maybeLeakAnnouncement());
    this.onceTransferEvent(`press-${this.seasonYear}-${round}`, () => this.maybePressQuestion());
    this.onceTransferEvent(`buyout-${this.seasonYear}-${round}`, () => this.maybeRivalBuyout());
    if (this.completedRaces.length >= 4) this.onceTransferEvent(`crb-${this.seasonYear}-${round}`, () => this.maybeJuniorDispute());
    if (this.completedRaces.length >= Math.floor(this.seasonRaceCount / 2)) this.onceTransferEvent(`performance-${this.seasonYear}`, () => this.reviewPerformanceClauses());
    if (this.racesLeftThisSeason() <= 3) this.onceTransferEvent(`options-${this.seasonYear}`, () => this.resolveContractOptions());
    const missing = rules.rookieSessionsMissing(state.rookieOutings.seats);
    if (missing && this.racesLeftThisSeason() <= Math.max(2, Math.ceil(missing / 2) + 1)) this.onceTransferEvent(`rookie-reminder-${this.seasonYear}`, () => this.addCareerMail('management', 'Sporting director', 'Rookie Friday practice still owed', `The rules ask each car to give its seat to a rookie in ${rules.ROOKIE_SESSIONS_PER_CAR} Friday practice sessions a season. You still owe ${missing}. Run a reserve in practice before qualifying, hire a rookie from the feeder series for ${this.shortMoney(rules.ROOKIE_HIRE_FEE)} a session on the Academy page, or pay ${this.shortMoney(rules.ROOKIE_SESSION_FINE)} for each missing session at the end of the season.`));
  }

  /** Runs `work` once per key; a key that returns false is not marked, so it is tried again. */
  onceTransferEvent(this: AppComponent, key: string, work: () => boolean | void): void {
    if (this.transferRules.handled.includes(key)) return;
    if (work() === false) return;
    this.transferRules.handled = [...this.transferRules.handled, key].slice(-200);
  }

  transferRoll(this: AppComponent, key: string): number {
    return this.hash(`${this.careerSaveId}|${key}`) % 100;
  }

  // ---- Season start and end ------------------------------------------------------------------------------------

  /** At the end of the season, before contracts run out: fines for rookie practice not given. */
  transferRulesSeasonEnd(this: AppComponent): void {
    if (this.transferRules.rookieOutings.year !== this.seasonYear) return;
    const missing = rules.rookieSessionsMissing(this.transferRules.rookieOutings.seats);
    if (missing > 0 && this.careerStarted) {
      const fine = missing * rules.ROOKIE_SESSION_FINE;
      this.recordFinance(`Fine · ${missing} rookie practice session${missing === 1 ? '' : 's'} not given`, fine, 'expense');
      this.addCareerMail('management', 'FIA', 'Fine for rookie practice', `Your cars gave ${rules.ROOKIE_SESSIONS_PER_CAR * 2 - missing} of the ${rules.ROOKIE_SESSIONS_PER_CAR * 2} required Friday practice sessions to a rookie this season. The fine is ${this.shortMoney(fine)}.`);
    }
  }

  /** At the start of a new season: personal sponsors pay, clauses of new arrivals start, rumours are checked. */
  transferRulesNewSeason(this: AppComponent): void {
    const state = this.transferRules;
    state.rookieOutings = { year: this.seasonYear, seats: [0, 0] };
    state.denied = [];
    for (const asset of this.fantasyDriverAssets) {
      const name = asset.displayName || asset.name;
      const clauses = state.pendingClauses[name];
      if (clauses) { this.applyClauses(name, clauses); delete state.pendingClauses[name]; }
      const sponsor = this.driverPersonalSponsor(name);
      if (sponsor) this.recordFinance(`Personal sponsor · ${name}`, sponsor, 'income');
    }
    for (const rumour of state.rumours) {
      if (rumour.outcome) continue;
      rumour.outcome = this.teamDriverNames(rumour.team).includes(rumour.driver) ? 'right' : 'wrong';
    }
    for (const item of state.announcements) if (!item.announced && item.year <= this.seasonYear) item.announced = true;
    state.announcements = state.announcements.filter(item => item.year > this.seasonYear);
    state.handled = state.handled.filter(key => key.includes(`-${this.seasonYear}`));
  }

  // ---- Gardening leave -----------------------------------------------------------------------------------------

  /** A signing from a rival sits out gardening leave first. The signing bonus is paid now. */
  startGardeningLeave(this: AppComponent, target: RivalStaffTarget, salary: number, bonus: number, years: number): void {
    if (this.careerBudget < this.rivalStaffOfferTotalCost(target, bonus)) { this.toast = 'The signing bonus and incumbent exit fee exceed your available budget.'; return; }
    if (!this.mayBreakDeal(target.team, 'staff')) return;
    const days = rules.gardeningLeaveDays(target.role, target.rating);
    this.recordFinance(`Staff signing bonus · ${target.name}`, bonus, 'expense');
    this.transferRules.sequence += 1;
    const arrival: StaffArrival = {
      id: `arrival-${this.seasonYear}-${this.transferRules.sequence}`, staffId: target.id, name: target.name, role: target.role, rating: target.rating,
      annualSalary: salary, years, fromTeam: target.team, signedIso: this.careerCalendarDateIso, startIso: addDays(this.careerCalendarDateIso, days),
    };
    this.transferRules.staffArrivals = [...this.transferRules.staffArrivals.filter(item => item.role !== target.role), arrival];
    this.clearRivalStaffApproach(target.id);
    this.tookFromRival(target.team, 'staff', target.name);
    const note = `${target.name} signs as ${this.staffRoleLabel(target.role)} on €${salary.toLocaleString('en-GB')} a year for ${years} years. ${target.team} keep ${target.name} on gardening leave until ${this.leaveDateLabel(arrival.startIso)}, so no secrets come straight across.`;
    this.staffNews = [note, ...this.staffNews].slice(0, 10);
    this.careerCalendarNews.unshift({ date: arrival.startIso, title: `${target.name} starts`, detail: `${target.name}'s gardening leave ends: first day as ${this.staffRoleLabel(target.role)}.`, kind: 'market' });
    this.addCareerMail('management', 'Staff recruitment', `${target.name} signs, after gardening leave`, `${note} You can pay ${target.team} for an earlier start on the Transfers page.`);
    this.save();
    this.toast = note;
  }

  /** "15 February 2028" when the date falls in another year, otherwise "15 February". */
  leaveDateLabel(this: AppComponent, iso: string): string {
    const label = this.agentTalkDateLabel(iso);
    return iso.slice(0, 4) === this.careerCalendarDateIso.slice(0, 4) ? label : `${label} ${iso.slice(0, 4)}`;
  }

  staffArrivalDaysLeft(this: AppComponent, arrival: StaffArrival): number {
    return Math.max(0, daysBetween(this.careerCalendarDateIso, arrival.startIso));
  }

  staffEarlyReleaseFee(this: AppComponent, arrival: StaffArrival): number {
    return rules.earlyReleaseFee(arrival.annualSalary, this.staffArrivalDaysLeft(arrival));
  }

  /** Pays the old team to end the gardening leave now. */
  buyOutGardeningLeave(this: AppComponent, id: string): void {
    const arrival = this.transferRules.staffArrivals.find(item => item.id === id);
    if (!arrival) return;
    const fee = this.staffEarlyReleaseFee(arrival);
    if (this.careerBudget < fee) { this.showTalkToast(`${arrival.fromTeam} want ${this.shortMoney(fee)} for an early release; the budget is too low.`); return; }
    this.recordFinance(`Early release from gardening leave · ${arrival.name}`, fee, 'expense');
    this.installArrivedStaff(arrival);
    this.showTalkToast(`${arrival.fromTeam} accept ${this.shortMoney(fee)}. ${arrival.name} starts today.`);
    this.save();
  }

  startArrivedStaff(this: AppComponent): void {
    for (const arrival of this.transferRules.staffArrivals) if (arrival.startIso <= this.careerCalendarDateIso) this.installArrivedStaff(arrival);
  }

  /** He starts: the person in the role now leaves with the usual exit fee. */
  installArrivedStaff(this: AppComponent, arrival: StaffArrival): void {
    this.transferRules.staffArrivals = this.transferRules.staffArrivals.filter(item => item.id !== arrival.id);
    const previous = this.staffRoster[arrival.role];
    if (previous) {
      this.archiveStaffCareer(arrival.role, previous, this.constructors.find(team => team.name !== this.teamName)?.name ?? 'Rival team');
      this.recordFinance(`Staff exit fee · ${previous.name}`, Math.round(previous.annualSalary * 0.10), 'expense');
    }
    this.staffRoster[arrival.role] = { id: arrival.staffId, name: arrival.name, role: arrival.role, rating: arrival.rating, annualSalary: arrival.annualSalary, racesRemaining: this.racesForContractYears(arrival.years), renewals: 0 };
    this.ensureStaffProteges(arrival.role);
    this.staffRelationships[arrival.role] = { trust: 65, confidence: 65, friction: 20, lastActionYear: 0, lastActionRound: 0 };
    this.staffLongTermContracts[arrival.role] = { staffId: arrival.staffId, yearsRemaining: arrival.years, loyalty: 65, yearsAtTeam: 0, lastReviewYear: 0, renewalRequested: false, history: [`Joined from ${arrival.fromTeam} after gardening leave.`] };
    this.staffAmbitions[arrival.role] = { role: arrival.role, satisfaction: 60, supportedYear: 0, lastReviewYear: 0, reviews: 0 };
    this.closeStaleStories();
    const note = `${arrival.name} starts as ${this.staffRoleLabel(arrival.role)}${previous ? `, replacing ${previous.name}` : ''}.`;
    this.staffNews = [note, ...this.staffNews].slice(0, 10);
    this.addCareerMail('management', 'Staff recruitment', `${arrival.name} starts today`, note);
  }

  /** Someone signed for this role who is still on gardening leave. */
  staffArrivalFor(this: AppComponent, role: string): StaffArrival | undefined {
    return this.transferRules.staffArrivals.find(item => item.role === role);
  }

  // ---- Terms: options, clauses, buyout, meeting place ----------------------------------------------------------

  /** How the clauses and the meeting place chosen in the offer panel change the driver's view of the package. */
  talkTermsPull(this: AppComponent): number {
    return rules.optionPackageShift(this.talkOption) + (this.talkPerformanceClause ? rules.PERFORMANCE_CLAUSE_SHIFT : 0)
      + (this.talkBuyout ? rules.BUYOUT_SHIFT : 0) + rules.meetingPackageShift(this.talkMeeting);
  }

  talkBuyoutPrice(this: AppComponent): number {
    return rules.buyoutPrice(this.marketNegotiationOfferAnnual, this.marketNegotiationYears);
  }

  optionLabel(this: AppComponent, option: ContractOption): string { return rules.optionLabel(option); }
  meetingLabel(this: AppComponent, place: MeetingPlace): string { return rules.meetingLabel(place); }
  meetingCost(this: AppComponent, place: MeetingPlace): number { return rules.meetingCost(place); }
  meetingLeakShift(this: AppComponent, place: MeetingPlace): number { return rules.meetingLeakShift(place); }

  /** The clauses as saved with an offer. */
  clausesFromSnapshot(this: AppComponent, snapshot: Record<string, unknown>, signed?: { annual: number; years: number }): SignedClauses {
    const annual = signed?.annual || Number(snapshot['marketNegotiationOfferAnnual']) || 0, years = signed?.years || Number(snapshot['marketNegotiationYears']) || 1;
    const option = (snapshot['talkOption'] as ContractOption) ?? 'none';
    return { option, performanceClause: snapshot['talkPerformanceClause'] === true, buyoutPrice: snapshot['talkBuyout'] === true ? rules.buyoutPrice(annual, years) : 0 };
  }

  applyClauses(this: AppComponent, name: string, clauses: SignedClauses): void {
    const contract = this.driverContracts[name];
    if (!contract) return;
    contract.contractOption = clauses.option;
    contract.performanceClause = clauses.performanceClause;
    contract.buyoutPrice = clauses.buyoutPrice || undefined;
  }

  resetTalkTerms(this: AppComponent): void {
    this.talkOption = 'none';
    this.talkPerformanceClause = false;
    this.talkBuyout = false;
    this.talkMeeting = 'hotel';
  }

  /** After a market signing from an agent's answer: clauses, the agent's commission, a personal sponsor, and a denial caught out.
   *  `signed` holds the salary and length actually agreed, which differ from the offer when a counter-offer was accepted. */
  afterMarketSigning(this: AppComponent, talk: PendingTalk, signed?: { annual: number; years: number }): void {
    const name = talk.target;
    const clauses = this.clausesFromSnapshot(talk.snapshot, signed);
    const joinsNow = this.fantasyDriverAssets.some(asset => (asset.displayName || asset.name) === name);
    if (joinsNow) this.applyClauses(name, clauses);
    else this.transferRules.pendingClauses[name] = clauses;
    const salary = signed?.annual || Number(talk.snapshot['marketNegotiationOfferAnnual']) || 0;
    const commission = Math.round(salary * this.agentCommissionPct(name) / 100);
    if (commission > 0) this.recordFinance(`Agent's commission · ${name}`, commission, 'expense');
    const sponsor = this.driverPersonalSponsor(name);
    if (sponsor && joinsNow) this.recordFinance(`Personal sponsor · ${name}`, sponsor, 'income');
    if (this.transferRules.denied.includes(name)) {
      for (const asset of this.fantasyDriverAssets) {
        const own = asset.displayName || asset.name;
        if (own !== name) this.driverMorale[own] = Math.max(0, this.driverMoraleValue(own) - 4);
      }
      const story = `${this.selectedCareerConstructorName} signed ${name} after saying they were not talking to him.`;
      this.driverAgentNews = [story, ...this.driverAgentNews].slice(0, 12);
      this.addCareerMail('management', 'Paddock press office', `Caught out over ${name}`, `${story} The press calls it a lie, and your drivers wonder what else they are not told.`);
    }
  }

  agentCommissionPct(this: AppComponent, name: string): number {
    return rules.agentCommissionPct(this.driverAgentProfile(name).style);
  }

  driverPersonalSponsor(this: AppComponent, name: string): number {
    const market = this.careerDriverMarket.find(driver => driver.name === name);
    const own = this.fantasyDriverAssets.find(asset => (asset.displayName || asset.name) === name);
    return rules.personalSponsor({ rating: market?.rating ?? own?.rating ?? 80, seed: this.hash(`${this.careerSaveId}|${name}|personal-sponsor`) });
  }

  // ---- The super licence ---------------------------------------------------------------------------------------

  /** The driver who already has this seat next season, by contract or as a planned promotion from the academy, or ''. */
  seatSignedForNextSeason(this: AppComponent, seat: number, except = ''): string {
    return this.preContractAgreements.find(item => item.status === 'pending' && item.seat === seat && item.effectiveYear === this.seasonYear + 1 && item.driverName !== except)?.driverName ?? this.academySuccessorForSeat(seat)?.name ?? '';
  }

  /** True when the driver has never raced in Formula 1 in this career. */
  isMarketRookie(this: AppComponent, name: string): boolean {
    return this.driverCareerProfile(name).seasons <= 0
      && !this.constructors.some(team => team.drivers.some(driver => driver.name === name))
      && !this.careerSeasonHistory.some(season => season.driverStandings?.some(row => row.name === name));
  }

  /** A driver who has never raced in Formula 1 needs a super licence: age 18 and 40 points. */
  marketLicenceBlock(this: AppComponent, target: CareerMarketDriver): string {
    if (!this.isMarketRookie(target.name)) return '';
    const age = this.driverCareerProfile(target.name).age;
    if (age < SUPER_LICENCE_MIN_AGE) return `${target.name} is ${age}. A race seat needs a super licence, and the minimum age is ${SUPER_LICENCE_MIN_AGE}.`;
    const points = prospectLicencePoints({ age, rating: target.rating, potential: target.potential });
    return points < SUPER_LICENCE_MIN_POINTS ? `${target.name} has ${points} of the ${SUPER_LICENCE_MIN_POINTS} super licence points a race seat needs. Wait a season, or look at a driver with more racing behind him.` : '';
  }

  marketLicenceLine(this: AppComponent, name: string): string {
    const target = this.careerDriverMarket.find(driver => driver.name === name);
    if (!target || !this.isMarketRookie(name)) return '';
    const block = this.marketLicenceBlock(target);
    const age = this.driverCareerProfile(name).age;
    return block || `Rookie with a super licence (${prospectLicencePoints({ age, rating: target.rating, potential: target.potential })} points).`;
  }

  // ---- The rookie rule -----------------------------------------------------------------------------------------

  recordRookieOuting(this: AppComponent, seat: number): void {
    if (this.transferRules.rookieOutings.year !== this.seasonYear) this.transferRules.rookieOutings = { year: this.seasonYear, seats: [0, 0] };
    this.transferRules.rookieOutings.seats[seat === 1 ? 1 : 0] += 1;
  }

  rookieHireKey(this: AppComponent): string { return `rookie-hire|${this.seasonYear}|${this.nextRound}`; }
  rookieHireFee(this: AppComponent): number { return rules.ROOKIE_HIRE_FEE; }

  /** A feeder-series rookie can drive one Friday practice session a weekend, for a fee, when sessions are still owed. */
  canHireRookie(this: AppComponent): boolean {
    const seats = this.transferRules.rookieOutings.year === this.seasonYear ? this.transferRules.rookieOutings.seats : [0, 0] as [number, number];
    return this.careerStarted && !this.seasonComplete && !this.liveRaceActive && !this.pendingRace && this.qualifyingRound !== this.nextRound && !this.qualifyingStage
      && !this.raceDaySubstitution && !this.transferRules.handled.includes(this.rookieHireKey()) && rules.rookieSessionsMissing(seats) > 0 && this.careerBudget >= rules.ROOKIE_HIRE_FEE;
  }

  /** The rookie for hire: a free agent who has never raced in F1, or a driver from the feeder series. */
  hireableRookie(this: AppComponent): string {
    const free = this.careerDriverMarket.filter(driver => driver.currentTeam === 'Free Agent' && this.isMarketRookie(driver.name)).sort((a, b) => b.rating - a.rating)[0];
    return free?.name ?? rules.FEEDER_ROOKIES[this.hash(`${this.careerSaveId}|${this.seasonYear}|${this.nextRound}|rookie`) % rules.FEEDER_ROOKIES.length];
  }

  hireRookieForPractice(this: AppComponent): void {
    if (!this.canHireRookie()) { this.showTalkToast('A rookie can be hired once a weekend, before qualifying, while Friday sessions are still owed.'); return; }
    if (this.transferRules.rookieOutings.year !== this.seasonYear) this.transferRules.rookieOutings = { year: this.seasonYear, seats: [0, 0] };
    const seats = this.transferRules.rookieOutings.seats;
    const seat = seats[0] <= seats[1] ? 0 : 1;
    const rookie = this.hireableRookie();
    const asset = this.fantasyDriverAssets[seat];
    const seatDriver = asset ? (asset.displayName || asset.name) : `Car ${seat + 1}`;
    this.recordFinance(`Rookie for Friday practice · ${rookie}`, rules.ROOKIE_HIRE_FEE, 'expense');
    this.recordRookieOuting(seat);
    this.transferRules.handled = [...this.transferRules.handled, this.rookieHireKey()].slice(-200);
    const story = `${rookie} drives ${seatDriver}'s car in first practice at the ${this.nextRace.name} Grand Prix.`;
    this.driverMarketNews = [story, ...this.driverMarketNews].slice(0, 12);
    this.showTalkToast(story);
    this.save();
  }

  rookieOutingsLine(this: AppComponent): string {
    const seats = this.transferRules.rookieOutings.year === this.seasonYear ? this.transferRules.rookieOutings.seats : [0, 0];
    const names = this.fantasyDriverAssets.map(asset => asset.displayName || asset.name);
    const per = rules.ROOKIE_SESSIONS_PER_CAR;
    return `Rookie Friday practice: ${names[0] ?? 'Car 1'} ${Math.min(seats[0], per)}/${per} · ${names[1] ?? 'Car 2'} ${Math.min(seats[1], per)}/${per}`;
  }

  // ---- Options and performance clauses -------------------------------------------------------------------------

  ownDriverPoints(this: AppComponent, name: string): number {
    return this.driverStandings.find(row => row.name === name)?.points ?? 0;
  }

  extendOwnContract(this: AppComponent, asset: FantasyAsset): void {
    const contract = this.contractState(asset);
    contract.racesRemaining += this.seasonRaceCount;
    contract.contractEndYear = (contract.contractEndYear ?? this.seasonYear) + 1;
    contract.renewals += 1;
    contract.contractOption = 'none';
    if (contract.departureAcceptedYear === this.seasonYear) delete contract.departureAcceptedYear;
  }

  leavesAtSeasonEnd(this: AppComponent, asset: FantasyAsset): void {
    const contract = this.contractState(asset);
    contract.racesRemaining = this.racesLeftThisSeason();
    contract.contractEndYear = this.seasonYear;
    contract.departureAcceptedYear = this.seasonYear;
  }

  /** Three races from the end: options on contracts that end this season are decided. */
  resolveContractOptions(this: AppComponent): void {
    const position = this.championshipStandings.findIndex(row => row.name === this.selectedCareerConstructorName) + 1 || 10;
    for (const asset of this.fantasyDriverAssets) {
      const name = asset.displayName || asset.name, contract = this.contractState(asset);
      const option = contract.contractOption ?? 'none';
      if (option === 'none' || this.contractYearsRemaining(asset) > 1 || this.departureAccepted(asset) || this.driverReleased(asset)) continue;
      if (option === 'team') {
        this.transferChoice({ kind: 'team-option', driver: name, subject: `${name}: take up the option?`, dueIso: addDays(this.careerCalendarDateIso, 14),
          options: [{ key: 'take', label: `Take up the option (${this.formatContractSalary(contract.annualSalary)} a year)` }, { key: 'lapse', label: 'Let it lapse' }] },
          `${name}'s contract has a team option for one more year. Take it up and he stays on the same terms. Let it lapse and he is free to leave at the end of the season. You have two weeks.`);
        continue;
      }
      contract.contractOption = 'none';
      if (option === 'driver') {
        const ours = this.rivalPaddockCards.find(team => team.name === this.selectedCareerConstructorName)?.rating ?? this.teamReputation;
        const best = Math.max(ours, ...this.rivalPaddockCards.map(team => team.rating));
        const stays = rules.driverTakesOption({ morale: this.driverMoraleValue(name), loyalty: this.driverRelation(name).loyalty, carGap: (best - ours) / 2 });
        if (stays) { this.extendOwnContract(asset); this.addCareerMail('management', 'Driver management', `${name} takes up his option`, `${name} has used the option in his contract: he stays for another season on the same terms.`); }
        else this.addCareerMail('management', 'Driver management', `${name} lets his option lapse`, `${name} has decided not to use the option in his contract. His deal ends this season. Offer him a new contract if you want to keep him.`);
      } else if (rules.targetMet(contract.performanceTarget ?? 'points', { driverPoints: this.ownDriverPoints(name), constructorPosition: position })) {
        this.extendOwnContract(asset);
        this.addCareerMail('management', 'Driver management', `${name}'s contract extends`, `${name} met the target in his contract, so it extends by a year automatically.`);
      } else this.addCareerMail('management', 'Driver management', `${name} missed the target`, `${name} did not meet the target that would have extended his contract. It ends this season.`);
    }
  }

  /** Halfway through the season: a driver far behind his teammate can be let go under his performance clause. */
  reviewPerformanceClauses(this: AppComponent): void {
    const assets = this.fantasyDriverAssets;
    assets.forEach((asset, seat) => {
      const name = asset.displayName || asset.name, contract = this.contractState(asset);
      const mate = assets[seat === 0 ? 1 : 0];
      if (!contract.performanceClause || !mate || this.departureAccepted(asset)) return;
      const mateName = mate.displayName || mate.name;
      const points = this.ownDriverPoints(name), matePoints = this.ownDriverPoints(mateName);
      if (!rules.performanceClauseTriggered({ driverPoints: points, teammatePoints: matePoints })) return;
      this.transferChoice({ kind: 'performance-clause', driver: name, subject: `${name}: use the performance clause?`, dueIso: addDays(this.careerCalendarDateIso, 10),
        options: [{ key: 'use', label: 'Use the clause: he leaves after the season' }, { key: 'keep', label: 'Keep him' }] },
        `${name} has ${points} points to ${matePoints} for ${mateName}. That is below the line in his performance clause, so you may end his contract at the end of the season without paying it out. If you keep him, the clause stays for next season.`);
    });
  }

  /** A rival pays the buyout price in his contract. He leaves after the season; the money is yours. */
  maybeRivalBuyout(this: AppComponent): void {
    for (const asset of this.fantasyDriverAssets) {
      const name = asset.displayName || asset.name, contract = this.contractState(asset);
      if (!contract.buyoutPrice || asset.rating < 80 || this.contractYearsRemaining(asset) <= 1 || this.departureAccepted(asset)) continue;
      if (this.transferRoll(`buyout|${this.seasonYear}|${this.nextRound}|${name}`) >= 6) continue;
      const ours = this.rivalPaddockCards.find(team => team.name === this.selectedCareerConstructorName)?.rating ?? this.teamReputation;
      const rival = this.rivalPaddockCards.filter(team => team.name !== this.selectedCareerConstructorName && team.rating > ours).sort((a, b) => b.rating - a.rating)[0];
      if (!rival) continue;
      const price = contract.buyoutPrice;
      this.recordFinance(`Buyout paid by ${rival.name} · ${name}`, price, 'income');
      this.leavesAtSeasonEnd(asset);
      this.agentTalks.rivalDeals = [...this.agentTalks.rivalDeals.filter(deal => deal.driver !== name), { driver: name, team: rival.name, year: this.seasonYear + 1 }];
      const story = `${rival.name} have paid the ${this.shortMoney(price)} buyout in ${name}'s contract. He joins them next season.`;
      this.driverMarketNews = [story, ...this.driverMarketNews].slice(0, 12);
      this.careerCalendarNews.unshift({ date: this.careerCalendarDateIso, title: `${rival.name} buy out ${name}`, detail: story, kind: 'market' });
      this.addCareerMail('management', 'Driver management', `${rival.name} pay ${name}'s buyout`, `${story} The buyout price was agreed in his contract, so you cannot stop it. He races for you until the end of the season.`);
      return;
    }
  }

  // ---- The Contract Recognition Board --------------------------------------------------------------------------

  /** A rival approaches a junior without a registered contract: only race and reserve contracts are protected. */
  maybeJuniorDispute(this: AppComponent): void {
    if (this.transferRules.handled.includes(`crb-done-${this.seasonYear}`)) return;
    const junior = this.academyRoster.filter(item => item.role !== 'reserve' && !item.loan && item.potential >= 80 && !this.juniorInStory(item.name)).sort((a, b) => b.potential - a.potential)[0];
    if (!junior || this.transferRoll(`crb|${this.seasonYear}|${this.nextRound}`) >= 12) return;
    const rivals = this.rivalPaddockCards.filter(team => team.name !== this.selectedCareerConstructorName);
    const rival = rivals[this.transferRoll(`crb-team|${this.seasonYear}`) % Math.max(1, rivals.length)];
    if (!rival) return;
    this.transferRules.handled = [...this.transferRules.handled, `crb-done-${this.seasonYear}`];
    const options = [
      ...(this.canPromoteToReserve(junior) ? [{ key: 'register', label: 'Sign him to a reserve contract now (€250k)' }] : []),
      { key: 'hearing', label: `Take it to the Contract Recognition Board (${rules.crbWinChance(junior.academySeasons)}% chance)` },
      { key: 'release', label: 'Let him go for €200k compensation' },
    ];
    this.transferChoice({ kind: 'crb', driver: junior.id, team: rival.name, subject: `${rival.name} want ${junior.name}`, dueIso: addDays(this.careerCalendarDateIso, 7), options },
      `${rival.name} say ${junior.name} has signed with them. His academy deal with you was never registered with the FIA's Contract Recognition Board, which only protects race and reserve driver contracts. You can sign him to a reserve contract before they lodge theirs, fight it at a hearing, or let him go.`);
  }

  // ---- Announcements, rumours and the press --------------------------------------------------------------------

  /** A pre-contract for next season asks when to announce it. */
  createAnnouncementChoices(this: AppComponent): void {
    for (const agreement of this.preContractAgreements) {
      if (agreement.status !== 'pending' || agreement.effectiveYear <= this.seasonYear || this.transferRules.announcements.some(item => item.driver === agreement.driverName && item.year === agreement.effectiveYear)) continue;
      const seat = this.fantasyDriverAssets[agreement.seat];
      const seatDriver = seat ? seat.displayName || seat.name : '';
      this.transferRules.announcements = [...this.transferRules.announcements, { driver: agreement.driverName, seatDriver, year: agreement.effectiveYear, when: 'end', announced: false, leaked: false }];
      this.transferChoice({ kind: 'announce', driver: agreement.driverName, subject: `When to announce ${agreement.driverName}?`, dueIso: addDays(this.careerCalendarDateIso, 7),
        options: [{ key: 'now', label: 'Announce it now' }, { key: 'summer', label: 'At the summer break' }, { key: 'end', label: 'After the last race' }] },
        `${agreement.driverName} joins in ${agreement.effectiveYear}${seatDriver ? `, in ${seatDriver}'s seat` : ''}. Announce now and fans and sponsors get excited, but ${seatDriver || 'the driver he replaces'} races the rest of the season knowing he is out. Wait, and every race weekend there is a chance it leaks, which hurts more.`);
    }
  }

  announceSigning(this: AppComponent, driver: string): void {
    const item = this.transferRules.announcements.find(entry => entry.driver === driver && !entry.announced);
    if (!item) return;
    item.announced = true;
    const story = `${this.selectedCareerConstructorName} confirm ${driver} for ${item.year}.`;
    this.driverMarketNews = [story, ...this.driverMarketNews].slice(0, 12);
    this.careerCalendarNews.unshift({ date: this.careerCalendarDateIso, title: `${driver} announced`, detail: story, kind: 'market' });
    this.teamReputation = Math.min(100, this.teamReputation + 1);
    if (item.seatDriver && !item.leaked) this.driverMorale[item.seatDriver] = Math.max(0, this.driverMoraleValue(item.seatDriver) - 5);
    this.addCareerMail('management', 'Press office', `Announced: ${driver} joins for ${item.year}`, `${story} The fans like it.${item.seatDriver ? ` ${item.seatDriver} knows for sure now that his seat is gone.` : ''}`);
    if (item.seatDriver && !item.leaked) this.reactToSeatLoss(item.seatDriver, driver, false);
  }

  announceDueSignings(this: AppComponent): void {
    const half = this.completedRaces.length >= Math.floor(this.seasonRaceCount / 2);
    for (const item of this.transferRules.announcements) if (!item.announced && item.when === 'summer' && half) this.announceSigning(item.driver);
  }

  maybeLeakAnnouncement(this: AppComponent): void {
    for (const item of this.transferRules.announcements) {
      if (item.announced || item.leaked || this.transferRoll(`announce-leak|${item.driver}|${this.nextRound}`) >= rules.ANNOUNCEMENT_LEAK_CHANCE) continue;
      item.leaked = true;
      if (item.seatDriver) {
        this.driverMorale[item.seatDriver] = Math.max(0, this.driverMoraleValue(item.seatDriver) - 10);
        const relation = this.driverRelation(item.seatDriver);
        relation.loyalty = Math.max(0, relation.loyalty - 6);
      }
      const story = `Reports say ${item.driver} has signed with ${this.selectedCareerConstructorName} for ${item.year}${item.seatDriver ? `, taking ${item.seatDriver}'s seat` : ''}.`;
      this.driverAgentNews = [story, ...this.driverAgentNews].slice(0, 12);
      this.addCareerMail('management', 'Paddock press office', `${item.driver}'s signing leaks`, `${story}${item.seatDriver ? ` ${item.seatDriver} read it in the papers before you told him. His morale and trust have dropped.` : ''} You can still announce it on the Transfers page.`);
      if (item.seatDriver) this.reactToSeatLoss(item.seatDriver, item.driver, true);
      return;
    }
  }

  journalist(this: AppComponent, index: number): rules.Journalist { return rules.JOURNALISTS[index] ?? rules.JOURNALISTS[0]; }
  journalists(this: AppComponent): readonly rules.Journalist[] { return rules.JOURNALISTS; }

  /** True stories come from what is really happening; the rest is paddock gossip. */
  writePaddockRumour(this: AppComponent): void {
    const key = `rumour|${this.seasonYear}|${this.nextRound}`;
    if (this.transferRoll(`${key}|any`) >= 60) return;
    const journalist = this.transferRoll(`${key}|who`) % rules.JOURNALISTS.length;
    const truths: { driver: string; team: string }[] = [
      ...this.agentTalks.pending.filter(talk => talk.kind === 'market').map(talk => ({ driver: talk.target, team: this.selectedCareerConstructorName })),
      ...this.agentTalks.rivalDeals.filter(deal => deal.announced === false).map(deal => ({ driver: deal.driver, team: deal.team })),
      ...this.preContractAgreements.filter(item => item.status === 'pending' && !this.transferRules.announcements.some(entry => entry.driver === item.driverName && entry.announced)).map(item => ({ driver: item.driverName, team: this.selectedCareerConstructorName })),
    ];
    const real = truths.length > 0 && rules.storyIsTrue(this.journalist(journalist).reliability, this.hash(`${key}|true`));
    // A careful journalist mostly keeps quiet rather than print gossip.
    if (!real && this.transferRoll(`${key}|gossip`) < this.journalist(journalist).reliability) return;
    let story: { driver: string; team: string } | undefined;
    if (real) story = truths[this.transferRoll(`${key}|pick`) % truths.length];
    else {
      const names = this.careerDriverMarket.filter(driver => driver.rating >= 74 && driver.currentTeam !== 'Retired');
      const driver = names[this.transferRoll(`${key}|driver`) % Math.max(1, names.length)];
      // Gossip stays believable: a driver is linked with teams near his level, not a champion with the back of the grid.
      const ranked = [...this.constructors].sort((a, b) => b.rating - a.rating).map(team => team.name);
      const drivers = [...this.careerDriverMarket].filter(item => item.currentTeam !== 'Retired').sort((a, b) => b.rating - a.rating);
      const fit = rules.plausibleTeamIndex(drivers.findIndex(item => item.name === driver?.name), ranked.length);
      const teams = ranked.filter((team, index) => team !== driver?.currentTeam && Math.abs(index - fit) <= 2);
      if (!driver || !teams.length) return;
      story = { driver: driver.name, team: teams[this.transferRoll(`${key}|team`) % teams.length] };
    }
    const lines = [`${story.driver} is close to a deal with ${story.team}.`, `${story.team} have opened talks with ${story.driver}'s management.`, `${story.driver} has been seen at ${story.team}'s factory.`];
    const rumour: Rumour = { id: `rumour-${this.seasonYear}-${this.nextRound}`, date: this.careerCalendarDateIso, journalist, driver: story.driver, team: story.team, text: lines[this.transferRoll(`${key}|line`) % lines.length], real };
    this.transferRules.rumours = [rumour, ...this.transferRules.rumours].slice(0, 30);
  }

  /** The Thursday press conference: a question about a driver you are linked with. */
  maybePressQuestion(this: AppComponent): void {
    if (this.transferRoll(`press|${this.seasonYear}|${this.nextRound}`) >= 35) return;
    const talk = this.agentTalks.pending.find(item => item.kind === 'market');
    const rumour = this.transferRules.rumours.find(item => item.team === this.selectedCareerConstructorName && item.date >= addDays(this.careerCalendarDateIso, -14));
    const driver = talk?.target ?? rumour?.driver;
    if (!driver || this.transferRules.denied.includes(driver) || this.transferRules.choices.some(item => item.kind === 'press')) return;
    // Asked once a season about the same driver, and never about one already driving for you.
    const asked = `press-asked|${this.seasonYear}|${driver}`;
    if (this.transferRules.handled.includes(asked) || this.teamDriverNames(this.selectedCareerConstructorName).includes(driver) || this.transferRules.announcements.some(entry => entry.driver === driver && entry.announced)) return;
    this.transferRules.handled = [...this.transferRules.handled, asked].slice(-200);
    this.transferChoice({ kind: 'press', driver, subject: `Press conference: "Are you talking to ${driver}?"`, dueIso: addDays(this.careerCalendarDateIso, 3),
      options: [{ key: 'deny', label: '"We are not talking to him."' }, { key: 'confirm', label: '"Yes, we are talking."' }, { key: 'dodge', label: '"We do not comment on rumours."' }] },
      `At the press conference a journalist asks whether ${this.selectedCareerConstructorName} are talking to ${driver}. A denial calms your drivers, but if you sign him this season you are caught out. A yes is honest, but your drivers read it too. Dodging the question keeps the rumour alive.`);
  }

  // ---- A driver who loses his seat ---------------------------------------------------------------------------------

  /** The driver losing his seat speaks to the press. How he takes it moves his morale, and with it his pace. */
  reactToSeatLoss(this: AppComponent, seatDriver: string, incoming: string, leaked: boolean): void {
    const reaction = rules.seatLossReaction(this.driverRelation(seatDriver).loyalty, this.driverMoraleValue(seatDriver), this.hash(`${this.careerSaveId}|${seatDriver}|${incoming}|reaction`));
    const shift = rules.SEAT_LOSS_MORALE[reaction];
    this.driverMorale[seatDriver] = Math.max(0, Math.min(100, this.driverMoraleValue(seatDriver) + shift));
    const quote = rules.seatLossQuote(reaction, leaked);
    const effect = shift > 0 ? 'He looks fired up: his morale rose.' : shift < 0 ? 'The mood in his side of the garage has soured: his morale fell further.' : 'He took it well.';
    this.driverMoraleNews = [`${seatDriver} on losing his seat to ${incoming}: "${quote}"`, ...this.driverMoraleNews].slice(0, 10);
    this.addCareerMail('drivers', 'Paddock press office', `${seatDriver} speaks about his future`, `Asked about ${incoming} taking his seat, ${seatDriver} said: "${quote}" ${effect}`);
  }

  // ---- The rival teams' own moves ---------------------------------------------------------------------------------

  /** From a third of the season, rival teams agree deals for next season among themselves. Some stay quiet for a while, which is what the journalists dig for. */
  maybePlanRivalMove(this: AppComponent): void {
    const next = this.seasonYear + 1, key = `rival-move|${this.seasonYear}|${this.nextRound}`;
    const planned = this.agentTalks.rivalDeals.filter(deal => deal.year === next);
    // At most two such deals a season, within the winter's usual number of changes.
    if (planned.length >= Math.min(2, this.rivalMoveBudget(next)) || this.transferRoll(key) >= 10) return;
    const own = this.selectedCareerConstructorName, racesLeft = this.racesLeftThisSeason();
    const teams = this.constructors.filter(team => team.name !== own).sort((a, b) => b.rating - a.rating);
    const busy = new Set([...planned.map(deal => deal.driver), ...this.preContractAgreements.filter(item => item.status === 'pending').map(item => item.driverName), ...this.agentTalks.pending.map(talk => talk.target)]);
    const movers = this.careerDriverMarket.filter(driver => teams.some(team => team.name === driver.currentTeam) && driver.racesRemaining > 0 && driver.racesRemaining <= racesLeft && !busy.has(driver.name) && !this.driverCareerProfile(driver.name).retired && !this.leadsRivalTeam(driver.name));
    if (!movers.length) return;
    const driver = movers[this.transferRoll(`${key}|who`) % movers.length];
    const ranked = [...this.careerDriverMarket].filter(item => item.currentTeam !== 'Retired').sort((a, b) => b.rating - a.rating);
    const fit = rules.plausibleTeamIndex(ranked.findIndex(item => item.name === driver.name), teams.length);
    const options = teams.filter((team, index) => team.name !== driver.currentTeam && Math.abs(index - fit) <= 2 && !planned.some(deal => deal.team === team.name) && team.drivers.some(seat => seat.rating < driver.rating));
    if (!options.length) return;
    const team = options[this.transferRoll(`${key}|team`) % options.length].name;
    const deal = { driver: driver.name, team, year: next, announced: false, date: this.careerCalendarDateIso };
    this.agentTalks.rivalDeals = [...this.agentTalks.rivalDeals, deal];
    if (this.transferRoll(`${key}|open`) < 35) this.publishRivalMove(deal);
  }

  /** Deals kept quiet come out over the following weeks, and all of them by the last race. */
  announceRivalMoves(this: AppComponent): void {
    const next = this.seasonYear + 1, last = this.racesLeftThisSeason() <= 1;
    for (const deal of this.agentTalks.rivalDeals) {
      if (deal.year !== next || deal.announced !== false) continue;
      if (last || this.transferRoll(`rival-announce|${deal.driver}|${this.nextRound}`) < 25) this.publishRivalMove(deal);
    }
  }

  publishRivalMove(this: AppComponent, deal: { driver: string; team: string; year: number; announced?: boolean; date?: string }): void {
    deal.announced = true;
    deal.date = this.careerCalendarDateIso;
    const story = `${deal.team} confirm ${deal.driver} for ${deal.year}.`;
    this.driverMarketNews = [story, ...this.driverMarketNews].slice(0, 12);
    this.careerCalendarNews.unshift({ date: this.careerCalendarDateIso, title: `${deal.driver} to ${deal.team}`, detail: story, kind: 'market' });
  }

  /** From the summer break, one mail a week about the driver market: confirmed moves, the week's rumours, and seats still open. */
  writeSillySeasonMail(this: AppComponent): boolean | void {
    // News since the last of these mails, and no more than a week back.
    const lastSent = this.transferRules.handled.filter(key => key.startsWith('silly-sent|')).map(key => key.slice(11)).sort().pop() ?? '';
    const weekAgo = addDays(this.careerCalendarDateIso, -7), since = lastSent > weekAgo ? lastSent : weekAgo, next = this.seasonYear + 1;
    const moves = this.agentTalks.rivalDeals.filter(deal => deal.year === next && deal.announced !== false && !!deal.date && deal.date > since);
    const own = this.transferRules.announcements.filter(item => item.announced && item.year === next);
    const rumours = this.transferRules.rumours.filter(item => item.date > since).slice(0, 3);
    if (!moves.length && !rumours.length) return false;
    // A seat someone has already signed for is no longer open.
    const open = this.nextSeasonGrid().filter(row => !row.own).flatMap(row => Array.from({ length: Math.max(0, row.seats.filter(seat => seat.status === 'open').length - row.seats.filter(seat => seat.status === 'incoming').length) }, () => row.team));
    const lines = [
      ...moves.map(deal => `Confirmed: ${deal.driver} joins ${deal.team} for ${deal.year}.`),
      ...rumours.map(item => `${this.journalist(item.journalist).name} (${this.journalist(item.journalist).outlet}): ${item.text}`),
      open.length ? `Seats still open for ${next}: ${open.length}, at ${[...new Set(open)].slice(0, 4).join(', ')}${new Set(open).size > 4 ? ' and others' : ''}.` : `Every seat for ${next} is spoken for.`,
      ...(own.length ? [`Your own signings already public: ${own.map(item => item.driver).join(', ')}.`] : []),
    ];
    this.transferRules.handled = [...this.transferRules.handled.filter(key => !key.startsWith('silly-sent|')), `silly-sent|${this.careerCalendarDateIso}`];
    this.addCareerMail('drivers', 'The Paddock Insider', `Silly season: ${moves.length ? `${moves.length} confirmed move${moves.length === 1 ? '' : 's'}` : 'the week in rumours'}`, lines.join(' '));
  }

  /** For deals signed before bonuses were paid at signing: a warning before the season ends if the money is not there. */
  warnUnpaidSigningBonuses(this: AppComponent): boolean | void {
    const due = this.preContractAgreements.filter(item => item.status === 'pending' && !item.bonusPaid && item.effectiveYear === this.seasonYear + 1);
    const total = due.reduce((sum, item) => sum + item.signingBonus, 0);
    if (!due.length || this.careerBudget >= total) return;
    this.addCareerMail('management', 'Sporting director', 'Signing bonuses due in January', `On the first day of ${this.seasonYear + 1} the signing bonuses for ${due.map(item => item.driverName).join(' and ')} fall due: ${this.shortMoney(total)} in all. The budget is ${this.shortMoney(this.careerBudget)}. Without the money, a deal is cancelled.`);
  }

  // ---- Choices by mail -----------------------------------------------------------------------------------------

  transferChoice(this: AppComponent, choice: Omit<TransferChoice, 'id' | 'mailId'>, body: string): void {
    this.transferRules.sequence += 1;
    const full: TransferChoice = { ...choice, id: `choice-${this.seasonYear}-${this.transferRules.sequence}` };
    this.addCareerMail('management', choice.kind === 'press' ? 'Press office' : choice.kind === 'crb' ? 'Legal department' : 'Sporting director', choice.subject, body);
    const mail = this.careerMail[0];
    if (mail?.subject === choice.subject) { mail.action = { kind: 'transfer-choice', targetId: full.id, label: 'Decide' }; full.mailId = mail.id; }
    this.transferRules.choices = [...this.transferRules.choices, full];
    this.agentReplyMailId = mail?.id ?? '';
    this.agentReplyArrived = true;
  }

  choiceForMail(this: AppComponent, mailId: string): TransferChoice | undefined {
    const mail = this.careerMail.find(item => item.id === mailId);
    return mail?.action?.kind === 'transfer-choice' ? this.transferRules.choices.find(choice => choice.id === mail.action!.targetId) : undefined;
  }

  /** The oldest choice waiting in the inbox, for the next step on Home. */
  transferChoiceWaiting(this: AppComponent): TransferChoice | undefined {
    return this.transferRules.choices.filter(choice => choice.mailId)[0];
  }

  /** A choice not made in time takes the cautious default. */
  expireTransferChoices(this: AppComponent): void {
    const defaults: Record<string, string> = { 'team-option': 'lapse', 'performance-clause': 'keep', announce: 'end', press: 'dodge', crb: 'hearing' };
    for (const choice of [...this.transferRules.choices]) if (choice.dueIso && choice.dueIso < this.careerCalendarDateIso) this.answerTransferChoice(choice.id, defaults[choice.kind], true);
  }

  answerTransferChoice(this: AppComponent, id: string, key: string, late = false): void {
    const choice = this.transferRules.choices.find(item => item.id === id);
    if (!choice) return;
    this.transferRules.choices = this.transferRules.choices.filter(item => item.id !== id);
    const asset = this.fantasyDriverAssets.find(item => (item.displayName || item.name) === choice.driver);
    let result = choice.options.find(option => option.key === key)?.label ?? key;
    if (choice.kind === 'team-option' && asset) {
      if (key === 'take') this.extendOwnContract(asset); else this.contractState(asset).contractOption = 'none';
    } else if (choice.kind === 'performance-clause' && asset && key === 'use') {
      this.leavesAtSeasonEnd(asset);
      this.driverMarketNews = [`${choice.driver} will leave ${this.selectedCareerConstructorName} after the season: the team used his performance clause.`, ...this.driverMarketNews].slice(0, 12);
    } else if (choice.kind === 'announce') {
      const item = this.transferRules.announcements.find(entry => entry.driver === choice.driver && !entry.announced);
      if (item) { item.when = key as AnnounceWhen; if (key === 'now') this.announceSigning(item.driver); }
    } else if (choice.kind === 'press' && choice.driver) result = this.answerPress(choice.driver, key);
    else if (choice.kind === 'crb') result = this.answerJuniorDispute(choice, key);
    const mail = this.careerMail.find(item => item.id === choice.mailId);
    if (mail?.action && !mail.action.resolved) { mail.action.resolved = true; mail.action.result = late ? `No answer in time: ${result}` : result; }
    if (!late) this.save();
  }

  answerPress(this: AppComponent, driver: string, key: string): string {
    if (key === 'deny') { this.transferRules.denied = [...this.transferRules.denied, driver].slice(-20); return 'You denied any talks.'; }
    if (key === 'confirm') {
      for (const asset of this.fantasyDriverAssets) {
        const name = asset.displayName || asset.name;
        if (name !== driver && !this.departureAccepted(asset)) this.driverMorale[name] = Math.max(0, this.driverMoraleValue(name) - 3);
      }
      const agent = this.driverAgentProfile(driver);
      agent.demandMultiplier = Math.max(0.8, agent.demandMultiplier - 0.01);
      return `You confirmed the talks. ${driver}'s camp likes the openness; your drivers are less pleased.`;
    }
    return 'You did not comment. The rumour lives on.';
  }

  answerJuniorDispute(this: AppComponent, choice: TransferChoice, key: string): string {
    const junior = this.academyRoster.find(item => item.id === choice.driver);
    if (!junior) return 'He is no longer in your academy.';
    const team = choice.team ?? 'the rival team';
    const lose = (compensation: number, why: string): string => {
      this.academyRoster = this.academyRoster.filter(item => item.id !== junior.id);
      if (compensation) this.recordFinance(`Compensation from ${team} · ${junior.name}`, compensation, 'income');
      this.pushAcademyNews(`${junior.name} leaves the academy for ${team}. ${why}`);
      return `${junior.name} joins ${team}. ${why}`;
    };
    if (key === 'register' && this.canPromoteToReserve(junior)) {
      this.promoteAcademyToReserve(junior);
      return `${junior.name} signs a reserve contract and it is registered. ${team} have no case.`;
    }
    if (key === 'release') return lose(200_000, 'You accepted compensation.');
    this.recordFinance(`Legal costs · Contract Recognition Board (${junior.name})`, 100_000, 'expense');
    if (this.transferRoll(`crb-hearing|${choice.id}`) < rules.crbWinChance(junior.academySeasons)) {
      this.pushAcademyNews(`The Contract Recognition Board rules that ${junior.name} stays with ${this.selectedCareerConstructorName}.`);
      this.addCareerMail('management', 'Legal department', `Hearing won: ${junior.name} stays`, `The Contract Recognition Board recognised your agreement with ${junior.name}. Sign him to a reserve contract soon, so this does not happen again.`);
      return `The board ruled for you. ${junior.name} stays.`;
    }
    this.addCareerMail('management', 'Legal department', `Hearing lost: ${junior.name} leaves`, `The Contract Recognition Board recognised only ${team}'s contract with ${junior.name}.`);
    return lose(0, 'The Contract Recognition Board recognised only their contract.');
  }

  // ---- Next season's grid --------------------------------------------------------------------------------------

  /** Every seat for next season: confirmed, option open, new, leaving or open. */
  nextSeasonGrid(this: AppComponent): GridRow[] {
    const next = this.seasonYear + 1, racesLeft = this.racesLeftThisSeason();
    // Deals still kept quiet do not show: the paddock only hears of them through the journalists.
    const deals = this.agentTalks.rivalDeals.filter(deal => deal.year === next && deal.announced !== false);
    const own = this.selectedCareerConstructorName;
    const rows: GridRow[] = [{ team: own, own: true, seats: this.fantasyDriverAssets.map((asset, seat): GridSeat => {
      const name = asset.displayName || asset.name, contract = this.contractState(asset);
      const incoming = this.preContractAgreements.find(item => item.status === 'pending' && item.seat === seat && item.effectiveYear === next);
      if (incoming) {
        const note = this.transferRules.announcements.find(item => item.driver === incoming.driverName)?.announced ? 'Announced' : 'Signed, not announced';
        return { driver: incoming.driverName, status: 'incoming', note: `${note} · replaces ${name}` };
      }
      const leaving = deals.find(deal => deal.driver === name);
      if (leaving) return { driver: name, status: 'leaving', note: `Joins ${leaving.team}` };
      if (this.departureAccepted(asset) || this.driverReleased(asset)) return { driver: name, status: 'open', note: 'Leaves after the season' };
      if (contract.racesRemaining > racesLeft) return { driver: name, status: 'signed', note: `Until ${contract.contractEndYear ?? next}` };
      if (contract.contractOption && contract.contractOption !== 'none') return { driver: name, status: 'option', note: rules.optionLabel(contract.contractOption) };
      return { driver: name, status: 'open', note: 'Contract ends this season' };
    }) }];
    for (const team of this.constructors) {
      if (team.name === own) continue;
      const seats: GridSeat[] = team.drivers.map((driver): GridSeat => {
        const leaving = deals.find(deal => deal.driver === driver.name && deal.team !== team.name);
        if (leaving) return { driver: driver.name, status: 'leaving', note: `Joins ${leaving.team}` };
        const market = this.careerDriverMarket.find(item => item.name === driver.name);
        if (!market || market.racesRemaining > racesLeft) return { driver: driver.name, status: 'signed', note: 'Under contract' };
        if (this.hash(`${this.careerSaveId}|${this.seasonYear}|${driver.name}|team-option`) % 3 === 0) return { driver: driver.name, status: 'option', note: 'Team option' };
        return { driver: driver.name, status: 'open', note: 'Contract ends this season' };
      });
      for (const deal of deals.filter(item => item.team === team.name)) seats.push({ driver: deal.driver, status: 'incoming', note: 'Signed for next season' });
      rows.push({ team: team.name, own: false, seats });
    }
    return rows;
  }

  gridSeatLabel(this: AppComponent, status: GridSeat['status']): string {
    return status === 'signed' ? 'Confirmed' : status === 'option' ? 'Option' : status === 'incoming' ? 'New' : status === 'leaving' ? 'Leaving' : 'Open';
  }

  /** The latest open rumour about a team. */
  gridRumourFor(this: AppComponent, team: string): Rumour | undefined {
    return this.transferRules.rumours.find(item => item.team === team && !item.outcome);
  }

  /** How often a journalist was right, once stories are settled; before that, the paddock's view of them. */
  journalistRecord(this: AppComponent, index: number): string {
    const settled = this.transferRules.rumours.filter(item => item.journalist === index && item.outcome);
    if (!settled.length) return rules.reliabilityLabel(this.journalist(index).reliability);
    return `${settled.filter(item => item.outcome === 'right').length} of ${settled.length} right`;
  }

  /** Signings for next season that are not announced yet, for the board. */
  unannouncedSignings(this: AppComponent): rules.Announcement[] {
    return this.transferRules.announcements.filter(item => !item.announced);
  }
}
