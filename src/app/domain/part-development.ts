import { AVERAGE_SKILL } from './lap-pace';

/**
 * How a new car part is made. Every part goes through analysis, manufacturing and testing, counted in weeks. Each area
 * of the car has its own analysis group, but the test rig takes one part at a time, and so does the factory until it is
 * built up, so parts wait for each other. A part that fails its test goes back to the factory.
 */

/** Weeks of analysis, manufacturing and testing. */
export type PartStages = [number, number, number];
export type PartStage = 'analysis' | 'manufacturing' | 'testing';
/** `progress` is the number of finished weeks over all stages together. */
export type Part = { id: string; progress: number; stages: PartStages };

export const PART_STAGES: PartStage[] = ['analysis', 'manufacturing', 'testing'];
const MANUFACTURING_WEEKS = 3;
const TESTING_WEEKS = 1;
/** A part that failed its test needs this many weeks in the factory again. */
const REPAIR_WEEKS = 2;
/** After this many failed tests the team knows the part well enough to make it work. */
const MAX_FAILED_TESTS = 2;

/** The plan for a part that normally takes this many weeks; `weeksSaved` comes from priorities and better tools, and `time` is how many
 * times the normal time the analysis takes with the engineers there are. */
export function partStages(i: { weeks: number; weeksSaved: number; time?: number; factoryWeeksSaved?: number }): PartStages {
  return [Math.max(1, Math.round((i.weeks - MANUFACTURING_WEEKS - TESTING_WEEKS) * (i.time ?? 1)) - i.weeksSaved), Math.max(1, MANUFACTURING_WEEKS - (i.factoryWeeksSaved ?? 0)), TESTING_WEEKS];
}

/** The same plan a week shorter: a week less analysis, or a week less in the factory when the analysis is nearly over. */
export function aWeekSooner(stages: PartStages, progress = 0): PartStages {
  return stages[0] - progress > 1 ? [stages[0] - 1, stages[1], stages[2]] : [stages[0], Math.max(1, stages[1] - 1), stages[2]];
}

export function partWeeks(stages: PartStages): number { return stages[0] + stages[1] + stages[2]; }

/** The stage a part is in, and how many weeks of that stage are done. */
export function stageOf(part: Part): { stage: PartStage; done: number; weeks: number } {
  let before = 0;
  for (let index = 0; index < PART_STAGES.length; index++) {
    if (part.progress < before + part.stages[index] || index === PART_STAGES.length - 1) return { stage: PART_STAGES[index], done: part.progress - before, weeks: part.stages[index] };
    before += part.stages[index];
  }
  return { stage: 'testing', done: 0, weeks: TESTING_WEEKS };
}

/** The parts somebody works on this week. The factory and the test rig first finish the part they started. */
export function partsAtWork(parts: Part[], factoryPlaces = 1): Set<string> {
  const working = new Set(parts.filter(part => stageOf(part).stage === 'analysis').map(part => part.id));
  for (const [station, places] of [['manufacturing', factoryPlaces], ['testing', 1]] as const) {
    const waiting = parts.filter(part => stageOf(part).stage === station).sort((a, b) => stageOf(b).done - stageOf(a).done);
    for (const part of waiting.slice(0, places)) working.add(part.id);
  }
  return working;
}

/** In how many weeks each part is on the car when every test is passed, including the waiting time. */
export function weeksUntilFitted(parts: Part[], factoryPlaces = 1): Record<string, number> {
  const weeks: Record<string, number> = {};
  let open = parts.map(part => ({ ...part }));
  for (let week = 1; open.length && week < 60; week++) {
    const working = partsAtWork(open, factoryPlaces);
    for (const part of open) if (working.has(part.id)) part.progress++;
    for (const part of open) if (part.progress >= partWeeks(part.stages)) weeks[part.id] = week;
    open = open.filter(part => weeks[part.id] === undefined);
  }
  return weeks;
}

/** A driver who can explain what the car does makes a failed test less likely: 0.5 percentage points per skill point. */
export function feedbackHelp(feedback: number): number {
  return (feedback - AVERAGE_SKILL) * 0.005;
}

/** The chance that a part fails its test. `ownBuilding` is the building for this kind of part. Better tools, a better technical director and extra tests lower it; `risk` is the choice between safe and bold. */
export function testFailureChance(i: { ownBuilding: number; simulator: number; director: number; feedback: number; extraTests: boolean; failedTests: number; risk?: number; factoryHelp?: number }): number {
  if (i.failedTests >= MAX_FAILED_TESTS) return 0;
  const chance = 0.34 - i.ownBuilding * 0.03 - i.simulator * 0.02 - Math.max(0, i.director - 60) * 0.002 - (i.factoryHelp ?? 0) - feedbackHelp(i.feedback);
  return Math.max(0.06, chance) * (i.risk ?? 1) * (i.extraTests ? 0.5 : 1);
}

/** The progress of a part after a failed test: back in the factory for repairs. */
export function progressAfterFailedTest(stages: PartStages): number {
  return stages[0] + Math.max(0, stages[1] - REPAIR_WEEKS);
}

/** Rivals have the same setbacks: this share of their parts comes `RIVAL_DELAY_RACES` races later. */
export const RIVAL_FAILURE_CHANCE = 0.25;
export const RIVAL_DELAY_RACES = 2;

/** Reads a saved part's plan. */
export function restoredPlan(saved: any): { stages: PartStages; duration: number; progress: number; failedTests: number } {
  const old = Math.max(2, Math.min(4, Number(saved.duration) || 2));
  const valid = Array.isArray(saved.stages) && saved.stages.length === 3 && saved.stages[2] > 0
    && saved.stages.every((weeks: any) => Number.isInteger(weeks) && weeks >= 0 && weeks <= 10);
  const stages: PartStages = valid ? [saved.stages[0], saved.stages[1], saved.stages[2]] : [old - 2, 1, 1];
  const duration = partWeeks(stages);
  const whole = (value: unknown) => Math.max(0, Math.floor(Number(value) || 0));
  return { stages, duration, progress: Math.min(duration - 1, whole(saved.progress)), failedTests: Math.min(9, whole(saved.failedTests)) };
}
