/**
 * How long a set of tyres lasts, as a percentage of its condition. Pure functions, no random numbers.
 * This is the physical state shown in the live race; the lap time lost to wear lives in lap-pace.ts.
 */

import { compoundWear } from './lap-pace';

type TyreLife = { perLap: number; cliffLap: number; cliffExtra: number };

/** Condition lost per lap, and the extra loss per lap once the tyre is older than `cliffLap`. */
const TYRE_LIFE: Record<string, TyreLife> = {
  Soft: { perLap: 2.6, cliffLap: 8, cliffExtra: 2.0 },
  Medium: { perLap: 1.8, cliffLap: 16, cliffExtra: 1.2 },
  Hard: { perLap: 1.3, cliffLap: 28, cliffExtra: 1.0 },
  // A wet track is kind to rubber: one set lasts about as long as a race on rain tyres is planned to last.
  Intermediate: { perLap: 1.6, cliffLap: 26, cliffExtra: 1.0 },
  Wet: { perLap: 1.6, cliffLap: 26, cliffExtra: 1.0 },
};

/** The longest stint, in laps, a team plans on one set of rain tyres. */
export const RAIN_TYRE_STINT_LAPS = 35;

export function isRainTyre(tyre: string): boolean {
  return tyre === 'Intermediate' || tyre === 'Wet';
}

/** Tyre condition (5 to 100%) after `tyreAge` laps. `wear` combines driver skill, circuit and wing level; 1 is average. */
export function tyreCondition(tyre: string, tyreAge: number, wear = 1): number {
  const life = TYRE_LIFE[tyre] ?? TYRE_LIFE['Medium'];
  const worn = Math.max(0, tyreAge - 1) * life.perLap + Math.max(0, tyreAge - life.cliffLap) * life.cliffExtra;
  return Math.max(5, Math.min(100, 100 - worn * wear));
}

/** Chance of a puncture on the next lap: none above 25% condition, building below that and severe at 15% or less. */
export function punctureRisk(condition: number): number {
  return condition <= 15 ? Math.min(0.3, 0.08 + (15 - condition) * 0.012) : condition <= 25 ? 0.004 + (25 - condition) * 0.004 : 0;
}

/** Seconds a lap lost to faded grip, on top of the compound's normal wear. */
export function fadePenalty(condition: number): number {
  return Math.max(0, 78 - condition) * 0.014;
}

type TyreRun = { tyre: string; wear: number; punctureCost: number };

/** Expected seconds lost to wear, faded grip and possible punctures after 0, 1, 2 … `laps` more laps on a set that is `tyreAge` laps old. */
function expectedLoss(run: TyreRun, tyreAge: number, laps: number): number[] {
  const totals = [0];
  let noPuncture = 1;
  for (let lap = 1; lap <= laps; lap++) {
    const risk = punctureRisk(tyreCondition(run.tyre, tyreAge + lap - 1, run.wear));
    const lapLoss = compoundWear((tyreAge + lap) * run.wear, run.tyre) + fadePenalty(tyreCondition(run.tyre, tyreAge + lap, run.wear));
    totals.push(totals[lap - 1] + noPuncture * (lapLoss + risk * run.punctureCost));
    noPuncture *= 1 - risk;
  }
  return totals;
}

/**
 * Is this the lap to change worn tyres? Compares stopping now with stopping on every later lap and with staying out for
 * all `laps`. Young tyres on a long run are not changed early: a stop later costs less.
 */
export function shouldChangeWornTyres(i: { tyre: string; tyreAge: number; wear: number; laps: number; pitLoss: number }): boolean {
  if (i.laps < 2) return false;
  const run = { tyre: i.tyre, wear: i.wear, punctureCost: i.pitLoss + 2.4 };
  const old = expectedLoss(run, i.tyreAge, i.laps);
  const fresh = expectedLoss(run, 0, i.laps);
  const stopAfter = (lap: number) => old[lap] + i.pitLoss + fresh[i.laps - lap];
  const now = stopAfter(0);
  if (now + 1.5 > old[i.laps]) return false;
  for (let lap = 1; lap < i.laps; lap++) if (stopAfter(lap) < now) return false;
  return true;
}
