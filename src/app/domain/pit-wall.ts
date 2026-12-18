/**
 * AI pit-wall decisions and pit-stop time loss. Pure functions with explicit inputs.
 * The seeded `decisionRoll` is drawn by the caller from its own generator, so the main race's random stream is unaffected.
 */

import { RAIN_TYRE_STINT_LAPS } from './tyre-life';

export type NeutralisationKind = 'SAFETY CAR' | 'VIRTUAL SAFETY CAR' | '' | string;

/** Pit-lane time is cut under a Safety Car (to 62%) or VSC (to 78%), because the field is slow. */
export function neutralisationPitFactor(isNeutralised: boolean, neutralisationType: NeutralisationKind): number {
  return isNeutralised ? (neutralisationType === 'SAFETY CAR' ? 0.62 : 0.78) : 1;
}

/** What a stop is expected to cost right now, before traffic. */
export function expectedPitLoss(pitBaseLoss: number, isNeutralised: boolean, neutralisationType: NeutralisationKind): number {
  return pitBaseLoss * neutralisationPitFactor(isNeutralised, neutralisationType);
}

/**
 * What a stop actually costs: the circuit's base loss plus 0 to 3.2 s of variation (`randomDraw` is a number in [0, 1)),
 * scaled for any neutralisation and, for the managed team, by the pit-crew facility factor (1 means no effect).
 */
export function rawPitLoss(i: { pitBaseLoss: number; randomDraw: number; isNeutralised: boolean; neutralisationType: NeutralisationKind; crewFactor: number }): number {
  return (i.pitBaseLoss + i.randomDraw * 3.2) * neutralisationPitFactor(i.isNeutralised, i.neutralisationType) * i.crewFactor;
}

/** Pit-crew facility bonus: each level takes 4% off pit time, scaled by how well the facility is maintained. */
export function pitCrewFactor(pitCrewLevel: number, pitCrewConditionPercent: number): number {
  return 1 - pitCrewLevel * 0.04 * (pitCrewConditionPercent / 100);
}

/** Rejoining within 3 s of other cars costs 0.65 s each, up to 2.4 s. Under a neutralisation there is no traffic penalty. */
export function rejoinTrafficLoss(trafficCars: number, underNeutralisation: boolean): number {
  return underNeutralisation ? 0 : Math.min(2.4, trafficCars * 0.65);
}

/** Number of other cars that would be within `window` seconds of a car rejoining at `projectedElapsed`. */
export function carsNear(otherElapsed: ReadonlyArray<number>, projectedElapsed: number, window = 3): number {
  return otherElapsed.filter((elapsed) => Math.abs(elapsed - projectedElapsed) < window).length;
}

/** Does the tyre on the car suit the weather? Wet tyres on a dry track (or dry tyres on a wet one) is a mismatch. */
export function wetTyresMismatch(i: { rainActive: boolean; heavyRain: boolean; tyre: string }): boolean {
  return i.rainActive
    ? (i.heavyRain ? i.tyre !== 'Wet' : i.tyre !== 'Intermediate' && i.tyre !== 'Wet')
    : (i.tyre === 'Wet' || i.tyre === 'Intermediate');
}

/** A neutralisation is a good moment to stop, unless it is very early or near the end. */
export function neutralisationWindow(i: { isNeutralised: boolean; lap: number; laps: number }): boolean {
  return i.isNeutralised && i.lap >= 4 && i.lap < i.laps - 2;
}

/** Tyres are urgent at 11 laps old, or 8 for Softs. */
export function tyreUrgency(tyreAge: number, tyre: string): boolean {
  return tyreAge >= 11 || (tyreAge >= 8 && tyre === 'Soft');
}

/** Expected gain from fresh tyres over the next (up to) three laps; older tyres have more to gain. */
export function freshTyreGain(lapsRemaining: number, tyreAge: number): number {
  return Math.min(3, lapsRemaining) * (tyreAge >= 8 ? 0.72 : tyreAge >= 5 ? 0.42 : 0.16);
}

/** Each car near the rejoin point costs 0.65 s of expected traffic. */
export function trafficRisk(carsNearRejoin: number): number {
  return carsNearRejoin * 0.65;
}

/** Net value of an undercut: tyre gain, plus 1.1 if close behind the car ahead, minus traffic and a 0.25 s cost outside neutralisations. */
export function undercutValue(i: { freshTyreGain: number; gapToAhead: number; trafficRisk: number; isNeutralised: boolean }): number {
  return i.freshTyreGain + (i.gapToAhead <= 2.2 ? 1.1 : 0) - i.trafficRisk - (i.isNeutralised ? 0 : 0.25);
}

/** Tyres younger than this are kept on under a Safety Car or VSC: throwing them away only costs track position. */
export function tooFreshToReplace(tyre: string, tyreAge: number): boolean {
  return tyreAge < (tyre === 'Soft' ? 7 : 10);
}

/**
 * Chance per neutralised lap that a team takes a stop it still has to make while the field is slow.
 * Nearly certain when the stop was close anyway; with a long way to go, the new tyres may not last, so fewer teams gamble.
 */
export function neutralisedStopChance(i: { neutralisationType: NeutralisationKind; tyre: string; tyreAge: number; lapsToPlannedStop: number }): number {
  if (tooFreshToReplace(i.tyre, i.tyreAge)) return 0;
  const safetyCar = i.neutralisationType === 'SAFETY CAR';
  return i.lapsToPlannedStop <= 12 ? (safetyCar ? 0.95 : 0.7) : (safetyCar ? 0.5 : 0.25);
}

/** No stop left, but the tyres are old and the race is long enough: a cheap extra stop for fresh rubber. */
export function extraSafetyCarStop(i: { neutralisationType: NeutralisationKind; tyreAge: number; lapsRemaining: number; decisionRoll: number }): boolean {
  return i.neutralisationType === 'SAFETY CAR' && i.tyreAge >= 18 && i.lapsRemaining >= 12 && i.decisionRoll < 0.6;
}

/**
 * The stops of a car once rain arrives: stops made before the rain stay, the car changes to rain tyres on `rainStop`,
 * and stops that were planned for dry tyres are dropped. A long wet run gets one more stop halfway.
 */
export function stopsWithRain(dryStops: readonly number[], rainLap: number, rainStop: number, laps: number): number[] {
  const stops = [...dryStops.filter(stop => stop < rainLap), rainStop];
  if (laps - rainStop > RAIN_TYRE_STINT_LAPS) stops.push(Math.round((rainStop + laps) / 2));
  return stops;
}

export type PitWallKind = 'undercut' | 'conditions' | 'neutralisation' | 'tyre-limit' | 'extend';
export type PitWallDecision = { kind: PitWallKind; stopLap: number };

/**
 * Should the AI move its next planned stop? The first rule that applies wins, in this order:
 * undercut, weather mismatch, neutralisation, tyre limit, extend the stint. Returns null to leave the plan alone.
 */
export function decide(i: {
  lap: number;
  laps: number;
  scheduledStop: number;
  tyreAge: number;
  tyre?: string;
  neutralisationType: NeutralisationKind;
  isNeutralised: boolean;
  rainActive: boolean;
  wetTyresMismatch: boolean;
  neutralisationWindow: boolean;
  tyreUrgency: boolean;
  undercutValue: number;
  rivalResponseLikely: boolean;
  decisionRoll: number;
  /** Laps since the Safety Car or VSC came out. Teams judge it by their situation on that first lap, so they all stop together. */
  lapsSinceDeployed?: number;
}): PitWallDecision | null {
  const lapsRemaining = i.laps - i.lap, since = i.lapsSinceDeployed ?? 0;
  if (!i.wetTyresMismatch && !i.isNeutralised && i.lap === i.scheduledStop - 1 && i.tyreUrgency && lapsRemaining > 4 && i.undercutValue > 1.0 && !i.rivalResponseLikely && i.decisionRoll < 0.72) {
    return { kind: 'undercut', stopLap: i.lap };
  } else if (i.wetTyresMismatch && i.lap < i.laps - 1) {
    return { kind: 'conditions', stopLap: i.lap };
  } else if (i.neutralisationWindow && i.lap < i.scheduledStop && Number.isFinite(i.scheduledStop) && i.decisionRoll < neutralisedStopChance({ neutralisationType: i.neutralisationType, tyre: i.tyre ?? 'Medium', tyreAge: i.tyreAge - since, lapsToPlannedStop: i.scheduledStop - i.lap + since })) {
    // A stop is still due: take it while the field is slow.
    return { kind: 'neutralisation', stopLap: i.lap };
  } else if (i.neutralisationWindow && !Number.isFinite(i.scheduledStop) && extraSafetyCarStop({ neutralisationType: i.neutralisationType, tyreAge: i.tyreAge - since, lapsRemaining: lapsRemaining + since, decisionRoll: i.decisionRoll })) {
    return { kind: 'neutralisation', stopLap: i.lap };
  } else if (i.lap >= i.scheduledStop && i.tyreUrgency && i.lap < i.laps - 2) {
    return { kind: 'tyre-limit', stopLap: i.lap };
  } else if (i.lap === i.scheduledStop && i.tyreAge < 5 && !i.rainActive && !i.isNeutralised && i.decisionRoll < 0.30 && i.lap < i.laps - 5) {
    return { kind: 'extend', stopLap: Math.min(i.laps - 4, i.lap + 1) };
  }
  return null;
}

/** The race-log line for a pit-wall decision. */
export function pitWallEvent(kind: PitWallKind, driverName: string, neutralisationType: NeutralisationKind): string {
  switch (kind) {
    case 'undercut': return `STRATEGY: ${driverName} attempts an undercut; fresh-tyre gain outweighs estimated pit loss and rejoin traffic.`;
    case 'conditions': return `PIT WALL: ${driverName} reacts to changing conditions and boxes for the appropriate tyre.`;
    case 'neutralisation': return `PIT WALL: ${driverName} brings the stop forward under ${neutralisationType} to reduce pit-lane time.`;
    case 'tyre-limit': return `PIT WALL: ${driverName} boxes as tyre degradation reaches the team's planned limit.`;
    case 'extend': return `PIT WALL: ${driverName} extends the stint one lap to avoid rejoining in traffic.`;
  }
}

export type PitCall = { name: string; box: boolean; reason: string };
export type NeutralisedPitChoice = 'pit' | 'pit-leader' | 'pit-trailer' | 'stay';

/**
 * The engineer's call for each car under a Safety Car or VSC, in the order given. A cheap stop only pays off when
 * the tyres are worn or a stop is still needed anyway; with fresh tyres it just hands away track position.
 */
export function neutralisedPitCalls(cars: { name: string; tyre: string; tyreAge?: number; tyreConditionPercent?: number; pitStops?: number }[], lapsRemaining: number): PitCall[] {
  return cars.map(car => {
    const age = car.tyreAge ?? 0;
    const condition = car.tyreConditionPercent ?? 100;
    const stintLimit = car.tyre === 'Soft' ? 18 : car.tyre === 'Hard' ? 38 : 28;
    const stillNeedsStop = (car.pitStops ?? 0) === 0 && lapsRemaining > Math.max(4, stintLimit - age);
    const worn = condition < 62 || age >= stintLimit * 0.6;
    const box = lapsRemaining > 5 && age >= 6 && (worn || stillNeedsStop);
    const reason = box ? (stillNeedsStop ? 'a stop is still needed, so take it cheaply now' : `${Math.round(condition)}% tyres, a cheap stop pays off`) : age < 6 ? 'tyres are fresh' : lapsRemaining <= 5 ? 'too few laps left to gain it back' : 'the tyres can reach the flag';
    return { name: car.name.split(' ').slice(-1)[0], box, reason };
  });
}

/**
 * The button that matches the engineer's calls (cars in race order), or null when no single button does:
 * the VSC prompt cannot box just one car.
 */
export function recommendedPitChoice(kind: 'safety-car' | 'vsc', calls: PitCall[]): NeutralisedPitChoice | null {
  if (!calls.length) return null;
  if (calls.every(call => call.box)) return 'pit';
  if (calls.every(call => !call.box)) return 'stay';
  if (kind === 'vsc') return null;
  return calls[0].box ? 'pit-leader' : 'pit-trailer';
}

/** Seconds a stop costs on top of the pit lane, because places lost are hard to win back: 12 at Monaco, none at Monza. */
export function trackPositionCost(ease: number): number {
  return (1 - ease) * 12.5;
}
