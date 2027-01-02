/**
 * A draft season: the drafted team joins the 2027 grid as the twelfth team and all races run in one go.
 * Friends who drafted together race each other in one season.
 * A race is a result, not laps: every car gets a score from the pace formula of the career plus some luck.
 */
import { pointsForPosition } from './classification';
import { draftRandom } from './draft-picks';
import type { DraftPicks } from './draft-picks';
import { draftForm } from './draft-skills';
import { startSeason } from './start-seasons';

export const DRAFT_TEAM_COLOR = '#e5b053';

/** `chemistry` is what the people in the team bring each other, in rating points for the whole team. */
export type DraftTeam = { name: string; picks: Required<DraftPicks>; chemistry: number };
/** Drafted teams that join the 11 real ones. From the next one on, each takes the place of the weakest real team. */
export const EXTRA_TEAMS = 4;
export type DraftStanding = { name: string; color: string; points: number; wins: number; own: boolean };
/** `missed` holds the rounds a driver was injured, `place` is his place in the drivers' championship. */
export type DraftDriverResult = { name: string; points: number; wins: number; races: number; missed: number[]; place: number };
/** One car in a race: `place` is null when it retired, `grid` where it started. */
export type DraftCar = { name: string; team: string; color: string; own: boolean; place: number | null; grid: number; points: number };
/** A team in the standings after a round: what it `gained` in that race, and how many places it `moved` up (or down, below 0). */
export type DraftRoundStanding = { name: string; color: string; own: boolean; points: number; gained: number; moved: number };
/** A driver in the drivers' championship after a round. */
export type DraftDriverStanding = { place: number; name: string; team: string; color: string; own: boolean; points: number; gained: number };
/**
 * `best` is the best finish of the two cars, null when both retired; `driver` drove that car and started from `grid`.
 * `reserveFor` is the injured driver, and `reserveFinish` how the reserve did, null when he retired or did not race.
 * `stillOut` counts the races the injured driver misses from this one on.
 */
export type DraftRound = { round: number; race: string; circuit: string; best: number | null; grid: number; driver: string; reserveFor: string | null; reserveFinish: number | null; stillOut: number; cars: DraftCar[]; standings: DraftRoundStanding[]; drivers: DraftDriverStanding[] };
/** `gap` is the distance to the champion, or for the champion the lead over second. `drivers` are both drivers, then the reserve. `drafted` are the drafted teams in the order they were given. */
export type DraftSeasonResult = { place: number; points: number; gap: number; constructors: DraftStanding[]; drafted: DraftStanding[]; drivers: DraftDriverResult[]; rounds: DraftRound[] };

/** Rating points a car can turn out better or worse than expected, for the whole season. Luck in a race evens out over 24 of them. */
export const CAR_LUCK = 3;
/** Rating points a car can gain or lose on a day: two in three days are within this much of normal. */
const RACE_LUCK = 8;
const QUALIFYING_LUCK = 3;
/** Rating points every place further back on the grid costs in the race. */
const GRID_PLACE_COST = 0.15;
/** A car retires in this share of its races at reliability 100, and a little more for every point below. */
const RETIREMENT_CHANCE = 0.03;
const RETIREMENT_PER_POINT = 0.003;
const INJURY_CHANCE = 0.015;
const LONGEST_INJURY = 3;

/** The balance of the races without laps in the lower leagues: the car counts less than in the career. */
export const draftPace = (driver: number, car: number, reliability: number): number => driver * 0.36 + car * 0.58 + reliability * 0.06;

/** In a draft the driver counts for more, so a weak one seldom beats a star in the same car. */
export const draftSeasonPace = (driver: number, car: number, reliability: number): number => driver * 0.65 + car * 0.58 + reliability * 0.06;

/** A rating point for the whole team is one for the drivers and one for the car. */
const CHEMISTRY_PACE = draftSeasonPace(1, 1, 0);
/** The people in a real team know each other too. Without this, chemistry would only make the season easier. */
export const REAL_TEAM_CHEMISTRY = 2;

/** Works out one race without laps: qualifying, then the race from that grid. `luck` rolls around zero within a spread. `oneLap` is the pace in qualifying when it is not the one of the race. */
export function quickRace<T extends { pace: number; oneLap?: number; reliability: number }>(seats: readonly T[], luck: (spread: number) => number, random: () => number) {
  const grid = seats.map(entry => ({ entry, score: (entry.oneLap ?? entry.pace) + luck(QUALIFYING_LUCK) })).sort((a, b) => b.score - a.score);
  return { grid, ...raceFromGrid(grid.map(({ entry }) => entry), luck, random) };
}
/** Only the race, from a grid that is already known. */
export function raceFromGrid<T extends { pace: number; reliability: number }>(grid: readonly T[], luck: (spread: number) => number, random: () => number) {
  const results = grid.map((entry, place) => ({
    entry, grid: place + 1, out: random() < RETIREMENT_CHANCE + (100 - entry.reliability) * RETIREMENT_PER_POINT,
    score: entry.pace + luck(RACE_LUCK) - place * GRID_PLACE_COST,
  }));
  return { results, finish: results.filter(result => !result.out).sort((a, b) => b.score - a.score) };
}

type Seat = { driver: DraftDriverResult; standing: DraftStanding; pace: number; oneLap: number; reliability: number };

export function draftCar(picks: Required<Pick<DraftPicks, 'engine' | 'principal'>>): { rating: number; reliability: number } {
  return { rating: Math.round(picks.engine.rating * 7 + picks.principal.rating * 3) / 10, reliability: picks.principal.rating };
}

const byPoints = (a: { points: number; wins: number }, b: { points: number; wins: number }): number => b.points - a.points || b.wins - a.wins;

export function simulateDraftSeason(team: DraftTeam, seed: string): DraftSeasonResult { return simulateSharedSeason([{ ...team, color: DRAFT_TEAM_COLOR }], 0, seed); }

const strength = ({ rating, reliability, drivers }: { rating: number; reliability: number; drivers: { rating: number }[] }): number =>
  draftSeasonPace(drivers.reduce((sum, driver) => sum + driver.rating, 0) / drivers.length, rating, reliability);
/** The real teams that race against so many drafted ones. */
export function realTeams(drafted: number) {
  const { teams } = startSeason(2027), weakest = [...teams].sort((a, b) => strength(a) - strength(b)).slice(0, Math.max(0, drafted - EXTRA_TEAMS));
  return teams.filter(team => !weakest.includes(team));
}

/**
 * One season with several drafted teams. `view` is the team it is told for: the same seed gives every friend the same races.
 * It is -1 for someone without a team, who then sees no team as their own.
 */
export function simulateSharedSeason(drafted: (DraftTeam & { color: string })[], view: number, seed: string): DraftSeasonResult {
  const season = startSeason(2027), random = draftRandom(seed);
  // Three even rolls together are bell-shaped, like the getaways in a career race.
  const luck = (spread: number): number => (random() + random() + random() - 1.5) * 2 * spread;
  const seat = (name: string, rating: number, car: { rating: number; reliability: number }, form: number, standing: DraftStanding): Seat => {
    const skill = draftForm(name, rating), pace = (driver: number): number => draftSeasonPace(driver, car.rating, car.reliability) + form;
    return { driver: { name, points: 0, wins: 0, races: 0, missed: [], place: 0 }, standing, pace: pace(skill.race), oneLap: pace(skill.oneLap), reliability: car.reliability };
  };

  const rivals = realTeams(drafted.length).map(rival => ({ rival, standing: { name: rival.name, color: rival.color, points: 0, wins: 0, own: false } }));
  const rivalSeats = rivals.flatMap(({ rival, standing }) => {
    const form = luck(CAR_LUCK) + REAL_TEAM_CHEMISTRY * CHEMISTRY_PACE;
    return rival.drivers.map(driver => seat(driver.name, driver.rating, rival, form, standing));
  });
  const crews = drafted.map(({ name, color, picks, chemistry }, index) => {
    const standing: DraftStanding = { name, color, points: 0, wins: 0, own: index === view }, car = draftCar(picks), form = luck(CAR_LUCK) + chemistry * CHEMISTRY_PACE;
    const [first, second, reserve] = [picks.driver1, picks.driver2, picks.reserve].map(driver => seat(driver.name, driver.rating, car, form, standing));
    return { standing, first, second, reserve, injured: null as Seat | null, racesOut: 0 };
  });
  const told = crews[Math.max(view, 0)], own = told.standing;

  const seats = [...rivalSeats, ...crews.flatMap(({ first, second, reserve }) => [first, second, reserve])];
  const teams = [...rivals.map(({ standing }) => standing), ...crews.map(({ standing }) => standing)];
  let order: DraftStanding[] | null = null;
  const rounds = season.races.map((race, index): DraftRound => {
    const round = index + 1;
    for (const crew of crews) {
      if (crew.racesOut) crew.racesOut--;
      if (!crew.racesOut) {
        // A driver who just came back stays fit for a round, so no injury runs into the next one.
        const back = crew.injured;
        crew.injured = [crew.first, crew.second].find(driver => driver !== back && random() < INJURY_CHANCE) ?? null;
        if (crew.injured) crew.racesOut = 1 + Math.floor(random() * LONGEST_INJURY);
      }
      crew.injured?.driver.missed.push(round);
    }
    const draftedSeats = crews.flatMap(({ first, second, reserve, injured }) => [first, second].map(driver => driver === injured ? reserve : driver));
    const { injured, racesOut, reserve } = told;

    const { grid, results, finish } = quickRace([...rivalSeats, ...draftedSeats], luck, random);

    const before = new Map([...teams, ...seats.map(entry => entry.driver)].map(row => [row, row.points])), previous = order;
    for (const { entry } of grid) entry.driver.races++;
    finish.forEach(({ entry }, place) => {
      for (const row of [entry.driver, entry.standing]) {
        row.points += pointsForPosition(place + 1);
        if (place === 0) row.wins++;
      }
    });
    const standings = order = [...teams].sort(byPoints);
    const cars = [...finish, ...results.filter(result => result.out)].map(({ entry, grid: start, out }, index): DraftCar => ({
      name: entry.driver.name, team: entry.standing.name, color: entry.standing.color, own: entry.standing.own,
      place: out ? null : index + 1, grid: start, points: out ? 0 : pointsForPosition(index + 1),
    }));
    const best = finish.find(({ entry }) => entry.standing === own), reserveIndex = finish.findIndex(({ entry }) => entry === reserve);
    return {
      round, race: race.title, circuit: race.circuit, best: best ? finish.indexOf(best) + 1 : null, grid: best?.grid ?? 0, driver: best?.entry.driver.name ?? '',
      reserveFor: injured?.driver.name ?? null, reserveFinish: reserveIndex < 0 ? null : reserveIndex + 1,
      stillOut: Math.min(racesOut, season.races.length - index), cars,
      standings: standings.map((row, place) => ({
        name: row.name, color: row.color, own: row.own, points: row.points, gained: row.points - before.get(row)!, moved: previous ? previous.indexOf(row) - place : 0,
      })),
      drivers: seats.filter(({ driver }) => driver.races).sort((a, b) => byPoints(a.driver, b.driver)).map(({ driver, standing }, place) => ({
        place: place + 1, name: driver.name, team: standing.name, color: standing.color, own: standing.own, points: driver.points, gained: driver.points - before.get(driver)!,
      })),
    };
  });

  const constructors = [...teams].sort(byPoints);
  seats.map(entry => entry.driver).sort(byPoints).forEach((driver, index) => { driver.place = index + 1; });
  const place = constructors.indexOf(own) + 1;
  return {
    place, points: own.points, gap: place === 1 ? own.points - constructors[1].points : constructors[0].points - own.points,
    constructors, drafted: crews.map(({ standing }) => standing), drivers: [told.first, told.second, told.reserve].map(entry => entry.driver), rounds,
  };
}

const PLACE_WORDS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth', 'fourteenth',
  'fifteenth', 'sixteenth', 'seventeenth', 'eighteenth', 'nineteenth', 'twentieth'];
export const placeWord = (place: number): string => PLACE_WORDS[place - 1] ?? `${place}${['st', 'nd', 'rd'][place % 10 - 1] ?? 'th'}`;
const capital = (text: string): string => text[0].toUpperCase() + text.slice(1);

const pointsText = (points: number): string => `${points} ${points === 1 ? 'point' : 'points'}`;

export function draftSeasonTitle(place: number): string { return place === 1 ? 'Champions' : capital(placeWord(place)); }

/** How far the season ended from the title, or how far ahead of second place. */
export function draftSeasonNote({ place, gap, rounds, constructors }: { place: number; gap: number; rounds: { length: number }; constructors: { name: string }[] }): string {
  const won = place === 1, rival = constructors[won ? 1 : 0].name, races = `after ${rounds.length} races`;
  return gap ? `${pointsText(gap)} ${won ? 'clear' : 'short'} of ${rival} ${races}.` : `Level on points with ${rival} ${races}, and ${won ? 'ahead' : 'behind'} on wins.`;
}

/** Where both cars finished and started. */
export function draftRaceSummary({ cars }: { cars: Pick<DraftCar, 'own' | 'name' | 'place' | 'grid'>[] }): string {
  return `${cars.filter(car => car.own).map(({ name, place, grid }, index) => place
    ? `${name} ${placeWord(place)} from ${grid === 1 ? 'pole' : placeWord(grid) + (index ? '' : ' on the grid')}`
    : `${name} out after starting ${placeWord(grid)}`).join(', ')}.`;
}

export type DraftChip = { label: string; value: string; tone?: 'good' | 'warn' };

/** What a race did for the team in the championship. */
export function draftRaceChips({ standings }: { standings: Pick<DraftRoundStanding, 'name' | 'own' | 'points' | 'gained' | 'moved'>[] }): DraftChip[] {
  const index = standings.findIndex(row => row.own), own = standings[index], rival = standings[index ? 0 : 1], gap = Math.abs(own.points - rival.points);
  return [
    { label: 'Points', value: own.gained ? `+${own.gained}` : '0', tone: own.gained ? 'good' : undefined },
    { label: 'Constructors', value: own.moved ? `P${index + 1 + own.moved} to P${index + 1}` : `P${index + 1}`, tone: own.moved > 0 ? 'good' : own.moved < 0 ? 'warn' : undefined },
    gap ? { label: `${index ? 'Behind' : 'Ahead of'} ${rival.name}`, value: pointsText(gap) } : { label: rival.name, value: 'Level on points' },
  ];
}

export function draftNews({ stillOut }: Pick<DraftRound, 'stillOut'>, reserve: string): string {
  return `He misses this race${['', ' and the next', ' and the next two'][stillOut - 1]}. ${reserve} drives his car.`;
}

/** At most three rounds worth telling, in the order they happened. */
export function draftMoments({ rounds, drivers }: Pick<DraftSeasonResult, 'rounds' | 'drivers'>): { round: number; text: string }[] {
  const wins = rounds.filter(round => round.best === 1), finishes = rounds.filter(round => round.best !== null);
  const win = wins.reduce<DraftRound | undefined>((found, round) => found && found.grid >= round.grid ? found : round, undefined);
  const stepIn = rounds.find(round => round.reserveFor), bothOut = rounds.find(round => round.best === null);
  const best = win ? undefined : finishes.reduce<DraftRound | undefined>((found, round) => found && found.best! <= round.best! ? found : round, undefined);
  const told = [
    win && { round: win.round, text: `${win.driver} wins the ${win.race} from ${win.grid === 1 ? 'pole' : `${placeWord(win.grid)} on the grid`}.` },
    stepIn && { round: stepIn.round, text: `${drivers[2].name} steps in for ${stepIn.reserveFor} and ${stepIn.reserveFinish ? `finishes ${placeWord(stepIn.reserveFinish)}` : 'retires'}.` },
    bothOut && { round: bothOut.round, text: `Both cars retire from the ${bothOut.race}.` },
    best && { round: best.round, text: `${best.driver} finishes ${placeWord(best.best!)} in the ${best.race}, the best result of the season.` },
  ].filter(moment => !!moment);
  return told.filter((moment, index) => told.findIndex(other => other.round === moment.round) === index).slice(0, 3).sort((a, b) => a.round - b.round);
}

export function draftDriverNote(driver: Pick<DraftDriverResult, 'place' | 'missed' | 'races'>, reserve: boolean): string {
  if (reserve) return driver.races ? `Stepped in for ${driver.races} ${driver.races === 1 ? 'race' : 'races'}` : 'Was not needed this season';
  const place = `${capital(placeWord(driver.place))} in the drivers’ championship`, { missed } = driver;
  if (!missed.length) return place;
  return `${place}. Injured for ${missed.length === 1 ? 'round' : 'rounds'} ${missed.length === 1 ? missed[0] : `${missed.slice(0, -1).join(', ')} and ${missed.at(-1)}`}.`;
}
