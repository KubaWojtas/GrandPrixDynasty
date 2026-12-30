/**
 * What a career in a lower league remembers, and what happens in it: money, goals, drivers and their contracts, the winter,
 * and F1 as quick results. Pure functions; everything random comes from a seed.
 */
import { CAR_LUCK, draftPace, quickRace } from './draft-season';
import { draftRandom } from './draft-picks';
import { unusedDriverName } from './driver-names';
import { pointsForPosition } from './classification';
import { circuitLapSeconds } from './circuits';
import { startSeason } from './start-seasons';
import { isLeagueId, LEAGUES } from './leagues';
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
export type QuickRound = { round: number; race: string; pole: number; quali: QuickRow[]; results: QuickRow[] };
export type F1Driver = { name: string; rating: number; age: number };
export type F1Team = { name: string; color: string; rating: number; reliability: number; drivers: F1Driver[] };
export type QuickTable = { name: string; points: number }[];
export type F1World = { year: number; teams: F1Team[]; races: QuickRound[]; history: { year: number; teams: QuickTable; drivers: QuickTable }[] };

export type LeagueState = {
  id: LeagueId;
  /** The team you run and your first season there. */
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
  /** Drivers of yours who went to F1. */
  promoted: { name: string; team: string; year: number }[];
  /** "kind|year|round" of every story so far. */
  storyLog: string[];
  /** The mail with a choice that waits for an answer. */
  story: { mailId: string; kind: string; facts: LeagueStoryFacts } | null;
  f1: F1World;
};

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
const near = (value: number, step: number) => Math.round(value / step) * step;
const roll = (seed: string): number => draftRandom(seed)();
const pick = <T>(items: readonly T[], seed: string): T => items[Math.floor(roll(seed) * items.length)];

// ---- Money ----

/** What the engineers cost in a season, and what they are worth in rating points of the car. */
export const CREWS: Record<Crew, { label: string; cost: number; pace: number }> = {
  small: { label: 'Small group', cost: 770_000, pace: -1.5 },
  normal: { label: 'Normal group', cost: 1_050_000, pace: 0 },
  strong: { label: 'Strong group', cost: 1_400_000, pace: 1.5 },
};
export const TRAVEL_COST = 1_050_000;
/** Checks and small parts for one car after a weekend. */
export const SERVICE_COST = 8_000;
/** Repairs cost much less than in F1, because every team buys the same parts. */
export const REPAIR_SHARE = 0.25;
export const CRASH_COST = 60_000;
/** The owner lets the team keep this much of what is left after a season. */
export const KEPT_AFTER_SEASON = 250_000;
export const managerSalary = (rating: number): number => near(200_000 + (rating - 66) * 10_000, 10_000);
/** What the owner puts in for a season. */
export const ownerMoney = (rating: number): number => near(2_400_000 + (rating - 75) * 55_000, 10_000);

/** What a driver costs a season; below zero he brings money. `luck` runs from -1 to 1. */
export function seatPrice(rating: number, luck: number): number { return near((rating - 71) * 70_000 + luck * 40_000, 10_000); }
const priceFor = (driver: Pick<LeagueDriver, 'name' | 'rating' | 'junior'>, year: number): number =>
  driver.junior ? -300_000 : seatPrice(driver.rating, roll(`${driver.name}|price|${year}`) * 2 - 1);

const LOCAL_SPONSORS = ['Harbour Tools', 'Nordvik Cycles', 'Casa Lenta Coffee', 'Bright Lane Clinics', 'Orsted Tiles', 'Ridgeway Vans', 'Solano Farms', 'Peak Laundry', 'Van Dael Doors', 'Kestrel Maps', 'Tindra Lamps', 'Lakeside Print', 'Corvo Shoes', 'Maple Freight', 'Rosso Bikes', 'Quayside Hotels'];
export type DealOffer = { name: string; money: number; years: number };
export const DEAL_PLACES = 2;
/** Three small sponsors that want a free place on the car. The one for two seasons pays less a season. */
export function dealOffers(state: LeagueState, year: number, seed: string): DealOffer[] {
  const taken = new Set(state.deals.map(deal => deal.name)), rating = state.teams.find(team => team.name === state.team)?.rating ?? 75;
  return LOCAL_SPONSORS.filter(name => !taken.has(name)).sort((a, b) => roll(`${seed}|${year}|${a}`) - roll(`${seed}|${year}|${b}`)).slice(0, 3).map((name, i) => {
    const years = i === 1 ? 2 : 1;
    return { name, years, money: near((120_000 + (rating - 66) * 4_000 + state.reputation * 1_000 + roll(`${seed}|${year}|${name}|money`) * 40_000) * (years === 2 ? 0.85 : 1), 5_000) };
  });
}
export const seatsOf = (state: LeagueState, team = state.team): LeagueDriver[] => state.drivers.filter(driver => driver.team === team);

/** All the money of a new season: the owner, the sponsors and the drivers who pay. */
export function openBudget(state: LeagueState, left: number): number {
  const rating = state.teams.find(team => team.name === state.team)?.rating ?? 75;
  state.budget = left + ownerMoney(rating) + state.deals.reduce((sum, deal) => sum + deal.money, 0) + seatsOf(state).reduce((sum, driver) => sum + Math.max(0, -driver.pay), 0);
  state.spent = { engineers: 0, travel: 0, repairs: 0, drivers: 0, you: 0 };
  state.broke = false;
  return state.budget;
}

// ---- Goals ----

/** The place the owner asks for, from the place the team has on paper. */
export function goalPlace(rank: number): number { return rank <= 2 ? 3 : rank <= 5 ? 5 : rank <= 8 ? 6 : rank === 9 ? 7 : rank === 10 ? 8 : 9; }
export function rankOf(state: LeagueState, team = state.team): number {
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
  return { year, races: [], history: [], teams: startSeason(2027).teams.map(({ name, color, rating, reliability, drivers }) => ({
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
const SPARE_DRIVERS = 5;
/** A driver older than this looks for another series. */
const LAST_AGE = 26;

const takenNames = (state: Pick<LeagueState, 'drivers' | 'f1' | 'promoted'>): Set<string> =>
  new Set([...state.drivers, ...state.f1.teams.flatMap(team => team.drivers), ...state.promoted].map(driver => driver.name));

/** Young drivers from the smaller series fill up the list of drivers without a seat. */
function addNewcomers(state: LeagueState, year: number, seed: string, total: number): void {
  for (let i = 0; state.drivers.length < total; i++) {
    const key = `${seed}|newcomer|${year}|${i}`, rating = 63 + Math.floor(roll(`${key}|rating`) * 10), potential = rating + 4 + Math.floor(roll(`${key}|potential`) * 13);
    const name = unusedDriverName(Math.floor(roll(`${key}|name`) * 1e6), takenNames(state));
    const junior = potential >= 82 && roll(`${key}|junior`) < 0.6 ? pick(state.f1.teams, `${key}|team`).name : '';
    state.drivers.push({ name, rating, potential, age: 17 + Math.floor(roll(`${key}|age`) * 4), team: '', until: 0, pay: 0, junior });
    const added = state.drivers[state.drivers.length - 1];
    added.pay = priceFor(added, year);
  }
}

export function newLeagueState(id: LeagueId, team: string, year: number, seed: string): LeagueState {
  const league = LEAGUES[id], own = league.teams.find(row => row.name === team)!;
  const state: LeagueState = {
    id, team, since: year, reputation: 26 + Math.round((own.rating - 66) * 0.8), teams: league.teams.map(({ name, rating }) => ({ name, rating })),
    drivers: league.teams.flatMap(row => row.drivers.map((driver, seat): LeagueDriver => ({ ...driver, team: row.name, until: year + seat, pay: 0, junior: '' }))),
    deals: [], crew: own.rating < 72 ? 'small' : 'normal', budget: 0, spent: { engineers: 0, travel: 0, repairs: 0, drivers: 0, you: 0 }, broke: false,
    goals: [], years: [], wanted: ['', ''], promoted: [], storyLog: [], story: null, f1: newF1World(year),
  };
  for (const driver of state.drivers) driver.pay = priceFor(driver, year);
  addNewcomers(state, year, seed, state.drivers.length + SPARE_DRIVERS);
  state.deals = dealOffers(state, year, seed).slice(0, DEAL_PLACES).map(offer => ({ name: offer.name, money: offer.money, until: year + offer.years - 1, driver: '' }));
  const payer = seatsOf(state).find(driver => driver.pay < 0);
  // One of the sponsors came with the driver who pays, and leaves with him.
  if (payer) state.deals[0].driver = payer.name;
  state.goals = newGoals(state, year);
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

export type WinterInput = { year: number; seed: string; /** Teams in the final order. */ teamOrder: string[]; champion: string; topThree: string[] };
export type WinterNews = { toF1: { name: string; from: string; team: string; instead: string } | null; left: string[]; joined: string[]; lost: string[] };

/** From the last race of `year` to the start of the next season. */
export function winter(state: LeagueState, { year, seed, teamOrder, champion, topThree }: WinterInput): WinterNews {
  const next = year + 1, key = `${seed}|winter|${year}`;
  const news: WinterNews = { toF1: null, left: [], joined: [], lost: [] };
  const before = seatsOf(state).map(driver => driver.name);
  news.toF1 = f1Winter(state, year, key, topThree);

  // The champion may not come back. Neither does a driver who is too old for the league and lost his contract.
  const leaves = (driver: LeagueDriver) => driver.name === champion || driver.name === news.toF1?.name || driver.age >= LAST_AGE && driver.until <= year && state.wanted.indexOf(driver.name) < 0;
  news.left = state.drivers.filter(driver => leaves(driver) && driver.name !== news.toF1?.name).map(driver => driver.name);
  state.drivers = state.drivers.filter(driver => !leaves(driver));

  // Teams move a little towards what they showed, and slowly back to the middle.
  for (const team of state.teams) {
    const rank = rankOf(state, team.name), place = teamOrder.indexOf(team.name) + 1;
    const crew = team.name === state.team ? (state.crew === 'strong' ? 1 : state.crew === 'small' ? -1 : 0) : 0;
    team.rating = clamp(team.rating + clamp(Math.round((rank - place) / 3), -2, 2) + crew + (team.rating >= 85 ? -1 : team.rating <= 66 ? 1 : 0), 62, 88);
  }

  for (const driver of state.drivers) {
    driver.age++;
    const growth = driver.age >= 26 ? -Math.round(roll(`${key}|${driver.name}|age`)) : 1 + Math.floor(roll(`${key}|${driver.name}|grow`) * 3);
    driver.rating = clamp(driver.rating + growth, 58, Math.max(driver.rating, driver.potential));
  }
  // Without a contract everybody is free. A new price goes with every new contract.
  for (const driver of state.drivers) if (driver.team && driver.until <= year) { driver.team = driver.team === state.team ? `${state.team}?` : ''; }
  addNewcomers(state, next, seed, state.teams.length * 2 + SPARE_DRIVERS);
  for (const driver of state.drivers) if (!driver.team || driver.team.endsWith('?')) driver.pay = priceFor(driver, next);

  const sign = (driver: LeagueDriver, team: string) => { driver.team = team; driver.until = next + (roll(`${key}|${driver.name}|years`) < 0.5 ? 0 : 1); };
  // Your own seats first: your choice, then a driver of yours whose contract ended, then somebody the team can pay.
  const own = [...state.wanted];
  for (const name of own) {
    const driver = state.drivers.find(item => item.name === name);
    if (driver && (!driver.team || driver.team.endsWith('?')) && seatsOf(state).length < 2) sign(driver, state.team);
  }
  // Your new choice takes one seat, so only the driver of that seat has to go for it.
  const replaced = (name: string) => { const choice = own[before.indexOf(name)]; return !!choice && choice !== name && seatsOf(state).some(driver => driver.name === choice); };
  // What the team decides alone has to fit the money of a normal season. Only you can choose to spend more.
  const rating = state.teams.find(team => team.name === state.team)!.rating;
  const room = ownerMoney(rating) + DEAL_PLACES * 170_000 - CREWS[state.crew].cost - TRAVEL_COST - managerSalary(rating) - 400_000;
  const fits = (driver: LeagueDriver) => seatsOf(state).reduce((sum, item) => sum + item.pay, driver.pay) <= Math.max(room, seatsOf(state).length ? -100_000 : 50_000);
  for (const driver of state.drivers.filter(item => item.team.endsWith('?'))) {
    if (seatsOf(state).length < 2 && fits(driver) && !replaced(driver.name)) sign(driver, state.team); else driver.team = '';
  }
  const free = () => state.drivers.filter(driver => !driver.team);
  while (seatsOf(state).length < 2) sign(free().sort((a, b) => Number(fits(b)) - Number(fits(a)) || (fits(a) ? b.rating - a.rating : a.pay - b.pay))[0], state.team);
  // The better a team, the earlier it chooses. Small teams look at the money a driver brings as well.
  for (const team of [...state.teams].sort((a, b) => b.rating - a.rating)) {
    const money = clamp((78 - team.rating) / 12, 0, 1), worth = (driver: LeagueDriver) => driver.rating + roll(`${key}|${team.name}|${driver.name}`) * 4 - driver.pay / 70_000 * 0.5 * money;
    while (seatsOf(state, team.name).length < 2) sign(free().sort((a, b) => worth(b) - worth(a))[0], team.name);
  }
  // Nobody waits for a seat for ever.
  const waiting = free().sort((a, b) => b.potential - a.potential || a.name.localeCompare(b.name)).slice(0, SPARE_DRIVERS);
  state.drivers = state.drivers.filter(driver => driver.team || waiting.includes(driver));

  const after = seatsOf(state).map(driver => driver.name);
  news.joined = after.filter(name => !before.includes(name));
  news.lost = before.filter(name => !after.includes(name));
  state.deals = state.deals.filter(deal => deal.until > year && (!deal.driver || after.includes(deal.driver)));
  state.wanted = ['', ''];
  return news;
}

/** F1 ages a year, its cars change a little, and one seat goes to the best of the first three in your league. */
function f1Winter(state: LeagueState, year: number, key: string, topThree: string[]): WinterNews['toF1'] {
  const f1 = state.f1, final = f1Table(state);
  f1.history = [...f1.history, { year, teams: final.teams, drivers: final.drivers.slice(0, 10) }].slice(-10);
  f1.year = year + 1;
  f1.races = [];
  const value = (driver: F1Driver) => driver.rating - Math.max(0, driver.age - 34) * 1.5;
  const seats = f1.teams.flatMap(team => team.drivers.map((driver, seat) => ({ team, driver, seat }))).sort((a, b) => value(a.driver) - value(b.driver));
  const riser = topThree.map(name => state.drivers.find(driver => driver.name === name)).filter(driver => !!driver).sort((a, b) => b!.rating + b!.potential - a!.rating - a!.potential)[0];
  let move: WinterNews['toF1'] = null;
  if (riser && riser.rating >= 73) {
    const backed = seats.find(seat => seat.team.name === riser.junior && value(seat.driver) < 84), { team, driver, seat } = backed ?? seats[0];
    move = { name: riser.name, from: riser.team, team: team.name, instead: driver.name };
    // The F1 scale starts higher: the best driver of F2 is an average newcomer there.
    team.drivers[seat] = { name: riser.name, rating: clamp(riser.rating + 3, 74, 84), age: riser.age };
    if (riser.team === state.team) state.promoted = [...state.promoted, { name: riser.name, team: team.name, year }];
  }
  for (const team of f1.teams) {
    team.rating = clamp(team.rating + Math.round(roll(`${key}|f1|${team.name}`) * 4 - 2), 74, 96);
    for (const driver of team.drivers) {
      driver.age++;
      driver.rating = clamp(driver.rating + (driver.age <= 24 ? 1 : driver.age >= 36 ? -1 : 0), 70, 98);
    }
  }
  return move;
}

// ---- Saves ----

const num = (value: unknown, fallback = 0): number => typeof value === 'number' && Number.isFinite(value) ? value : fallback;
const text = (value: unknown): string => typeof value === 'string' ? value.slice(0, 80) : '';
const list = (value: unknown, most: number): any[] => (Array.isArray(value) ? value : []).filter(row => row && typeof row === 'object').slice(0, most);
const rows = (value: unknown): QuickTable => list(value, 40).map(row => ({ name: text(row.name), points: num(row.points) }));
const quickRows = (value: unknown): QuickRow[] => list(value, 40).map(row => ({ name: text(row.name), team: text(row.team), points: num(row.points), gap: num(row.gap), out: row.out === true }));

/** The league of a saved career, or null for a career in F1. */
export function restoreLeague(raw: any): LeagueState | null {
  if (!isLeagueId(raw?.id) || !LEAGUES[raw.id as LeagueId].teams.some(team => team.name === raw.team) || !raw.f1) return null;
  return {
    id: raw.id, team: raw.team, since: num(raw.since), reputation: num(raw.reputation, 30),
    teams: list(raw.teams, 20).map(row => ({ name: text(row.name), rating: num(row.rating, 70) })),
    drivers: list(raw.drivers, 60).map(row => ({ name: text(row.name), rating: num(row.rating, 65), potential: num(row.potential, 70), age: num(row.age, 20), team: text(row.team), until: num(row.until), pay: num(row.pay), junior: text(row.junior) })),
    deals: list(raw.deals, 5).map(row => ({ name: text(row.name), money: num(row.money), until: num(row.until), driver: text(row.driver) })),
    crew: raw.crew in CREWS ? raw.crew : 'normal', budget: num(raw.budget),
    spent: { engineers: num(raw.spent?.engineers), travel: num(raw.spent?.travel), repairs: num(raw.spent?.repairs), drivers: num(raw.spent?.drivers), you: num(raw.spent?.you) }, broke: raw.broke === true,
    goals: list(raw.goals, 6).filter(row => ['place', 'promote', 'budget', 'title', 'best'].includes(row.key)).map(row => ({ key: row.key, place: num(row.place) })),
    years: list(raw.years, 60).map(row => ({ year: num(row.year), place: num(row.place), met: num(row.met), goals: num(row.goals) })),
    wanted: [text(raw.wanted?.[0]), text(raw.wanted?.[1])],
    promoted: list(raw.promoted, 60).map(row => ({ name: text(row.name), team: text(row.team), year: num(row.year) })),
    storyLog: (Array.isArray(raw.storyLog) ? raw.storyLog : []).map(text).filter(Boolean).slice(-80),
    story: raw.story?.facts && Object.hasOwn(LEAGUE_STORIES, text(raw.story.kind)) ? { mailId: text(raw.story.mailId), kind: raw.story.kind, facts: { driver: text(raw.story.facts.driver), mate: text(raw.story.facts.mate), f1Team: text(raw.story.facts.f1Team), sponsor: text(raw.story.facts.sponsor), money: num(raw.story.facts.money) } } : null,
    f1: {
      year: num(raw.f1.year),
      teams: list(raw.f1.teams, 20).map(row => ({ name: text(row.name), color: text(row.color), rating: num(row.rating, 80), reliability: num(row.reliability, 80), drivers: list(row.drivers, 2).map(driver => ({ name: text(driver.name), rating: num(driver.rating, 80), age: num(driver.age, 27) })) })),
      races: list(raw.f1.races, 30).map(row => ({ round: num(row.round), race: text(row.race), pole: num(row.pole), quali: quickRows(row.quali), results: quickRows(row.results) })),
      history: list(raw.f1.history, 10).map(row => ({ year: num(row.year), teams: rows(row.teams), drivers: rows(row.drivers) })),
    },
  };
}
