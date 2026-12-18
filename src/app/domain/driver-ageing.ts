/**
 * How a driver's level changes from one season to the next: fast steps when young, a long peak, and a decline that
 * gets steeper every year. Ratings are on the 0-99 scale. `luck` is a number in [0, 1): not every winter is the same.
 */

/**
 * When in life a driver gets better. The path changes the timing only: potential stays the ceiling, and personality
 * still decides how much of it a driver reaches.
 */
export type CareerPath = 'early-peaker' | 'normal' | 'late-bloomer';

/** Real drivers whose path is fixed. Everybody else gets one per career. */
const KNOWN_PATHS: Record<string, CareerPath> = { 'alex albon': 'normal' };

/** A driver who starts the career at this rating is at the top already and cannot bloom late any more. */
const ESTABLISHED_STAR = 90;

/**
 * `seed` is a stable number for this driver in this career. 15% peak early, 10% bloom late.
 * `startRating` is the rating on the first day of the career, not today's: a late bloomer who reaches the top stays one.
 */
export function careerPath(name: string, seed: number, startRating = 0): CareerPath {
  const known = KNOWN_PATHS[name.toLowerCase()];
  if (known) return known;
  const roll = seed % 100;
  return roll < 15 ? 'early-peaker' : roll < 25 && startRating < ESTABLISHED_STAR ? 'late-bloomer' : 'normal';
}

/** The part of the gap to the driver's potential that closes in an average winter. */
function growthShare(age: number, path: CareerPath): number {
  if (path === 'early-peaker') return age <= 22 ? 0.55 : age <= 25 ? 0.3 : 0;
  if (path === 'late-bloomer') return age <= 24 ? 0.08 : age <= 27 ? 0.12 : age <= 31 ? 0.3 : age <= 33 ? 0.2 : 0;
  return age <= 24 ? 0.4 : age <= 27 ? 0.28 : age <= 29 ? 0.12 : 0;
}

/** How fast one of your own drivers learns from racing, from 0 to 1. */
export function seasonLearning(age: number, path: CareerPath): number {
  if (path === 'early-peaker') return age <= 24 ? 1 : age <= 27 ? 0.4 : 0;
  if (path === 'late-bloomer') return age <= 27 ? 0.4 : age <= 33 ? 0.85 : age <= 35 ? 0.25 : 0;
  return age <= 24 ? 1 : age <= 29 ? 0.65 : age <= 33 ? 0.25 : 0;
}

/** Chance in percent that any other driver gains a skill point in a race weekend. */
export function marketLearningChance(age: number, path: CareerPath): number {
  if (path === 'early-peaker') return age <= 22 ? 18 : age <= 25 ? 8 : 0;
  if (path === 'late-bloomer') return age <= 27 ? 4 : age <= 33 ? 10 : 0;
  return age <= 23 ? 14 : age <= 27 ? 8 : 0;
}

/** What a thorough scout writes about the path. Nothing stands out about a normal one, or once it has played out. */
export function careerPathHint(age: number, path: CareerPath): string {
  if (path === 'late-bloomer' && age <= 32) return ' The scout thinks this driver is developing slowly and could still improve after 30.';
  if (path === 'early-peaker' && age <= 28) return ' The scout thinks this driver is maturing quickly and may reach their peak early.';
  return '';
}

/** Rating points gained over the winter. A driver without a race seat learns less, though a junior still races elsewhere. */
export function winterGrowth(i: { age: number; rating: number; potential: number; raced: boolean; luck: number; path?: CareerPath }): number {
  const practice = i.raced ? 1 : i.age <= 23 ? 0.7 : 0.35;
  return Math.max(0, i.potential - i.rating) * growthShare(i.age, i.path ?? 'normal') * practice * (0.5 + i.luck);
}

/** Rating points lost over the winter. Decline comes two years sooner for an early peaker and two years later for a late bloomer. */
export function winterDecline(realAge: number, luck: number, path: CareerPath = 'normal'): number {
  const age = realAge + (path === 'early-peaker' ? 2 : path === 'late-bloomer' ? -2 : 0);
  const average = age < 32 ? 0 : age <= 33 ? 0.4 : age <= 35 ? 0.9 : age <= 37 ? 1.5 : age <= 39 ? 2.2 : age <= 42 ? 3 : 4;
  return average * (0.6 + 0.8 * luck);
}

/** Yearly chance that age ends a career. It never becomes certain, so now and then somebody races on far into the forties. */
export function ageRetirementRisk(age: number, hasSeat: boolean): number {
  if (age < 35) return 0;
  return Math.min(0.6, (age - 34) * 0.012 + Math.max(0, age - 39) * 0.06 + (hasSeat ? 0 : 0.15));
}

/** One rookie in eight is a talent who can become one of the very best. */
export function rookiePotential(usual: number, seed: number): number {
  return (seed >>> 5) % 8 === 0 ? Math.max(usual, 94 + ((seed >>> 19) % 6)) : usual;
}
