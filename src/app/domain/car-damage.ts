/**
 * Damage to a car during a race. No two hits are the same: each has a part, a severity, its own time loss and its own
 * side effects. Pure functions; the caller supplies the seeded rolls.
 */
export type DamagePart = 'front-wing' | 'floor' | 'sidepod' | 'suspension' | 'rear-wing' | 'tyre';
export type DamageSeverity = 'light' | 'medium' | 'heavy';
export type CarDamage = {
  part: DamagePart;
  severity: DamageSeverity;
  /** What it costs on every lap. A damaged tyre costs this once: the car limps to the pits. */
  secondsPerLap: number;
  lap: number;
  /** Your engineer has already asked you about it. */
  reported?: boolean;
};

/** Lowest and highest time loss a lap for light, medium and heavy damage. */
const LOSS: Record<DamagePart, [number, number][]> = {
  'front-wing': [[0.12, 0.35], [0.4, 0.85], [0.95, 1.7]],
  floor: [[0.08, 0.25], [0.3, 0.6], [0.65, 1.1]],
  sidepod: [[0.04, 0.12], [0.12, 0.25], [0.25, 0.45]],
  suspension: [[0.15, 0.4], [0.5, 0.95], [1.2, 2]],
  'rear-wing': [[0.1, 0.25], [0.35, 0.7], [0.8, 1.4]],
  tyre: [[4, 8], [9, 15], [16, 26]],
};
const LEVEL: Record<DamageSeverity, number> = { light: 0, medium: 1, heavy: 2 };
/** Extra seconds in the pits for a new nose. Everything behind it has to last until the flag. */
const NEW_NOSE_SECONDS = [3.5, 4.5, 7];
export const PART_NAMES: Record<DamagePart, string> = {
  'front-wing': 'front wing', floor: 'floor', sidepod: 'sidepod', suspension: 'suspension', 'rear-wing': 'rear wing', tyre: 'tyre' };

const pick = <T>(options: readonly (readonly [T, number])[], roll: number): T => {
  let left = roll * options.reduce((sum, [, weight]) => sum + weight, 0);
  for (const [option, weight] of options) if ((left -= weight) < 0) return option;
  return options[options.length - 1][0];
};

const severity = (roll: number): DamageSeverity => roll < 0.52 ? 'light' : roll < 0.86 ? 'medium' : 'heavy';

export function createDamage(part: DamagePart, level: DamageSeverity, roll: number, lap: number): CarDamage {
  const [low, high] = LOSS[part][LEVEL[level]];
  return { part, severity: level, secondsPerLap: Math.round((low + (high - low) * roll) * 100) / 100, lap };
}

/** Where a hit lands: the car that attacks hits with its nose, the car in front is hit on the side or at the back. */
const ATTACKER_PARTS = [['front-wing', 62], ['suspension', 14], ['floor', 10], ['tyre', 8], ['sidepod', 6]] as const;
const DEFENDER_PARTS = [['tyre', 28], ['floor', 28], ['rear-wing', 18], ['sidepod', 14], ['suspension', 12]] as const;
const OFF_TRACK_PARTS = [['floor', 50], ['front-wing', 30], ['suspension', 20]] as const;
const DEBRIS_PARTS = [['floor', 35], ['front-wing', 25], ['tyre', 20], ['sidepod', 20]] as const;

export function rollDamage(source: 'attacker' | 'defender' | 'off-track' | 'debris', random: () => number, lap: number): CarDamage {
  const parts = source === 'attacker' ? ATTACKER_PARTS : source === 'defender' ? DEFENDER_PARTS : source === 'off-track' ? OFF_TRACK_PARTS : DEBRIS_PARTS;
  return createDamage(pick<DamagePart>(parts, random()), severity(random()), random(), lap);
}

/** A broken suspension ends the race on the spot. */
export function endsRace(damage: CarDamage): boolean {
  return damage.part === 'suspension' && damage.severity === 'heavy';
}

/** A new nose or a new tyre can be fitted at a stop. */
export function isRepairable(damage: CarDamage): boolean {
  return damage.part === 'front-wing' || damage.part === 'tyre';
}

export function repairSeconds(damage: readonly CarDamage[] | undefined): number {
  return Math.max(0, ...(damage ?? []).filter(item => item.part === 'front-wing').map(item => NEW_NOSE_SECONDS[LEVEL[item.severity]]));
}

/** What is left after a stop; undefined when the car is whole again. */
export function afterStop(damage: readonly CarDamage[] | undefined): CarDamage[] | undefined {
  const left = (damage ?? []).filter(item => !isRepairable(item));
  return left.length ? left : undefined;
}

/** Adds new damage. A second hit on the same part counts as the worse of the two. */
export function addDamage(current: readonly CarDamage[] | undefined, hit: CarDamage): CarDamage[] {
  const same = current?.find(item => item.part === hit.part);
  if (same && same.secondsPerLap >= hit.secondsPerLap) return [...current!];
  return [...(current ?? []).filter(item => item.part !== hit.part), hit];
}

/** Seconds a lap a stop would win back. */
export function repairablePace(damage: readonly CarDamage[] | undefined): number {
  return (damage ?? []).filter(item => item.part === 'front-wing').reduce((sum, item) => sum + item.secondsPerLap, 0);
}

export type DamageEffects = {
  /** Seconds a lap. */
  pace: number;
  /** Multiplies tyre wear. */
  tyreWear: number;
  /** Multiplies the chance of a lock-up or a spin. */
  mistakes: number;
  /** Extra chance per lap that the engine overheats. */
  overheating: number;
};

/**
 * A bent front wing and a bent suspension make the tyres slide, a broken rear wing makes the car nervous, and a
 * damaged sidepod hardly costs time but lets the engine overheat, sooner on a hot day.
 */
export function damageEffects(damage: readonly CarDamage[] | undefined, hotDay = false): DamageEffects {
  const effects: DamageEffects = { pace: 0, tyreWear: 1, mistakes: 1, overheating: 0 };
  for (const item of damage ?? []) {
    const level = LEVEL[item.severity];
    effects.pace += item.secondsPerLap;
    if (item.part === 'front-wing') effects.tyreWear *= [1.02, 1.06, 1.12][level];
    if (item.part === 'suspension') effects.tyreWear *= [1.06, 1.14, 1.25][level];
    if (item.part === 'rear-wing') effects.mistakes *= [1.25, 1.7, 2.6][level];
    if (item.part === 'sidepod') effects.overheating += [0.0008, 0.0035, 0.012][level] * (hotDay ? 1.8 : 1);
  }
  return effects;
}

/**
 * Is a new nose worth it? With a stop still to come the repair only means stopping earlier than planned; without one
 * it costs a whole extra stop.
 */
export function repairWorthIt(i: { secondsPerLap: number; repairSeconds: number; lapsToPlannedStop: number; lapsRemaining: number; stopCost?: number }): boolean {
  if (i.lapsRemaining <= 4 || i.secondsPerLap <= 0) return false;
  return Number.isFinite(i.lapsToPlannedStop)
    ? i.lapsToPlannedStop > 2 && i.secondsPerLap * i.lapsToPlannedStop > 2 + i.lapsToPlannedStop * 0.25
    : i.secondsPerLap * i.lapsRemaining > (i.stopCost ?? 22.8) + i.repairSeconds;
}

export function describeDamage(damage: CarDamage): string {
  if (damage.part === 'tyre') return 'a puncture';
  return `${damage.severity === 'medium' ? 'clear' : damage.severity} ${PART_NAMES[damage.part]} damage`;
}

/** What it means for the rest of the race, in one short phrase. */
export function damageConsequence(damage: CarDamage): string {
  const loss = `about ${damage.secondsPerLap.toFixed(1)}s a lap`;
  switch (damage.part) {
    case 'tyre': return 'the car limps back to the pits';
    case 'front-wing': return `${loss}; a new nose fixes it`;
    case 'floor': return `${loss} until the flag, the floor cannot be replaced`;
    case 'sidepod': return 'little time lost, but the engine may overheat';
    case 'suspension': return `${loss} and the tyres wear faster`;
    case 'rear-wing': return `${loss} and the rear is nervous`;
  }
}

/**
 * The chance that a fight for position ends in contact. 1 is an ordinary driver; `heat` is how personal the fight is.
 */
export function contactChance(i: { attacker: number; defender: number; racecraft: number; ease: number; lap: number; wet: boolean; heat: number }): number {
  const crowded = i.lap <= 3 ? 2 : 1;
  const skill = Math.max(0.6, Math.min(1.6, 1 + (84 - i.racecraft) * 0.025));
  return Math.min(0.2, 0.0045 * i.attacker * Math.sqrt(i.defender) * skill * (1.3 - i.ease * 0.5) * crowded * (i.wet ? 1.5 : 1) * i.heat);
}

export type Contact = { attacker?: CarDamage; defender?: CarDamage; attackerLoss: number; defenderLoss: number; penaltySeconds: number };

/** What a collision does: one of the two, both or neither is damaged, and the stewards sometimes punish the attacker. */
export function rollContact(random: () => number, lap: number): Contact {
  const attacker = random() < 0.68 ? rollDamage('attacker', random, lap) : undefined;
  const defender = random() < 0.42 ? rollDamage('defender', random, lap) : undefined;
  const attackerLoss = 0.6 + random() * 2.2, defenderLoss = 0.3 + random() * (defender ? 4 : 1.2);
  const blamed = random() < (defender ? 0.45 : 0.06);
  return { attacker, defender, attackerLoss, defenderLoss, penaltySeconds: !blamed ? 0 : defender && defender.severity === 'heavy' ? 10 : 5 };
}
