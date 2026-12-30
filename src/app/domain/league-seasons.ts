/**
 * What a career in a lower league remembers, and what happens in it: money, goals, drivers and their contracts, and the
 * other leagues as quick results. The winter and the job offers are in league-moves.ts. Pure functions; everything random comes from a seed.
 */
import { CAR_LUCK, draftPace, quickRace, raceFromGrid } from './draft-season';
import { draftRandom } from './draft-picks';
import { unusedDriverName } from './driver-names';
import { pointsForPosition } from './classification';
import { circuitLapSeconds } from './circuits';
import { startSeason } from './start-seasons';
import { isLeagueId, LADDER, LEAGUE_RELIABILITY, leagueRaces, LEAGUES, reversedTopTen, teamPace } from './leagues';
import type { LeagueId } from './leagues';
import { LEAGUE_STORIES } from './league-stories';
import type { LeagueStoryFacts } from './league-stories';

/** `pay` is what the team pays him for a season; below zero he pays the team for his seat. `junior` is the F1 team that backs him. */
export type LeagueDriver = { name: string; rating: number; potential: number; age: number; team: string; until: number; pay: number; junior: string };
export type LeagueRow = { name: string; rating: number };
export type LeagueDeal = { name: string; money: number; until: number; /** Leaves together with this driver. */ driver: string };
export type LeagueGoalKey = 'place' | 'promote' | 'budget' | 'title' | 'best';
export type LeagueGoal = { key: LeagueGoalKey; place: number };
export type LeagueYear = { year: number; place: number; met: number; goals: number };
export type Crew = 'small' | 'normal' | 'strong';
export type SpendKind = 'engineers' | 'travel' | 'repairs' | 'drivers' | 'you';

export type QuickRow = { name: string; team: string; points: number; /** Seconds behind pole; only in qualifying. */ gap: number; out: boolean };
export type QuickRound = { round: number; race: string; pole: number; quali: QuickRow[]; results: QuickRow[]; /** Only in the lower leagues, with everybody who scored. */ sprint?: QuickRow[] };
export type F1Driver = { name: string; rating: number; age: number };
/** A driver from F2 who waits for a seat in F1. `since` is his first season as a reserve. */
export type F1Reserve = { name: string; rating: number; potential: number; age: number; team: string; since: number };
export type F1Team = { name: string; color: string; rating: number; reliability: number; drivers: F1Driver[] };
export type QuickTable = { name: string; points: number }[];
export type F1World = { year: number; teams: F1Team[]; reserves: F1Reserve[]; races: QuickRound[]; history: { year: number; teams: QuickTable; drivers: QuickTable }[] };

/** The teams and drivers of one lower league. Your own league lives in LeagueState itself. */
export type Grid = { id: LeagueId; teams: LeagueRow[]; drivers: LeagueDriver[] };
/** A league you do not race in: this season as quick results. */
export type QuickLeague = Grid & { races: QuickRound[] };
/** The final tables of a finished season, with the first ten drivers. */
export type LeagueTable = { id: LeagueId; year: number; teams: QuickTable; drivers: QuickTable };
export type AnyLeague = LeagueId | 'F1';
export type DriverMove = { name: string; from: string; fromLeague: AnyLeague; to: string; toLeague: AnyLeague | ''; kind: 'up' | 'stays' | 'down' | 'out'; tag: 'yours' | 'champion' | 'sister' | ''; /** His place in the final table, or 0. */ place: number };
export type JobKind = 'own' | 'up' | 'sister' | 'skip' | 'down';
export type JobOffer = { league: AnyLeague; team: string; kind: JobKind; salary: number; years: number; /** You asked for more money, and this was the answer. */ asked: '' | 'yes' | 'no' };

export type LeagueState = {
  id: LeagueId;
  /** The team you run and your first season there. Empty while you work in F1: then every league is one of the others. */
  team: string; since: number;
  reputation: number;
  teams: LeagueRow[];
  drivers: LeagueDriver[];
  deals: LeagueDeal[];
  crew: Crew;
  /** Everything you could spend this season, and what went where. `broke` is set once the money ran out. */
  budget: number; spent: Record<SpendKind, number>; broke: boolean;
  goals: LeagueGoal[]; years: LeagueYear[];
  /** Your choice for each seat next season; empty means the team decides. */
  wanted: [string, string];
  /** Drivers of yours who went to a higher league. */
  promoted: { name: string; team: string; year: number; league: AnyLeague }[];
  /** "kind|year|round" of every story so far. */
  storyLog: string[];
  /** The mail with a choice that waits for an answer. */
  story: { mailId: string; kind: string; facts: LeagueStoryFacts } | null;
  f1: F1World;
  others: QuickLeague[];
  tables: LeagueTable[];
  /** Where drivers went in the last winter. */
  moves: { year: number; rows: DriverMove[] };
  /** One of your drivers left and the team signed the first of these. You can still choose another one before the first race. */
  openSeat: { left: string; options: string[] } | null;
  salary: number;
  contract: { until: number; /** One season and little patience: you skipped a league. */ short: boolean };
  /** Seasons in a row in which the team missed the place the owner asked for. */
  misses: number;
  fired: boolean;
  /** The last season the owner looked back at. */
  reviewed: number;
  offers: JobOffer[]; /** The last day to answer. */ offersUntil: string;
  /** The team you signed with for next season. */
  signed: JobOffer | null;
};

export const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
export const near = (value: number, step: number) => Math.round(value / step) * step || 0;
export const roll = (seed: string): number => draftRandom(seed)();
export const pick = <T>(items: readonly T[], seed: string): T => items[Math.floor(roll(seed) * items.length)];

// ---- Money ----

/** What the engineers cost in a season in F2, and what they are worth in rating points of the car. */
export const CREWS: Record<Crew, { label: string; cost: number; pace: number }> = {
  small: { label: 'Small group', cost: 770_000, pace: -1.5 },
  normal: { label: 'Normal group', cost: 1_050_000, pace: 0 },
  strong: { label: 'Strong group', cost: 1_400_000, pace: 1.5 },
};
/** What a season costs in a league. `service` is for one car after a weekend; `kept` is what the owner lets the team keep of what is left. */
export function costsOf(id: LeagueId) {
  const { money } = LEAGUES[id];
  return { crew: (crew: Crew) => CREWS[crew].cost * money, travel: 1_050_000 * money, service: 8_000 * money, crash: 60_000 * money, kept: 250_000 * money };
}
/** Repairs cost much less than in F1, because every team buys the same parts. */
export const REPAIR_SHARE = 0.25;
export const managerSalary = (rating: number, id: LeagueId): number => near((200_000 + (rating - 66) * 10_000) * LEAGUES[id].wage, 10_000);
/** What the owner puts in for a season. */
export const ownerMoney = (rating: number, id: LeagueId): number => near((2_400_000 + (rating - 75) * 55_000) * LEAGUES[id].money, 10_000);

/** What a driver costs a season; below zero he brings money. `luck` runs from -1 to 1. */
export function seatPrice(rating: number, luck: number, id: LeagueId): number { return near(((rating - LEAGUES[id].par) * 70_000 + luck * 40_000) * LEAGUES[id].money, 10_000); }
export const priceFor = (driver: Pick<LeagueDriver, 'name' | 'rating' | 'junior'>, year: number, id: LeagueId): number =>
  driver.junior ? near(-300_000 * LEAGUES[id].money, 10_000) : seatPrice(driver.rating, roll(`${driver.name}|price|${year}`) * 2 - 1, id);

const LOCAL_SPONSORS = ['Harbour Tools', 'Nordvik Cycles', 'Casa Lenta Coffee', 'Bright Lane Clinics', 'Orsted Tiles', 'Ridgeway Vans', 'Solano Farms', 'Peak Laundry', 'Van Dael Doors', 'Kestrel Maps', 'Tindra Lamps', 'Lakeside Print', 'Corvo Shoes', 'Maple Freight', 'Rosso Bikes', 'Quayside Hotels'];
export type DealOffer = { name: string; money: number; years: number };
export const DEAL_PLACES = 2;
/** Three small sponsors that want a free place on the car. The one for two seasons pays less a season. */
export function dealOffers(state: LeagueState, year: number, seed: string): DealOffer[] {
  const taken = new Set(state.deals.map(deal => deal.name)), rating = state.teams.find(team => team.name === state.team)?.rating ?? 75;
  return LOCAL_SPONSORS.filter(name => !taken.has(name)).sort((a, b) => roll(`${seed}|${year}|${a}`) - roll(`${seed}|${year}|${b}`)).slice(0, 3).map((name, i) => {
    const years = i === 1 ? 2 : 1;
    return { name, years, money: near((120_000 + (rating - 66) * 4_000 + state.reputation * 1_000 + roll(`${seed}|${year}|${name}|money`) * 40_000) * (years === 2 ? 0.85 : 1) * LEAGUES[state.id].money, 5_000) };
  });
}
export const seatsOf = (state: LeagueState, team = state.team): LeagueDriver[] => state.drivers.filter(driver => driver.team === team);

/** All the money of a new season: the owner, the sponsors and the drivers who pay. */
export function openBudget(state: LeagueState, left: number): number {
  const rating = state.teams.find(team => team.name === state.team)?.rating ?? 75;
  state.budget = left + ownerMoney(rating, state.id) + state.deals.reduce((sum, deal) => sum + deal.money, 0) + seatsOf(state).reduce((sum, driver) => sum + Math.max(0, -driver.pay), 0);
  state.spent = { engineers: 0, travel: 0, repairs: 0, drivers: 0, you: 0 };
  state.broke = false;
  return state.budget;
}

// ---- Goals ----

/** The place the owner asks for, from the place the team has on paper. */
export function goalPlace(rank: number): number { return rank <= 2 ? 3 : rank <= 5 ? 5 : rank <= 8 ? 6 : rank === 9 ? 7 : rank === 10 ? 8 : 9; }
export function rankOf(state: Pick<LeagueState, 'teams'> & { team?: string }, team = state.team): number {
  return [...state.teams].sort((a, b) => b.rating - a.rating).findIndex(row => row.name === team) + 1;
}
/** After three seasons at one team a personal goal joins: beat your own best place, or win the title once you came third or better. */
export function newGoals(state: LeagueState, year: number): LeagueGoal[] {
  const goals: LeagueGoal[] = [{ key: 'place', place: goalPlace(rankOf(state)) }, { key: 'promote', place: 0 }, { key: 'budget', place: 0 }];
  const here = state.years.filter(row => row.year >= state.since);
  if (year - state.since < 3 || !here.length) return goals;
  const best = Math.min(...here.map(row => row.place));
  return [...goals, best <= 3 ? { key: 'title', place: 1 } : { key: 'best', place: best - 1 }];
}
export function goalMet(state: LeagueState, goal: LeagueGoal, place: number, year: number): boolean {
  if (goal.key === 'promote') return state.promoted.some(row => row.year === year);
  if (goal.key === 'budget') return !state.broke;
  return place <= goal.place;
}

// ---- F1 as quick results ----

const F1_BORN: Record<string, number> = {
  'Lando Norris': 1999, 'Oscar Piastri': 2001, 'Charles Leclerc': 1997, 'Lewis Hamilton': 1985, 'Max Verstappen': 1997, 'Isack Hadjar': 2004, 'George Russell': 1998, 'Kimi Antonelli': 2006,
  'Fernando Alonso': 1981, 'Lance Stroll': 1998, 'Alex Albon': 1996, 'Carlos Sainz': 1994, 'Rafael Câmara': 2005, 'Oliver Bearman': 2005, 'Liam Lawson': 2002, 'Arvid Lindblad': 2007,
  'Pierre Gasly': 1996, 'Franco Colapinto': 2003, 'Nico Hülkenberg': 1987, 'Gabriel Bortoleto': 2004, 'Sergio Pérez': 1990, 'Valtteri Bottas': 1989,
};
function newF1World(year: number): F1World {
  return { year, reserves: [], races: [], history: [], teams: startSeason(2027).teams.map(({ name, color, rating, reliability, drivers }) => ({
    name, color, rating, reliability, drivers: drivers.map(driver => ({ name: driver.name, rating: driver.rating, age: year - (F1_BORN[driver.name] ?? year - 27) })) })) };
}
/** The Sunday closest to a race day of 2027 in another year, the same way the career calendar does it. */
export function raceDayIn(dateIso: string, year: number): string {
  if (dateIso.startsWith(String(year))) return dateIso;
  const [, month, day] = dateIso.split('-').map(Number), date = new Date(Date.UTC(year, month - 1, day, 12)), weekday = date.getUTCDay();
  date.setUTCDate(date.getUTCDate() + (weekday <= 3 ? -weekday : 7 - weekday));
  return date.toISOString().slice(0, 10);
}
/** Works out every F1 round up to and including this day that has not been raced yet. */
export function playF1Until(state: LeagueState, year: number, dayIso: string, seed: string): void {
  const f1 = state.f1, races = startSeason(2027).races;
  while (f1.year === year && f1.races.length < races.length && raceDayIn(races[f1.races.length].dateIso, year) <= dayIso) f1.races.push(playF1Round(f1, f1.races.length, seed));
}
function playF1Round(f1: F1World, index: number, seed: string): QuickRound {
  const race = startSeason(2027).races[index], random = draftRandom(`${seed}|f1|${f1.year}|${race.name}`);
  const bell = (from: () => number) => (spread: number) => (from() + from() + from() - 1.5) * 2 * spread;
  const seats = f1.teams.flatMap(team => {
    // How well the car turned out this year.
    const form = bell(draftRandom(`${seed}|f1-form|${f1.year}|${team.name}`))(CAR_LUCK);
    return team.drivers.map(driver => ({ name: driver.name, team: team.name, reliability: team.reliability, pace: draftPace(driver.rating, team.rating, team.reliability) + form }));
  });
  const { grid, results, finish } = quickRace(seats, bell(random), random);
  const row = (entry: { name: string; team: string }, points: number = 0, gap = 0, out = false): QuickRow => ({ name: entry.name, team: entry.team, points, gap, out });
  return {
    round: index + 1, race: race.name, pole: Math.round((circuitLapSeconds(race.name) + random() * 0.4) * 1000) / 1000,
    quali: grid.map(({ entry, score }) => row(entry, 0, Math.round((grid[0].score - score) * 70) / 1000)),
    results: [...finish.map(({ entry }, place) => row(entry, pointsForPosition(place + 1))), ...results.filter(result => result.out).map(({ entry }) => row(entry, 0, 0, true))],
  };
}
const table = (points: Map<string, number>): QuickTable => [...points].map(([name, sum]) => ({ name, points: sum })).sort((a, b) => b.points - a.points);
// ---- The other lower leagues as quick results ----

/** Works out every round of a league up to and including this day that has not been raced yet. */
export function playQuickUntil(league: QuickLeague, year: number, dayIso: string, seed: string): void {
  const races = leagueRaces(LEAGUES[league.id]);
  while (league.races.length < races.length && raceDayIn(races[league.races.length].dateIso, year) <= dayIso) league.races.push(playQuickRound(league, league.races.length, year, seed));
}
export function playOthersUntil(state: LeagueState, year: number, dayIso: string, seed: string): void {
  for (const league of state.others) playQuickUntil(league, year, dayIso, seed);
}
function playQuickRound(league: QuickLeague, index: number, year: number, seed: string, all = false): QuickRound {
  const rules = LEAGUES[league.id], race = leagueRaces(rules)[index], key = `${seed}|${league.id}|${year}`, random = draftRandom(`${key}|${index}`);
  const bell = (from: () => number) => (spread: number) => (from() + from() + from() - 1.5) * 2 * spread;
  const seats = league.teams.flatMap(team => {
    const pace = teamPace(team.rating), form = bell(draftRandom(`${key}|form|${team.name}`))(CAR_LUCK);
    return league.drivers.filter(driver => driver.team === team.name).map(driver => ({ name: driver.name, team: team.name, reliability: LEAGUE_RELIABILITY, pace: draftPace(driver.rating, pace, LEAGUE_RELIABILITY) + form }));
  });
  const row = (entry: { name: string; team: string }, points: number = 0, gap = 0): QuickRow => ({ name: entry.name, team: entry.team, points, gap, out: false });
  const { grid, results, finish } = quickRace(seats, bell(random), random), sprint = raceFromGrid(reversedTopTen(grid.map(({ entry }) => entry)), bell(random), random).finish;
  const quickest = Math.floor(random() * Math.min(10, finish.length)), pole = grid[0].entry;
  // Only the rows that are shown or that scored are kept, so a save stays small.
  return {
    round: index + 1, race: race.name, pole: Math.round((circuitLapSeconds(race.name) * rules.lapFactor + random() * 0.4) * 1000) / 1000,
    quali: grid.slice(0, all ? grid.length : 8).map(({ entry, score }) => row(entry, 0, Math.round((grid[0].score - score) * 70) / 1000)),
    results: finish.map(({ entry }, place) => row(entry, pointsForPosition(place + 1) + (entry === pole ? rules.polePoints : 0) + (place === quickest ? rules.fastestLapPoints : 0))).filter((entry, place) => all || place < 8 || entry.points)
      .concat(all ? results.filter(result => result.out).map(({ entry }) => ({ ...row(entry), out: true })) : []),
    sprint: sprint.slice(0, all ? sprint.length : rules.sprintPoints.length).map(({ entry }, place) => row(entry, rules.sprintPoints[place])),
  };
}
/** The rounds of this season again, now with every driver. The same seed gives the same races. */
export const fullRounds = (league: QuickLeague, year: number, seed: string): QuickRound[] => league.races.map((_, index) => playQuickRound(league, index, year, seed, true));
export function quickTable({ teams, drivers, races }: Pick<QuickLeague, 'teams' | 'drivers' | 'races'>): { teams: QuickTable; drivers: QuickTable } {
  const byTeam = new Map(teams.map(team => [team.name, 0])), byDriver = new Map(drivers.filter(driver => driver.team).map(driver => [driver.name, 0]));
  for (const race of races) for (const row of [...race.results, ...race.sprint ?? []]) {
    byTeam.set(row.team, (byTeam.get(row.team) ?? 0) + row.points);
    byDriver.set(row.name, (byDriver.get(row.name) ?? 0) + row.points);
  }
  return { teams: table(byTeam), drivers: table(byDriver) };
}

export function f1Table({ f1 }: Pick<LeagueState, 'f1'>): { teams: QuickTable; drivers: QuickTable } {
  const teams = new Map(f1.teams.map(team => [team.name, 0])), drivers = new Map(f1.teams.flatMap(team => team.drivers.map(driver => [driver.name, 0] as [string, number])));
  for (const race of f1.races) for (const row of race.results) {
    teams.set(row.team, (teams.get(row.team) ?? 0) + row.points);
    drivers.set(row.name, (drivers.get(row.name) ?? 0) + row.points);
  }
  return { teams: table(teams), drivers: table(drivers) };
}

// ---- Drivers ----

/** Drivers without a seat who can always be asked. */
export const SPARE_DRIVERS = 5;

const takenNames = (state: Pick<LeagueState, 'drivers' | 'others' | 'f1' | 'promoted' | 'tables'>): Set<string> =>
  new Set([...state.drivers, ...state.others.flatMap(league => league.drivers), ...state.f1.teams.flatMap(team => team.drivers), ...state.f1.reserves, ...state.promoted, ...state.tables.flatMap(row => row.drivers)].map(driver => driver.name));

/** Young drivers from the smaller series fill up the list of drivers without a seat. Nobody gets a name from `gone`: those drivers just left. */
export function addNewcomers(state: LeagueState, grid: Grid, year: number, seed: string, total: number, gone: Iterable<string> = []): void {
  const rules = LEAGUES[grid.id], old = [...gone];
  for (let i = 0; grid.drivers.length < total; i++) {
    const key = `${seed}|newcomer|${grid.id === 'F2' ? '' : `${grid.id}|`}${year}|${i}`, rating = rules.newcomer + Math.floor(roll(`${key}|rating`) * 10), potential = rating + 4 + Math.floor(roll(`${key}|potential`) * (84 - rules.newcomer - 8));
    const name = unusedDriverName(Math.floor(roll(`${key}|name`) * 1e6), new Set([...takenNames(state), ...old]));
    const junior = potential >= 82 && roll(`${key}|junior`) < 0.6 ? pick(state.f1.teams, `${key}|team`).name : '';
    const added: LeagueDriver = { name, rating, potential, age: rules.newcomerAge + Math.floor(roll(`${key}|age`) * 4), team: '', until: 0, pay: 0, junior };
    added.pay = priceFor(added, year, grid.id);
    grid.drivers.push(added);
  }
}
/** A league as it starts: the real line-ups in the season they come from, and newcomers for every seat that is still empty. */
function newGrid(state: LeagueState, id: LeagueId, year: number, seed: string): Grid {
  const league = LEAGUES[id], taken = takenNames(state), grid: Grid = { id, teams: league.teams.map(({ name, rating }) => ({ name, rating })), drivers: [] };
  const real = year === league.year ? league.teams.flatMap(row => row.drivers.map((driver, seat): LeagueDriver => ({ ...driver, team: row.name, until: year + seat, pay: 0, junior: '' }))).filter(driver => !taken.has(driver.name)) : [];
  for (const driver of real) driver.pay = priceFor(driver, year, id);
  grid.drivers = real;
  addNewcomers(state, grid, year, seed, grid.teams.length * 2 + SPARE_DRIVERS);
  const seats = [...grid.teams].sort((a, b) => b.rating - a.rating).flatMap(team => [0, 1].slice(real.filter(driver => driver.team === team.name).length).map(seat => ({ team: team.name, until: year + seat })));
  const free = grid.drivers.filter(driver => !driver.team).sort((a, b) => b.rating - a.rating);
  seats.forEach((seat, i) => Object.assign(free[i], seat));
  return grid;
}

/** Every lower league without a manager yet. `f1` is the F1 of a career that comes from there. */
export function newWorld(id: LeagueId, year: number, seed: string, f1 = newF1World(year)): LeagueState {
  const state: LeagueState = {
    id, team: '', since: year, reputation: 0, teams: [], drivers: [], deals: [], crew: 'normal', budget: 0, spent: { engineers: 0, travel: 0, repairs: 0, drivers: 0, you: 0 }, broke: false,
    goals: [], years: [], wanted: ['', ''], promoted: [], storyLog: [], story: null, f1, others: [], tables: [], moves: { year: 0, rows: [] }, openSeat: null,
    salary: 0, contract: { until: 0, short: false }, misses: 0, fired: false, reviewed: 0, offers: [], offersUntil: '', signed: null,
  };
  for (const league of LADDER) state.others.push({ ...newGrid(state, league, year, seed), races: [] });
  return state;
}
/** Puts you in charge of a team. The league has to be one of the others until now. */
export function takeTeam(state: LeagueState, id: LeagueId, team: string, year: number, seed: string): void {
  const league = state.others.find(row => row.id === id)!, rating = league.teams.find(row => row.name === team)!.rating;
  state.others = state.others.filter(row => row !== league);
  Object.assign(state, { id, team, since: year, teams: league.teams, drivers: league.drivers, crew: rating < 72 ? 'small' : 'normal', wanted: ['', ''], openSeat: null, story: null,
    salary: managerSalary(rating, id), contract: { until: year + 1, short: false }, misses: 0, fired: false, offers: [], offersUntil: '', signed: null } satisfies Partial<LeagueState>);
  state.deals = [];
  state.deals = dealOffers(state, year, seed).slice(0, DEAL_PLACES).map(offer => ({ name: offer.name, money: offer.money, until: year + offer.years - 1, driver: '' }));
  const payer = seatsOf(state).find(driver => driver.pay < 0);
  // One of the sponsors came with the driver who pays, and leaves with him.
  if (payer) state.deals[0].driver = payer.name;
  state.goals = newGoals(state, year);
}
export function newLeagueState(id: LeagueId, team: string, year: number, seed: string): LeagueState {
  const state = newWorld(id, year, seed);
  state.reputation = 26 + Math.round((LEAGUES[id].teams.find(row => row.name === team)!.rating - 66) * 0.8);
  takeTeam(state, id, team, year, seed);
  return state;
}

/** He says yes to a team that is about as good as his own, or better. A known manager can talk him into a small step back. */
export function wouldJoin(state: LeagueState, driver: LeagueDriver): boolean {
  if (!driver.team || driver.team === state.team) return true;
  const rating = (name: string) => state.teams.find(team => team.name === name)?.rating ?? 0;
  return rating(state.team) + 2 + state.reputation / 15 >= rating(driver.team);
}
/** Who can drive for you next season: drivers without a seat, and those whose contract ends. Best first. */
export function candidates(state: LeagueState, year: number): LeagueDriver[] {
  return state.drivers.filter(driver => driver.team !== state.team && (!driver.team || driver.until <= year) && wouldJoin(state, driver)).sort((a, b) => b.rating - a.rating || a.pay - b.pay);
}

// ---- Saves ----

export const num = (value: unknown, fallback = 0): number => typeof value === 'number' && Number.isFinite(value) ? value : fallback;
export const text = (value: unknown): string => typeof value === 'string' ? value.slice(0, 80) : '';
export const list = (value: unknown, most: number): any[] => (Array.isArray(value) ? value : []).filter(row => row && typeof row === 'object').slice(0, most);
const rows = (value: unknown): QuickTable => list(value, 40).map(row => ({ name: text(row.name), points: num(row.points) }));
const quickRows = (value: unknown): QuickRow[] => list(value, 40).map(row => ({ name: text(row.name), team: text(row.team), points: num(row.points), gap: num(row.gap), out: row.out === true }));

const leagueRows = (value: unknown): LeagueRow[] => list(value, 20).map(row => ({ name: text(row.name), rating: num(row.rating, 70) }));
const leagueDrivers = (value: unknown): LeagueDriver[] => list(value, 60).map(row => ({ name: text(row.name), rating: num(row.rating, 65), potential: num(row.potential, 70), age: num(row.age, 20), team: text(row.team), until: num(row.until), pay: num(row.pay), junior: text(row.junior) }));
const rounds = (value: unknown): QuickRound[] => list(value, 30).map(row => ({ round: num(row.round), race: text(row.race), pole: num(row.pole), quali: quickRows(row.quali), results: quickRows(row.results), ...(row.sprint ? { sprint: quickRows(row.sprint) } : {}) }));
export const anyLeague = (value: unknown): value is AnyLeague => value === 'F1' || isLeagueId(value);
export const jobOffer = (row: any): JobOffer => ({ league: row.league, team: text(row.team), kind: ['own', 'up', 'sister', 'skip', 'down'].includes(row.kind) ? row.kind : 'own', salary: num(row.salary), years: num(row.years, 1), asked: ['yes', 'no'].includes(row.asked) ? row.asked : '' });

/** The leagues of a saved career, or null when there are none. `parked` is for a career that is in F1 now and has no team there. */
export function restoreLeague(raw: any, parked = false): LeagueState | null {
  if (!isLeagueId(raw?.id) || !raw.f1 || (parked ? raw.team !== '' : !LEAGUES[raw.id as LeagueId].teams.some(team => team.name === raw.team))) return null;
  const teams = leagueRows(raw.teams), id = raw.id as LeagueId, since = num(raw.since);
  const state: LeagueState = {
    id, team: raw.team, since, reputation: num(raw.reputation, 30), teams, drivers: leagueDrivers(raw.drivers),
    deals: list(raw.deals, 5).map(row => ({ name: text(row.name), money: num(row.money), until: num(row.until), driver: text(row.driver) })),
    crew: raw.crew in CREWS ? raw.crew : 'normal', budget: num(raw.budget),
    spent: { engineers: num(raw.spent?.engineers), travel: num(raw.spent?.travel), repairs: num(raw.spent?.repairs), drivers: num(raw.spent?.drivers), you: num(raw.spent?.you) }, broke: raw.broke === true,
    goals: list(raw.goals, 6).filter(row => ['place', 'promote', 'budget', 'title', 'best'].includes(row.key)).map(row => ({ key: row.key, place: num(row.place) })),
    years: list(raw.years, 60).map(row => ({ year: num(row.year), place: num(row.place), met: num(row.met), goals: num(row.goals) })),
    wanted: [text(raw.wanted?.[0]), text(raw.wanted?.[1])],
    promoted: list(raw.promoted, 60).map(row => ({ name: text(row.name), team: text(row.team), year: num(row.year), league: anyLeague(row.league) ? row.league : 'F1' })),
    storyLog: (Array.isArray(raw.storyLog) ? raw.storyLog : []).map(text).filter(Boolean).slice(-80),
    story: raw.story?.facts && Object.hasOwn(LEAGUE_STORIES, text(raw.story.kind)) ? { mailId: text(raw.story.mailId), kind: raw.story.kind, facts: { driver: text(raw.story.facts.driver), mate: text(raw.story.facts.mate), f1Team: text(raw.story.facts.f1Team), sponsor: text(raw.story.facts.sponsor), money: num(raw.story.facts.money) } } : null,
    f1: {
      year: num(raw.f1.year),
      teams: list(raw.f1.teams, 20).map(row => ({ name: text(row.name), color: text(row.color), rating: num(row.rating, 80), reliability: num(row.reliability, 80), drivers: list(row.drivers, 2).map(driver => ({ name: text(driver.name), rating: num(driver.rating, 80), age: num(driver.age, 27) })) })),
      reserves: list(raw.f1.reserves, 20).map(row => ({ name: text(row.name), rating: num(row.rating, 75), potential: num(row.potential, 78), age: num(row.age, 22), team: text(row.team), since: num(row.since) })),
      races: rounds(raw.f1.races), history: list(raw.f1.history, 10).map(row => ({ year: num(row.year), teams: rows(row.teams), drivers: rows(row.drivers) })),
    },
    others: list(raw.others, 5).filter(row => isLeagueId(row.id)).map(row => ({ id: row.id, teams: leagueRows(row.teams), drivers: leagueDrivers(row.drivers), races: rounds(row.races) })),
    tables: list(raw.tables, 60).filter(row => isLeagueId(row.id)).map(row => ({ id: row.id, year: num(row.year), teams: rows(row.teams), drivers: rows(row.drivers) })),
    moves: { year: num(raw.moves?.year), rows: list(raw.moves?.rows, 80).filter(row => anyLeague(row.fromLeague) && (!row.toLeague || anyLeague(row.toLeague)) && ['up', 'stays', 'down', 'out'].includes(row.kind)).map(row => ({ name: text(row.name), from: text(row.from), fromLeague: row.fromLeague, to: text(row.to), toLeague: row.toLeague, kind: row.kind, tag: ['yours', 'champion', 'sister'].includes(row.tag) ? row.tag : '', place: num(row.place) })) },
    openSeat: raw.openSeat && Array.isArray(raw.openSeat.options) ? { left: text(raw.openSeat.left), options: raw.openSeat.options.map(text).filter(Boolean).slice(0, 5) } : null,
    salary: num(raw.salary, managerSalary(teams.find(row => row.name === raw.team)?.rating ?? 75, id)), contract: { until: num(raw.contract?.until, since + 1), short: raw.contract?.short === true },
    misses: num(raw.misses), fired: raw.fired === true, reviewed: num(raw.reviewed),
    offers: list(raw.offers, 5).filter(row => anyLeague(row.league)).map(jobOffer), offersUntil: text(raw.offersUntil), signed: anyLeague(raw.signed?.league) ? jobOffer(raw.signed) : null,
  };
  return state;
}
/** A save from before a league existed gets it from this season on. */
export function addMissingLeagues(state: LeagueState, year: number, seed: string): void {
  for (const id of LADDER) if (!(state.team && state.id === id) && !state.others.some(league => league.id === id)) state.others.push({ ...newGrid(state, id, year, seed), races: [] });
}
