/**
 * Every new career gets its own seed, so its weather, Safety Cars, driver market and talent differ from the last one.
 * The seed is part of the career id; careers started before it existed have none and keep the races they always had.
 */
const SEED_PATTERN = /-seed-([0-9a-z]+)$/;

export function newCareerId(teamName: string, random: () => number): string {
  const seed = Math.floor(random() * 36 ** 8).toString(36).padStart(8, '0');
  return `career-2026-${teamName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-seed-${seed}`;
}

/** The text added to every race-weekend seed: empty for older careers. */
export function careerSeedSuffix(careerSaveId: string): string {
  const seed = careerSaveId.match(SEED_PATTERN)?.[1];
  return seed ? `-${seed}` : '';
}
