import * as leagues from '../domain/leagues';
import * as moves from '../domain/league-moves';
import * as seasons from '../domain/league-seasons';
import { LEAGUE_STORIES } from '../domain/league-stories';
import type { LeagueStoryEffect, LeagueStoryFacts } from '../domain/league-stories';
import { circuitProfile } from '../domain/circuit-profiles';
import { lapsForDistance } from '../domain/race-rules';
import type { CareerMail, FantasyAsset, Race } from '../app.models';
import type { AppComponent } from '../app.component';
import { stable } from './dock.feature';
import type { DockNextStep, DockSection, DockSubPage } from './dock.feature';
import type { FlowStep, PwAction, PwFact } from './pit-wall.feature';

export type StartLeague = 'F1' | leagues.LeagueId;
export type LeagueView = 'home' | 'drivers' | 'car' | 'money' | 'world' | 'offer' | 'winter';
type SeatView = { name: string; rating: number; points: number; place: string; money: string; contract: string; future: string; open: boolean; wanted: string; stays: boolean };
type CandidateView = { name: string; team: string; rating: number; note: string };

/** "Laurens van Hoepen" is "Van Hoepen". */
export const surname = (name: string): string => { const last = /\s((?:van|von|de|der|den|di|da|dos|al|el)\s.+|\S+(?:\s(?:Jr|Sr)\.?)?)$/i.exec(name)?.[1] ?? name; return last[0].toUpperCase() + last.slice(1); };
export const placeWord = (place: number): string => `${place}${place % 100 > 10 && place % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][place % 10] ?? 'th'}`;
const limit = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
const SPEND_LABELS: Record<seasons.SpendKind, string> = { engineers: 'Engineers', travel: 'Travel and tyres', repairs: 'Repairs', drivers: 'Driver salaries', you: 'Your salary' };
const SPEND_KINDS = Object.keys(SPEND_LABELS) as seasons.SpendKind[];
/** For a season of 14 rounds. */
const STORY_ROUNDS = [2, 5, 8, 11];

/**
 * A career in a league below F1: its weekend rules, money, goals, drivers and stories, and F1 as quick results.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class LeagueFeature {
  /** True while you run a team below F1. */
  get lowerLeague(): boolean { return !!(this as unknown as AppComponent).leagueState; }
  get leagueRules(): leagues.League { return leagues.LEAGUES[(this as unknown as AppComponent).leagueState!.id]; }

  // ---- Start ----

  /** Puts the teams and the calendar of a league on the start screen. */
  chooseStartLeague(this: AppComponent, id: StartLeague): void {
    if (this.careerStarted || id === this.startLeague) return;
    this.startLeague = id;
    if (id === 'F1') { this.showF1Grid(); this.applyStartSeason(this.startSeason); return; }
    this.setOwnTeam(null);
    this.applyStartSeason(leagues.LEAGUES[id].year);
    this.showLeagueGrid(id, leagues.LEAGUES[id].teams);
  }
  showF1Grid(this: AppComponent): void {
    this.startLeague = 'F1';
    if (this.f1Grid.length) this.constructors.splice(0, this.constructors.length, ...this.f1Grid);
    this.f1Grid = [];
  }
  showLeagueGrid(this: AppComponent, id: leagues.LeagueId, teams: { name: string; rating: number; drivers: { name: string; rating: number }[] }[]): void {
    const league = leagues.LEAGUES[id], races = leagues.leagueRaces(league);
    if (!this.f1Grid.length) this.f1Grid = [...this.constructors];
    this.constructors.splice(0, this.constructors.length, ...teams.map(row => this.team(row.name, league.teams.find(team => team.name === row.name)!.color, leagues.teamPace(row.rating), leagues.LEAGUE_RELIABILITY,
      { name: row.drivers[0].name, rating: row.drivers[0].rating }, { name: row.drivers[1].name, rating: row.drivers[1].rating })));
    this.captureOriginalConstructorLineups();
    this.calendar.splice(0, this.calendar.length, ...races.map(race => ({ name: race.name, country: race.country, circuit: race.circuit })));
    this.raceWeekendDates.splice(0, this.raceWeekendDates.length, ...races.map(race => race.dateIso));
    this.raceTemperatures.splice(0, this.raceTemperatures.length, ...races.map(race => race.temperature));
  }
  /** Brings the grid and your two cars in line with what the league remembers. */
  applyLeague(this: AppComponent): void {
    const state = this.leagueState;
    if (!state) return;
    this.startLeague = state.id;
    this.showLeagueGrid(state.id, state.teams.map(team => ({ ...team, drivers: seasons.seatsOf(state, team.name) })));
  }
  /** The rest of the game reads age, talent and skills from the driver's own profiles. */
  updateLeagueProfiles(this: AppComponent): void {
    for (const { name, age, potential, rating } of this.leagueState!.drivers) {
      Object.assign(this.driverCareerProfile(name), { age, potential });
      const profile = this.driverAttributeProfile(name, rating, potential);
      if (this.driverOverallFromAttributes(profile.attributes) !== rating) profile.attributes = this.skillsForType(name, profile.type!, rating);
      profile.potential = potential;
    }
  }
  seatLeagueDrivers(this: AppComponent): void {
    const state = this.leagueState!;
    this.updateLeagueProfiles();
    const seats = seasons.seatsOf(state).map((driver, i): FantasyAsset => ({ type: `DRIVER 0${i + 1}`, name: driver.name, displayName: driver.name, detail: `${state.team} · ${this.seasonYear} race driver`, rating: driver.rating, season: this.seasonYear, constructorName: state.team }));
    this.fantasyRoster = [...seats, ...this.fantasyRoster.filter(asset => !asset.type.startsWith('DRIVER'))];
    this.driverContracts = {};
    this.ensureDriverContracts();
    for (const driver of seasons.seatsOf(state)) Object.assign(this.driverContracts[driver.name], { annualSalary: Math.max(0, driver.pay), racesRemaining: (driver.until - this.seasonYear + 1) * this.seasonRaceCount - this.completedRaces.length });
  }
  /** Turns the career that was just made into one in the chosen league: no factory, staff market, board or F1 sponsors. */
  openLeagueCareer(this: AppComponent, id: leagues.LeagueId, world?: seasons.LeagueState): void {
    const team = this.selectedCareerConstructorName;
    this.leagueState = world ?? seasons.newLeagueState(id, team, this.seasonYear, this.careerSaveId);
    this.sponsorContracts = []; this.sponsorOffers = []; this.careerDriverMarket = []; this.staffRoster = {}; this.staffOffers = []; this.commercialSpecialists = {}; this.commercialSpecialistOffers = [];
    this.carDesigns = {}; this.carParts = {}; this.rivalTeamProfiles = {}; this.rivalPaddockNews = []; this.academyProspects = []; this.managerJobOffers = []; this.seasonRivalTeam = ''; this.careerWorldEvents = [];
    this.careerMail = []; this.careerCalendarNews = []; this.careerTransactions = []; this.careerBudget = 0; this.seasonIncome = 0; this.seasonExpenses = 0; this.careerTotalIncome = 0; this.careerTotalExpenses = 0;
    this.applyLeague();
    this.seatLeagueDrivers();
    this.payLeagueBudget(0);
    const raced = this.completedRaces.length;
    if (raced) this.addCareerMail('management', 'Team owner', `Welcome to ${team}`, `You start after round ${raced} of ${this.seasonRaceCount}. We are ${placeWord(this.leaguePlace())}, and the points so far stay with the team. ${this.leagueGoalText()} There is ${this.shortMoney(this.leagueState.budget)} for the rest of the season.`);
    else this.addCareerMail('management', 'Team owner', `Welcome to ${team}`, `Every ${id} team runs the same car, so the drivers, the engineers and the setup make the difference. ${this.leagueGoalText()} Your money for the season is ${this.shortMoney(this.leagueState.budget)}. When it is gone, it is gone.`);
    this.save();
  }
  /** Every payment in for a new season, one by one. `left` is what the owner lets you keep from last season. */
  payLeagueBudget(this: AppComponent, left: number): void {
    const state = this.leagueState!;
    this.careerBudget = 0;
    // Whoever comes in during a season gets the money for the rounds that are left.
    const share = (this.seasonRaceCount - this.completedRaces.length) / this.seasonRaceCount;
    const total = seasons.openBudget(state, left), money = (amount: number, label: string) => { if (amount > 0) this.recordFinance(label, Math.round(amount * share), 'income'); };
    state.budget = Math.round(state.budget * share);
    const deals = state.deals.reduce((sum, deal) => sum + deal.money, 0), seats = seasons.seatsOf(state);
    money(left, 'Left from last season');
    money(total - left - deals - seats.reduce((sum, driver) => sum + Math.max(0, -driver.pay), 0), 'Season money from the owner');
    for (const deal of state.deals) money(deal.money, `Sponsor: ${deal.name}`);
    for (const driver of seats) money(-driver.pay, driver.junior ? `${driver.junior} pays for the seat of ${driver.name}` : `${driver.name} pays for his seat`);
  }
  leagueGoalText(this: AppComponent): string { return `The owner wants: ${this.leagueState!.goals.map(goal => this.leagueGoalLabel(goal).toLowerCase().replace(/f(\d)/, 'F$1')).join(', ')}.`; }

  // ---- The race weekend ----

  /** The next race in a short line: "Saudi Arabian GP" in F1, "Saudi Arabia" in a lower league. */
  raceLabel(this: AppComponent): string { return this.lowerLeague ? leagues.racePlace(this.nextRace.name) : `${this.nextRace.name} GP`; }
  leagueSprintLaps(this: AppComponent): number { return lapsForDistance(circuitProfile(this.nextRace.name, this.nextRace.circuit), this.leagueRules.sprintKm); }
  /** The league's own points for pole and the fastest lap, on top of the points of the feature race. */
  addLeagueBonus(this: AppComponent, race: Race): void {
    const { polePoints, fastestLapPoints } = this.leagueRules, pole = this.qualifyingDisplayResults[0];
    for (const result of [...race.results, ...race.fantasyResults]) {
      const bonus = (pole && result.name === pole.name ? polePoints : 0) + (result.fastestLap && result.status !== 'DNF' && result.position <= 10 ? fastestLapPoints : 0);
      if (bonus) { result.bonusPoints = bonus; result.points += bonus; }
    }
    race.fantasyPoints = race.fantasyResults.reduce((sum, result) => sum + result.points, 0);
  }
  spendLeagueMoney(this: AppComponent, kind: seasons.SpendKind, label: string, amount: number): void {
    const state = this.leagueState!, cost = Math.round(amount);
    if (cost <= 0) return;
    if (cost > this.careerBudget) state.broke = true;
    state.spent[kind] += cost;
    this.recordFinance(label, cost, 'expense');
  }
  /** Everything that follows a feature race. */
  commitLeagueRace(this: AppComponent, race: Race, earlierMail: Set<string>): void {
    const state = this.leagueState!, rounds = this.seasonRaceCount;
    this.addLeagueBonus(race);
    this.addSprintToRace(race);
    this.powerUnitStates = {}; this.aiPowerUnits = {};
    this.updateDriverMoraleAfterRace(race);
    this.liftFromMemories(race);
    if (race.round === 1) this.fillLeagueDeals();
    this.payLeagueRound(race);
    const best = Math.min(...race.fantasyResults.map(row => row.status === 'DNF' ? this.constructors.length * 2 : row.position));
    // Better or worse than a car of this strength should do. A well-known name gains more slowly.
    const better = seasons.rankOf(state) * 1.5 - best;
    if (better <= -4 || better >= 4 && race.round % (state.reputation >= 60 ? 3 : 2) === 0) state.reputation = limit(state.reputation + Math.sign(better), 0, 100);
    const { liveSnapshots: _snapshots, ...archived } = race;
    this.wingLevelChoice = 'auto';
    this.completedRaces = [...this.completedRaces, archived];
    for (const contract of Object.values(this.driverContracts)) contract.racesRemaining = Math.max(0, contract.racesRemaining - 1);
    this.expireOverdueCareerDecisions(race.round);
    state.openSeat = null;
    const today = this.calendarDateIsoForRound(race.round) ?? this.careerCalendarDateIso;
    seasons.playF1Until(state, this.seasonYear, today, this.careerSaveId);
    seasons.playOthersUntil(state, this.seasonYear, today, this.careerSaveId);
    if (state.broke && state.crew !== 'small') {
      state.crew = 'small';
      this.addCareerMail('management', 'Team owner', 'The money is gone', 'There is nothing left for this season. Part of the engineers go home, and we finish the year with a small group. Look at Finances before you decide about next season.', race.round);
    }
    if (race.round < rounds && this.leagueStoryRounds().includes(race.round)) this.startNextLeagueStory();
    if (this.seasonComplete) this.showSeasonSummary = true;
    this.clearQualifying();
    this.spreadNewMail(earlierMail, race.round);
    this.save();
  }
  payLeagueRound(this: AppComponent, race: Race): void {
    const state = this.leagueState!, rounds = this.seasonRaceCount, costs = seasons.costsOf(state.id);
    this.spendLeagueMoney('engineers', 'Engineers', costs.crew(state.crew) / rounds);
    this.spendLeagueMoney('travel', 'Travel and tyres', costs.travel / rounds);
    this.spendLeagueMoney('you', 'Your salary', state.salary / rounds);
    this.spendLeagueMoney('drivers', 'Driver salaries', seasons.seatsOf(state).reduce((sum, driver) => sum + Math.max(0, driver.pay), 0) / rounds);
    this.spendLeagueMoney('repairs', 'Repairs and checks', race.fantasyResults.reduce((sum, row) => sum + costs.service + (row.status === 'DNF' ? costs.crash : 0), 0));
  }
  leagueTeamRating(this: AppComponent, team = this.leagueState!.team): number { return this.leagueState!.teams.find(row => row.name === team)?.rating ?? 75; }
  /** A bigger or smaller group of engineers, from the next round on. */
  setLeagueCrew(this: AppComponent, crew: seasons.Crew): void {
    if (!this.leagueState || !this.canManageTeamOrders) return;
    this.leagueState.crew = crew;
    this.save();
  }

  // ---- Sponsors ----

  leagueDealOffers(this: AppComponent): seasons.DealOffer[] {
    const state = this.leagueState!;
    return state.deals.length >= seasons.DEAL_PLACES || this.seasonComplete ? [] : stable(this, 'league-deals', seasons.dealOffers(state, this.seasonYear, this.careerSaveId));
  }
  /** The first season pays for the rounds that are left. */
  signLeagueDeal(this: AppComponent, name: string): void {
    const state = this.leagueState!, offer = this.leagueDealOffers().find(item => item.name === name);
    if (!offer) return;
    const now = Math.round(offer.money * (this.seasonRaceCount - this.completedRaces.length) / this.seasonRaceCount);
    state.deals = [...state.deals, { name: offer.name, money: offer.money, until: this.seasonYear + offer.years - 1, driver: '' }];
    this.addLeagueMoney(`Sponsor: ${offer.name}`, now);
    this.save();
  }
  /** A place nobody chose a sponsor for before the first race goes to the one that pays most. */
  fillLeagueDeals(this: AppComponent): void {
    for (let offers = this.leagueDealOffers(); offers.length; offers = this.leagueDealOffers()) {
      const best = [...offers].sort((a, b) => b.money - a.money)[0];
      this.signLeagueDeal(best.name);
      this.addCareerMail('management', 'Team owner', `${best.name} joins as a sponsor`, `Nobody had picked a sponsor for the free place, so I signed ${best.name}: ${this.shortMoney(best.money)} a season, until the end of ${this.seasonYear + best.years - 1}.`);
    }
  }
  /** Money that comes in or falls away during the season. It changes what you can spend, not what you spent. */
  addLeagueMoney(this: AppComponent, label: string, amount: number): void {
    const value = Math.round(amount);
    if (!value) return;
    if (-value > this.careerBudget) this.leagueState!.broke = true;
    this.leagueState!.budget += value;
    this.recordFinance(label, Math.abs(value), value > 0 ? 'income' : 'expense');
  }

  // ---- Stories ----

  /** The rounds after which something happens this season: two or three of them. */
  leagueStoryRounds(this: AppComponent): number[] {
    const skip = this.hash(`${this.careerSaveId}|league-stories|${this.seasonYear}`) % 8;
    return STORY_ROUNDS.map(round => Math.round(round * this.seasonRaceCount / 14)).filter((_, i) => i !== skip % 4 && !(skip >= 4 && i === (skip + 1) % 4));
  }
  /** Who and what a story would be about now, or null when it does not fit. */
  leagueStoryFacts(this: AppComponent, kind: string): LeagueStoryFacts | null {
    const state = this.leagueState!, seats = seasons.seatsOf(state), key = `${this.careerSaveId}|${kind}|${this.seasonYear}|${this.completedRaces.length}`;
    const left = (this.seasonRaceCount - this.completedRaces.length) / this.seasonRaceCount, round = (amount: number) => Math.max(5_000, Math.round(amount / 5_000) * 5_000);
    const { money } = this.leagueRules, team = state.f1.teams[this.hash(key) % state.f1.teams.length].name;
    const about = (driver: seasons.LeagueDriver, money: number, f1Team = team): LeagueStoryFacts => ({ driver: driver.name, mate: seats.find(item => item !== driver)!.name, f1Team, sponsor: '', money: round(money) });
    const deal = state.deals.find(item => !item.driver);
    if (kind === 'sponsor-stops') return deal ? { ...about(seats[0], deal.money * left), sponsor: deal.name } : null;
    if (kind === 'sponsor-day') return state.deals.length ? { ...about(seats[0], 30_000 * money), sponsor: state.deals[0].name } : null;
    // F1 only looks in the league right below it.
    if (kind === 'f1-wants-driver') { if (state.id !== leagues.LADDER[0]) return null; const star = seats.filter(driver => driver.rating >= 75).sort((a, b) => b.rating - a.rating)[0]; return star && left > 0.3 ? about(star, 150_000 * money, star.junior || team) : null; }
    if (kind === 'family') { const payer = seats.find(driver => driver.pay < -50_000 * money && !driver.junior) ?? (seats.every(driver => driver.pay < 0) ? seats[0] : null); return payer ? about(payer, -payer.pay * 0.25) : null; }
    if (kind === 'junior-dropped') { const junior = seats.find(driver => driver.junior); return junior ? about(junior, -junior.pay * left, junior.junior) : null; }
    return kind === 'engineer-offer' ? about(seats[0], 60_000 * money) : kind === 'teammates' ? about(seats[this.hash(key) % 2], 8_000 * money) : kind === 'old-parts' ? about(seats[0], 35_000 * money) : null;
  }
  /** Prefers what has not happened to you for the longest time. */
  startNextLeagueStory(this: AppComponent): void {
    const log = this.leagueState!.storyLog, last = (kind: string) => log.map(entry => entry.split('|')[0]).lastIndexOf(kind);
    const kinds = Object.keys(LEAGUE_STORIES).sort((a, b) => last(a) - last(b) || this.hash(`${this.careerSaveId}|${this.seasonYear}|${a}`) - this.hash(`${this.careerSaveId}|${this.seasonYear}|${b}`));
    kinds.find(kind => this.startLeagueStory(kind));
  }
  startLeagueStory(this: AppComponent, kind: string): boolean {
    const state = this.leagueState!, facts = this.leagueStoryFacts(kind);
    if (!facts || state.story) return false;
    const story = LEAGUE_STORIES[kind], letter = story.letter(facts), eventKey = `league-story-${kind}-${this.seasonYear}-${this.completedRaces.length}`;
    this.addCareerActionMail(eventKey, story.sender(facts), letter.subject, letter.body, { kind: 'story', label: 'Answer', options: story.options(facts).map(({ key, label }) => ({ key, label })) });
    const mail = this.careerMail.find(item => item.eventKey === eventKey);
    if (!mail) return false;
    state.story = { mailId: mail.id, kind, facts };
    state.storyLog = [...state.storyLog, `${kind}|${this.seasonYear}|${this.completedRaces.length}`].slice(-80);
    return true;
  }
  /** Without an answer the last option happens. */
  answerLeagueStory(this: AppComponent, mailId: string, key = ''): void {
    const state = this.leagueState!, story = state.story, action = this.careerMail.find(item => item.id === mailId)?.action;
    if (!story || story.mailId !== mailId || !action) return;
    const options = LEAGUE_STORIES[story.kind].options(story.facts), option = key ? options.find(item => item.key === key) : options[options.length - 1];
    if (!option) return;
    // The grid and the sprint result hold his name, so a driver cannot leave before the weekend is over.
    if (option.effect.special === 'driver-leaves' && this.leagueWeekendStarted()) {
      this.toast = 'He can leave after this race weekend. Answer when it is over.';
      setTimeout(() => this.toast = '', 4200);
      return;
    }
    state.story = null;
    action.resolved = true;
    const extra = this.applyLeagueStory(option.effect, story.facts, option.key);
    action.result = `${key ? `Your answer: ${option.label}.` : 'You did not answer.'} ${option.effect.result}${extra}`;
    this.save();
  }
  /** What happens when a story mail stays unanswered. */
  leagueStoryIgnored(this: AppComponent, mail: CareerMail): string { return mail.action?.resolved || !mail.action?.options?.length ? '' : `Without an answer: ${mail.action.options[mail.action.options.length - 1].label.toLowerCase()}.`; }
  applyLeagueStory(this: AppComponent, effect: LeagueStoryEffect, facts: LeagueStoryFacts, key: string): string {
    const state = this.leagueState!, driver = state.drivers.find(item => item.name === facts.driver && item.team === state.team);
    const mood = (name: string, change = 0) => { if (change) this.driverMorale[name] = limit(this.driverMoraleValue(name) + change, 0, 100); };
    if (effect.money) this.addLeagueMoney(effect.label ?? '', effect.money);
    state.reputation = limit(state.reputation + (effect.reputation ?? 0), 0, 100);
    mood(facts.driver, effect.mood); mood(facts.mate, effect.mateMood);
    if (effect.special === 'sponsor-gone') state.deals = state.deals.flatMap(deal => deal.name !== facts.sponsor ? deal : key === 'half' ? { ...deal, until: this.seasonYear } : []);
    if (effect.special === 'junior-stays-free' && driver) { driver.junior = ''; driver.pay = 0; }
    if (effect.special === 'half-price' && driver) { driver.junior = ''; driver.pay = Math.round(driver.pay / 2); }
    if (effect.special === 'engineer-leaves') { const team = state.teams.find(row => row.name === state.team)!; team.rating = Math.max(62, team.rating - 1); this.applyLeague(); }
    if (effect.special === 'driver-leaves' && driver) {
      const next = state.drivers.filter(item => !item.team).sort((a, b) => b.rating - a.rating)[0];
      if (!next) return '';
      // He takes over the seat, so the order of the two cars stays.
      state.drivers = state.drivers.filter(item => item !== next).map(item => item === driver ? { ...next, team: state.team, until: this.seasonYear, pay: 0 } : item);
      state.promoted = [...state.promoted, { name: driver.name, team: facts.f1Team, year: this.seasonYear, league: 'F1' }];
      state.f1.reserves = [...state.f1.reserves, { name: driver.name, rating: driver.rating, potential: driver.potential, age: driver.age, team: facts.f1Team, since: this.seasonYear }];
      this.applyLeague();
      const before = this.seatNames();
      this.seatLeagueDrivers();
      this.showSignings(before);
      return ` ${next.name} takes his seat until the end of the season.`;
    }
    return '';
  }

  // ---- Next season ----

  leagueCandidates(this: AppComponent, seat: number): CandidateView[] {
    const state = this.leagueState!, mine = seasons.seatsOf(state)[seat];
    if (!mine || mine.until > this.seasonYear) return [];
    const all = seasons.candidates(state, this.seasonYear).filter(driver => driver.name !== state.wanted[1 - seat]);
    // The three best, and then drivers without a seat, who are often cheaper.
    const rows = [...new Set([...all.slice(0, 3), ...all.filter(driver => !driver.team)])].slice(0, 5);
    return stable(this, `league-candidates-${seat}`, rows.map(driver => ({ name: driver.name, team: driver.team, rating: driver.rating, note: `${driver.team || 'No seat now'}, ${driver.age} years old. ${this.leaguePay(driver, true)}` })));
  }
  /** Pressing the chosen driver again leaves the choice to the team. Your own driver can be chosen as well. */
  chooseLeagueDriver(this: AppComponent, seat: number, name: string): void {
    const state = this.leagueState!, mine = seasons.seatsOf(state)[seat];
    if (!mine || mine.until > this.seasonYear || mine.name !== name && !this.leagueCandidates(seat).some(row => row.name === name)) return;
    state.wanted[seat] = state.wanted[seat] === name ? '' : name;
    this.save();
  }
  leaguePay(this: AppComponent, driver: seasons.LeagueDriver, asks = false): string {
    const amount = this.shortMoney(Math.abs(driver.pay));
    if (driver.junior) return `${driver.junior} junior: they pay ${amount} for his seat`;
    if (!driver.pay) return 'Drives for free';
    return driver.pay < 0 ? `Pays ${amount} for his seat` : `${asks ? 'Asks about' : 'Earns'} ${amount} a season`;
  }
  /** The winter between two seasons of a lower league. The finished season is already in the archive. */
  startLeagueYear(this: AppComponent, earlierMail: Set<string>): void {
    this.reviewLeagueSeason();
    const state = this.leagueState!, year = this.seasonYear, place = this.leaguePlace(), rank = seasons.rankOf(state), goals = state.goals, from = state.id;
    const teams = this.leagueTeams().map(({ name, points }) => ({ name, points })), drivers = this.driverStandings.map(({ name, points }) => ({ name, points }));
    // Somebody who was fired and did not choose takes the first job that was offered.
    if (state.fired && !state.signed) state.signed = state.offers[0];
    const { signed } = state;
    seasons.playF1Until(state, year, `${year}-12-31`, this.careerSaveId);
    seasons.playOthersUntil(state, year, `${year}-12-31`, this.careerSaveId);
    const left = Math.min(seasons.costsOf(from).kept, this.careerBudget);
    const news = moves.winter(state, { year, seed: this.careerSaveId, teams, drivers });
    const met = goals.filter(goal => seasons.goalMet(state, goal, place, year));
    state.reputation = moves.reputationAfter(state.reputation, { met: met.length, goals: goals.length, risen: state.promoted.filter(row => row.year === year).length, rank, place });
    state.years = [...state.years, { year, place, met: met.length, goals: goals.length }];
    state.story = null;
    this.seasonYear += 1;
    this.seasonIncome = 0; this.seasonExpenses = 0; this.seasonEndBonus = 0;
    this.resetForNewSeason();
    if (signed?.league === 'F1') { this.startF1Job(signed); return; }
    if (signed) this.startLeagueJob(signed);
    else {
      state.goals = seasons.newGoals(state, this.seasonYear);
      state.salary = Math.max(state.salary, seasons.managerSalary(this.leagueTeamRating(), state.id));
    }
    this.applyLeague();
    const before = this.seatNames();
    this.seatLeagueDrivers();
    if (!signed) this.showSignings(before);
    this.payLeagueBudget(signed ? 0 : left);
    this.activeDockSection = 'hq';
    this.careerHqTab = 'winter';
    const names = (list: string[]) => list.join(' and ');
    if (signed) this.addCareerMail('management', 'Team owner', `Welcome to ${state.team}`, `${this.leagueGoalText()} Your drivers are ${names(seasons.seatsOf(state).map(driver => driver.name))}, and there is ${this.shortMoney(state.budget)} to spend.`);
    else {
      this.addLeagueMoney(`For ${names(state.moves.rows.filter(row => row.tag === 'yours' && row.kind === 'up').map(row => row.name))}, who moved up`, news.fee);
      this.addCareerMail('management', 'Team owner', `Our goals for ${this.seasonYear}`, `You reached ${met.length} of ${goals.length} goals last season${met.length ? `: ${met.map(goal => this.leagueGoalLabel(goal).toLowerCase().replace(/f(\d)/, 'F$1')).join(', ')}` : ''}. ${this.leagueGoalText()} There is ${this.shortMoney(state.budget)} to spend.${state.deals.length < seasons.DEAL_PLACES ? ' One of the places for a sponsor is free. Choose one under Finances before the first race.' : ''}`);
      const up = state.moves.rows.filter(row => row.fromLeague === from && row.kind === 'up' && row.to);
      this.addCareerMail('management', 'Team manager', `The drivers of ${this.seasonYear}`, [
        `${drivers[0]?.name} won the title and may not race in ${from} again.`,
        ...up.map(row => `${row.name} goes to ${row.toLeague}: ${row.to}.`), up.length ? '' : `No ${from} driver found a seat in ${this.leagueAbove()} this winter.`,
        news.lost.length ? `${names(news.lost)} left our team.` : '', news.joined.length ? `${names(news.joined)} ${news.joined.length > 1 ? 'join' : 'joins'} us.` : 'We keep both drivers.',
      ].filter(Boolean).join(' '));
    }
    const { title, sub } = this.leagueWinterHero();
    this.careerCalendarNews = [{ date: this.careerCalendarDateIso, title: `The ${this.seasonYear} season begins`, detail: `${title}. ${sub}`, kind: 'event' as const }, ...this.careerCalendarNews].slice(0, 30);
    this.spreadNewMail(earlierMail, 0);
    this.save();
    this.toast = `Welcome to the ${this.seasonYear} season.`; setTimeout(() => this.toast = '', 4500);
  }

  // ---- Screens ----

  /** Which page of a lower league is open. The F1 pages for staff, buildings, the market and the board do not exist here. */
  leagueView(this: AppComponent): LeagueView | '' {
    if (this.freeAgent) return 'world';
    if (!this.leagueState) return this.parkedLeagues && this.activeTab === 'career' && this.careerHqTab === 'world' ? 'world' : '';
    switch (this.activeTab as string) {
      case 'career': return this.careerHqTab === 'world' || this.careerHqTab === 'offer' && this.leagueOffer() || this.careerHqTab === 'winter' && this.leagueState.moves.year === this.seasonYear ? this.careerHqTab as LeagueView : 'home';
      case 'team': case 'drivers': case 'staff': case 'market': return 'drivers';
      case 'development': return 'car';
      case 'history': return 'money';
      default: return '';
    }
  }
  leaguePlace(this: AppComponent): number { return this.championshipStandings.findIndex(row => row.fantasy) + 1; }
  leagueHero(this: AppComponent): { section: string; page: string; title: string; sub: string; race: boolean } {
    const state = this.leagueWorldState!, view = this.leagueView(), hero = (section: string, page: string, title: string, sub: string) => ({ section, page, title, sub, race: view === 'home' });
    if (view === 'drivers') return hero('Team', 'Drivers', 'Your drivers', 'Fast drivers cost money, others pay for their seat. Contracts run one or two seasons.');
    if (view === 'car') return hero('Car', '', 'The same car', `Every ${state.id} team buys this car from one factory. Engineers and setup make the difference.`);
    if (view === 'money') return hero('Finances', '', `${this.shortMoney(this.careerBudget)} left`, `For ${this.seasonRaceCount - this.completedRaces.length} more race weekends`);
    if (view === 'world') {
      const league = this.leagueWorldTab(), races = this.leagueQuickRaces(league), race = races[races.length - 1];
      return hero('Season', 'Other leagues', race ? `${surname(race.results[0].name)} wins ${leagues.racePlace(race.race)}` : `${league} starts soon`, this.freeAgent ? `What happens in ${league} while you look for a team.` : `What happened in ${league} while you raced in ${this.leagueState?.id ?? 'F1'}.`);
    }
    if (view === 'winter') { const { title, sub } = this.leagueWinterHero(); return hero(state.id, 'Winter, driver moves', title, sub); }
    if (view === 'offer') { const { page, title, sub } = this.leagueOfferHero(); return hero('Job offer', page, title, sub); }
    const days = this.calendarDaysUntilRaceWeekend, page = `${state.team}, season ${this.seasonYear - state.since + 1}`;
    if (this.seasonComplete) return hero(state.id, page, 'Season done', `${state.team} finished ${placeWord(this.leaguePlace())} in ${this.seasonYear}.${state.signed ? ` You start at ${state.signed.team} in ${state.signed.league} after the winter.` : ''}`);
    return hero(state.id, page, days > 0 ? `${leagues.racePlace(this.nextRace.name)} in ${days} day${days === 1 ? '' : 's'}` : `${leagues.racePlace(this.nextRace.name)} this week`, `Round ${this.nextRound} of ${this.seasonRaceCount}. Sprint race on Saturday, feature race on Sunday.`);
  }
  leagueFacts(this: AppComponent): PwFact[] {
    if (!this.leagueState) return [{ label: 'Budget', value: this.shortMoney(this.careerBudget) }];
    return [{ label: 'Budget', value: this.shortMoney(this.careerBudget), tone: this.leagueShortfall() ? 'warn' : '' }, { label: 'Standing', value: this.completedRaces.length ? placeWord(this.leaguePlace()) : '–' }, { label: 'Reputation', value: String(this.leagueState!.reputation) }];
  }
  leagueActions(this: AppComponent): PwAction[] { return this.leagueView() === 'home' ? [{ key: 'compare', label: 'Compare teams' }, ...(this.leagueState!.moves.year === this.seasonYear && !this.completedRaces.length ? [{ key: 'league-winter', label: 'Winter moves' }] : [])] : []; }
  leagueRoad(this: AppComponent): { league: string; text: string; color: string; own: boolean }[] {
    const state = this.leagueState!, leader = state.f1.races.length ? seasons.f1Table(state).teams[0].name : '';
    const place = this.completedRaces.length ? `${placeWord(this.leaguePlace())} with ${state.team}` : `with ${state.team}`;
    return stable(this, 'league-road', [
      { league: 'F1', text: leader ? `${leader} leads the teams` : `${state.f1.teams.length} teams`, color: state.f1.teams.find(team => team.name === leader)?.color ?? '#b9bcc7', own: false },
      ...leagues.LADDER.map(id => {
        if (id === state.id) return { league: id as string, text: `You are here, ${place}`, color: this.teamColor(state.team), own: true };
        const other = state.others.find(row => row.id === id)!, first = other.races.length ? seasons.quickTable(other).teams[0].name : '';
        return { league: id as string, text: first ? `${first} leads the teams` : `${other.teams.length} teams`, color: first ? this.leagueColor(id, first) : '#b9bcc7', own: false };
      }),
    ]);
  }
  leagueTeams(this: AppComponent): { name: string; points: number; color: string; own: boolean }[] {
    return stable(this, 'league-teams', this.championshipStandings.map(row => ({ name: row.fantasy ? this.leagueState!.team : row.name, points: row.points, color: this.teamColor(row.fantasy ? this.leagueState!.team : row.name), own: !!row.fantasy })));
  }
  leagueSeats(this: AppComponent): SeatView[] {
    const state = this.leagueState!, table = this.driverStandings;
    return stable(this, 'league-seats', seasons.seatsOf(state).map((driver, i): SeatView => {
      const at = table.findIndex(row => row.name === driver.name), room = driver.potential - driver.rating;
      return { name: driver.name, rating: driver.rating, points: table[at]?.points ?? 0, place: this.completedRaces.length && at >= 0 ? placeWord(at + 1) : '–', money: this.leaguePay(driver),
        contract: driver.until > this.seasonYear ? `Signed until the end of ${driver.until}` : `His contract ends this season`,
        future: driver.potential >= 80 ? 'Your engineers think he can make it to F1' : room >= 4 ? 'He can still get better' : 'He is close to his best', open: driver.until <= this.seasonYear, wanted: state.wanted[i], stays: state.wanted[i] === driver.name };
    }));
  }
  leagueGoalLabel(this: AppComponent, goal: seasons.LeagueGoal): string {
    return goal.key === 'promote' ? `Bring a driver to ${this.leagueAbove()}` : goal.key === 'budget' ? 'Stay within budget' : goal.key === 'title' ? 'Win the title' : goal.key === 'best' ? `Beat your best: finish ${placeWord(goal.place)}` : `Finish in the top ${goal.place}`;
  }
  /** What the rest of the season costs more than there is, or 0. */
  leagueShortfall(this: AppComponent): number {
    const state = this.leagueState!, left = (this.seasonRaceCount - this.completedRaces.length) / this.seasonRaceCount, costs = seasons.costsOf(state.id);
    const drivers = seasons.seatsOf(state).reduce((sum, driver) => sum + Math.max(0, driver.pay), 0), service = costs.service * 2 * this.seasonRaceCount;
    return Math.max(0, Math.round((costs.crew(state.crew) + costs.travel + state.salary + drivers + service) * left - this.careerBudget));
  }
  leagueGoals(this: AppComponent): { title: string; note: string; good: boolean }[] {
    const state = this.leagueState!, place = this.leaguePlace(), raced = this.completedRaces.length > 0;
    const own = this.driverStandings.map((row, i) => ({ ...row, place: i + 1 })).find(row => row.fantasy), short = this.leagueShortfall();
    const gone = state.promoted.find(row => row.year === this.seasonYear), above = this.leagueAbove();
    return stable(this, 'league-goals', state.goals.map(goal => {
      const title = this.leagueGoalLabel(goal);
      if (goal.key === 'budget') return { title, note: state.broke ? 'The money ran out' : short ? `${this.shortMoney(short)} short at this pace` : 'On track', good: !state.broke && !short };
      if (goal.key === 'promote') return { title, good: !!gone || raced && !!own && own.place <= (above === 'F1' ? 3 : 6), note: gone ? `${surname(gone.name)} went to ${gone.team}` : raced && own ? `${above} looks at the first ${above === 'F1' ? 'three' : 'six'}. ${surname(own.name)} is ${placeWord(own.place)}` : `${above} looks at the first ${above === 'F1' ? 'three' : 'six'} of the season` };
      return { title, note: raced ? `Now ${placeWord(place)}` : 'The season has not started', good: raced && place <= goal.place };
    }));
  }
  leagueMoney(this: AppComponent) {
    const state = this.leagueState!, spent = SPEND_KINDS.reduce((sum, kind) => sum + state.spent[kind], 0);
    return stable(this, 'league-money', { spent, budget: state.budget, percent: state.budget ? limit(spent / state.budget * 100, 0, 100) : 0, short: this.leagueShortfall(),
      rows: SPEND_KINDS.filter(kind => kind !== 'drivers' || state.spent.drivers).map(kind => ({ label: SPEND_LABELS[kind], amount: state.spent[kind] })) });
  }
  leagueCrews(this: AppComponent): { key: seasons.Crew; label: string; cost: number; note: string; chosen: boolean }[] {
    const notes = { small: 'A little slower than now with a normal group', normal: 'What most teams have', strong: 'Finds a bit more time in every session' };
    return stable(this, 'league-crews', (Object.keys(seasons.CREWS) as seasons.Crew[]).map(key => ({ key, label: seasons.CREWS[key].label, cost: seasons.costsOf(this.leagueState!.id).crew(key), note: notes[key], chosen: this.leagueState!.crew === key })));
  }
  leagueRatings(this: AppComponent): { name: string; rating: number; color: string; own: boolean }[] {
    const state = this.leagueState!;
    return stable(this, 'league-ratings', [...state.teams].sort((a, b) => b.rating - a.rating).map(row => ({ ...row, color: this.teamColor(row.name), own: row.name === state.team })));
  }
  /** The leagues you do not race in, and which of them is open. */
  leagueWorldTabs(this: AppComponent): { league: seasons.AnyLeague; own: boolean; open: boolean }[] {
    const own = this.ownLeague(), open = this.leagueWorldTab();
    return stable(this, 'league-tabs', (['F1', ...leagues.LADDER] as seasons.AnyLeague[]).map(league => ({ league, own: league === own, open: league === open })));
  }
  /** The league you work in, or nothing while you have no team. */
  ownLeague(this: AppComponent): seasons.AnyLeague | '' { return this.freeAgent ? '' : this.leagueState?.id ?? 'F1'; }
  leagueWorldTab(this: AppComponent): seasons.AnyLeague {
    const own = this.ownLeague();
    return this.leagueWorldChoice !== own ? this.leagueWorldChoice : own === 'F1' ? leagues.LADDER[0] : 'F1';
  }
  openLeagueWorld(this: AppComponent, league: seasons.AnyLeague): void { if (league === this.ownLeague()) this.navigateDock('season', 'standings'); else this.leagueWorldChoice = league; }
  leagueQuickRaces(this: AppComponent, league: seasons.AnyLeague): seasons.QuickRound[] { const state = this.leagueWorldState!; return league === 'F1' ? state.f1.races : state.others.find(row => row.id === league)!.races; }
  /** Where a driver you know is now. */
  whereIsDriver(this: AppComponent, name: string): string {
    const state = this.leagueWorldState!, seat = this.leagueState ? state.f1.teams.find(team => team.drivers.some(driver => driver.name === name))?.name : this.raceSeats().get(name), reserve = state.f1.reserves.find(driver => driver.name === name);
    if (seat) {
      const table = this.leagueState ? seasons.f1Table(state).drivers : this.driverStandings, raced = this.leagueState ? state.f1.races.length : this.completedRaces.length;
      return raced ? `Now ${placeWord(table.findIndex(row => row.name === name) + 1)} in F1 with ${seat}.` : `Now in F1 with ${seat}.`;
    }
    if (reserve) return `Now a reserve driver of ${reserve.team} in F1.`;
    for (const id of leagues.LADDER) {
      const grid = moves.gridOf(state, id), driver = grid.drivers.find(row => row.name === name);
      if (!driver) continue;
      const table = grid === state ? this.driverStandings : seasons.quickTable(state.others.find(row => row.id === id)!).drivers, raced = grid === state ? this.completedRaces.length : this.leagueQuickRaces(id).length;
      return !driver.team ? `Now without a seat in ${id}.` : raced ? `Now ${placeWord(table.findIndex(row => row.name === name) + 1)} in ${id} with ${driver.team}.` : `Now in ${id} with ${driver.team}.`;
    }
    return '';
  }
  /** The last round and the table of another league, and the people you know there. */
  leagueWorld(this: AppComponent) {
    const state = this.leagueWorldState!, league = this.leagueWorldTab(), races = this.leagueQuickRaces(league), race = races[races.length - 1], color = (team: string) => this.leagueColor(league, team);
    const table = league === 'F1' ? seasons.f1Table(state) : seasons.quickTable(state.others.find(row => row.id === league)!), known = [...state.promoted].reverse();
    const people = known.filter((row, i) => known.findIndex(item => item.name === row.name) === i).slice(0, 4).map(row => ({ name: row.name, text: `Drove for you until ${row.year}. ${this.whereIsDriver(row.name) || `Went to ${row.team}.`}` }));
    const last = league === 'F1' ? state.f1.history[state.f1.history.length - 1] : [...state.tables].reverse().find(row => row.id === league);
    return stable(this, 'league-world', {
      league, race: race ? leagues.racePlace(race.race) : '', rounds: races.length, sprint: race?.sprint?.length ? `${race.sprint[0].name} won the sprint race.` : '',
      quali: (race?.quali ?? []).slice(0, 8).map((row, i) => ({ name: surname(row.name), color: color(row.team), value: i ? `+${row.gap.toFixed(3)}` : this.formatLapTime(race.pole) })),
      results: (race?.results ?? []).slice(0, 8).map(row => ({ name: surname(row.name), color: color(row.team), value: `${row.points} point${row.points === 1 ? '' : 's'}` })),
      teams: table.teams.slice(0, 8).map(row => ({ name: row.name, color: color(row.name), value: String(row.points) })),
      last: last?.drivers.length && last.teams.length ? last : null, people,
    });
  }
  leagueDockPages(this: AppComponent, section: DockSection): DockSubPage[] {
    const view = this.leagueView(), page = (tab: string, label: string, icon: string, badge: number, note: string, active: boolean): DockSubPage => ({ section, tab, carView: undefined, label, icon, badge, note, active });
    if (section === 'team') return [page('drivers', 'Drivers', '♙', 0, 'Your two seats, now and next season', view === 'drivers')];
    if (section === 'car') return [page('development', 'Car', '▣', 0, 'Engineers and how you compare', view === 'car')];
    if (section === 'business') { const free = this.leagueDealOffers().length ? 1 : 0; return [page('finances', 'Money for this season', '€', free, free ? 'A place for a sponsor is free' : `${this.shortMoney(this.careerBudget)} left`, view === 'money')]; }
    const days = this.calendarDaysUntilRaceWeekend;
    return [
      page('calendar', 'Calendar', '▦', 0, this.seasonComplete ? 'Season finished' : days ? `${leagues.racePlace(this.nextRace.name)} in ${days} day${days === 1 ? '' : 's'}` : `${leagues.racePlace(this.nextRace.name)}, race week now`, this.activeTab === 'calendar'),
      page('standings', 'Standings', '🏆', 0, this.completedRaces.length ? `${placeWord(this.leaguePlace())} of ${this.constructors.length}` : 'Tables and statistics', this.activeTab === 'standings'),
      page('world', 'Other leagues', '◎', 0, `What happens in ${['F1', ...leagues.LADDER].filter(id => id !== this.leagueState!.id).join(', ')}`, view === 'world'),
    ];
  }

  /** The seven steps of a weekend with one qualifying and two races. */
  leagueWeekendFlow(this: AppComponent): FlowStep[] {
    const stage = this.raceStage(), done = stage === 'results', sprint = done ? this.lastRaceSummary?.sprint : this.sprintView();
    const at = done ? 6 : stage === 'live' ? (this.sprintPending() ? 2 : 5) : stage === 'practice' ? 0 : stage === 'qualifying' ? 1 : stage === 'sprint' ? 2 : stage === 'grid' ? 3 : 4;
    const points = (sprint?.results ?? []).filter(row => row.fantasy).reduce((sum, row) => sum + row.points, 0), places = this.qualifyingDisplayResults.filter(row => row.fantasy).map(row => `P${row.position}`).join(', ');
    const notes: [string, string, string][] = [
      ['Practice', 'Done', 'One session'], ['Qualifying', places || 'Done', 'One session'], ['Sprint race', `${points} point${points === 1 ? '' : 's'}`, `${this.sprintLaps()} laps`],
      ['Grid', places || 'Set', 'For Sunday'], ['Race plan', 'Set', 'Tyres & stops'], ['Feature race', 'Finished', `${this.nextCircuitProfile.laps} laps`], ['Results', 'Done', 'Points & money'],
    ];
    return stable(this, 'pw-flow', notes.map(([label, before, next], i) => ({ label, state: i < at ? 'done' : i === at ? 'now' : 'next', note: i < at ? before : i > at ? next : stage === 'live' ? `Now · lap ${this.liveRaceLap}` : 'Now' } as FlowStep)));
  }
  /** Header of the steps that differ from an F1 weekend, or null. */
  leagueRaceTitle(this: AppComponent): { kicker: string; title: string; sub: string; green: boolean } | null {
    const stage = this.raceStage(), kicker = (day: string) => `Round ${this.nextRound} · ${this.raceLabel()} · ${day}`, own = this.fantasyDriverAssets.map(asset => asset.displayName || asset.name);
    if (stage === 'practice') return { kicker: kicker('Friday'), title: 'Practice', sub: this.practiceSessionWeather(), green: false };
    if (stage === 'grid') return { kicker: kicker('Sunday'), title: 'The grid', sub: own.map(name => `${surname(name)} starts P${this.qualifyingDisplayResults.findIndex(row => row.name === name) + 1}`).join(', '), green: false };
    if (stage === 'plan') return { kicker: kicker('Sunday'), title: 'Race plan', sub: 'Set tyres, stops and approach for both cars before lights out', green: false };
    if (stage === 'sprint') return { kicker: kicker('Saturday'), title: 'Sprint race', sub: `${this.sprintLaps()} laps, no pit stop needed. ${own.map(name => `${surname(name)} starts P${this.sprintGridPlace(name)}`).join(', ')}.`, green: false };
    if (stage === 'qualifying') return { kicker: kicker('Friday'), title: 'Qualifying', sub: this.qualifyingRound === this.nextRound ? `${this.qualifyingDisplayResults[0]?.name ?? '—'} is on pole for Sunday. The sprint race starts with the first ten in reverse order.` : `${this.sessionWet('sq') ? 'Wet track. ' : ''}One session for all ${this.fieldSize()} cars. It sets the grid for both races.`, green: false };
    if (stage === 'live') return { kicker: `Live · ${this.raceLabel()} ${this.pendingRace?.sprintRace ? 'sprint race' : 'feature race'} · ${this.pendingRace?.totalLaps ?? 0} laps`, title: this.liveRaceLap === 1 ? 'Lights out!' : `Lap ${this.liveRaceLap}`, sub: this.liveFlagLine(), green: false };
    return null;
  }
  /** What the dock button does at the steps that differ from an F1 weekend, or null. */
  leagueNextStep(this: AppComponent): DockNextStep | null {
    const place = this.raceLabel(), seat = this.leagueSeatOpen() && this.leagueView() !== 'winter' ? this.leagueState!.openSeat : null;
    if (seat) return { key: 'league-seat', label: 'Fill your seat', hint: `${seat.left ? `${surname(seat.left)} left. ` : ''}First practice in ${this.calendarDaysUntilRaceWeekend} days`, icon: '♙', urgent: false };
    if (this.sprintPending() && this.qualifyingRound === this.nextRound) return this.qualifyingResultPending()
      ? { key: 'to-grid', label: 'Go to the sprint race', hint: `First on the grid: ${this.startingOrder()[0]?.name ?? '—'}`, icon: '🏁', urgent: false }
      : { key: 'start-race', label: 'Start the sprint race', hint: `${this.sprintLaps()} laps, live`, icon: '🏁', urgent: true };
    if (this.qualifyingRound === this.nextRound || this.gameMode === 'casual' || this.calendarDaysUntilRaceWeekend > 0 || this.canRunFridayPractice()) return null;
    return { key: 'q-session', label: 'Start qualifying', hint: `${place}: one session for both grids`, icon: '⏱', urgent: false };
  }
  /** The teams on the start screen, best first. */
  leagueStartTeams(this: AppComponent, id: leagues.LeagueId) {
    return [...leagues.LEAGUES[id].teams].sort((a, b) => b.rating - a.rating).map((team, i) => ({ ...team, place: placeWord(i + 1), team: this.constructors.find(item => item.name === team.name)!, owner: seasons.ownerMoney(team.rating, id), salary: seasons.managerSalary(team.rating, id), goal: seasons.goalPlace(i + 1) }));
  }
}
