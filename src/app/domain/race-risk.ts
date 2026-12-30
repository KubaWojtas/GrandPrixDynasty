/**
 * Race risk and overtaking probabilities. Pure functions of skill and situation; the random draws that use these
 * probabilities stay in the race loop so the seeded draw order is unchanged.
 */

/** How aggressively a driver attacks: 0.55 to 1.45, rising with rating (75 is average). */
export function aggression(driverRating: number): number {
  return Math.max(0.55, Math.min(1.45, 0.72 + (driverRating - 75) * 0.018));
}

/** Racecraft skill (70 is average) scales passing odds between 0.82 and 1.18. */
export function racecraftFactor(racecraftSkill: number): number {
  return Math.max(0.82, Math.min(1.18, 1 + (racecraftSkill - 70) * 0.006));
}

/** A weaker defender (lower skill) makes a pass easier: 0.82 to 1.18. */
export function defendingFactor(defenderSkill: number): number {
  return Math.max(0.82, Math.min(1.18, 1 + (70 - defenderSkill) * 0.006));
}

/** Fresher tyres than the car ahead help a pass, by up to 0.12; worse ones hurt, by up to 0.08. */
export function tyreAdvantage(tyreConditionDelta: number): number {
  return Math.max(-0.08, Math.min(0.12, tyreConditionDelta * 0.012));
}

/**
 * Base chance of getting past the car ahead. Zero if there is no car ahead or the gap is too big (the gap that
 * counts grows with pace advantage). Scaled by how passable the circuit is and by the player's attack/defend mode.
 */
export function passChanceBase(i: {
  hasCarAhead: boolean;
  gapToAhead: number;
  paceDelta: number;
  drsBonus: number;
  tyreAdvantage: number;
  passingFactor: number;
  battleModeFactor: number;
}): number {
  return i.hasCarAhead && i.gapToAhead < 1.2 + i.paceDelta * 0.09
    ? Math.max(0.015, Math.min(0.42, 0.13 + i.paceDelta * 0.025 + i.drsBonus + i.tyreAdvantage)) * i.passingFactor * i.battleModeFactor
    : 0;
}

/** The pass chance after racecraft and aggression, kept within 0.8% to 48%. */
export function adjustedPassChance(passChance: number, aggressionValue: number): number {
  return Math.max(0.008, Math.min(0.48, passChance * aggressionValue));
}

/** Per-lap chance of a small mistake; worse composure and consistency make it likelier. */
export function smallMistakeChance(composureSkill: number, consistencySkill: number): number {
  return 0.0015 + Math.max(0, 85 - composureSkill) * 0.00015 + Math.max(0, 80 - consistencySkill) * 0.00008;
}

/** Per-lap chance of a lock-up; likelier when stuck in traffic (1.8x) or on badly worn tyres (1.35x). */
export function lockupChance(i: { composureSkill: number; stuckInTraffic: boolean; tyreDegradation: number }): number {
  return (0.0015 + Math.max(0, 86 - i.composureSkill) * 0.00018) * (i.stuckInTraffic ? 1.8 : 1) * (i.tyreDegradation > 0.35 ? 1.35 : 1);
}

/** Per-lap chance of a track-limits infringement. */
export function trackLimitChance(composureSkill: number): number {
  return 0.0007 + Math.max(0, 82 - composureSkill) * 0.00008;
}

/** Per-lap chance of a mechanical retirement; falls as car reliability rises. */
export function failureChance(reliability: number): number {
  return 0.00005 + Math.max(0, 100 - reliability) * 0.00005;
}

/** The share of breakdowns that strikes without warning. The others start as a problem the pit wall can answer; see race-trouble.ts. */
export const SUDDEN_FAILURES = 0.4;

/**
 * Extra failure chance per lap in a live race, only for an engine past 70% wear. The normal breakdowns are already in the
 * race plan, so rolling for them again would make cars less reliable when you watch a race than when you simulate it.
 */
export function wornEngineFailureChance(reliability: number, engineWearPercent: number): number {
  return failureChance(reliability) * Math.max(0, engineWearPercent - 70) / 20;
}

/** Which part failed, picked from a stable hash. Only a power-unit failure destroys the engine. */
export function mechanicalFailureCause(hash: number): string {
  const roll = Math.abs(hash) % 100;
  return roll < 35 ? 'power unit' : roll < 55 ? 'gearbox' : roll < 70 ? 'hydraulics' : roll < 80 ? 'brake' : roll < 90 ? 'electrical' : 'cooling';
}

/** Per-lap chance of a driver-error retirement; falls as composure rises. */
export function incidentChance(composureSkill: number): number {
  return 0.00008 + Math.max(0, 88 - composureSkill) * 0.000018;
}

/** Lock-ups in the live race, before tyre wear and driving style add to it. */
export function liveLockupChance(composureSkill: number): number {
  return Math.max(0, 92 - composureSkill) * 0.0006;
}

/** Running wide in the live race. */
export function liveSpinChance(composureSkill: number, consistencySkill: number): number {
  return 0.0012 + Math.max(0, 88 - composureSkill) * 0.0001 + Math.max(0, 85 - consistencySkill) * 0.00005;
}

/**
 * Whether a car that was quicker over the last lap gets past the car in front. `margin` is how many seconds it would
 * have come out ahead; `ease` runs from 0 (Monaco) to 1 (Monza) and `roll` from 0 to 1. A clearly quicker car gets
 * through, others need an opening, and `attack` is how readily the driver goes for one. A good fighter makes both easier
 * and a good defender makes both harder.
 */
export function passesCarAhead(i: { margin: number; ease: number; racecraft: number; defending: number; roll: number; attack?: number }): boolean {
  const edge = Math.max(-25, Math.min(25, i.racecraft - i.defending));
  const needed = (1.6 - i.ease * 0.9) * (1 - edge * 0.015);
  const opening = (0.02 + i.ease * i.ease * 0.3) * Math.exp(edge * 0.05) * (i.attack ?? 1);
  return i.margin > needed || i.roll < opening;
}

/**
 * Settles who gets past whom on one lap. `cars` are in the order in which they started the lap, with the time they
 * would reach without other cars. A car that catches a queue has to pass the cars in it one by one: it ends up
 * right behind the first car that keeps it back.
 */
export function settleRunningOrder<T extends { time: number }>(cars: T[], gap: number, passes: (behind: T, ahead: T, margin: number) => boolean): void {
  const settled: T[] = [];
  for (const car of cars) {
    let at = settled.length;
    while (at > 0 && settled[at - 1].time > car.time && passes(car, settled[at - 1], settled[at - 1].time - car.time)) at--;
    const ahead = settled[at - 1], passed = settled[at];
    if (ahead && ahead.time > car.time) car.time = passed ? Math.min(ahead.time + gap, (ahead.time + passed.time) / 2) : ahead.time + gap;
    settled.splice(at, 0, car);
  }
}

/** Circuit overtaking runs from about 0.25 (Monaco) to 1.35 (Monza); this maps it to 0–1, so tight tracks are very hard to pass on. */
export function passingEase(overtaking: number): number {
  return Math.max(0, Math.min(1, (overtaking - 0.2) / 1.15));
}
