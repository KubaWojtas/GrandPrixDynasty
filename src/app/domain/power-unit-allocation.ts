/**
 * Season allocation of engines and gearboxes, shared by the player's team and the AI teams.
 * Every car may use four of each per season; only a fifth or later unit brings a grid penalty.
 */

export const ENGINE_ALLOCATION = 4;
export const GEARBOX_ALLOCATION = 4;
export const ENGINE_PENALTY_PLACES = 5;
export const GEARBOX_PENALTY_PLACES = 3;

/** Grid places for fitting a new engine when `replacementsSoFar` replacements were already made this season. */
export function enginePenaltyFor(replacementsSoFar: number): number {
  return replacementsSoFar + 2 > ENGINE_ALLOCATION ? ENGINE_PENALTY_PLACES : 0;
}

export function gearboxPenaltyFor(replacementsSoFar: number): number {
  return replacementsSoFar + 2 > GEARBOX_ALLOCATION ? GEARBOX_PENALTY_PLACES : 0;
}

/** Units used this season, counting the one fitted at the start. */
export function unitsUsed(replacements: number): number { return replacements + 1; }

/** Wear carried by an AI car from race to race, with its season replacements and the grid penalty owed. */
export type AiPowerUnit = { engineWearPercent: number; gearboxWearPercent: number; engineReplacements: number; gearboxReplacements: number; gridPenaltyNextRace: number };

export function freshAiPowerUnit(): AiPowerUnit {
  return { engineWearPercent: 0, gearboxWearPercent: 0, engineReplacements: 0, gearboxReplacements: 0, gridPenaltyNextRace: 0 };
}

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return Math.abs(h);
}

/** Average wear a part takes in one Grand Prix (percent). */
export const ENGINE_WEAR_PER_RACE = 14;
export const GEARBOX_WEAR_PER_RACE = 13;

/**
 * Whether fitting a new part before the next race makes sense. A part is changed once it is worn enough
 * (the team's comfort level) and the units left can still cover the rest of the season; when they cannot,
 * the part is stretched as far as it safely goes. Nothing is changed after the last race.
 */
export function partChangeAdvised(i: { wear: number; replacements: number; allocation: number; remainingRaces: number; wearPerRace: number; comfort: number; failed?: boolean }): boolean {
  if (i.remainingRaces <= 0) return false;
  if (i.failed || i.wear >= 100) return true;
  const unitsLeft = i.allocation - unitsUsed(i.replacements);
  // On the last unit: keep going until it would not survive another race.
  if (unitsLeft <= 0) return i.wear + i.wearPerRace >= 100;
  // Would not survive the next race: change now.
  if (i.wear + i.wearPerRace > 94) return true;
  // Comfortable to change: only if the remaining units still cover every race left, keeping one race of
  // margin per unit because each later change also throws a little life away.
  return i.wear >= i.comfort && unitsLeft * 100 >= (i.remainingRaces + unitsLeft) * i.wearPerRace;
}

/**
 * After a race, an AI team decides whether to fit new parts for the next one, using the same rule as the
 * reminder for your team. Each team has its own comfort level between 66% and 78% wear.
 */
export function planAiPowerUnit(state: AiPowerUnit, input: { team: string; engineFailed: boolean; remainingRaces: number }): { state: AiPowerUnit; newEngine: boolean; newGearbox: boolean; penalty: number } {
  const next = { ...state };
  const comfort = 66 + (hash(input.team) % 13);
  let newEngine = false, newGearbox = false, penalty = 0;
  if (partChangeAdvised({ wear: next.engineWearPercent, replacements: next.engineReplacements, allocation: ENGINE_ALLOCATION, remainingRaces: input.remainingRaces, wearPerRace: ENGINE_WEAR_PER_RACE, comfort, failed: input.engineFailed })) {
    penalty += enginePenaltyFor(next.engineReplacements);
    next.engineReplacements += 1;
    next.engineWearPercent = 0;
    newEngine = true;
  }
  if (partChangeAdvised({ wear: next.gearboxWearPercent, replacements: next.gearboxReplacements, allocation: GEARBOX_ALLOCATION, remainingRaces: input.remainingRaces, wearPerRace: GEARBOX_WEAR_PER_RACE, comfort: comfort + 6 })) {
    penalty += gearboxPenaltyFor(next.gearboxReplacements);
    next.gearboxReplacements += 1;
    next.gearboxWearPercent = 0;
    newGearbox = true;
  }
  next.gridPenaltyNextRace += penalty;
  return { state: next, newEngine, newGearbox, penalty };
}

/** Units inside the allocation come with the supply deal (fitting and rebuild only); extra units are bought at full price. */
export const ENGINE_COST_IN_ALLOCATION = 450_000;
export const ENGINE_COST_EXTRA = 1_800_000;
export const GEARBOX_COST_IN_ALLOCATION = 200_000;
export const GEARBOX_COST_EXTRA = 850_000;
export function engineReplacementCost(replacementsSoFar: number): number { return replacementsSoFar + 2 > ENGINE_ALLOCATION ? ENGINE_COST_EXTRA : ENGINE_COST_IN_ALLOCATION; }
export function gearboxReplacementCost(replacementsSoFar: number): number { return replacementsSoFar + 2 > GEARBOX_ALLOCATION ? GEARBOX_COST_EXTRA : GEARBOX_COST_IN_ALLOCATION; }
