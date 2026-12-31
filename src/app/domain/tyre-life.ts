/**
 * How long a set of tyres lasts, as a percentage of its condition. Pure functions, no random numbers.
 * This is the physical state shown in the live race; the lap time lost to wear lives in lap-pace.ts.
 */

import { compoundWear, fadePenalty, tyreCondition } from './lap-pace';

// Condition and faded grip live with the lap model, so planning a race and racing it count the same.
export { fadePenalty, tyreCondition };

/** The longest stint, in laps, a team plans on one set of rain tyres. */
export const RAIN_TYRE_STINT_LAPS = 35;

export function isRainTyre(tyre: string): boolean {
  return tyre === 'Intermediate' || tyre === 'Wet';
}

/** Chance of a puncture on the next lap: none above 25% condition, building below that and severe at 15% or less. */
export function punctureRisk(condition: number): number {
  return condition <= 15 ? Math.min(0.3, 0.08 + (15 - condition) * 0.012) : condition <= 25 ? 0.004 + (25 - condition) * 0.004 : 0;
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

/** Do fresh tyres win back the stop over the coming `laps`, compared with staying out for all of them? */
export function stopPaysOff(i: { tyre: string; tyreAge: number; wear: number; laps: number; pitLoss: number }): boolean {
  if (i.laps < 2) return false;
  const run = { tyre: i.tyre, wear: i.wear, punctureCost: i.pitLoss + 2.4 };
  return i.pitLoss + expectedLoss(run, 0, i.laps)[i.laps] + 1.5 <= expectedLoss(run, i.tyreAge, i.laps)[i.laps];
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
