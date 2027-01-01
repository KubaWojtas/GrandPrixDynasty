import { passOn, type CloseFight } from './battle-camera';
import { passReplay, type RaceHighlights, type ReplayLap } from './race-highlights';

/** The best pass of your season so far, with only the laps its replay needs. */
export type SeasonPass = { race: string; driver: string; target: string; lap: number; position: number; won: number; replay: RaceHighlights };
export type SeasonComeback = { race: string; driver: string; grid: number; finish: number };
export type Speech = 'drivers' | 'factory' | 'promise';
/** What the awards evening needs of one season with one team. `promise`: the year in which that team has to win a race. */
export type AwardsEvening = { year: number; team: string; pass?: SeasonPass; comeback?: SeasonComeback; speech?: Speech; seen: boolean; promise?: { year: number; team: string } };
export const newAwardsEvening = (year = 0, team = ''): AwardsEvening => ({ year, team, seen: false });

/** What each speech does: morale for both drivers, trust of every leading staff member, and the board's confidence. */
export const SPEECH_LIFT = 4;
export const BROKEN_PROMISE = 8;
/** Fewer places won than this is an ordinary race, not a comeback. */
const COMEBACK_PLACES = 3;

type OwnResult = { name: string; position: number; out: boolean };

/** The best pass of your drivers in one race: for the highest place, then the one that won the most places. A teammate does not count. */
export function bestPass(laps: readonly ReplayLap[], own: readonly string[]): { fight: CloseFight; won: number } | null {
  const found = own.flatMap(name => laps.slice(1).flatMap((lap, index) => {
    const before = laps[index], fight = passOn(before, lap, name, 1);
    if (!fight || fight.chaser !== name || own.includes(fight.target)) return [];
    const was = before.entries.find(car => car.name === name)!.position, now = lap.entries.find(car => car.name === name)!.position;
    return [{ fight, won: Math.max(1, was - now) }];
  }));
  return found.sort((a, b) => a.fight.position - b.fight.position || b.won - a.won)[0] ?? null;
}

const betterPass = (pass: SeasonPass, than?: SeasonPass): boolean => !than || pass.position < than.position || (pass.position === than.position && pass.won > than.won);
const places = (comeback: SeasonComeback): number => comeback.grid - comeback.finish;
const betterComeback = (comeback: SeasonComeback, than?: SeasonComeback): boolean => !than || places(comeback) > places(than) || (places(comeback) === places(than) && comeback.finish < than.finish);

/** Keeps the best pass and the best comeback of the season. The laps of a race are gone after it, so this runs before that. */
export function keepBest(evening: AwardsEvening, race: { name: string; circuit: string; laps: readonly ReplayLap[]; events: readonly string[]; own: readonly OwnResult[] }): void {
  const pass = bestPass(race.laps, race.own.map(car => car.name));
  if (pass) {
    const { chaser: driver, target, lap, position } = pass.fight, kept = { race: race.name, driver, target, lap, position, won: pass.won };
    if (betterPass({ ...kept } as SeasonPass, evening.pass)) evening.pass = { ...kept, replay: passReplay(race, pass.fight, pass.won) };
  }
  for (const car of race.own) {
    const start = race.laps[0]?.entries.find(entry => entry.name === car.name), grid = start?.startingGridPosition || 0;
    const comeback = { race: race.name, driver: car.name, grid, finish: car.position };
    if (!car.out && car.position > 0 && places(comeback) >= COMEBACK_PLACES && betterComeback(comeback, evening.comeback)) evening.comeback = comeback;
  }
}

/** Your driver with the most points for you, then the best finish. Null when nobody reached a finish. */
export function driverOfTheYear(races: readonly (readonly (OwnResult & { points: number })[])[]): { name: string; points: number; best: number } | null {
  const rows = new Map<string, { name: string; points: number; best: number }>();
  for (const car of races.flat()) {
    const row = rows.get(car.name) ?? { name: car.name, points: 0, best: Infinity };
    row.points += car.points;
    if (!car.out && car.position > 0) row.best = Math.min(row.best, car.position);
    rows.set(car.name, row);
  }
  return [...rows.values()].filter(row => row.best < Infinity).sort((a, b) => b.points - a.points || a.best - b.best)[0] ?? null;
}

/** From the save. Anything that does not look right is left out. */
export function restoreAwardsEvening(raw: unknown): AwardsEvening {
  const data = (raw ?? {}) as Partial<AwardsEvening>;
  if (typeof data !== 'object' || !Number.isInteger(data.year) || typeof data.team !== 'string') return newAwardsEvening();
  const { pass, comeback, speech, promise } = data;
  return {
    ...newAwardsEvening(data.year, data.team), seen: !!data.seen,
    ...(pass && typeof pass.driver === 'string' && typeof pass.target === 'string' && Array.isArray(pass.replay?.laps) && pass.replay.laps.length && Array.isArray(pass.replay.moments) && pass.replay.moments.length ? { pass } : {}),
    ...(comeback && typeof comeback.driver === 'string' && Number.isInteger(comeback.grid) && Number.isInteger(comeback.finish) ? { comeback } : {}),
    ...(speech === 'drivers' || speech === 'factory' || speech === 'promise' ? { speech } : {}),
    ...(promise && Number.isInteger(promise.year) && typeof promise.team === 'string' ? { promise } : {}),
  };
}
