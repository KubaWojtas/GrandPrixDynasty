import { addDays } from '../domain/agent-talks';
import { BOARD_GOALS, goalForPlace } from '../domain/board-goals';
import * as leagues from '../domain/leagues';
import * as moves from '../domain/league-moves';
import * as seasons from '../domain/league-seasons';
import * as teamCosts from '../domain/team-costs';
import { countWord } from '../domain/words';
import type { CareerMarketDriver, CareerSeasonRecord, ManagerJobOffer, PendingManagerTakeover, Race } from '../app.models';
import type { AppComponent } from '../app.component';
import { stable } from './dock.feature';
import type { DockNextStep } from './dock.feature';
import { placeWord, surname } from './league.feature';

/** What startCareer needs to know when you change between F1 and a lower league inside one career. */
export type CareerMove = { year: number; /** The lower league you start in. Not there when you go to F1. */ league?: seasons.LeagueState; /** Rounds the team raced this season before you came. */ races?: Race[] };
const DAYS_TO_ANSWER = 7;
const shortDay = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });

/**
 * Moving between leagues: job offers, the step to F1 and back, being fired, and what the winter page shows.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class LeagueMovesFeature {
  /** The leagues below F1, whether you race in one of them or not. Null in a career that never left F1. */
  get leagueWorldState(): seasons.LeagueState | null { const self = this as unknown as AppComponent; return self.leagueState ?? self.parkedLeagues ?? self.freeAgent?.world ?? null; }

  /** Every finished season of your career, in whichever league. */
  get allMySeasons(): CareerSeasonRecord[] { const self = this as unknown as AppComponent; return self.pastLeagueSeasons.length ? [...self.pastLeagueSeasons, ...self.careerSeasonHistory] : self.careerSeasonHistory; }

  // ---- The end of a season ----

  /** The owner looks back at the season, and other teams ask for you. Happens once, when the winter starts. */
  reviewLeagueSeason(this: AppComponent): void {
    const state = this.leagueState!, year = this.seasonYear, place = this.leaguePlace(), goal = state.goals.find(row => row.key === 'place');
    if (state.reviewed === year) return;
    state.reviewed = year;
    seasons.playOthersUntil(state, year, this.careerCalendarDateIso, this.careerSaveId);
    const verdict = moves.reviewSeason(state, !goal || place <= goal.place, year);
    if (verdict === 'fired') state.reputation = Math.max(15, state.reputation - 10);
    state.offers = moves.jobOffers(state, { year, place, seed: this.careerSaveId, fired: verdict === 'fired' });
    state.offersUntil = addDays(this.careerCalendarDateIso, verdict === 'fired' ? this.offseasonDaysRemaining : DAYS_TO_ANSWER);
    if (verdict === 'fired') this.addCareerMail('management', 'Team owner', 'We go on without you', `We asked for the top ${goal!.place} and finished ${placeWord(place)}. ${state.contract.short ? 'We gave you one season to show it, and that was not enough.' : 'That is the third season in a row.'} Thank you for your work.`);
    if (verdict === 'warned') this.addCareerMail('management', 'Team owner', 'This has to get better', `We asked for the top ${goal!.place} and finished ${placeWord(place)}, for the second season in a row. If we miss it again next year, I will look for somebody else.`);
    if (state.offers.length) this.addCareerMail('management', 'Paddock contacts', state.offers.length === 1 ? `${state.offers[0].team} wants to talk` : `${state.offers.length} teams want to talk`, `${state.offers.map(row => `${row.team} in ${row.league}: ${this.shortMoney(row.salary)} a year.`).join(' ')} ${verdict === 'fired' ? 'Choose one before the winter ends.' : `They want an answer by ${shortDay(state.offersUntil)}. You can say no, and that costs nothing.`}`);
  }
  /** Runs every day. An offer without an answer goes away. */
  expireLeagueOffers(this: AppComponent): void {
    const state = this.leagueState!;
    if (state.offers.length && !state.fired && this.careerCalendarDateIso > state.offersUntil) this.closeLeagueOffers();
  }
  closeLeagueOffers(this: AppComponent): void {
    this.leagueState!.offers = [];
    if (this.careerHqTab === 'offer') this.careerHqTab = 'overview';
  }
  openLeaguePage(this: AppComponent, page: 'offer' | 'winter'): void { this.navigateDock('hq', 'career'); this.careerHqTab = page; }
  leagueOffer(this: AppComponent): seasons.JobOffer | undefined { const offers = this.leagueState?.offers ?? []; return offers.find(row => row.team === this.leagueOfferTeam) ?? offers[0]; }
  negotiateLeagueOffer(this: AppComponent, team: string): void {
    const state = this.leagueState!, offer = state.offers.find(row => row.team === team);
    if (offer) moves.askForMore(state, offer, this.seasonYear, this.careerSaveId);
    this.save();
  }
  declineLeagueOffer(this: AppComponent, team: string): void {
    const state = this.leagueState!;
    if (state.fired) return;
    state.offers = state.offers.filter(row => row.team !== team);
    if (!state.offers.length) this.closeLeagueOffers();
    this.save();
  }
  /** You start there after the winter. */
  signLeagueOffer(this: AppComponent, team: string): void {
    const state = this.leagueState!, offer = state.offers.find(row => row.team === team);
    if (!offer) return;
    state.signed = offer;
    this.closeLeagueOffers();
    this.addCareerMail('management', offer.team, `See you in ${this.seasonYear + 1}`, `Your contract is signed: ${countWord(offer.years)} season${offer.years === 1 ? '' : 's'} at ${this.shortMoney(offer.salary)} a year. You start when the winter is over.`);
    this.save();
  }

  // ---- Changing team or league ----

  /** Closes your time at a team in the list of teams you led. */
  archiveLeagueEmployer(this: AppComponent, fired: boolean): void {
    const team = this.selectedCareerConstructorName, last = this.careerSeasonHistory[this.careerSeasonHistory.length - 1];
    this.managerEmployerHistory = [...this.managerEmployerHistory, {
      team, startYear: this.managerEmployerStartYear, endYear: this.seasonYear - 1, exitReason: fired ? 'Dismissed by board' : 'Accepted another team principal role', finalPosition: last?.finalPosition ?? null,
      teamPoints: last?.teamPoints ?? 0, budgetAtDeparture: last?.budgetAtFinish ?? 0, facilities: { ...this.facilities }, drivers: last?.driverLineup ?? [],
    }].slice(-12);
    this.managerEmployerStartYear = this.seasonYear;
  }
  /** After the winter: the team you signed with, in one of the lower leagues. */
  startLeagueJob(this: AppComponent, offer: seasons.JobOffer): void {
    const state = this.leagueState!, id = offer.league as leagues.LeagueId;
    this.archiveLeagueEmployer(state.fired);
    // A new league does not know you yet. Whoever skips a league starts lowest.
    moves.enterLeague(state, id, offer.team, this.seasonYear, moves.startingReputation(state, offer), this.careerSaveId);
    state.salary = offer.salary;
    state.contract = { until: this.seasonYear + offer.years - 1, short: offer.kind === 'skip' };
    this.selectedCareerConstructorName = this.teamName = offer.team;
    this.driverMorale = {};
  }
  /** Your league goes on without you, and the F1 of the results you followed becomes the live one. */
  startF1Job(this: AppComponent, offer: seasons.JobOffer): void {
    const state = this.leagueState!;
    this.archiveLeagueEmployer(state.fired);
    moves.leaveLeague(state);
    this.parkedLeagues = state;
    this.openF1Job(state, offer);
    this.addCareerMail('management', offer.team, 'Welcome to F1', `You came from ${state.id}, and now everything is bigger: you build your own car, you have a factory, and the board looks at every race. Your contract runs until the end of ${this.managerContractEndYear}.`);
    this.addCareerChronicle(this.seasonYear, 'team', `From ${state.id} to F1 with ${offer.team}`, `You start in F1 as the team principal of ${offer.team}.`);
    this.save();
  }
  /** The F1 of the quick results becomes the live one, with you at this team. */
  openF1Job(this: AppComponent, world: seasons.LeagueState, offer: seasons.JobOffer, races: Race[] = []): void {
    this.leagueState = null;
    this.showF1Grid();
    this.applyStartSeason(this.startSeason);
    this.applyF1World(world.f1);
    this.startCareer(this.constructors.find(team => team.name === offer.team)!, { year: this.seasonYear, races });
    for (const driver of world.f1.teams.flatMap(team => team.drivers)) this.driverCareerProfile(driver.name).age = driver.age;
    this.addLeagueGraduates(world.f1.reserves);
    world.f1.reserves = [];
    this.managerAnnualSalary = offer.salary; this.managerContractYears = offer.years; this.managerContractEndYear = this.seasonYear + offer.years - 1;
    if (races.length) this.joinF1Midway();
  }
  /** Contracts have fewer races left. The parts rivals brought before today are in the results already, so nobody gets them again. */
  joinF1Midway(this: AppComponent): void {
    this.driverContracts = {};
    this.ensureDriverContracts();
    for (const { name } of this.constructors) {
      const parts = this.carParts[name];
      this.deliverRivalPlan(name, this.completedRaces.length);
      if (parts) this.carParts[name] = parts; else delete this.carParts[name];
    }
  }
  /** Cars and drivers of an F1 season that was played as quick results. */
  applyF1World(this: AppComponent, f1: seasons.F1World): void {
    for (const row of f1.teams) {
      const team = this.constructors.find(item => item.name === row.name);
      if (!team) continue;
      team.rating = row.rating; team.reliability = row.reliability;
      team.drivers = [0, 1].map(seat => ({ name: row.drivers[seat].name, rating: row.drivers[seat].rating, team: row.name })) as typeof team.drivers;
    }
    this.captureOriginalConstructorLineups();
  }
  /** The other way around: F1 as it is now, for the quick results of next season. */
  f1WorldOf(this: AppComponent, year: number): seasons.F1World {
    const own = this.selectedCareerConstructorName, last = this.careerSeasonHistory.filter(season => season.year < year).slice(-1)[0];
    const table = (rows: { name: string; points: number }[] | undefined) => [...rows ?? []].map(({ name, points }) => ({ name, points })).sort((a, b) => b.points - a.points);
    return {
      year, races: [], reserves: [], history: last ? [{ year: last.year, teams: table(last.constructorStandings), drivers: table(last.driverStandings).slice(0, 10) }] : [],
      teams: this.constructors.map(team => ({
        name: team.name, color: team.color, reliability: Math.round(this.rivalReliability(team.name, team.reliability)),
        rating: seasons.clamp(Math.round(team.name === own ? this.effectiveConstructorRating : this.rivalRating(team.name, team.rating)), 74, 96),
        drivers: (team.name === own ? this.fantasyDriverAssets.map(asset => ({ name: asset.name, rating: asset.rating })) : team.drivers).map(({ name, rating }) => ({ name, rating, age: this.driverCareerProfile(name).age + year - this.seasonYear })),
      })),
    };
  }
  /** Drivers from F2 with a super licence are free agents in F1 this winter. */
  addLeagueGraduates(this: AppComponent, drivers: { name: string; rating: number; potential: number; age: number }[]): void {
    for (const driver of drivers) {
      const rating = moves.f1Rating(driver.rating), potential = Math.max(rating, Math.min(96, driver.potential + 5)), salary = this.marketSalary(rating);
      Object.assign(this.driverCareerProfile(driver.name), { age: driver.age, potential });
      this.driverAttributeProfile(driver.name, rating, potential);
      const row: CareerMarketDriver = { id: `market-league-${this.seasonYear}-${driver.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, name: driver.name, rating, potential, currentTeam: 'Free Agent', annualSalary: salary, signingBonus: Math.round(salary * 0.12), racesRemaining: 0 };
      this.careerDriverMarket = [...this.careerDriverMarket.filter(item => item.name !== driver.name), row];
    }
  }
  /** While you work in F1 the leagues below have their winter too. */
  parkedLeaguesWinter(this: AppComponent, year: number): void {
    if (!this.parkedLeagues) return;
    seasons.playOthersUntil(this.parkedLeagues, year, `${year}-12-31`, this.careerSaveId);
    const { graduates } = moves.winter(this.parkedLeagues, { year, seed: this.careerSaveId });
    this.addLeagueGraduates(graduates);
    if (graduates.length) this.driverMarketNews = [`${graduates.map(driver => driver.name).join(' and ')} ${graduates.length > 1 ? 'come' : 'comes'} up from F2 and ${graduates.length > 1 ? 'look' : 'looks'} for a seat.`, ...this.driverMarketNews].slice(0, 12);
  }
  parkedDriverNames(this: AppComponent): string[] { return (this.parkedLeagues?.others ?? []).flatMap(league => league.drivers.map(driver => driver.name)); }

  /** Jobs in F2 for an F1 manager who was fired. */
  leagueJobOffers(this: AppComponent): ManagerJobOffer[] {
    const world = this.parkedLeagues ?? seasons.newWorld(leagues.LADDER[0], this.seasonYear + 1, this.careerSaveId, this.f1WorldOf(this.seasonYear + 1));
    return moves.offersBelowF1(world, this.seasonYear, this.careerSaveId).map(offer => ({
      id: `manager-job-${this.seasonYear}-${offer.league}-${offer.team.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, team: offer.team, annualSalary: offer.salary, years: offer.years, objective: 'top10' as const, league: offer.league as leagues.LeagueId,
      message: `${offer.team} races in ${offer.league}. Everybody drives the same car there, and a good season brings you back to F1.`,
    }));
  }
  /** From F1 to a lower league, after you were fired. The finished season is already in the archive. */
  startJobBelowF1(this: AppComponent, move: PendingManagerTakeover, earlierMail: Set<string>): void {
    const year = this.seasonYear, id = move.league!, f1 = this.f1WorldOf(year + 1);
    let world = this.parkedLeagues;
    if (world) {
      seasons.playOthersUntil(world, year, `${year}-12-31`, this.careerSaveId);
      const { graduates } = moves.winter(world, { year, seed: this.careerSaveId });
      f1.reserves = graduates.map(({ name, rating, potential, age }) => ({ name, rating, potential, age, team: seasons.pick(f1.teams, `${this.careerSaveId}|${name}|reserve`).name, since: year + 1 }));
      world.f1 = f1;
    } else world = seasons.newWorld(id, year + 1, this.careerSaveId, f1);
    this.seasonYear = year + 1;
    this.archiveLeagueEmployer(true);
    if (this.selectedCareerConstructorName === this.ownTeam?.name) this.appointOwnTeamSuccessor();
    moves.enterLeague(world, id, move.team, year + 1, 50, this.careerSaveId);
    world.salary = move.annualSalary;
    world.contract = { until: year + move.years, short: false };
    this.pendingManagerTakeover = null;
    this.parkedLeagues = null;
    this.leagueState = world;
    this.resetForNewSeason();
    this.applyLeague();
    this.startCareer(this.constructors.find(team => team.name === move.team)!, { year: year + 1, league: world });
    this.spreadNewMail(earlierMail, 0);
    this.save();
  }

  // ---- The winter ----

  /** Before the first practice of the year you can still change the driver the team signed. */
  leagueSeatOpen(this: AppComponent): boolean { return !!this.leagueState?.openSeat && !this.completedRaces.length && !this.leagueWeekendStarted(); }
  /** A race weekend has started: the grid holds the names of your drivers. */
  leagueWeekendStarted(this: AppComponent): boolean { return this.qualifyingRound === this.nextRound || this.liveRaceActive || !!this.pendingRace || !!this.fridayPracticeView()?.session; }
  chooseLeagueSeat(this: AppComponent, name: string): void {
    if (!this.leagueSeatOpen()) return;
    const state = this.leagueState!, brings = () => seasons.seatsOf(state).reduce((sum, driver) => sum + Math.max(0, -driver.pay), 0), before = brings();
    moves.chooseForSeat(state, name);
    this.addLeagueMoney(`Seat money after choosing ${name}`, brings() - before);
    this.applyLeague();
    this.seatLeagueDrivers();
    this.save();
  }
  leagueWinter(this: AppComponent) {
    const state = this.leagueState!, { rows, year } = state.moves, index = leagues.LADDER.indexOf(state.id), above = this.leagueAbove(), below = leagues.LADDER[index + 1];
    const text = (row: seasons.DriverMove) => row.kind === 'out' ? row.toLeague ? `Has no seat after ${row.from}` : `Leaves ${row.from} and ${row.fromLeague}`
      : row.kind === 'stays' ? `Stays with ${row.to}` : !row.to ? `${row.from}, waits for a seat in ${row.toLeague}` : row.kind === 'down' ? `${row.from} in ${row.fromLeague} to ${row.to} in ${row.toLeague}` : row.from === row.to ? `${row.from}, from ${row.fromLeague} to ${row.toLeague}` : `${row.from} to ${row.to}`;
    const tag = (row: seasons.DriverMove) => row.tag === 'yours' ? 'Your driver' : row.tag === 'champion' ? `${row.fromLeague} champion` : row.tag === 'sister' ? 'Sister team' : row.kind === 'stays' ? 'No free seat' : row.kind === 'down' ? 'Goes down' : row.kind === 'out' ? row.toLeague ? 'No seat' : 'Leaves' : row.place ? `${placeWord(row.place)} in ${row.fromLeague}` : '';
    const list = (picked: seasons.DriverMove[]) => picked.slice(0, 6).map(row => ({ name: row.name, text: text(row), tag: tag(row), kind: row.tag || row.kind }));
    const column = (title: string, picked: seasons.DriverMove[], empty: string) => ({ title, rows: list(picked), empty });
    const seat = this.leagueSeatOpen() ? state.openSeat : null, tables = state.tables.filter(table => table.year === year - 1);
    const lastSeason = (name: string) => { for (const table of tables) { const at = table.drivers.findIndex(row => row.name === name); if (at >= 0) return ` ${placeWord(at + 1)} in ${table.id} last season.`; } return ''; };
    return stable(this, 'league-winter', {
      columns: [
        column(`${state.id} to ${above}`, rows.filter(row => row.fromLeague === state.id && (row.kind === 'up' || row.kind === 'stays')), `Nobody goes to ${above} this winter.`),
        ...(below ? [column(`${below} to ${state.id}`, rows.filter(row => row.fromLeague === below && row.kind === 'up'), `Nobody comes up from ${below}.`)] : []),
        column('Down or out', rows.filter(row => (row.fromLeague === state.id || row.toLeague === state.id) && (row.kind === 'down' || row.kind === 'out')), 'Everybody keeps a seat.'),
      ],
      left: seat?.left ?? '',
      seat: (seat?.options ?? []).flatMap(name => {
        const driver = state.drivers.find(row => row.name === name);
        return driver ? [{ name, rating: driver.rating, money: this.leaguePay(driver), note: `${driver.age} years old.${lastSeason(name)}`, chosen: driver.team === state.team, action: driver.team === state.team ? `Go on with ${surname(name)}` : `Take ${surname(name)}` }] : [];
      }),
    });
  }
  /** The biggest news of the winter for you. */
  leagueWinterHero(this: AppComponent): { title: string; sub: string } {
    const state = this.leagueState!, mine = state.moves.rows.find(row => row.tag === 'yours' && row.kind === 'up'), up = state.moves.rows.find(row => row.fromLeague === state.id && row.kind === 'up');
    if (mine) return { title: `${surname(mine.name)} goes to ${mine.toLeague}`, sub: `${mine.to || 'A team there'} takes your driver. ${state.since === this.seasonYear ? 'Other' : `You get ${this.shortMoney(moves.moveFee(state.id))}, and other`} teams saw who trained him.` };
    if (up) return { title: `${surname(up.name)} goes to ${up.toLeague}`, sub: `He moves from ${up.from} to ${up.to || up.toLeague}.` };
    return { title: 'A quiet winter', sub: `Nobody from ${state.id} found a seat in ${this.leagueAbove()}.` };
  }

  // ---- The offer page ----

  leagueAbove(this: AppComponent): seasons.AnyLeague { return leagues.LADDER[leagues.LADDER.indexOf(this.leagueWorldState!.id) - 1] ?? 'F1'; }
  leagueOfferHero(this: AppComponent): { page: string; title: string; sub: string } {
    const state = this.leagueState!, offer = this.leagueOffer(), rank = seasons.rankOf(state), place = this.leaguePlace(), years = this.seasonYear - state.since + 1;
    if (!offer) return { page: '', title: 'No offers', sub: 'Nobody asked for you this winter.' };
    const quote = state.fired ? `We know how it ended at ${state.team}. Show us what you can do.`
      : offer.kind === 'skip' ? `You took our ${state.id} cars to ${placeWord(place)}. Our ${offer.league} team stands still. Skip a league and help us there.`
      : `${rank - place >= 2 ? `${state.team} had the ${placeWord(rank)} best team of the league, and you finished ${placeWord(place)}` : `You finished ${placeWord(place)} with ${state.team}${years > 1 ? ` in your ${placeWord(years)} season there` : ''}`}. We need that here.`;
    return { page: `${offer.kind === 'skip' || offer.kind === 'sister' ? 'From your sister team, answer' : 'Answer'} by ${shortDay(state.offersUntil)}`, title: `${offer.team} ${offer.league === state.id ? 'wants you' : `wants you in ${offer.league}`}`, sub: `“${quote}”` };
  }
  /** Your team and the other one, side by side. */
  leagueOfferView(this: AppComponent) {
    const state = this.leagueState!, offer = this.leagueOffer();
    if (!offer) return null;
    const year = this.seasonYear, mine = state.team, short = (drivers: { name: string }[]) => drivers.map(driver => surname(driver.name)).join(', ');
    const deals = state.deals.reduce((sum, deal) => sum + deal.money, 0), rating = this.leagueTeamRating();
    const placeOf = (table: seasons.QuickTable) => placeWord(table.findIndex(row => row.name === offer.team) + 1);
    const goalOf = (teams: { name: string; rating: number }[], team: string) => seasons.goalPlace(seasons.rankOf({ teams }, team));
    let there: { place: string; budget: number; goal: string; drivers: string };
    if (offer.league === 'F1') {
      const team = state.f1.teams.find(row => row.name === offer.team)!, rank = seasons.rankOf(state.f1, offer.team);
      there = { place: placeOf(seasons.f1Table(state).teams), budget: teamCosts.startingBudget(team.rating), goal: BOARD_GOALS[goalForPlace(rank)].label, drivers: short(team.drivers) };
    } else {
      const grid = moves.gridOf(state, offer.league), team = grid.teams.find(row => row.name === offer.team)!, table = offer.league === state.id ? this.leagueTeams() : seasons.quickTable(state.others.find(row => row.id === offer.league)!).teams;
      // Sponsors pay about the same everywhere in a league, so the average of two deals is close enough here.
      there = { place: placeOf(table), budget: seasons.ownerMoney(team.rating, offer.league) + 340_000 * leagues.LEAGUES[offer.league].money, goal: `Top ${goalOf(grid.teams, offer.team)}`, drivers: short(grid.drivers.filter(driver => driver.team === offer.team)) };
    }
    const left = state.contract.until - year;
    return stable(this, 'league-offer', {
      team: offer.team, league: offer.league, asked: offer.asked, fired: state.fired, stay: `Stay with ${mine}`, count: state.offers.length, color: this.leagueColor(offer.league, offer.team),
      now: `${mine} now`, then: `${offer.team} in ${year + 1}`,
      note: offer.kind === 'skip' ? 'One season to show it, and little patience. Nobody in that league knows you yet.' : offer.asked === 'yes' ? 'They pay what you asked.' : offer.asked === 'no' ? 'They do not pay more. The offer stays as it was.' : '',
      rows: [
        ['League', `${state.id}, ${placeWord(this.leaguePlace())}`, `${offer.league}, ${there.place}`],
        ['Your salary', state.fired ? 'No job' : `${this.shortMoney(state.salary)} a year`, `${this.shortMoney(offer.salary)} a year`],
        ['Contract', state.fired ? 'Ended' : left > 0 ? `${countWord(left)} year${left === 1 ? '' : 's'} left` : 'Goes on every year', `${countWord(offer.years)} year${offer.years === 1 ? '' : 's'}`],
        ['Budget', this.shortMoney(seasons.ownerMoney(rating, state.id) + deals), this.shortMoney(there.budget)],
        ['Goal', `Top ${goalOf(state.teams, mine)}`, there.goal],
        ['Drivers', short(seasons.seatsOf(state)), there.drivers],
      ].map(([label, now, then]) => ({ label, now: now[0].toUpperCase() + now.slice(1), then: then[0].toUpperCase() + then.slice(1) })),
    });
  }
  leagueColor(this: AppComponent, league: seasons.AnyLeague, team: string): string {
    return (league === 'F1' ? this.leagueWorldState?.f1.teams : leagues.LEAGUES[league].teams)?.find(row => row.name === team)?.color ?? '#5b6472';
  }
  /** An open offer comes before the days of the winter. On the offer page the button moves time on, so you never get stuck. */
  leagueOfferStep(this: AppComponent): DockNextStep | null {
    const state = this.leagueState, offer = this.leagueOffer();
    if (!state || !offer || this.careerHqTab === 'offer' && this.activeTab === 'career') return null;
    const days = Math.max(0, Math.round((Date.parse(state.offersUntil) - Date.parse(this.careerCalendarDateIso)) / 86400000));
    return { key: 'league-offer', label: state.fired ? 'Find a new team' : `Answer ${offer.team}`, hint: state.fired ? `${state.offers.length} teams want you` : `${days} day${days === 1 ? '' : 's'} left`, icon: '♜', urgent: state.fired };
  }
}
