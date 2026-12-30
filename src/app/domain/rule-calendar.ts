import type { UpgradeKey } from '../app.models';
import type { CarArea } from './car-design';

/**
 * The technical rules of every season. Up to 2030 they follow the plans of the FIA, which are not final for 2030.
 * After that the game makes up a big change every four or five years, small changes in between and a quiet last year.
 */
export type RuleYear = {
  title: string; description: string; category: UpgradeKey;
  /** What an area keeps of its new parts until the team adapts. 1 means nothing changes. */
  efficiency: number;
  adaptationCost: number;
  /** Only for a big change: the areas in which every car loses part of what it had. */
  areas?: CarArea[];
};
type Rule = { category: UpgradeKey; efficiency: number; major?: boolean; areas?: CarArea[] };

export const FIRST_BIG_CHANGE = 2030;
const V8 = '2.1-litre turbo V8';
const QUIET: RuleYear = { title: 'Nothing changes', description: 'The last year of these cars. Most teams will already look at next year.', category: 'aero', efficiency: 1, adaptationCost: 0 };

const REAL_RULES: Record<number, RuleYear> = {
  2026: { title: 'A new kind of car', description: 'The first year of these cars. About half of the power is electric.', category: 'engine', efficiency: 1, adaptationCost: 0 },
  2027: { title: 'Less electric power', description: '58% engine, 42% electric. A small engine change.', category: 'engine', efficiency: 0.85, adaptationCost: 2_200_000 },
  2028: { title: 'A little less again', description: '60% engine, 40% electric. A small engine change.', category: 'engine', efficiency: 0.85, adaptationCost: 2_200_000 },
  2029: { ...QUIET, description: 'The last year of these cars. Most teams will already look at 2030.' },
  [FIRST_BIG_CHANGE]: { title: V8, description: 'Much less electric power and lighter cars.', category: 'engine', efficiency: 1, adaptationCost: 0, areas: ['engine', 'aero', 'chassis'] },
};

const BIG_CHANGES: RuleYear[] = [
  { title: 'Smaller cars', description: 'Shorter and narrower cars with a new floor.', category: 'aero', efficiency: 1, adaptationCost: 0, areas: ['aero', 'chassis'] },
  { title: 'New hybrid engines', description: 'A new engine with a new battery, and a chassis built around it.', category: 'engine', efficiency: 1, adaptationCost: 0, areas: ['engine', 'chassis'] },
  { title: 'New engines and wings', description: 'A new engine formula, and wings that move in every corner.', category: 'engine', efficiency: 1, adaptationCost: 0, areas: ['engine', 'aero'] },
];

const SMALL_CHANGES: RuleYear[] = [
  { title: 'Smaller floor edges', description: 'Tighter limits for the floor. New aero parts bring less until you adapt.', category: 'aero', efficiency: 0.82, adaptationCost: 2_400_000 },
  { title: 'A new minimum weight', description: 'New weight and load rules. New chassis parts bring less until you adapt.', category: 'chassis', efficiency: 0.84, adaptationCost: 2_100_000 },
  { title: 'Engines must last longer', description: 'Stricter limits for engine parts. New reliability work brings less until you adapt.', category: 'reliability', efficiency: 0.85, adaptationCost: 2_600_000 },
  { title: 'Cleaner air behind the car', description: 'New limits for wings and wake. New aero parts bring less until you adapt.', category: 'aero', efficiency: 0.86, adaptationCost: 2_200_000 },
  { title: 'Simpler suspension', description: 'New suspension limits. New chassis parts bring less until you adapt.', category: 'chassis', efficiency: 0.80, adaptationCost: 2_500_000 },
];

/** The rules of a year. `random` gives a value in [0, 1) that belongs to a year, always the same one. */
export function rulesOf(year: number, random: (year: number) => number, previousTitle = ''): RuleYear {
  if (REAL_RULES[year]) return REAL_RULES[year];
  let change = FIRST_BIG_CHANGE, kind = -1;
  while (change < year) {
    const value = random(change);
    kind = kind < 0 ? Math.floor(value * BIG_CHANGES.length) : (kind + 1 + Math.floor(value * (BIG_CHANGES.length - 1))) % BIG_CHANGES.length;
    change += random(change + 0.5) < 0.5 ? 4 : 5;
  }
  if (change === year) return BIG_CHANGES[kind];
  if (change === year + 1) return QUIET;
  const at = Math.floor(random(year) * SMALL_CHANGES.length);
  return SMALL_CHANGES[at].title === previousTitle ? SMALL_CHANGES[(at + 1) % SMALL_CHANGES.length] : SMALL_CHANGES[at];
}

/** The areas a big change hits. Older saves know one area only. A small change hits none this way. */
export const ruleAreas = (rule: Rule): CarArea[] => rule.major ? rule.areas ?? [rule.category as CarArea] : [];
/** A year in which nobody has to change anything. */
export const isQuiet = (rule: Rule): boolean => !rule.major && rule.efficiency >= 1;
/** "Engine, aero and chassis". */
export function areaNames(areas: string[]): string {
  const text = areas.length > 1 ? `${areas.slice(0, -1).join(', ')} and ${areas[areas.length - 1]}` : areas[0] ?? '';
  return text.charAt(0).toUpperCase() + text.slice(1);
}
export const bigChangeName = (title: string): string => title === V8 ? 'V8 engines' : title;
