import { choicesFor, noWork, type CarWork, type DevelopmentStep, type PartCategory } from './car-parts';

/**
 * Saves from before the ten parts had upgrade levels per area and named packages. What was on the car becomes part of
 * its design, and work that was not finished is paid back.
 */
const LEVEL_POINTS = { engine: 0.9, aero: 1.1, chassis: 0.8, reliability: 2 };
const LEVEL_COSTS: Record<PartCategory, readonly number[]> = {
  engine: [3_500_000, 4_400_000, 5_300_000, 6_200_000, 7_100_000],
  aero: [3_500_000, 4_500_000, 5_500_000, 6_500_000, 7_500_000],
  chassis: [3_000_000, 4_000_000, 5_000_000, 6_000_000, 7_000_000],
  reliability: [2_000_000, 2_800_000, 3_600_000, 4_400_000, 5_200_000],
};
/** Lap gain in seconds, price and reliability points of each package. A package was worth 21 rating points a second. */
const PACKAGES: Record<string, { gain: number; cost: number; reliability: number }> = {
  'low-drag': { gain: 0.045, cost: 4_200_000, reliability: 0 }, 'high-downforce': { gain: 0.075, cost: 5_800_000, reliability: 0 },
  'active-aero': { gain: 0.058, cost: 5_100_000, reliability: 0 }, lightweight: { gain: 0.05, cost: 4_500_000, reliability: 0 },
  'tyre-friendly': { gain: 0.028, cost: 5_200_000, reliability: 0 }, 'stable-platform': { gain: 0.04, cost: 4_900_000, reliability: 0 },
  'energy-deployment': { gain: 0.046, cost: 4_700_000, reliability: 0 }, combustion: { gain: 0.072, cost: 5_600_000, reliability: -2 },
  reinforced: { gain: 0, cost: 3_900_000, reliability: 3 }, cooling: { gain: 0.018, cost: 4_600_000, reliability: 1 },
  'race-distance': { gain: 0.012, cost: 5_000_000, reliability: 2 },
};
const PACKAGE_POINTS_PER_SECOND = 21;
const EXTRA_TESTS_COST = 350_000;
const CATEGORIES = Object.keys(LEVEL_POINTS) as PartCategory[];
const level = (value: unknown) => Math.max(0, Math.min(5, Number(value) || 0));

/** Points the levels and packages of the player's car were worth. */
export function oldCarWork(saved: any, efficiency: (key: PartCategory) => number = () => 1): CarWork {
  const work = noWork();
  for (const key of CATEGORIES) {
    work[key] += level(saved?.careerUpgrades?.[key]) * LEVEL_POINTS[key] * efficiency(key);
    const pack = PACKAGES[saved?.careerPackages?.[key]], quality = Number(saved?.careerPackageQuality?.[key]) || 1;
    if (!pack) continue;
    work[key === 'reliability' ? 'engine' : key] += pack.gain * PACKAGE_POINTS_PER_SECOND * quality * efficiency(key);
    work.reliability += pack.reliability * quality * efficiency(key);
  }
  return work;
}

export function oldRivalWork(profile: any, extraPoints: number): CarWork {
  const work = noWork();
  for (const key of CATEGORIES) work[key] = level(profile?.[key]) * LEVEL_POINTS[key] + (key === 'reliability' ? 0 : extraPoints / 3);
  return work;
}

/** What the unfinished work of an older save had cost. */
export function oldPartsRefund(saved: any): number {
  const projects: any[] = Array.isArray(saved?.developmentProjects) ? saved.developmentProjects.slice(0, 3) : [];
  return projects.reduce((sum, project) => {
    const key = project?.category as PartCategory;
    const cost = project?.packageId === `level-${key}` ? LEVEL_COSTS[key]?.[Math.min(4, level(saved.careerUpgrades?.[key]))] : PACKAGES[project?.packageId]?.cost;
    return cost ? sum + cost + (project.tested ? EXTRA_TESTS_COST : 0) : sum;
  }, 0);
}

/** The rest of a rival's season as parts: it keeps the areas and the number of steps it already paid for. */
export function oldRivalPlan(plan: unknown): DevelopmentStep[] {
  const used: Record<string, number> = {};
  return (Array.isArray(plan) ? plan : []).slice(0, 40).flatMap((step): DevelopmentStep[] => {
    if (step === 'rebuild') return ['rebuild'];
    const category = step === 'package' ? 'aero' : CATEGORIES.find(key => key === step);
    if (!category) return [];
    const options = choicesFor(category).filter(choice => choice.part !== 'weight');
    used[category] = (used[category] ?? -1) + 1;
    return [options[used[category] % options.length]];
  });
}
