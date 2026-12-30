/*
 * Moving between leagues: the winter, in which drivers go up, down or stop, and the job offers for you. The rules are in
 * docs/superpowers/specs/2026-12-30-lower-leagues-design.md. Pure functions; everything random comes from a seed.
 */
import { LADDER, LEAGUES } from './leagues';
import type { LeagueId } from './leagues';
import { addNewcomers, clamp, costsOf, CREWS, DEAL_PLACES, f1Table, goalPlace, managerSalary, near, ownerMoney, pick, priceFor, quickTable, rankOf, roll, seatsOf, SPARE_DRIVERS, takeTeam } from './league-seasons';
import type { AnyLeague, DriverMove, F1Driver, Grid, JobKind, JobOffer, LeagueDriver, LeagueState, QuickTable } from './league-seasons';

/** A league as it is now. Your own league is the state itself. */
export const gridOf = (state: LeagueState, id: LeagueId): Grid => state.team && state.id === id ? state : state.others.find(league => league.id === id)!;
const below = (id: AnyLeague): LeagueId | undefined => LADDER[id === 'F1' ? 0 : LADDER.indexOf(id) + 1];
const above = (id: LeagueId): AnyLeague => LADDER[LADDER.indexOf(id) - 1] ?? 'F1';
const hasWon = (state: LeagueState, id: LeagueId, name: string): boolean => state.tables.some(table => table.id === id && table.drivers[0]?.name === name);

export const LICENCE_NEEDED = 40;
/** Super licence points from the last three seasons. */
export function licencePoints(state: Pick<LeagueState, 'tables'>, name: string, year: number): number {
  return state.tables.filter(table => table.year <= year && table.year > year - 3)
    .reduce((sum, table) => sum + (LEAGUES[table.id].licence[table.drivers.findIndex(row => row.name === name)] ?? 0), 0);
}

export type WinterInput = { year: number; seed: string; /** The final tables of your own league, which was raced live. */ teams?: QuickTable; drivers?: QuickTable; /** You have no team at all, so F1 was played as quick results too. */ quickF1?: boolean };
export type WinterNews = {
  /** Names of your drivers who came and went. */ joined: string[]; lost: string[];
  /** What the team gets for drivers who went to a higher league. */ fee: number;
  /** Only while you work in F1: drivers who are ready for it and look for a seat there. */ graduates: LeagueDriver[];
};
/** A good driver has to be this fast to interest F1. */
const F1_RATING = 73;
const SISTER_BONUS = 3, CHAMPION_BONUS = 6, RISERS = 6, FEE = 500_000;
/** What a team gets when a driver of theirs goes to a higher league. */
export const moveFee = (id: LeagueId): number => near(FEE * LEAGUES[id].money, 10_000);
/** The F1 scale starts higher: the best driver of F2 is an average newcomer there. */
export const f1Rating = (rating: number): number => clamp(rating + 3, 74, 84);

/** From the last race of `year` to the start of the next season, in every league, from the top down. */
export function winter(state: LeagueState, { year, seed, teams, drivers, quickF1 }: WinterInput): WinterNews {
  const next = year + 1, key = `${seed}|winter|${year}`, inF1 = !state.team && !quickF1;
  const news: WinterNews = { joined: [], lost: [], fee: 0, graduates: [] };
  const own = !state.team ? [] : seatsOf(state).map(driver => driver.name);
  // The final tables come first: they decide who may stay and who can go up.
  for (const id of LADDER) {
    const final = gridOf(state, id) === state ? { teams: teams!, drivers: drivers! } : quickTable(state.others.find(league => league.id === id)!);
    state.tables.push({ id, year, teams: final.teams, drivers: final.drivers.slice(0, 10) });
  }
  state.tables = state.tables.filter(table => table.year > year - 10);
  const final = (id: LeagueId) => state.tables.find(table => table.id === id && table.year === year)!;
  const before = new Map<string, { league: AnyLeague; team: string }>();
  if (!inF1) for (const team of state.f1.teams) for (const driver of team.drivers) before.set(driver.name, { league: 'F1', team: team.name });
  for (const id of LADDER) for (const driver of gridOf(state, id).drivers) if (driver.team) before.set(driver.name, { league: id, team: driver.team });

  if (inF1) {
    // F1 is live, so its own winter decides who gets a seat.
    const top = gridOf(state, LADDER[0]);
    news.graduates = top.drivers.filter(driver => driver.rating >= F1_RATING && licencePoints(state, driver.name, year) >= LICENCE_NEEDED).sort((a, b) => b.rating - a.rating).slice(0, 2);
    top.drivers = top.drivers.filter(driver => !news.graduates.includes(driver));
    for (const driver of news.graduates) driver.age++;
  } else f1Winter(state, year, key);

  for (const id of LADDER) {
    const grid = gridOf(state, id), rules = LEAGUES[id], order = final(id).teams.map(row => row.name);
    // Too old for the league and without a contract: only you can still ask for him.
    grid.drivers = grid.drivers.filter(driver => !(driver.age >= rules.lastAge && driver.until <= year && !(grid === state && state.wanted.includes(driver.name))));
    // Teams move a little towards what they showed, and slowly back to the middle.
    const ranks = new Map(grid.teams.map(team => [team.name, rankOf(grid, team.name)]));
    for (const team of grid.teams) {
      const crew = grid === state && team.name === state.team ? (state.crew === 'strong' ? 1 : state.crew === 'small' ? -1 : 0) : 0;
      team.rating = clamp(team.rating + clamp(Math.round((ranks.get(team.name)! - order.indexOf(team.name) - 1) / 3), -2, 2) + crew + (team.rating >= 85 ? -1 : team.rating <= 66 ? 1 : 0), 62, 88);
    }
    for (const driver of grid.drivers) {
      driver.age++;
      const growth = driver.age >= 26 ? -Math.round(roll(`${key}|${driver.name}|age`)) : 1 + Math.floor(roll(`${key}|${driver.name}|grow`) * 3);
      driver.rating = clamp(driver.rating + growth, rules.newcomer - 5, Math.max(driver.rating, driver.potential));
      // Without a contract everybody is free. Your own drivers are marked, because your team talks to them first.
      if (driver.team && driver.until <= year) driver.team = grid === state && driver.team === state.team ? `${state.team}?` : '';
    }
  }

  for (const id of LADDER) {
    const grid = gridOf(state, id), lowerId = below(id), lower = lowerId && gridOf(state, lowerId), champion = final(id).drivers[0]?.name;
    // The champion may not come back. Whoever had no seat above him is out of this league now.
    grid.drivers = grid.drivers.filter(driver => driver.name !== champion);
    const risers = lower ? final(lowerId!).drivers.slice(0, RISERS).map(row => lower.drivers.find(driver => driver.name === row.name))
      .filter((driver, place): driver is LeagueDriver => !!driver && (!place || driver.rating >= LEAGUES[id].newcomer + 1)).map((driver): LeagueDriver => ({ ...driver, team: '', until: 0 })) : [];
    grid.drivers.push(...risers);
    addNewcomers(state, grid, next, seed, grid.teams.length * 2 + SPARE_DRIVERS, before.keys());
    for (const driver of grid.drivers) if (!driver.team || driver.team.endsWith('?')) driver.pay = priceFor(driver, next, id);
    const kept = fillSeats(state, grid, own, before, champion && lower ? final(lowerId!).drivers[0]?.name : '', key, next);
    if (lower) {
      // Whoever found a place has left the league below. The others keep their seat there.
      const gone = risers.filter(driver => driver.team || kept.includes(driver.name)).map(driver => driver.name);
      lower.drivers = lower.drivers.filter(driver => !gone.includes(driver.name));
      grid.drivers = grid.drivers.filter(driver => !risers.includes(driver) || gone.includes(driver.name));
      const down = grid.drivers.filter(driver => !driver.team && !kept.includes(driver.name) && driver.age < LEAGUES[lowerId!].lastAge && driver.rating <= LEAGUES[id].par + 1 && !hasWon(state, lowerId!, driver.name));
      grid.drivers = grid.drivers.filter(driver => !down.includes(driver));
      lower.drivers.push(...down);
    }
    // Nobody waits for a seat for ever.
    const waiting = grid.drivers.filter(driver => !driver.team).sort((a, b) => Number(kept.includes(b.name)) - Number(kept.includes(a.name)) || b.potential - a.potential || a.name.localeCompare(b.name)).slice(0, SPARE_DRIVERS);
    grid.drivers = grid.drivers.filter(driver => driver.team || waiting.includes(driver));
    addNewcomers(state, grid, next, `${seed}|late`, grid.teams.length * 2 + SPARE_DRIVERS, before.keys());
  }

  state.moves = { year: next, rows: driverMoves(state, year, before) };
  for (const league of state.others) league.races = [];
  if (!state.team) return news;
  const after = seatsOf(state).map(driver => driver.name);
  news.joined = after.filter(name => !own.includes(name));
  news.lost = own.filter(name => !after.includes(name));
  for (const row of state.moves.rows) if (row.kind === 'up' && row.tag === 'yours') {
    news.fee += moveFee(state.id);
    state.promoted = [...state.promoted, { name: row.name, team: row.to, year, league: row.toLeague as AnyLeague }].slice(-60);
  }
  state.deals = state.deals.filter(deal => deal.until > year && (!deal.driver || after.includes(deal.driver)));
  state.wanted = ['', ''];
  return news;
}

/** Gives every seat of a league a driver. Returns the names that have to stay free, because you can still choose them. */
function fillSeats(state: LeagueState, grid: Grid, own: string[], before: Map<string, { league: AnyLeague; team: string }>, risen: string | undefined, key: string, next: number): string[] {
  const kept: string[] = [], free = () => grid.drivers.filter(driver => !driver.team && !kept.includes(driver.name));
  const seats = (team: string) => grid.drivers.filter(driver => driver.team === team);
  const sign = (driver: LeagueDriver, team: string) => { driver.team = team; driver.until = next + (roll(`${key}|${driver.name}|years`) < 0.5 ? 0 : 1); };
  if (grid === state) {
    // Your own seats first: your choice, then a driver of yours whose contract ended, then somebody the team can pay.
    const { wanted } = state, mine = () => seats(state.team);
    for (const name of wanted) {
      const driver = grid.drivers.find(item => item.name === name);
      if (driver && (!driver.team || driver.team.endsWith('?')) && mine().length < 2) sign(driver, state.team);
    }
    // Your new choice takes one seat, so only the driver of that seat has to go for it.
    const replaced = (name: string) => { const choice = wanted[own.indexOf(name)]; return !!choice && choice !== name && mine().some(driver => driver.name === choice); };
    // What the team decides alone has to fit the money of a normal season. Only you can choose to spend more.
    const rating = grid.teams.find(team => team.name === state.team)!.rating, costs = costsOf(state.id), { money } = LEAGUES[state.id];
    const room = ownerMoney(rating, state.id) + DEAL_PLACES * 170_000 * money - costs.crew(state.crew) - costs.travel - managerSalary(rating, state.id) - 400_000 * money;
    const fits = (driver: LeagueDriver) => mine().reduce((sum, item) => sum + item.pay, driver.pay) <= Math.max(room, (mine().length ? -100_000 : 50_000) * money);
    for (const driver of grid.drivers.filter(item => item.team.endsWith('?'))) {
      if (mine().length < 2 && fits(driver) && !replaced(driver.name)) sign(driver, state.team); else driver.team = '';
    }
    state.openSeat = null;
    while (mine().length < 2) {
      const chosen = free().sort((a, b) => Number(fits(b)) - Number(fits(a)) || (fits(a) ? b.rating - a.rating : a.pay - b.pay))[0];
      sign(chosen, state.team);
      if (state.openSeat) continue;
      // One other fast driver and one who brings money wait for your answer.
      const others = free(), payer = [...others].sort((a, b) => a.pay - b.pay)[0], fast = others.filter(driver => driver !== payer).sort((a, b) => b.rating - a.rating)[0];
      kept.push(...[fast, payer].filter(driver => !!driver).map(driver => driver.name));
      state.openSeat = { left: '', options: [chosen.name, ...kept] };
    }
    if (state.openSeat) state.openSeat.left = own.find(name => !mine().some(driver => driver.name === name)) ?? '';
  }
  // The better a team, the earlier it chooses. Small teams look at the money a driver brings as well.
  for (const team of [...grid.teams].sort((a, b) => b.rating - a.rating)) {
    const need = clamp((78 - team.rating) / 12, 0, 1);
    const worth = (driver: LeagueDriver) => {
      const from = before.get(driver.name), family = from && from.league !== grid.id && from.team === team.name;
      return driver.rating + roll(`${key}|${team.name}|${driver.name}`) * 4 - driver.pay / (70_000 * LEAGUES[grid.id].money) * 0.5 * need + (family ? SISTER_BONUS : 0) + (driver.name === risen ? CHAMPION_BONUS : 0);
    };
    while (seats(team.name).length < 2) sign(free().sort((a, b) => worth(b) - worth(a))[0], team.name);
  }
  return kept;
}

/** F1 ages a year, its cars change a little, and one or two seats go to the best drivers of F2 with a super licence. */
function f1Winter(state: LeagueState, year: number, key: string): void {
  const { f1 } = state, final = f1Table(state), grid = gridOf(state, LADDER[0]);
  f1.history = [...f1.history, { year, teams: final.teams, drivers: final.drivers.slice(0, 10) }].slice(-10);
  f1.year = year + 1;
  f1.races = [];
  const value = (driver: F1Driver) => driver.rating - Math.max(0, driver.age - 34) * 1.5;
  const champion = state.tables.find(table => table.id === LADDER[0] && table.year === year)!.drivers[0]?.name;
  const chance = (driver: { name: string; rating: number; potential: number }) => driver.rating + driver.potential + (driver.name === champion ? CHAMPION_BONUS : 0);
  const ready = [...f1.reserves.map(driver => ({ ...driver, junior: driver.team })), ...grid.drivers.filter(driver => licencePoints(state, driver.name, year) >= LICENCE_NEEDED)].filter(driver => driver.rating >= F1_RATING).sort((a, b) => chance(b) - chance(a));
  const fresh = new Set<string>(), leaveGrid = (name: string) => { grid.drivers = grid.drivers.filter(driver => driver.name !== name); };
  for (const driver of ready.slice(0, roll(`${key}|second seat`) < 0.35 ? 2 : 1)) {
    const seats = f1.teams.flatMap(team => team.drivers.map((old, seat) => ({ team, old, seat }))).filter(row => !fresh.has(row.old.name)).sort((a, b) => value(a.old) - value(b.old));
    const { team, old, seat } = seats.find(row => row.team.name === driver.junior && value(row.old) < 84) ?? seats[0];
    team.drivers[seat] = { name: driver.name, rating: f1Rating(driver.rating), age: driver.age };
    fresh.add(driver.name);
    leaveGrid(driver.name);
    f1.reserves = f1.reserves.filter(row => row.name !== driver.name);
    // Going back to F2 is rare: only a young driver who never won it.
    if (old.age <= 23 && roll(`${key}|${old.name}|back`) < 0.3 && !hasWon(state, LADDER[0], old.name)) {
      grid.drivers.push({ name: old.name, rating: old.rating - 3, potential: old.rating, age: old.age, team: '', until: 0, pay: 0, junior: '' });
    }
  }
  const winner = grid.drivers.find(driver => driver.name === champion);
  f1.reserves = f1.reserves.filter(driver => year - driver.since < 1);
  if (winner) {
    f1.reserves.push({ name: winner.name, rating: winner.rating, potential: winner.potential, age: winner.age, team: winner.junior || pick(f1.teams, `${key}|reserve`).name, since: year + 1 });
    leaveGrid(winner.name);
  }
  for (const driver of f1.reserves) { driver.age++; driver.rating = Math.min(driver.potential, driver.rating + 1); }
  for (const team of f1.teams) {
    team.rating = clamp(team.rating + Math.round(roll(`${key}|f1|${team.name}`) * 4 - 2), 74, 96);
    for (const driver of team.drivers) {
      driver.age++;
      driver.rating = clamp(driver.rating + (driver.age <= 24 ? 1 : driver.age >= 36 ? -1 : 0), 70, 98);
    }
  }
}

/** Where everybody with a seat went. Drivers who only changed teams inside their league are left out. */
function driverMoves(state: LeagueState, year: number, before: Map<string, { league: AnyLeague; team: string }>): DriverMove[] {
  const now = new Map<string, { league: AnyLeague; team: string }>(), rows: DriverMove[] = [];
  for (const team of state.f1.teams) for (const driver of team.drivers) now.set(driver.name, { league: 'F1', team: team.name });
  for (const driver of state.f1.reserves) now.set(driver.name, { league: 'F1', team: `${driver.team}, reserve` });
  for (const id of LADDER) for (const driver of gridOf(state, id).drivers) now.set(driver.name, { league: id, team: driver.team });
  const level = (id: AnyLeague) => id === 'F1' ? -1 : LADDER.indexOf(id);
  for (const [name, from] of before) {
    const to = now.get(name), place = from.league === 'F1' ? 0 : state.tables.find(table => table.id === from.league && table.year === year)!.drivers.findIndex(row => row.name === name) + 1;
    const step = to ? level(from.league) - level(to.league) : 0;
    const kind = !to || !step && !to.team ? 'out' : step > 0 ? 'up' : step < 0 ? 'down' : 'stays';
    // Staying is only news for a driver who was ready for F1.
    if (kind === 'stays' && !(from.league === LADDER[0] && place > 0 && place <= 3)) continue;
    const yours = !!state.team && from.league === state.id && from.team === state.team;
    rows.push({ name, from: from.team, fromLeague: from.league, to: to?.team ?? '', toLeague: to?.league ?? '', kind, tag: yours ? 'yours' : place === 1 ? 'champion' : step && to?.team === from.team ? 'sister' : '', place });
  }
  return rows.sort((a, b) => Number(b.tag === 'yours') - Number(a.tag === 'yours') || (a.place || 99) - (b.place || 99));
}

/** You give the open seat to another driver than the team did. */
export function chooseForSeat(state: LeagueState, name: string): void {
  const options = state.openSeat?.options ?? [], chosen = state.drivers.find(driver => driver.name === name), current = seatsOf(state).find(driver => options.includes(driver.name));
  if (!options.includes(name) || !chosen || !current) return;
  const move = (driver: LeagueDriver) => { const row = state.moves.rows.find(item => item.name === driver.name); if (row) row.to = driver.team; };
  if (chosen !== current) {
    chosen.team = state.team; chosen.until = current.until; current.team = ''; current.until = 0;
    move(chosen); move(current);
  }
  state.openSeat = null;
}

// ---- Job offers ----

/** The reputation you need before a league calls. A sister team asks less. */
export const KNOWN_ENOUGH: Record<AnyLeague, number> = { F1: 47, F2: 40, F3: 32, F4: 8 };
const SISTER_DISCOUNT = 6;
export type OfferInput = { year: number; /** Where your team finished. */ place: number; seed: string; fired: boolean };

const f1Salary = (rating: number, reputation: number): number => near((900_000 + rating * 28_000) * (1 + (reputation - 50) / 250), 10_000);
export function offerFrom(state: LeagueState, league: AnyLeague, team: { name: string; rating: number }, kind: JobKind): JobOffer {
  const salary = league === 'F1' ? f1Salary(team.rating, state.reputation) : near(managerSalary(team.rating, league) * (1 + (state.reputation - 40) / 250), 10_000);
  return { league, team: team.name, kind, salary, years: kind === 'skip' ? 1 : league === 'F1' ? 3 : 2, asked: '' };
}
const weakestFirst = <T extends { rating: number }>(teams: readonly T[]) => [...teams].sort((a, b) => a.rating - b.rating);

/** Who wants you at the end of a season. At most three teams, and never more than one league up, except inside a family. */
export function jobOffers(state: LeagueState, { year, place, seed, fired }: OfferInput): JobOffer[] {
  const key = `${seed}|offers|${year}`, rank = rankOf(state, state.team), index = LADDER.indexOf(state.id), mine = state.teams.find(team => team.name === state.team)!;
  const some = <T extends { name: string }>(teams: T[], count: number) => [...teams].sort((a, b) => roll(`${key}|${a.name}`) - roll(`${key}|${b.name}`)).slice(0, count);
  if (fired) {
    // Somebody always has a job for a manager who was fired, but not a better one.
    const same = weakestFirst(state.teams.filter(team => team !== mine)), lower = below(state.id);
    return [...some(same.slice(0, 5), 2).map(team => offerFrom(state, state.id, team, 'own')), ...lower ? some(weakestFirst(gridOf(state, lower).teams).slice(-5), 1).map(team => offerFrom(state, lower, team, 'down')) : []];
  }
  if (place > 3 && rank - place < 2) return [];
  const offers: JobOffer[] = [], upper = above(state.id);
  const upperTeams: { name: string; rating: number }[] = upper === 'F1' ? state.f1.teams : gridOf(state, upper).teams;
  const half = weakestFirst(upperTeams).slice(0, Math.floor(upperTeams.length / 2)), sister = upperTeams.find(team => team.name === state.team);
  if (index >= 2 && rank - place >= 4) {
    const skipped = LADDER[index - 2], family = gridOf(state, skipped).teams.find(team => team.name === state.team);
    if (family && strugglesNow(state, skipped, family.name) && roll(`${key}|skip`) < 0.8) offers.push(offerFrom(state, skipped, family, 'skip'));
  }
  if (sister && state.reputation >= KNOWN_ENOUGH[upper] - SISTER_DISCOUNT && roll(`${key}|sister`) < 0.8) offers.push(offerFrom(state, upper, sister, 'sister'));
  else if (state.reputation >= KNOWN_ENOUGH[upper] && roll(`${key}|up`) < 0.85) offers.push(...some(half, 1).map(team => offerFrom(state, upper, team, team.name === state.team ? 'sister' : 'up')));
  // A better team of your own league. The top three wait for a manager with good seasons in this league.
  const proven = state.years.filter(row => row.year >= state.since && row.met * 2 >= row.goals).length >= 2;
  const better = state.teams.filter(team => team.rating > mine.rating && (proven || rankOf(state, team.name) > 3));
  if (roll(`${key}|own`) < 0.5) offers.push(...some(better, 1).map(team => offerFrom(state, state.id, team, 'own')));
  return offers.slice(0, 3);
}
/** The team finished far below its goal, or has not made a step for two seasons. */
function strugglesNow(state: LeagueState, id: LeagueId, team: string): boolean {
  const grid = state.others.find(league => league.id === id)!, placeIn = (teams: QuickTable) => teams.findIndex(row => row.name === team) + 1;
  const now = placeIn(quickTable(grid).teams), past = state.tables.filter(table => table.id === id).slice(-2).map(table => placeIn(table.teams));
  return now - goalPlace(rankOf(grid, team)) >= 3 || past.length === 2 && now >= past[1] && past[1] >= past[0];
}
/** F2 teams that want a manager who lost his job in F1. */
export function offersBelowF1(state: LeagueState, year: number, seed: string): JobOffer[] {
  const teams = weakestFirst(gridOf(state, LADDER[0]).teams).slice(3).sort((a, b) => roll(`${seed}|below|${year}|${a.name}`) - roll(`${seed}|below|${year}|${b.name}`));
  return teams.slice(0, 2).map(team => offerFrom(state, LADDER[0], team, 'down'));
}
/** You ask for 15% more. Once per offer, and the offer stays whatever the answer is. */
export function askForMore(state: LeagueState, offer: JobOffer, year: number, seed: string): void {
  if (offer.asked) return;
  offer.asked = roll(`${seed}|ask|${year}|${offer.team}`) < 0.3 + state.reputation / 200 ? 'yes' : 'no';
  if (offer.asked === 'yes') offer.salary = near(offer.salary * 1.15, 10_000);
}

/** What a season does for your name: the goals, drivers of yours who went up, and a team that finished higher than it should. `rank` is its place on paper. */
export function reputationAfter(reputation: number, { met, goals, risen, rank, place }: { met: number; goals: number; risen: number; rank: number; place: number }): number {
  return clamp(reputation + met * 3 - (goals - met) * 2 + risen * 4 + clamp(rank - place, 0, 4), 0, 100);
}
/** How well a league knows you when you arrive there. */
export const startingReputation = (state: Pick<LeagueState, 'id' | 'reputation'>, offer: Pick<JobOffer, 'league' | 'kind'>): number =>
  offer.kind === 'skip' ? 24 : offer.league === state.id ? state.reputation : offer.kind === 'down' ? Math.max(38, state.reputation) : 36;

const PATIENCE = 3;
/** What the owner says at the end of a season, from whether the team reached the place that was asked. */
export function reviewSeason(state: LeagueState, met: boolean, year: number): 'good' | 'missed' | 'warned' | 'fired' {
  state.misses = met ? 0 : state.misses + 1;
  // A contract that ended runs on for a year as long as the owner is happy.
  if (met) { if (state.contract.until <= year) state.contract = { until: year + 1, short: false }; return 'good'; }
  state.fired = state.contract.short || state.misses >= PATIENCE;
  return state.fired ? 'fired' : state.misses === PATIENCE - 1 ? 'warned' : 'missed';
}

/** Your league becomes one of the others. */
export function leaveLeague(state: LeagueState): void {
  if (!state.team) return;
  state.others.push({ id: state.id, teams: state.teams, drivers: state.drivers, races: [] });
  Object.assign(state, { team: '', teams: [], drivers: [], deals: [], goals: [], story: null, openSeat: null, offers: [], offersUntil: '', signed: null, fired: false } satisfies Partial<LeagueState>);
}
/** You start at another team, in any league. Your name there starts at `reputation`. */
export function enterLeague(state: LeagueState, id: LeagueId, team: string, year: number, reputation: number, seed: string): void {
  leaveLeague(state);
  state.reputation = reputation;
  takeTeam(state, id, team, year, seed);
}
