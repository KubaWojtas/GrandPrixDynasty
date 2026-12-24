import { ENGINE_POWER, TEAM_DOWNFORCE_BIAS, TEAM_ENGINE_SUPPLIER } from './circuit-profiles';

/**
 * How cars are built, aged and upset by new rules. Every team, the player's included, follows these rules.
 *
 * A car has three performance areas. Each area has a design value on the car-rating scale, and a season's
 * upgrade levels on top of it. Over the winter part of that work flows into the new car, every design loses some
 * ground, and levels drop back, so a team has to keep developing to stay where it is. Every few years a major
 * rule change throws away part of one area, and rebuilding it uses up money that fits under the cost cap.
 */
export type CarArea = 'engine' | 'aero' | 'chassis';
export type CarLevels = { engine: number; aero: number; chassis: number; reliability: number };
/** `lost` is what the current major rule change took from the affected area; a rebuild wins part of it back. */
export type CarDesign = { engine: number; aero: number; chassis: number; lost: number };

export const CAR_AREAS: readonly CarArea[] = ['engine', 'aero', 'chassis'];
export const MAX_LEVEL = 5;

/** How much each area counts towards the car rating. */
export const AREA_WEIGHT: Record<CarArea, number> = { engine: 0.3, aero: 0.42, chassis: 0.28 };
/** Car-rating points for one upgrade level. */
export const LEVEL_POINTS: Record<CarArea, number> = { engine: 0.9, aero: 1.1, chassis: 0.8 };
/** Price of each next level, in euros. */
export const LEVEL_COSTS: Record<keyof CarLevels, readonly number[]> = {
  engine: [3_500_000, 4_400_000, 5_300_000, 6_200_000, 7_100_000],
  aero: [3_500_000, 4_500_000, 5_500_000, 6_500_000, 7_500_000],
  chassis: [3_000_000, 4_000_000, 5_000_000, 6_000_000, 7_000_000],
  reliability: [2_000_000, 2_800_000, 3_600_000, 4_400_000, 5_200_000],
};
/** A named development package is worth this many car-rating points per second of its listed lap gain. */
const PACKAGE_POINTS_PER_SECOND = 21;

/** The most any team may spend on developing its car in one season. */
export const COST_CAP = 40_000_000;

/** Share of a season's upgrades that carries over into the next car. */
const CARRY_OVER = 0.6;
/** Every winter a design falls this far back towards AGEING_LEVEL: last year's ideas are copied or outdated. */
const AGEING = 0.22;
const AGEING_LEVEL = 73;
const LOWEST_DESIGN = 60;
const HIGHEST_DESIGN = 104;

/**
 * A major change costs every car some rating points, plus more the better its area was: up to 0.55 points for every
 * point above this level. A rebuild is worth more than its price in upgrades on average, but not for everybody.
 */
const RULE_CHANGE_LEVEL = 64;
const RULE_CHANGE_BASE_POINTS = 1;
const RULE_CHANGE_POINTS_PER_POINT = 0.55;
/** A rebuild wins back between 10% and 95% of what the rule change took, depending on how good the new idea is. */
const REBUILD_RECOVERY = { worst: 0.1, best: 0.95 };
export const REBUILD_COST = 12_000_000;
/** Teams that buy their engine only redesign the installation around it. */
const CUSTOMER_REBUILD_SHARE = 0.6;
const WORKS_ENGINE_TEAM: Record<string, string> = {
  Mercedes: 'Mercedes', Ferrari: 'Ferrari', 'Red Bull Ford': 'Red Bull Racing', Honda: 'Aston Martin', Audi: 'Audi',
};

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const clampDesign = (value: number) => clamp(value, LOWEST_DESIGN, HIGHEST_DESIGN);

export function noLevels(): CarLevels {
  return { engine: 0, aero: 0, chassis: 0, reliability: 0 };
}

/** A team's listed rating is what it reaches during a season, so the car starts the first one a little lower. */
const SEASON_START_OFFSET = 3;

/** Splits a team's overall rating into areas, following its engine supplier and chassis philosophy. */
export function startingDesign(teamName: string, rating: number, offset = SEASON_START_OFFSET): CarDesign {
  const power = ENGINE_POWER[TEAM_ENGINE_SUPPLIER[teamName] ?? ''];
  const engine = power === undefined ? 0 : clamp((power - 89) / 4, -1, 1) * 6;
  const aero = (TEAM_DOWNFORCE_BIAS[teamName] ?? 0) * 6;
  const average = engine * AREA_WEIGHT.engine + aero * AREA_WEIGHT.aero + offset;
  return { engine: rating + engine - average, aero: rating + aero - average, chassis: rating - average, lost: 0 };
}

/** One area's strength with this season's upgrades. `efficiency` below 1 is a small rule change not yet adapted to. */
export function areaStrength(design: CarDesign, levels: CarLevels, area: CarArea, efficiency = 1): number {
  return design[area] + levels[area] * LEVEL_POINTS[area] / AREA_WEIGHT[area] * efficiency;
}

/** The overall car rating: the areas in their proportions, plus points from named packages. */
export function carRating(design: CarDesign, levels: CarLevels, extraPoints = 0, efficiency: (area: CarArea) => number = () => 1): number {
  const total = CAR_AREAS.reduce((sum, area) => sum + AREA_WEIGHT[area] * areaStrength(design, levels, area, efficiency(area)), 0);
  return clamp(total + extraPoints, LOWEST_DESIGN, 99);
}

export function packagePoints(lapGain: number): number {
  return lapGain * PACKAGE_POINTS_PER_SECOND;
}

/**
 * Whether the car leans towards top speed (positive) or downforce (negative), from -1 to 1. It levels off, so a
 * one-sided car is a specialist rather than unbeatable at its favourite circuits.
 */
export function powerLean(design: CarDesign, levels: CarLevels): number {
  return Math.tanh((areaStrength(design, levels, 'engine') - areaStrength(design, levels, 'aero')) / 14) * 0.8;
}

/** The price of the next level, or null when the area is at its maximum. */
export function nextLevelCost(levels: CarLevels, key: keyof CarLevels): number | null {
  return LEVEL_COSTS[key][levels[key]] ?? null;
}

/** The car a team starts the next season with. `packages` is the rating points of packages per area. */
export function winterCar(design: CarDesign, levels: CarLevels, packages: Partial<Record<CarArea, number>> = {}): { design: CarDesign; levels: CarLevels } {
  const next = noLevels();
  const car: CarDesign = { ...design, lost: 0 };
  next.reliability = Math.floor(levels.reliability / 2);
  for (const area of CAR_AREAS) {
    next[area] = Math.floor(levels[area] / 2);
    const points = (levels[area] - next[area]) * LEVEL_POINTS[area] + (packages[area] ?? 0);
    const developed = design[area] + points / AREA_WEIGHT[area] * CARRY_OVER;
    car[area] = clampDesign(developed - (developed - AGEING_LEVEL) * AGEING);
  }
  return { design: car, levels: next };
}

/** Applies a major rule change. `share` (0 to 1) is how much of the area's advantage and upgrade levels no longer works. */
export function applyRuleChange(design: CarDesign, levels: CarLevels, area: CarArea, share: number): { design: CarDesign; levels: CarLevels } {
  const points = RULE_CHANGE_BASE_POINTS + Math.max(0, design[area] - RULE_CHANGE_LEVEL) * clamp(share, 0, 1) * RULE_CHANGE_POINTS_PER_POINT;
  const lost = Math.min(points / AREA_WEIGHT[area], design[area] - LOWEST_DESIGN);
  return {
    design: { ...design, [area]: design[area] - lost, lost },
    levels: { ...levels, [area]: Math.floor(levels[area] * (1 - clamp(share, 0, 1))) },
  };
}

/** The design after the rebuild for the current major rule change. `success` (0 to 1) is how good the new idea is. */
export function rebuiltDesign(design: CarDesign, area: CarArea, success: number): CarDesign {
  const recovery = REBUILD_RECOVERY.worst + (REBUILD_RECOVERY.best - REBUILD_RECOVERY.worst) * clamp(success, 0, 1);
  return { ...design, [area]: clampDesign(design[area] + design.lost * recovery), lost: 0 };
}

/** Whether this supplier builds its engines for another team first. */
export const buysItsEngine = (teamName: string, supplier: string | undefined): boolean => !!supplier && WORKS_ENGINE_TEAM[supplier] !== teamName;

/** Points of engine design for each point that the engine of a new supplier is stronger. */
const NEW_ENGINE_POINTS = 0.75;
export function withNewEngine(design: CarDesign, before: string, after: string): CarDesign {
  return { ...design, engine: clampDesign(design.engine + (ENGINE_POWER[after] - ENGINE_POWER[before]) * NEW_ENGINE_POINTS) };
}

/** What the rebuild costs a team. An engine rebuild is cheaper for teams that buy their engine. */
export function rebuildCost(teamName: string, area: CarArea, supplier: string | undefined = TEAM_ENGINE_SUPPLIER[teamName]): number {
  const customer = area === 'engine' && buysItsEngine(teamName, supplier);
  return Math.round(REBUILD_COST * (customer ? CUSTOMER_REBUILD_SHARE : 1));
}

/**
 * Who a rule change hits: for the engine rules every team with the same supplier shares one fate, otherwise each
 * team has its own. Use it to seed the share that is lost.
 */
export function ruleChangeGroup(teamName: string, area: CarArea, supplier = TEAM_ENGINE_SUPPLIER[teamName]): string {
  return area === 'engine' ? supplier || teamName : teamName;
}

/** Share of the area a team loses, from a random value in [0, 1). */
export function ruleChangeShare(random: number): number {
  return 0.15 + clamp(random, 0, 1) * 0.8;
}

/** Years until the next major rule change after one: two, three or four. */
export function yearsToNextMajorChange(random: number): number {
  return 2 + Math.min(2, Math.floor(clamp(random, 0, 1) * 3));
}

// ---------------------------------------------------------------------------------------------------------------
// Rival teams

/** One step of a rival's season plan. 'rebuild' answers a major rule change, 'package' is a named R&D package. */
export type DevelopmentStep = keyof CarLevels | 'package' | 'rebuild';
export const RIVAL_PACKAGE = { cost: 5_000_000, points: 1.2 };

/** Development money a rival gets for a season from its last championship position (1 to 11). */
export function rivalDevelopmentIncome(position: number): number {
  return Math.round((40_000_000 - (clamp(position, 1, 11) - 1) * 1_200_000) / 100_000) * 100_000;
}

/**
 * Plans a rival's season: it keeps buying the best value for money, weighed by what the team believes in, until
 * its budget or the cost cap runs out. A rebuild comes first unless the team chooses to delay it.
 */
export function planDevelopment(i: {
  levels: CarLevels;
  budget: number;
  /** How keen the team is on each area; 1 is neutral. */
  appetite: Record<keyof CarLevels, number>;
  rebuildCost?: number;
  delayRebuild?: boolean;
}): { steps: DevelopmentStep[]; cost: number } {
  const available = Math.min(COST_CAP, Math.max(0, i.budget));
  const levels = { ...i.levels };
  const steps: DevelopmentStep[] = [];
  let cost = 0;
  const rebuild = i.rebuildCost !== undefined && i.rebuildCost <= available;
  if (rebuild) cost += i.rebuildCost ?? 0;
  let packages = 0;
  for (;;) {
    let best: { step: DevelopmentStep; price: number; value: number } | null = null;
    for (const key of [...CAR_AREAS, 'reliability'] as (keyof CarLevels)[]) {
      const price = nextLevelCost(levels, key);
      if (price === null || cost + price > available) continue;
      const points = key === 'reliability' ? 0.35 : LEVEL_POINTS[key];
      const value = points / price * i.appetite[key];
      if (!best || value > best.value) best = { step: key, price, value };
    }
    if (packages < 2 && cost + RIVAL_PACKAGE.cost <= available) {
      const value = RIVAL_PACKAGE.points / RIVAL_PACKAGE.cost * 0.8;
      if (!best || value > best.value) best = { step: 'package', price: RIVAL_PACKAGE.cost, value };
    }
    if (!best) break;
    steps.push(best.step);
    cost += best.price;
    if (best.step === 'package') packages++;
    else if (best.step !== 'rebuild') levels[best.step]++;
  }
  if (rebuild) steps.splice(i.delayRebuild ? Math.ceil(steps.length / 2) : 0, 0, 'rebuild');
  return { steps, cost };
}

/** How many steps of a plan are on the car after a number of completed races: a few at the start, the last at 80%. */
export function stepsDelivered(planned: number, completedRaces: number, seasonRaces: number): number {
  const progress = clamp(completedRaces / Math.max(1, seasonRaces * 0.8), 0, 1);
  return Math.round(planned * (0.15 + progress * 0.85));
}

// ---------------------------------------------------------------------------------------------------------------
// Team money

/** Owners let the team keep this much cash; above it they take most of what is left after a season. */
export const OWNER_CASH_LIMIT = 60_000_000;
const OWNER_PROFIT_SHARE = 0.7;

export function ownersProfitShare(cash: number): number {
  return Math.round(Math.max(0, cash - OWNER_CASH_LIMIT) * OWNER_PROFIT_SHARE / 100_000) * 100_000;
}
