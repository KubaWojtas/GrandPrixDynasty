/**
 * Lap-time model: how much each factor adds to or removes from a car's reference lap time, in seconds.
 * Negative numbers are faster. Pure functions with explicit inputs; no random numbers are drawn here
 * except in `wetGripPenalty`, which takes the race's seeded generator so the draw order stays unchanged.
 */
import type { Random } from './race-environment';

export type Compound = 'Soft' | 'Medium' | 'Hard' | 'Intermediate' | 'Wet';

/** Hot tracks (30 °C and above) wear tyres 16% faster; cold tracks (16 °C and below) 8% slower. */
export function trackTemperatureFactor(temperatureC: number): number {
  return temperatureC >= 30 ? 1.16 : temperatureC <= 16 ? 0.92 : 1;
}

/** The level of an ordinary driver on the grid. Skills count from here. */
export const AVERAGE_SKILL = 84;

/** An average driver wears the tyres 5% less than the compound data say; every point of tyre management changes that by 0.9%. */
export function tyreWearFactor(tyreManagementSkill: number): number {
  return Math.max(0.75, Math.min(1.2, 0.95 - (tyreManagementSkill - AVERAGE_SKILL) * 0.009));
}

/** Seconds a lap that rain skill is worth while the track is wet, whatever tyres are fitted. */
export function wetPace(rainActive: boolean, wetWeatherSkill: number): number {
  return rainActive ? (AVERAGE_SKILL - wetWeatherSkill) * 0.03 : 0;
}

/** Seconds a lap a car gains from a setup built on good driver feedback. Both cars of the team use it. */
export function setupGain(teamFeedback: number): number {
  return (teamFeedback - AVERAGE_SKILL) * 0.004;
}

export type DryCompound = 'Soft' | 'Medium' | 'Hard';

/**
 * How each dry compound wears: a steady loss per lap after 2 laps, then a steeper drop-off from `cliffLap`.
 * Tuned so that, before track temperature and driver skill, Softs are the quickest choice for stints up to about
 * 20 laps, Mediums for about 20 to 32 laps and Hards beyond that.
 */
export const DRY_TYRE_WEAR: Record<DryCompound, { perLap: number; cliffLap: number; cliffRate: number }> = {
  Soft: { perLap: 0.03, cliffLap: 8, cliffRate: 0.03 },
  Medium: { perLap: 0.018, cliffLap: 16, cliffRate: 0.016 },
  Hard: { perLap: 0.01, cliffLap: 28, cliffRate: 0.01 },
};

/** Raw time lost to wear for a compound at a given tyre age, before temperature and driver skill. */
export function compoundWear(tyreAge: number, tyre: string): number {
  if (tyre === 'Intermediate' || tyre === 'Wet') return Math.max(0, tyreAge - 2) * 0.045 + Math.pow(Math.max(0, tyreAge - 8), 1.35) * 0.012;
  const wear = DRY_TYRE_WEAR[tyre as DryCompound] ?? DRY_TYRE_WEAR.Medium;
  return Math.max(0, tyreAge - 2) * wear.perLap + Math.pow(Math.max(0, tyreAge - wear.cliffLap), 1.35) * wear.cliffRate;
}

/**
 * Time lost to tyre wear for the fitted compound (Medium if none is given). Track temperature, tyre-management
 * skill and any other wear factors age the tyre faster or slower, so a hard-wearing circuit also brings the
 * drop-off forward.
 */
export function tyreDegradation(i: { tyreAge: number; tyreIsWet: boolean; trackTemperatureFactor: number; tyreWearFactor: number; tyre?: string }): number {
  const compound = i.tyreIsWet ? (i.tyre === 'Wet' ? 'Wet' : 'Intermediate') : (i.tyre ?? 'Medium');
  return compoundWear(i.tyreAge * i.trackTemperatureFactor * i.tyreWearFactor, compound);
}

type TyreLife = { perLap: number; cliffLap: number; cliffExtra: number };

/** Condition lost per lap, and the extra loss per lap once the tyre is older than `cliffLap`. */
const TYRE_LIFE: Record<string, TyreLife> = {
  Soft: { perLap: 2.6, cliffLap: 8, cliffExtra: 2.0 },
  Medium: { perLap: 1.5, cliffLap: 20, cliffExtra: 1.2 },
  Hard: { perLap: 1.3, cliffLap: 28, cliffExtra: 1.0 },
  // A wet track is kind to rubber: one set lasts about as long as a race on rain tyres is planned to last.
  Intermediate: { perLap: 1.6, cliffLap: 26, cliffExtra: 1.0 },
  Wet: { perLap: 1.6, cliffLap: 26, cliffExtra: 1.0 },
};

/** Tyre condition (5 to 100%) after `tyreAge` laps. `wear` combines driver skill, circuit and wing level; 1 is average. */
export function tyreCondition(tyre: string, tyreAge: number, wear = 1): number {
  const life = TYRE_LIFE[tyre] ?? TYRE_LIFE['Medium'];
  const worn = Math.max(0, tyreAge - 1) * life.perLap + Math.max(0, tyreAge - life.cliffLap) * life.cliffExtra;
  return Math.max(5, Math.min(100, 100 - worn * wear));
}

/** Seconds a lap lost to faded grip, on top of the compound's normal wear. */
export function fadePenalty(condition: number): number {
  return Math.max(0, 78 - condition) * 0.014;
}

/**
 * Seconds a lap a tyre loses at this age: the compound's wear plus the grip that fades once the tyre is worn down.
 * The live race counts both, so the planner does too.
 */
export function tyreLapLoss(tyre: string, tyreAge: number, wearFactor = 1): number {
  return compoundWear(tyreAge * wearFactor, tyre) + fadePenalty(tyreCondition(tyre, tyreAge, wearFactor));
}

/** Soft is fastest, Medium is the reference, Hard is slower, and wet-weather tyres are slow on a dry track. */
export function compoundPace(tyre: string): number {
  return tyre === 'Soft' ? -0.3 : tyre === 'Hard' ? 0.22 : tyre === 'Intermediate' ? 0.45 : tyre === 'Wet' ? 1.1 : 0;
}

/** Running totals per compound and wear factor. Planning a race asks for the same stints thousands of times. */
const stintTotals = new Map<string, number[]>();

/**
 * Total time a dry compound costs over a stint of the given length, against a fresh Medium's pace.
 * `wearFactor` ages the tyre faster or slower for the circuit, temperature and wing level (1 is average).
 */
export function stintCost(tyre: DryCompound, stintLaps: number, wearFactor = 1): number {
  const key = `${tyre}|${wearFactor}`;
  let totals = stintTotals.get(key);
  if (!totals) {
    if (stintTotals.size >= 300) stintTotals.clear();
    stintTotals.set(key, totals = [0]);
  }
  for (let age = totals.length - 1; age < stintLaps; age++) totals.push(totals[age] + compoundPace(tyre) + compoundWear(age * wearFactor, tyre) + fadePenalty(tyreCondition(tyre, age + 1, wearFactor)));
  return totals[Math.max(0, Math.ceil(stintLaps))];
}

/** The quickest dry compound for a stint of this length, leaving out any compounds in `exclude`. */
export function bestCompoundForStint(stintLaps: number, exclude: readonly DryCompound[] = [], wearFactor = 1): DryCompound {
  const options = (['Soft', 'Medium', 'Hard'] as DryCompound[]).filter(tyre => !exclude.includes(tyre));
  return options.reduce((best, tyre) => (stintCost(tyre, stintLaps, wearFactor) < stintCost(best, stintLaps, wearFactor) ? tyre : best));
}

/** Evenly split stint lengths for a race with the given number of stops. */
export function evenStints(laps: number, stops: number): number[] {
  const stints: number[] = [];
  for (let index = 0; index <= stops; index++) stints.push(Math.round((laps * (index + 1)) / (stops + 1)) - Math.round((laps * index) / (stops + 1)));
  return stints;
}

/** Best total tyre time plus pit time for a dry race with the given stints (compounds chosen as in planDryCompounds). */
export function strategyCost(stintLengths: readonly number[], pitLoss: number, wearFactor = 1): number {
  const plan = planDryCompounds(stintLengths, undefined, wearFactor);
  return plan.reduce((total, tyre, index) => total + stintCost(tyre, stintLengths[index], wearFactor), 0) + pitLoss * (stintLengths.length - 1);
}

/** The quickest lap for a single stop (between lap 8 and five laps from the end), with an optional chosen start tyre. */
export function bestOneStopLap(laps: number, wearFactor = 1, startTyre?: DryCompound): number {
  let bestLap = Math.round(laps / 2), bestCost = Number.POSITIVE_INFINITY;
  for (let lap = 8; lap <= laps - 5; lap++) {
    const stints = [lap, laps - lap];
    const plan = planDryCompounds(stints, startTyre, wearFactor);
    const cost = plan.reduce((total, tyre, index) => total + stintCost(tyre, stints[index], wearFactor), 0);
    if (cost < bestCost - 1e-9) { bestCost = cost; bestLap = lap; }
  }
  return bestLap;
}

/** Expected one-stop and two-stop race cost (evenly split stints) and which is quicker. */
export function compareStopCounts(laps: number, pitLoss: number, wearFactor = 1): { oneStop: number; twoStop: number; quicker: 1 | 2 } {
  const oneStop = strategyCost(evenStints(laps, 1), pitLoss, wearFactor);
  const twoStop = strategyCost(evenStints(laps, 2), pitLoss, wearFactor);
  return { oneStop, twoStop, quicker: twoStop < oneStop ? 2 : 1 };
}

/**
 * Compounds for each stint of a dry race, from the stint lengths. The first stint uses `startTyre` when one is
 * chosen. A race with a stop must use at least two different compounds, so if every stint would get the same one,
 * the last stint gets the best other compound.
 */
export function planDryCompounds(stintLengths: readonly number[], startTyre?: DryCompound, wearFactor = 1): DryCompound[] {
  const plan = stintLengths.map((laps, index) => (index === 0 && startTyre ? startTyre : bestCompoundForStint(laps, [], wearFactor)));
  if (plan.length > 1 && plan.every(tyre => tyre === plan[0])) {
    plan[plan.length - 1] = bestCompoundForStint(stintLengths[stintLengths.length - 1], [plan[0]], wearFactor);
  }
  return plan;
}

/** The tyre for a stint of `stintLaps`, after a stint on each of the compounds in `used`. A dry race needs two different compounds. */
export function compoundForNextStint(used: readonly DryCompound[], stintLaps: number, lastStint: boolean, wearFactor = 1): DryCompound {
  const exclude = lastStint && used.length && used.every(tyre => tyre === used[0]) ? [used[0]] : [];
  return bestCompoundForStint(Math.max(1, stintLaps), exclude, wearFactor);
}

/** How much the driver, the car and its reliability count in a pace rating. The car matters most: a great driver helps, but does not hide a bad car. */
export function paceRating(driver: number, car: number, reliability: number): number {
  return driver * 0.36 + car * 0.58 + reliability * 0.06;
}

/** Seconds a lap a driver is faster (negative) in a race than the overall rating says, or slower. */
export function racePaceEffect(racePaceSkill: number, driverRating: number): number {
  return (driverRating - racePaceSkill) * 0.02;
}

/** Seconds a lap an inconsistent driver gives away by not finding the limit every time. */
export function consistencyCost(consistencySkill: number): number {
  return (AVERAGE_SKILL - consistencySkill) * 0.004;
}

/** Car and driver pace relative to a reference of 88, minus any upgrade-based gain on the managed car. */
export function paceAdvantage(i: { paceRating: number; racePaceSkill: number; driverRating: number; managedCarLapTimeGain: number }): number {
  return (88 - i.paceRating) * 0.035 + racePaceEffect(i.racePaceSkill, i.driverRating) - i.managedCarLapTimeGain;
}

/** A full tank costs 0.55 s on the first lap, fading to a 0.55 s gain by the last. */
export function fuelEffect(lap: number, laps: number): number {
  return 0.55 * (1 - 2 * ((lap - 1) / Math.max(1, laps - 1)));
}

/** Seconds each grid place costs by the end of lap 1: the cars start in a queue and file through the first corners. */
const GRID_STAGGER_SECONDS = 0.5;
/** How much getaways differ at the front: about two in three starts are within this many seconds of a normal one. */
const GETAWAY_SPREAD_SECONDS = 0.5;
/** The first corners are far messier in the pack: the spread grows by this share with every grid place. */
const PACK_SPREAD_PER_PLACE = 0.1;

/** Cars starting deep in the field lose time on lap 1, and a little more in traffic on lap 2. */
export function gridTraffic(lap: number, gridPosition: number): number {
  return lap <= 2 ? Math.max(0, gridPosition - 1) * (lap === 1 ? GRID_STAGGER_SECONDS : 0.008) : 0;
}

/**
 * Seconds a car gains (negative) or loses off the line and through the first corners. Most starts are ordinary and cost
 * or gain a place or two; a great or a poor one is rare. A wet grid makes starts half as unpredictable again.
 */
export function getaway(gridPosition: number, wet: boolean, random: Random): number {
  // The sum of three even rolls is bell-shaped, and never more than three times the spread.
  return (random() + random() + random() - 1.5) * 2 * GETAWAY_SPREAD_SECONDS * (1 + Math.max(0, gridPosition - 1) * PACK_SPREAD_PER_PLACE) * (wet ? 1.5 : 1);
}

/** Start skill affects lap 1 and, less so, lap 2. */
export function launchEffect(lap: number, startsSkill: number): number {
  return lap === 1 ? (AVERAGE_SKILL - startsSkill) * 0.03 : lap === 2 ? (AVERAGE_SKILL - startsSkill) * 0.008 : 0;
}

/**
 * Grip lost when the tyres do not match the conditions. Dry tyres on a wet track cost 2.0 to 3.2 s (one random
 * number is drawn, and only in that case); matching wet-weather tyres cost nothing, or even gain slightly.
 * Wet-weather skill scales the loss by 0.78 to 1.18.
 */
export function wetGripPenalty(
  i: { rainActive: boolean; tyreIsWet: boolean; heavyRain: boolean; tyre: string; wetWeatherSkill: number },
  random: Random
): number {
  const base = i.rainActive ? (i.tyreIsWet ? (i.heavyRain && i.tyre === 'Intermediate' ? 0.75 : -0.1) : 2.0 + random() * 1.2) : 0;
  return base > 0 ? base * Math.max(0.78, Math.min(1.18, 1 - (i.wetWeatherSkill - 70) * 0.004)) : base;
}

/** Extra lap time while the race is neutralised: laps take 40% longer behind a Safety Car and 30% longer under a VSC. */
export function neutralisationPace(baseLap: number, isNeutralised: boolean, neutralisationType: string): number {
  return isNeutralised ? baseLap * (neutralisationType === 'SAFETY CAR' ? 0.4 : 0.3) : 0;
}

/** Most a car can trail the car ahead after a lap behind the Safety Car, which closes the field up. */
export const SAFETY_CAR_QUEUE_GAP_SECONDS = 0.8;

/**
 * Closes up a field behind the Safety Car: in running order, each car ends the lap at most
 * SAFETY_CAR_QUEUE_GAP_SECONDS behind the car ahead. The order never changes; only gaps shrink.
 */
export function closeUpBehindSafetyCar<T>(cars: T[], elapsed: (car: T) => number, setElapsed: (car: T, value: number) => void): void {
  const queue = [...cars].sort((a, b) => elapsed(a) - elapsed(b));
  for (let index = 1; index < queue.length; index++) {
    setElapsed(queue[index], Math.min(elapsed(queue[index]), elapsed(queue[index - 1]) + SAFETY_CAR_QUEUE_GAP_SECONDS));
  }
}

export type LapTimeParts = {
  baseLap: number;
  paceAdvantage: number;
  fuelEffect: number;
  compoundPace: number;
  tyreDegradation: number;
  wetGripPenalty: number;
  gridTraffic: number;
  launchEffect: number;
  trafficPenalty: number;
  consistencyNoise: number;
  smallMistake: number;
  lockupPenalty: number;
  safetyCarPace: number;
  passGain: number;
};

/** Adds every factor to the reference lap, in a fixed order, and never allows a lap faster than 94% of it. */
export function composeLapTime(p: LapTimeParts): number {
  return Math.max(
    p.baseLap * 0.94,
    p.baseLap + p.paceAdvantage + p.fuelEffect + p.compoundPace + p.tyreDegradation + p.wetGripPenalty + p.gridTraffic + p.launchEffect +
      p.trafficPenalty + p.consistencyNoise + p.smallMistake + p.lockupPenalty + p.safetyCarPace - p.passGain
  );
}
