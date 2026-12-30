import type { CarDamage, DamageSeverity } from './car-damage';
import { PART_NAMES } from './car-damage';
import type { Result } from '../app.models';

/** Which rounds have a sprint, the points, and what a sprint weekend remembers until Sunday. Pure functions. */
const SPRINTS_2026 = ['Chinese', 'Miami', 'Canadian', 'British', 'Dutch', 'Singapore'];
/** Ten rounds from 2027. Later seasons keep this list. */
const SPRINTS_FROM_2027 = ['Bahrain', 'Australian', 'Japanese', 'Canadian', 'Monaco', 'British', 'Italian', 'São Paulo', 'Qatar', 'Abu Dhabi'];
export const SPRINT_KM = 100;
export const SPRINT_POINTS: readonly number[] = [8, 7, 6, 5, 4, 3, 2, 1];
/** Seconds a lap the medium tyre is slower than the soft one in SQ1 and SQ2. */
export const SPRINT_MEDIUM_SECONDS = 0.5;

export function isSprintRace(name: string, year: number): boolean {
  return (year < 2027 ? SPRINTS_2026 : SPRINTS_FROM_2027).includes(name);
}
export function sprintPointsFor(position: number): number {
  return SPRINT_POINTS[position - 1] ?? 0;
}

/** A result with only the points of the Grand Prix, for screens that show one race. */
export const grandPrixPoints = (result: Result): Result => result.sprintPoints ? { ...result, points: result.points - result.sprintPoints } : result;

export type SprintTyre = 'Soft' | 'Medium' | 'Hard';
export const SPRINT_TYRES: readonly SprintTyre[] = ['Soft', 'Medium', 'Hard'];
export type SprintApproach = 'attack' | 'care';
export type SprintPlan = { tyre?: SprintTyre; approach?: SprintApproach };
export type SprintRepair = { name: string; text: string; cost: number };
/** The sprint of one weekend. `results` is empty until it has been raced. */
export type SprintState = { year: number; round: number; laps: number; weather: string; plans: Record<string, SprintPlan>; results: Result[]; repairs: SprintRepair[] };

export const emptySprint = (year = 0, round = 0): SprintState => ({ year, round, laps: 0, weather: '', plans: {}, results: [], repairs: [] });

const REPAIR_COST: Record<DamageSeverity, number> = { light: 40_000, medium: 80_000, heavy: 160_000 };
export const REBUILD_COST = 250_000;

/** What the mechanics have to fix before qualifying, or null when the car is whole. */
export function sprintRepair(name: string, damage: readonly CarDamage[] | undefined, crashed: boolean): SprintRepair | null {
  if (crashed) return { name, text: 'Rebuilt after the crash', cost: REBUILD_COST };
  if (!damage?.length) return null;
  const parts = damage.map(item => PART_NAMES[item.part]), text = parts.join(' and ');
  return { name, text: `${text[0].toUpperCase()}${text.slice(1)} damaged`, cost: damage.reduce((sum, item) => sum + REPAIR_COST[item.severity], 0) };
}

const num = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : 0);
const text = (value: unknown, length = 80) => (typeof value === 'string' ? value.slice(0, length) : '');

export function restoreSprint(raw: any): SprintState {
  const state = emptySprint(num(raw?.year), num(raw?.round));
  state.laps = num(raw?.laps);
  state.weather = text(raw?.weather);
  for (const [name, plan] of Object.entries<any>(raw?.plans && typeof raw.plans === 'object' ? raw.plans : {}).slice(0, 4)) {
    state.plans[name.slice(0, 80)] = {
      ...(SPRINT_TYRES.includes(plan?.tyre) ? { tyre: plan.tyre as SprintTyre } : {}),
      ...(['attack', 'care'].includes(plan?.approach) ? { approach: plan.approach as SprintApproach } : {}),
    };
  }
  state.results = (Array.isArray(raw?.results) ? raw.results : []).slice(0, 30).filter((row: any) => row && typeof row.name === 'string')
    .map((row: any): Result => ({ name: text(row.name), team: text(row.team), position: num(row.position), points: num(row.points), status: text(row.status), gap: text(row.gap), fantasy: row.fantasy === true }));
  state.repairs = (Array.isArray(raw?.repairs) ? raw.repairs : []).slice(0, 4).filter((row: any) => row && typeof row.name === 'string')
    .map((row: any): SprintRepair => ({ name: text(row.name), text: text(row.text, 160), cost: num(row.cost) }));
  return state;
}
