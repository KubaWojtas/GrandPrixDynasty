/**
 * The calls your race engineer makes when you are not deciding yourself: in a simulated race, and for the rest of a race
 * you finish early. Pure functions, so the same situation always gets the same answer.
 */
import { repairablePace, repairSeconds, repairWorthIt, type CarDamage } from './car-damage';
import { neutralisedPitCalls, recommendedPitChoice, type NeutralisedPitChoice } from './pit-wall';

export type EngineerSituation = {
  lapsRemaining: number;
  /** Laps until the car's next planned stop; Infinity when none is left. */
  lapsToPlannedStop: number;
  /** Laps until the rain he expects; missing when he expects none. */
  rainIn?: number;
  /** Your running cars in race order. */
  cars: Parameters<typeof neutralisedPitCalls>[0];
};

/** Safety Car or VSC: box each car that gains from a cheap stop. */
export function neutralisationCall(situation: EngineerSituation): NeutralisedPitChoice {
  return recommendedPitChoice('safety-car', neutralisedPitCalls(situation.cars, situation.lapsRemaining, situation.rainIn)) ?? 'stay';
}

/** A change of weather: the planned change of tyres is followed when there is one, otherwise the cars come in now. */
export function rainCall(situation: EngineerSituation): 'follow-plan' | 'box' {
  return situation.lapsToPlannedStop <= 4 ? 'follow-plan' : 'box';
}

/** A broken front wing: replace it when the pace it wins back is worth the stop. Without details, a clear loss is assumed. */
export function damageCall(situation: EngineerSituation & { damage?: readonly CarDamage[] }): 'repair' | 'limp' {
  return repairWorthIt({ secondsPerLap: situation.damage ? repairablePace(situation.damage) : 0.85, repairSeconds: situation.damage ? repairSeconds(situation.damage) : 4,
    lapsToPlannedStop: situation.lapsToPlannedStop, lapsRemaining: situation.lapsRemaining }) ? 'repair' : 'limp';
}

/** An undercut only makes sense when the stop was nearly due. */
export function undercutCall(situation: EngineerSituation): 'undercut' | 'stay' {
  return situation.lapsToPlannedStop <= 4 ? 'undercut' : 'stay';
}
