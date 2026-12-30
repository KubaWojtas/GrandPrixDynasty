import * as leagues from '../domain/leagues';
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
export type LeagueView = 'home' | 'drivers' | 'car' | 'money' | 'world';
type SeatView = { name: string; rating: number; points: number; place: string; money: string; contract: string; future: string; open: boolean; wanted: string; stays: boolean };
type CandidateView = { name: string; team: string; rating: number; note: string };

const surname = (name: string) => name.split(' ').slice(-1)[0];
export const placeWord = (place: number): string => `${place}${place % 100 > 10 && place % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][place % 10] ?? 'th'}`;
const limit = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
const SPEND_LABELS: Record<seasons.SpendKind, string> = { engineers: 'Engineers', travel: 'Travel and tyres', repairs: 'Repairs', drivers: 'Driver salaries', you: 'Your salary' };
const SPEND_KINDS = Object.keys(SPEND_LABELS) as seasons.SpendKind[];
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
  openLeagueCareer(this: AppComponent, id: leagues.LeagueId): void {
    const team = this.selectedCareerConstructorName;
    this.leagueState = seasons.newLeagueState(id, team, this.seasonYear, this.careerSaveId);
    this.sponsorContracts = []; this.sponsorOffers = []; this.careerDriverMarket = []; this.staffRoster = {}; this.staffOffers = []; this.commercialSpecialists = {}; this.commercialSpecialistOffers = [];
    this.carDesigns = {}; this.carParts = {}; this.rivalTeamProfiles = {}; this.rivalPaddockNews = []; this.academyProspects = []; this.managerJobOffers = []; this.seasonRivalTeam = ''; this.careerWorldEvents = [];
    this.careerMail = []; this.careerCalendarNews = []; this.careerTransactions = []; this.careerBudget = 0; this.seasonIncome = 0; this.seasonExpenses = 0; this.careerTotalIncome = 0; this.careerTotalExpenses = 0;
    this.applyLeague();
    this.seatLeagueDrivers();
    this.payLeagueBudget(0);
    this.addCareerMail('management', 'Team owner', `Welcome to ${team}`, `Every ${id} team runs the same car, so the drivers, the engineers and the setup make the difference. ${this.leagueGoalText()} Your money for the season is ${this.shortMoney(this.leagueState.budget)}. When it is gone, it is gone.`);
    this.save();
  }
  /** Every payment in for a new season, one by one. `left` is what the owner lets you keep from last season. */
  payLeagueBudget(this: AppComponent, left: number): void {
    const state = this.leagueState!;
    this.careerBudget = 0;
    const total = seasons.openBudget(state, left), money = (amount: number, label: string) => { if (amount > 0) this.recordFinance(label, amount, 'income'); };
    const deals = state.deals.reduce((sum, deal) => sum + deal.money, 0), seats = seasons.seatsOf(state);
    money(left, 'Left from last season');
    money(total - left - deals - seats.reduce((sum, driver) => sum + Math.max(0, -driver.pay), 0), 'Season money from the owner');
    for (const deal of state.deals) money(deal.money, `Sponsor: ${deal.name}`);
    for (const driver of seats) money(-driver.pay, driver.junior ? `${driver.junior} pays for the seat of ${driver.name}` : `${driver.name} pays for his seat`);
  }
  leagueGoalText(this: AppComponent): string { return `The owner wants: ${this.leagueState!.goals.map(goal => this.leagueGoalLabel(goal).toLowerCase().replace(/f1/, 'F1')).join(', ')}.`; }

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
    seasons.playF1Until(state, this.seasonYear, this.calendarDateIsoForRound(race.round) ?? this.careerCalendarDateIso, this.careerSaveId);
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
    const state = this.leagueState!, rounds = this.seasonRaceCount;
    this.spendLeagueMoney('engineers', 'Engineers', seasons.CREWS[state.crew].cost / rounds);
    this.spendLeagueMoney('travel', 'Travel and tyres', seasons.TRAVEL_COST / rounds);
    this.spendLeagueMoney('you', 'Your salary', seasons.managerSalary(this.leagueTeamRating()) / rounds);
    this.spendLeagueMoney('drivers', 'Driver salaries', seasons.seatsOf(state).reduce((sum, driver) => sum + Math.max(0, driver.pay), 0) / rounds);
    this.spendLeagueMoney('repairs', 'Repairs and checks', race.fantasyResults.reduce((sum, row) => sum + seasons.SERVICE_COST + (row.status === 'DNF' ? seasons.CRASH_COST : 0), 0));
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
    return STORY_ROUNDS.filter((_, i) => i !== skip % 4 && !(skip >= 4 && i === (skip + 1) % 4));
  }
  /** Who and what a story would be about now, or null when it does not fit. */
  leagueStoryFacts(this: AppComponent, kind: string): LeagueStoryFacts | null {
    const state = this.leagueState!, seats = seasons.seatsOf(state), key = `${this.careerSaveId}|${kind}|${this.seasonYear}|${this.completedRaces.length}`;
    const left = (this.seasonRaceCount - this.completedRaces.length) / this.seasonRaceCount, round = (amount: number) => Math.max(5_000, Math.round(amount / 5_000) * 5_000);
    const team = state.f1.teams[this.hash(key) % state.f1.teams.length].name;
    const about = (driver: seasons.LeagueDriver, money: number, f1Team = team): LeagueStoryFacts => ({ driver: driver.name, mate: seats.find(item => item !== driver)!.name, f1Team, sponsor: '', money: round(money) });
    const deal = state.deals.find(item => !item.driver);
    if (kind === 'sponsor-stops') return deal ? { ...about(seats[0], deal.money * left), sponsor: deal.name } : null;
    if (kind === 'sponsor-day') return state.deals.length ? { ...about(seats[0], 30_000), sponsor: state.deals[0].name } : null;
    if (kind === 'f1-wants-driver') { const star = seats.filter(driver => driver.rating >= 75).sort((a, b) => b.rating - a.rating)[0]; return star && left > 0.3 ? about(star, 150_000, star.junior || team) : null; }
    if (kind === 'family') { const payer = seats.find(driver => driver.pay < -50_000 && !driver.junior) ?? (seats.every(driver => driver.pay < 0) ? seats[0] : null); return payer ? about(payer, -payer.pay * 0.25) : null; }
    if (kind === 'junior-dropped') { const junior = seats.find(driver => driver.junior); return junior ? about(junior, -junior.pay * left, junior.junior) : null; }
    return kind === 'engineer-offer' ? about(seats[0], 60_000) : kind === 'teammates' ? about(seats[this.hash(key) % 2], 8_000) : kind === 'old-parts' ? about(seats[0], 35_000) : null;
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
    if (option.effect.special === 'driver-leaves' && (this.qualifyingRound === this.nextRound || this.liveRaceActive || this.pendingRace || this.fridayPracticeView()?.session)) {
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
      state.promoted = [...state.promoted, { name: driver.name, team: facts.f1Team, year: this.seasonYear }];
      this.applyLeague();
      this.seatLeagueDrivers();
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
    const state = this.leagueState!, year = this.seasonYear, order = this.championshipStandings.map(row => row.fantasy ? state.team : row.name), table = this.driverStandings;
    const place = order.indexOf(state.team) + 1, champion = table[0]?.name ?? '', goals = state.goals;
    seasons.playF1Until(state, year, `${year}-12-31`, this.careerSaveId);
    const left = Math.min(seasons.KEPT_AFTER_SEASON, this.careerBudget);
    const news = seasons.winter(state, { year, seed: this.careerSaveId, teamOrder: order, champion, topThree: table.slice(0, 3).map(row => row.name) });
    const met = goals.filter(goal => seasons.goalMet(state, goal, place, year));
    state.reputation = limit(state.reputation + met.length * 3 - (goals.length - met.length) * 2, 0, 100);
    state.years = [...state.years, { year, place, met: met.length, goals: goals.length }];
    state.story = null;
    this.seasonYear += 1;
    this.seasonIncome = 0; this.seasonExpenses = 0; this.seasonEndBonus = 0;
    this.resetForNewSeason();
    state.goals = seasons.newGoals(state, this.seasonYear);
    this.applyLeague();
    this.seatLeagueDrivers();
    this.payLeagueBudget(left);
    const names = (list: string[]) => list.join(' and ');
    this.addCareerMail('management', 'Team owner', `Our goals for ${this.seasonYear}`, `You reached ${met.length} of ${goals.length} goals last season${met.length ? `: ${met.map(goal => this.leagueGoalLabel(goal).toLowerCase().replace(/f1/, 'F1')).join(', ')}` : ''}. ${this.leagueGoalText()} There is ${this.shortMoney(state.budget)} to spend.${state.deals.length < seasons.DEAL_PLACES ? ' One of the places for a sponsor is free. Choose one under Finances before the first race.' : ''}`);
    this.addCareerMail('management', 'Team manager', `The drivers of ${this.seasonYear}`, [
      `${champion} won the title and may not race in ${state.id} again.`,
      news.toF1 ? `${news.toF1.name} goes to F1 and drives for ${news.toF1.team} in place of ${news.toF1.instead}.` : `No ${state.id} driver found a seat in F1 this winter.`,
      news.lost.length ? `${names(news.lost)} left our team.` : '', news.joined.length ? `${names(news.joined)} ${news.joined.length > 1 ? 'join' : 'joins'} us.` : 'We keep both drivers.',
    ].filter(Boolean).join(' '));
    this.careerCalendarNews = [{ date: this.careerCalendarDateIso, title: `The ${this.seasonYear} season begins`, detail: news.toF1 ? `${news.toF1.name} moves from ${state.id} to ${news.toF1.team}.` : 'The teams get ready for the first race.', kind: 'event' as const }, ...this.careerCalendarNews].slice(0, 30);
    this.spreadNewMail(earlierMail, 0);
    this.save();
    this.toast = `Welcome to the ${this.seasonYear} season.`; setTimeout(() => this.toast = '', 4500);
  }

  // ---- Screens ----

  /** Which page of a lower league is open. The F1 pages for staff, buildings, the market and the board do not exist here. */
  leagueView(this: AppComponent): LeagueView | '' {
    if (!this.leagueState) return '';
    switch (this.activeTab as string) {
      case 'career': return this.careerHqTab === 'world' ? 'world' : 'home';
      case 'team': case 'drivers': case 'staff': case 'market': return 'drivers';
      case 'development': return 'car';
      case 'history': return 'money';
      default: return '';
    }
  }
  leaguePlace(this: AppComponent): number { return this.championshipStandings.findIndex(row => row.fantasy) + 1; }
  leagueHero(this: AppComponent): { section: string; page: string; title: string; sub: string; race: boolean } {
    const state = this.leagueState!, view = this.leagueView(), hero = (section: string, page: string, title: string, sub: string) => ({ section, page, title, sub, race: view === 'home' });
    if (view === 'drivers') return hero('Team', 'Drivers', 'Your drivers', 'Fast drivers cost money, others pay for their seat. Contracts run one or two seasons.');
    if (view === 'car') return hero('Car', '', 'The same car', `Every ${state.id} team buys this car from one factory. Engineers and setup make the difference.`);
    if (view === 'money') return hero('Finances', '', `${this.shortMoney(this.careerBudget)} left`, `For ${this.seasonRaceCount - this.completedRaces.length} more race weekends`);
    if (view === 'world') { const race = state.f1.races[state.f1.races.length - 1]; return hero('Season', 'Other leagues', race ? `${surname(race.results[0].name)} wins ${leagues.racePlace(race.race)}` : 'F1 starts soon', `What happened in F1 while you raced in ${state.id}.`); }
    const days = this.calendarDaysUntilRaceWeekend, page = `${state.team}, season ${this.seasonYear - state.since + 1}`;
    if (this.seasonComplete) return hero(state.id, page, 'Season done', `${state.team} finished ${placeWord(this.leaguePlace())} in ${this.seasonYear}.`);
    return hero(state.id, page, days > 0 ? `${leagues.racePlace(this.nextRace.name)} in ${days} day${days === 1 ? '' : 's'}` : `${leagues.racePlace(this.nextRace.name)} this week`, `Round ${this.nextRound} of ${this.seasonRaceCount}. Sprint race on Saturday, feature race on Sunday.`);
  }
  leagueFacts(this: AppComponent): PwFact[] {
    return [{ label: 'Budget', value: this.shortMoney(this.careerBudget), tone: this.leagueShortfall() ? 'warn' : '' }, { label: 'Standing', value: this.completedRaces.length ? placeWord(this.leaguePlace()) : '–' }, { label: 'Reputation', value: String(this.leagueState!.reputation) }];
  }
  leagueActions(this: AppComponent): PwAction[] { return this.leagueView() === 'home' ? [{ key: 'compare', label: 'Compare teams' }] : []; }
  leagueRoad(this: AppComponent): { league: string; text: string; color: string; own: boolean }[] {
    const state = this.leagueState!, leader = state.f1.races.length ? seasons.f1Table(state).teams[0].name : '';
    const place = this.completedRaces.length ? `${placeWord(this.leaguePlace())} with ${state.team}` : `with ${state.team}`;
    return stable(this, 'league-road', [
      { league: 'F1', text: leader ? `${leader} leads the teams` : `${state.f1.teams.length} teams`, color: state.f1.teams.find(team => team.name === leader)?.color ?? '#b9bcc7', own: false },
      { league: state.id, text: `You are here, ${place}`, color: this.teamColor(state.team), own: true },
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
    return goal.key === 'promote' ? 'Bring a driver to F1' : goal.key === 'budget' ? 'Stay within budget' : goal.key === 'title' ? 'Win the title' : goal.key === 'best' ? `Beat your best: finish ${placeWord(goal.place)}` : `Finish in the top ${goal.place}`;
  }
  /** What the rest of the season costs more than there is, or 0. */
  leagueShortfall(this: AppComponent): number {
    const state = this.leagueState!, left = (this.seasonRaceCount - this.completedRaces.length) / this.seasonRaceCount;
    const drivers = seasons.seatsOf(state).reduce((sum, driver) => sum + Math.max(0, driver.pay), 0), service = seasons.SERVICE_COST * 2 * this.seasonRaceCount;
    return Math.max(0, Math.round((seasons.CREWS[state.crew].cost + seasons.TRAVEL_COST + seasons.managerSalary(this.leagueTeamRating()) + drivers + service) * left - this.careerBudget));
  }
  leagueGoals(this: AppComponent): { title: string; note: string; good: boolean }[] {
    const state = this.leagueState!, place = this.leaguePlace(), raced = this.completedRaces.length > 0;
    const own = this.driverStandings.map((row, i) => ({ ...row, place: i + 1 })).find(row => row.fantasy), short = this.leagueShortfall();
    const gone = state.promoted.find(row => row.year === this.seasonYear);
    return stable(this, 'league-goals', state.goals.map(goal => {
      const title = this.leagueGoalLabel(goal);
      if (goal.key === 'budget') return { title, note: state.broke ? 'The money ran out' : short ? `${this.shortMoney(short)} short at this pace` : 'On track', good: !state.broke && !short };
      if (goal.key === 'promote') return { title, good: !!gone || raced && !!own && own.place <= 3, note: gone ? `${surname(gone.name)} went to ${gone.team}` : raced && own ? `F1 looks at the first three. ${surname(own.name)} is ${placeWord(own.place)}` : 'F1 looks at the first three of the season' };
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
    return stable(this, 'league-crews', (Object.keys(seasons.CREWS) as seasons.Crew[]).map(key => ({ key, label: seasons.CREWS[key].label, cost: seasons.CREWS[key].cost, note: notes[key], chosen: this.leagueState!.crew === key })));
  }
  leagueRatings(this: AppComponent): { name: string; rating: number; color: string; own: boolean }[] {
    const state = this.leagueState!;
    return stable(this, 'league-ratings', [...state.teams].sort((a, b) => b.rating - a.rating).map(row => ({ ...row, color: this.teamColor(row.name), own: row.name === state.team })));
  }
  /** The last F1 round, the F1 table, and the people from your league who are there now. */
  leagueWorld(this: AppComponent) {
    const state = this.leagueState!, f1 = state.f1, race = f1.races[f1.races.length - 1], table = seasons.f1Table(state), color = (team: string) => f1.teams.find(row => row.name === team)?.color ?? '#5b6472';
    const people = [...state.promoted].reverse().slice(0, 3).map(row => {
      const team = f1.teams.find(item => item.drivers.some(driver => driver.name === row.name)), at = table.drivers.findIndex(item => item.name === row.name) + 1;
      return { name: row.name, text: `Drove for you until ${row.year}. ${team ? f1.races.length ? `Now ${placeWord(at)} in F1 with ${team.name}.` : `Now in F1 with ${team.name}.` : `Went to ${row.team}.`}` };
    });
    return stable(this, 'league-world', {
      race: race ? leagues.racePlace(race.race) : '', rounds: f1.races.length,
      quali: (race?.quali ?? []).slice(0, 8).map((row, i) => ({ name: surname(row.name), color: color(row.team), value: i ? `+${row.gap.toFixed(3)}` : this.formatLapTime(race.pole) })),
      results: (race?.results ?? []).slice(0, 8).map(row => ({ name: surname(row.name), color: color(row.team), value: `${row.points} point${row.points === 1 ? '' : 's'}` })),
      teams: table.teams.slice(0, 8).map(row => ({ name: row.name, color: color(row.name), value: String(row.points) })),
      last: f1.history[f1.history.length - 1] ?? null, people,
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
      page('world', 'Other leagues', '◎', 0, 'What happens in F1', view === 'world'),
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
    const place = this.raceLabel();
    if (this.sprintPending() && this.qualifyingRound === this.nextRound) return this.qualifyingResultPending()
      ? { key: 'to-grid', label: 'Go to the sprint race', hint: `First on the grid: ${this.startingOrder()[0]?.name ?? '—'}`, icon: '🏁', urgent: false }
      : { key: 'start-race', label: 'Start the sprint race', hint: `${this.sprintLaps()} laps, live`, icon: '🏁', urgent: true };
    if (this.qualifyingRound === this.nextRound || this.gameMode === 'casual' || this.calendarDaysUntilRaceWeekend > 0 || this.canRunFridayPractice()) return null;
    return { key: 'q-session', label: 'Start qualifying', hint: `${place}: one session for both grids`, icon: '⏱', urgent: false };
  }
  /** The teams on the start screen, best first. */
  leagueStartTeams(this: AppComponent, id: leagues.LeagueId) {
    return [...leagues.LEAGUES[id].teams].sort((a, b) => b.rating - a.rating).map((team, i) => ({ ...team, place: placeWord(i + 1), team: this.constructors.find(item => item.name === team.name)!, owner: seasons.ownerMoney(team.rating), salary: seasons.managerSalary(team.rating), goal: seasons.goalPlace(i + 1) }));
  }
}
