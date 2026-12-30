import type { CarArea } from './car-design';
import type { CarWork } from './car-parts';
import { CAR_POINT_SECONDS } from './lap-pace';

/**
 * How a team divides its engineers and its wind tunnel time between this year's car and next year's car. Every team
 * follows these rules. A team lower in the championship gets more tunnel time.
 */
/** Percent of the engineers and of the tunnel runs that work on this year's car. The rest works on next year's. */
export type WorkSplit = { engineers: number; tunnel: number };

/** With this choice the analysis of a new part takes its normal time. */
export const NORMAL_SPLIT: Readonly<WorkSplit> = { engineers: 60, tunnel: 60 };
/** `now` counts this month and `coming` from the first day of the next one. `order` is the championship order that decides
 * the tunnel time; `work` is what each team has done on next year's car. */
export type WorkPlan = { now: WorkSplit; coming: WorkSplit; runsUsed: number; order: string[]; work: Record<string, number> };
export const newWorkPlan = (): WorkPlan => ({ now: { ...NORMAL_SPLIT }, coming: { ...NORMAL_SPLIT }, runsUsed: 0, order: [], work: {} });
/** The sliders move in steps of ten percent. */
export const sliderStep = (percent: number): number => Math.max(0, Math.min(100, Math.round((Number(percent) || 0) / 10) * 10));

const NORMAL_RUNS = 160;
const CHAMPION_PERCENT = 70;
const PERCENT_PER_PLACE = 5;
const MOST_PERCENT = 115;

/** Seconds a lap for a month in which everybody works on next year's car, before the easy ideas run out. */
const SECONDS_PER_MONTH = 0.13;
/** The more a team has found, the harder the next tenth is; this much is never reached. */
const MOST_SECONDS = 0.4;
/** Work for the area that gets new rules counts this many times. */
const NEW_RULES_BONUS = 1.5;
const QUALITY_RANGE = 1.2;
const AREA_SHARE: Record<CarArea, number> = { engine: 0.3, aero: 0.42, chassis: 0.28 };

/** Tunnel time of a championship place, in percent of the normal time. */
export const tunnelPercent = (place: number): number => Math.min(MOST_PERCENT, CHAMPION_PERCENT + PERCENT_PER_PLACE * (Math.max(1, place) - 1));
/** Tunnel runs a month. */
export const tunnelRuns = (place: number): number => Math.round(NORMAL_RUNS * tunnelPercent(place) / 100);
export const runsThisYear = (split: WorkSplit, place: number): number => Math.round(tunnelRuns(place) * split.tunnel / 100);

/** How many times the normal time an analysis takes. */
export const analysisTime = (engineers: number): number => Math.max(0.7, Math.min(2, NORMAL_SPLIT.engineers / Math.max(1, engineers)));
export const analysisWeeks = (weeks: number, engineers: number): number => Math.max(1, Math.round(weeks * analysisTime(engineers)));

/** How much later than normal a rival's parts are ready: about two of the seven weeks of a part are analysis. */
export const rivalPace = (engineers: number): number => (2.7 * analysisTime(engineers) + 4) / 6.7;

/** What one day adds to next year's car. Engineers and tunnel each count for half; `help` is what good heads of department add. */
export function dayOfNextCarWork(split: WorkSplit, place: number, daysInMonth: number, help = { engineers: 1, tunnel: 1 }): number {
  const engineers = (100 - split.engineers) / 100, tunnel = (100 - split.tunnel) / 100 * tunnelPercent(place) / 100;
  return SECONDS_PER_MONTH * (engineers * help.engineers + tunnel * help.tunnel) / 2 / daysInMonth;
}

/** Seconds a lap that all the work so far is worth. */
export const nextCarSeconds = (work: number): number => MOST_SECONDS * (1 - Math.exp(-Math.max(0, work) / MOST_SECONDS));

/** A new car never does exactly what was promised: from half of it to half as much again. `success` runs from 0 to 1. */
export const newCarQuality = (success: number): number => 1 + (Math.max(0, Math.min(1, success)) - 0.5) * QUALITY_RANGE;

/** The same work in car-rating points per area. `newRules` are the areas with a big rule change next year. */
export function nextCarWork(work: number, newRules: CarArea[] = [], quality = 1): CarWork {
  const points = nextCarSeconds(work) / CAR_POINT_SECONDS * quality;
  const area = (key: CarArea) => points * AREA_SHARE[key] * (newRules.includes(key) ? NEW_RULES_BONUS : 1);
  return { engine: area('engine'), aero: area('aero'), chassis: area('chassis'), reliability: 0 };
}
