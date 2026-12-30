/**
 * What happens around your cars: the start, lapped cars, long fights and the moments that belong to a circuit.
 * Pure functions; the caller supplies the seeded rolls.
 */
import type { WindKind } from './race-wind';

export type CircuitMoment = 'walls' | 'straights' | 'sand' | 'kerbs' | 'thin-air' | 'narrow';
/** The circuits, by their profile key, where each kind of moment happens. */
export const MOMENT_CIRCUITS: Record<CircuitMoment, readonly string[]> = {
  walls: ['monaco', 'singapore', 'baku', 'saudi', 'las-vegas', 'canada'],
  straights: ['monza', 'spa', 'baku', 'las-vegas', 'saudi', 'mexico'],
  sand: ['bahrain', 'qatar', 'dutch', 'abu-dhabi'],
  kerbs: ['austria', 'austin', 'qatar', 'silverstone'],
  'thin-air': ['mexico'],
  narrow: ['monaco', 'hungary', 'dutch', 'imola', 'singapore'],
};
export const MOMENT_WORDS: Record<CircuitMoment, [title: string, text: string]> = {
  walls: ['Walls close by', 'A small mistake can end in the wall. Tired tyres make it likelier.'],
  straights: ['Long straights', 'A tow helps the car behind. Groups of cars stay close together.'],
  sand: ['Sand and wind', 'On a windy day, sand can cost everybody grip for a few laps.'],
  kerbs: ['Kerbs and track limits', 'More warnings, and a penalty after the second one.'],
  'thin-air': ['Thin air', 'Engines and brakes get hot more often. Following closely makes it worse.'],
  narrow: ['No room to pass', 'A slow car holds up a whole group. A stop on time gains more than a fight.'],
};
export function momentsOf(circuitKey: string): CircuitMoment[] { return (Object.keys(MOMENT_CIRCUITS) as CircuitMoment[]).filter(kind => MOMENT_CIRCUITS[kind].includes(circuitKey)); }

/** 0.4 to 2: 1 for a driver with average start skill, less for a better one. */
const clumsy = (startsSkill: number) => Math.max(0.4, Math.min(2, 1 + (84 - startsSkill) * 0.05));
export function stallChance(startsSkill: number): number { return 0.0076 * clumsy(startsSkill); }
export function slowStartChance(startsSkill: number): number { return 0.045 * clumsy(startsSkill); }
/** The chance that two cars touch in the first corners. */
export function firstLapContactChance(wet: boolean): number { return wet ? 0.45 : 0.32; }

/** Does the car in front catch the other one for another time, now that the gap is `now` and not `before`? */
export function laps(i: { before: number; now: number; lapSeconds: number }): boolean {
  return i.now >= i.lapSeconds && Math.floor(i.now / i.lapSeconds) > Math.floor(i.before / i.lapSeconds);
}
/** Seconds lost behind a car that is lapped, 0.3 to 1.5: more where there is little room. */
export function trafficSeconds(overtaking: number, random: () => number): number {
  const narrow = 1 - Math.max(0, Math.min(1, (overtaking - 0.25) / 1.1));
  return 0.3 + random() * (0.6 + 0.6 * narrow);
}

/** The tow on a long straight, in seconds a lap, for a car within a second of the one in front. */
export const TOW_SECONDS = 0.2;
export const SAND_LAPS = 3;
/** Extra seconds a lap while there is sand on the track. More downforce presses the car through it. */
export const SAND_SECONDS = { low: 0.7, medium: 0.5, high: 0.35 } as const;
/** The lap on which the wind blows sand on the track, or 0. */
export function sandLap(i: { wind: WindKind; laps: number; random: () => number }): number {
  return i.random() < [0, 0.35, 0.8][i.wind] ? 5 + Math.floor(i.random() * (i.laps - 15)) : 0;
}

type LapOrder = { lap: number; entries: readonly { name: string; position: number; status: string; elapsedSeconds?: number }[] };
export type Fight = { behind: string; ahead: string; from: number; to: number; over: boolean; passed: boolean; position: number; gap: number };
/** Laps two cars have to be close before it counts as a fight. */
const FIGHT_LAPS = 4;
/** Every fight so far: the same two cars, next to each other and about a second apart, for at least four laps. */
export function fights(snapshots: readonly LapOrder[]): Fight[] {
  const found: Fight[] = [], open = new Map<string, Fight>();
  for (const { lap, entries } of snapshots) {
    const order = entries.filter(car => car.status !== 'DNF').sort((a, b) => a.position - b.position), seen = new Set<string>();
    order.forEach((car, at) => {
      const ahead = order[at - 1], gap = ahead ? (car.elapsedSeconds ?? Infinity) - (ahead.elapsedSeconds ?? 0) : Infinity;
      if (gap > 1.2) return;
      const key = `${car.name}|${ahead.name}`, fight = open.get(key);
      seen.add(key);
      if (fight) Object.assign(fight, { to: lap, position: ahead.position, gap });
      else open.set(key, { behind: car.name, ahead: ahead.name, from: lap, to: lap, over: false, passed: false, position: ahead.position, gap });
    });
    for (const [key, fight] of open) {
      if (seen.has(key)) continue;
      open.delete(key);
      const winner = order.find(car => car.name === fight.behind), loser = order.find(car => car.name === fight.ahead);
      const passed = !!winner && !!loser && winner.position === loser.position - 1;
      if (fight.to - fight.from + 1 >= FIGHT_LAPS) found.push({ ...fight, over: true, passed, to: passed ? lap : fight.to });
    }
  }
  return [...found, ...[...open.values()].filter(fight => fight.to - fight.from + 1 >= FIGHT_LAPS)];
}
