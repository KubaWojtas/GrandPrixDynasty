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
/**
 * `best` is the best finish of the two cars, null when both retired; `driver` drove that car and started from `grid`.
 * `reserveFor` is the injured driver, and `reserveFinish` how the reserve did, null when he retired or did not race.
 */
export type DraftRound = { round: number; race: string; best: number | null; grid: number; driver: string; reserveFor: string | null; reserveFinish: number | null };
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

  let injured: Seat | null = null, racesOut = 0;
  const rounds = season.races.map((race, index): DraftRound => {
    const round = index + 1;
    if (racesOut) racesOut--;
    if (!racesOut) {
      injured = [first, second].find(() => random() < INJURY_CHANCE) ?? null;
      if (injured) racesOut = 1 + Math.floor(random() * LONGEST_INJURY);
    }
    injured?.driver.missed.push(round);
    const ownSeats = [first, second].map(driver => driver === injured ? reserve : driver);

    const grid = [...rivalSeats, ...ownSeats].map(entry => ({ entry, score: entry.pace + luck(QUALIFYING_LUCK) })).sort((a, b) => b.score - a.score);
    const finish = grid.map(({ entry }, place) => ({
      entry, grid: place + 1, out: random() < RETIREMENT_CHANCE + (100 - entry.reliability) * RETIREMENT_PER_POINT,
      score: entry.pace + luck(RACE_LUCK) - place * GRID_PLACE_COST,
    })).filter(result => !result.out).sort((a, b) => b.score - a.score);

    for (const { entry } of grid) entry.driver.races++;
    finish.forEach(({ entry }, place) => {
      for (const row of [entry.driver, entry.standing]) {
        row.points += pointsForPosition(place + 1);
        if (place === 0) row.wins++;
      }
    });
    const best = finish.find(({ entry }) => entry.standing.own), reserveIndex = finish.findIndex(({ entry }) => entry === reserve);
    return {
      round, race: race.title, best: best ? finish.indexOf(best) + 1 : null, grid: best?.grid ?? 0, driver: best?.entry.driver.name ?? '',
      reserveFor: injured?.driver.name ?? null, reserveFinish: reserveIndex < 0 ? null : reserveIndex + 1,
    };
  });

  const constructors = [...rivals.map(({ standing }) => standing), own].sort(byPoints);
  [...rivalSeats, first, second, reserve].map(entry => entry.driver).sort(byPoints).forEach((driver, index) => { driver.place = index + 1; });
  const place = constructors.indexOf(own) + 1;
  return {
    place, points: own.points, gap: place === 1 ? own.points - constructors[1].points : constructors[0].points - own.points,
    constructors, drivers: [first, second, reserve].map(entry => entry.driver), rounds,
  };
}
