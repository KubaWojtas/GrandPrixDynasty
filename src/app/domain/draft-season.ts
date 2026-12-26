/**
 * A draft season: the drafted team joins the 2027 grid as the twelfth team and all races run in one go.
 * A race is a result, not laps: every car gets a score from the pace formula of the career plus some luck.
 */
import { pointsForPosition } from './classification';
import { draftRandom } from './draft-picks';
import type { DraftPicks } from './draft-picks';
import { paceRating } from './lap-pace';
import { startSeason } from './start-seasons';

export const DRAFT_TEAM_COLOR = '#e5b053';

export type DraftTeam = { name: string; picks: Required<DraftPicks> };
export type DraftStanding = { name: string; color: string; points: number; wins: number; own: boolean };
/** `missed` holds the rounds a driver was injured, `place` is his place in the drivers' championship. */
export type DraftDriverResult = { name: string; points: number; wins: number; races: number; missed: number[]; place: number };
/** One car in a race: `place` is null when it retired, `grid` where it started. */
export type DraftCar = { name: string; team: string; color: string; own: boolean; place: number | null; grid: number; points: number };
/** A team in the standings after a round: what it `gained` in that race, and how many places it `moved` up (or down, below 0). */
export type DraftRoundStanding = { name: string; color: string; own: boolean; points: number; gained: number; moved: number };
/**
 * `best` is the best finish of the two cars, null when both retired; `driver` drove that car and started from `grid`.
 * `reserveFor` is the injured driver, and `reserveFinish` how the reserve did, null when he retired or did not race.
 * `stillOut` counts the races the injured driver misses from this one on.
 */
export type DraftRound = { round: number; race: string; best: number | null; grid: number; driver: string; reserveFor: string | null; reserveFinish: number | null; stillOut: number; cars: DraftCar[]; standings: DraftRoundStanding[] };
/** `gap` is the distance to the champion, or for the champion the lead over second. `drivers` are both drivers, then the reserve. */
export type DraftSeasonResult = { place: number; points: number; gap: number; constructors: DraftStanding[]; drivers: DraftDriverResult[]; rounds: DraftRound[] };

/** Rating points a car can turn out better or worse than expected, for the whole season. Luck in a race evens out over 24 of them. */
const CAR_LUCK = 3;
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

type Seat = { driver: DraftDriverResult; standing: DraftStanding; pace: number; reliability: number };

export function draftCar(picks: Required<DraftPicks>): { rating: number; reliability: number } {
  return { rating: Math.round(picks.engine.rating * 7 + picks.principal.rating * 3) / 10, reliability: picks.principal.rating };
}

const byPoints = (a: { points: number; wins: number }, b: { points: number; wins: number }): number => b.points - a.points || b.wins - a.wins;

export function simulateDraftSeason(team: DraftTeam, seed: string): DraftSeasonResult {
  const season = startSeason(2027), random = draftRandom(seed);
  // Three even rolls together are bell-shaped, like the getaways in a career race.
  const luck = (spread: number): number => (random() + random() + random() - 1.5) * 2 * spread;
  const seat = (name: string, rating: number, car: { rating: number; reliability: number }, form: number, standing: DraftStanding): Seat =>
    ({ driver: { name, points: 0, wins: 0, races: 0, missed: [], place: 0 }, standing, pace: paceRating(rating, car.rating, car.reliability) + form, reliability: car.reliability });

  const rivals = season.teams.map(rival => ({ rival, standing: { name: rival.name, color: rival.color, points: 0, wins: 0, own: false } }));
  const own: DraftStanding = { name: team.name, color: DRAFT_TEAM_COLOR, points: 0, wins: 0, own: true };
  const rivalSeats = rivals.flatMap(({ rival, standing }) => {
    const form = luck(CAR_LUCK);
    return rival.drivers.map(driver => seat(driver.name, driver.rating, rival, form, standing));
  });
  const car = draftCar(team.picks), form = luck(CAR_LUCK);
  const [first, second, reserve] = [team.picks.driver1, team.picks.driver2, team.picks.reserve].map(driver => seat(driver.name, driver.rating, car, form, own));

  const teams = [...rivals.map(({ standing }) => standing), own];
  let injured: Seat | null = null, racesOut = 0, order: DraftStanding[] | null = null;
  const rounds = season.races.map((race, index): DraftRound => {
    const round = index + 1;
    if (racesOut) racesOut--;
    if (!racesOut) {
      // A driver who just came back stays fit for a round, so no injury runs into the next one.
      const back = injured;
      injured = [first, second].find(driver => driver !== back && random() < INJURY_CHANCE) ?? null;
      if (injured) racesOut = 1 + Math.floor(random() * LONGEST_INJURY);
    }
    injured?.driver.missed.push(round);
    const ownSeats = [first, second].map(driver => driver === injured ? reserve : driver);

    const grid = [...rivalSeats, ...ownSeats].map(entry => ({ entry, score: entry.pace + luck(QUALIFYING_LUCK) })).sort((a, b) => b.score - a.score);
    const results = grid.map(({ entry }, place) => ({
      entry, grid: place + 1, out: random() < RETIREMENT_CHANCE + (100 - entry.reliability) * RETIREMENT_PER_POINT,
      score: entry.pace + luck(RACE_LUCK) - place * GRID_PLACE_COST,
    }));
    const finish = results.filter(result => !result.out).sort((a, b) => b.score - a.score);

    const before = new Map(teams.map(row => [row, row.points])), previous = order;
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
    const best = finish.find(({ entry }) => entry.standing.own), reserveIndex = finish.findIndex(({ entry }) => entry === reserve);
    return {
      round, race: race.title, best: best ? finish.indexOf(best) + 1 : null, grid: best?.grid ?? 0, driver: best?.entry.driver.name ?? '',
      reserveFor: injured?.driver.name ?? null, reserveFinish: reserveIndex < 0 ? null : reserveIndex + 1,
      stillOut: Math.min(racesOut, season.races.length - index), cars,
      standings: standings.map((row, place) => ({
        name: row.name, color: row.color, own: row.own, points: row.points, gained: row.points - before.get(row)!, moved: previous ? previous.indexOf(row) - place : 0,
      })),
    };
  });

  const constructors = [...teams].sort(byPoints);
  [...rivalSeats, first, second, reserve].map(entry => entry.driver).sort(byPoints).forEach((driver, index) => { driver.place = index + 1; });
  const place = constructors.indexOf(own) + 1;
  return {
    place, points: own.points, gap: place === 1 ? own.points - constructors[1].points : constructors[0].points - own.points,
    constructors, drivers: [first, second, reserve].map(entry => entry.driver), rounds,
  };
}

const PLACE_WORDS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth', 'fourteenth',
  'fifteenth', 'sixteenth', 'seventeenth', 'eighteenth', 'nineteenth', 'twentieth', '21st', '22nd', '23rd', '24th', '25th'];
const placeWord = (place: number): string => PLACE_WORDS[place - 1];
const capital = (text: string): string => text[0].toUpperCase() + text.slice(1);

export function draftHeadline({ place, gap }: Pick<DraftSeasonResult, 'place' | 'gap'>): string {
  const name = place === 1 ? 'Champions' : capital(placeWord(place));
  return gap ? `${name}. ${gap} ${gap === 1 ? 'point' : 'points'} ${place === 1 ? 'clear' : 'short'}.` : `${name} on wins.`;
}

export function draftRaceHeadline({ cars }: { cars: Pick<DraftCar, 'own' | 'place'>[] }): string {
  const [first, second] = cars.filter(car => car.own).map(car => car.place);
  if (!first) return 'Both cars out.';
  return second ? `${capital(placeWord(first))} and ${placeWord(second)}.` : `${capital(placeWord(first))}, one car out.`;
}

const pointsText = (points: number): string => `${points || 'No'} ${points === 1 ? 'point' : 'points'}`;

/** What a race did for the team in the championship. */
export function draftRaceNote({ round, standings }: { round: number; standings: Pick<DraftRoundStanding, 'name' | 'own' | 'points' | 'gained' | 'moved'>[] }): string {
  const place = standings.findIndex(row => row.own), own = standings[place], rival = standings[place ? 0 : 1];
  const move = round === 1 ? 'are' : own.moved > 0 ? 'move up to' : own.moved < 0 ? 'drop to' : 'stay', gap = Math.abs(own.points - rival.points);
  return `${pointsText(own.gained)}. You ${move} ${placeWord(place + 1)}, ${gap ? `${pointsText(gap)} ${place ? 'behind' : 'ahead of'}` : 'level on points with'} ${rival.name}.`;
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
