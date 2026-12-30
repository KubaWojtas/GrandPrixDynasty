import { noWork, type CarWork } from './car-parts';
import { ENGINE_POWER, TEAM_DOWNFORCE_BIAS, TEAM_ENGINE_SUPPLIER } from './circuit-profiles';

/**
 * How cars are built, aged and upset by new rules. Every team, the player's included, follows these rules.
 *
 * A car has three performance areas. Each area has a design value on the car-rating scale, and the parts of this
 * season on top of it (see car-parts.ts). Over the winter part of that work flows into the new car and every design
 * loses some ground, so a team has to keep developing to stay where it is. Every few years a major rule change
 * throws away part of one area. Work on next year's car (see next-car.ts) prepares a team for it.
 */
export type CarArea = 'engine' | 'aero' | 'chassis';
/** `lost` is what the current major rule change took from the affected area.
 * `reliability` is what the reliability work of earlier seasons is still worth, in points. */
export type CarDesign = { engine: number; aero: number; chassis: number; lost: number; reliability?: number };

export const CAR_AREAS: readonly CarArea[] = ['engine', 'aero', 'chassis'];

/** How much each area counts towards the car rating. */
export const AREA_WEIGHT: Record<CarArea, number> = { engine: 0.3, aero: 0.42, chassis: 0.28 };
/** The most any team may spend on developing its car in one season. */
export const COST_CAP = 40_000_000;

/** Share of a season's parts that carries over into the next car. */
const CARRY_OVER = 0.4;
const RELIABILITY_CARRY_OVER = 0.5;
/** Every winter a design falls this far back towards AGEING_LEVEL: last year's ideas are copied or outdated. */
const AGEING = 0.13;
const AGEING_LEVEL = 73;
/** Everybody builds a new car, so standing still costs this many points of design on top. */
const WINTER_LOSS = 2;
const LOWEST_DESIGN = 60;
const HIGHEST_DESIGN = 104;

/**
 * A major change costs every car some rating points, plus more the better its area was: up to 0.55 points for every
 * point above this level.
 */
const RULE_CHANGE_LEVEL = 64;
const RULE_CHANGE_BASE_POINTS = 1;
const RULE_CHANGE_POINTS_PER_POINT = 0.55;
const WORKS_ENGINE_TEAM: Record<string, string> = {
  Mercedes: 'Mercedes', Ferrari: 'Ferrari', 'Red Bull Ford': 'Red Bull Racing', Honda: 'Aston Martin', Audi: 'Audi',
};

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const clampDesign = (value: number) => clamp(value, LOWEST_DESIGN, HIGHEST_DESIGN);

/** A team's listed rating is what it reaches during a season, so the car starts the first one a little lower. */
const SEASON_START_OFFSET = 3;

/** Splits a team's overall rating into areas, following its engine supplier and chassis philosophy. */
export function startingDesign(teamName: string, rating: number, offset = SEASON_START_OFFSET, supplier = TEAM_ENGINE_SUPPLIER[teamName] ?? ''): CarDesign {
  const power = ENGINE_POWER[supplier];
  const engine = power === undefined ? 0 : clamp((power - 89) / 4, -1, 1) * 6;
  const aero = (TEAM_DOWNFORCE_BIAS[teamName] ?? 0) * 6;
  const average = engine * AREA_WEIGHT.engine + aero * AREA_WEIGHT.aero + offset;
  return { engine: rating + engine - average, aero: rating + aero - average, chassis: rating - average, lost: 0 };
}

/** One area's strength with this season's parts. `efficiency` below 1 is a small rule change not yet adapted to. */
export function areaStrength(design: CarDesign, work: CarWork, area: CarArea, efficiency = 1): number {
  return design[area] + work[area] / AREA_WEIGHT[area] * efficiency;
}

/** The overall car rating: the areas in their proportions. */
export function carRating(design: CarDesign, work: CarWork = noWork(), efficiency: (area: CarArea) => number = () => 1): number {
  return clamp(CAR_AREAS.reduce((sum, area) => sum + AREA_WEIGHT[area] * areaStrength(design, work, area, efficiency(area)), 0), LOWEST_DESIGN, 99);
}

/**
 * Whether the car leans towards top speed (positive) or downforce (negative), from -1 to 1. It levels off, so a
 * one-sided car is a specialist rather than unbeatable at its favourite circuits. It follows the design at the start
 * of the season: new parts have their own effect on each circuit.
 */
export function powerLean(design: CarDesign): number {
  return Math.tanh((design.engine - design.aero) / 14) * 0.8;
}

/** The design a team starts the next season with: part of this season's parts, and the work done on `next` year's car. */
export function winterDesign(design: CarDesign, work: CarWork, next: CarWork = noWork()): CarDesign {
  const car: CarDesign = { ...design, lost: 0, reliability: Math.round(((design.reliability ?? 0) + work.reliability) * RELIABILITY_CARRY_OVER * 10) / 10 };
  for (const area of CAR_AREAS) {
    const developed = design[area] + work[area] / AREA_WEIGHT[area] * CARRY_OVER + next[area] / AREA_WEIGHT[area];
    car[area] = clampDesign(developed - (developed - AGEING_LEVEL) * AGEING - WINTER_LOSS);
  }
  return car;
}

/** Puts work into the design without any loss, for a car whose old upgrades are not parts. */
export function withWork(design: CarDesign, work: CarWork): CarDesign {
  const car: CarDesign = { ...design, reliability: Math.round(((design.reliability ?? 0) + work.reliability) * 10) / 10 };
  for (const area of CAR_AREAS) car[area] = clampDesign(design[area] + work[area] / AREA_WEIGHT[area]);
  return car;
}

/** Car rating points a big rule change takes from one area. `share` (0 to 1) is how much of its advantage no longer works. */
export function ruleChangeLoss(design: CarDesign, area: CarArea, share: number): number {
  const points = RULE_CHANGE_BASE_POINTS + Math.max(0, design[area] - RULE_CHANGE_LEVEL) * clamp(share, 0, 1) * RULE_CHANGE_POINTS_PER_POINT;
  return Math.min(points, (design[area] - LOWEST_DESIGN) * AREA_WEIGHT[area]);
}

/** Applies a big rule change to one area. */
export function applyRuleChange(design: CarDesign, area: CarArea, share: number): CarDesign {
  const lost = ruleChangeLoss(design, area, share) / AREA_WEIGHT[area];
  return { ...design, [area]: design[area] - lost, lost };
}

/** Saves from before next year's car could have a rebuild waiting. That costs nothing now and wins back half. */
export function halfRebuilt(design: CarDesign, area: CarArea): CarDesign {
  return { ...design, [area]: clampDesign(design[area] + design.lost / 2), lost: 0 };
}

/** Whether this supplier builds its engines for another team first. */
export const buysItsEngine = (teamName: string, supplier: string | undefined): boolean => !!supplier && WORKS_ENGINE_TEAM[supplier] !== teamName;

/** Points of engine design for each point that the engine of a new supplier is stronger. */
const NEW_ENGINE_POINTS = 0.75;
export function withNewEngine(design: CarDesign, before: string, after: string): CarDesign {
  return { ...design, engine: clampDesign(design.engine + (ENGINE_POWER[after] - ENGINE_POWER[before]) * NEW_ENGINE_POINTS) };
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

// ---------------------------------------------------------------------------------------------------------------
// Rival teams

/** Development money a rival gets for a season from its last championship position (1 to 11). */
export function rivalDevelopmentIncome(position: number): number {
  return Math.round((40_000_000 - (clamp(position, 1, 11) - 1) * 1_200_000) / 100_000) * 100_000;
}

/** How many steps of a plan are on the car after a number of completed races: a few at the start, the last at 80%. A higher `pace` is slower. */
export function stepsDelivered(planned: number, completedRaces: number, seasonRaces: number, pace = 1): number {
  const progress = clamp(completedRaces / Math.max(1, seasonRaces * 0.8 * pace), 0, 1);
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
