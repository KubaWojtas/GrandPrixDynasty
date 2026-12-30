import type { WingLevel } from './circuit-profiles';

/** Wind on one day of the weekend: 0 calm, 1 breezy, 2 strong. */
export type WindKind = 0 | 1 | 2;
export const WIND_NAMES = ['Calm', 'Breezy', 'Strong wind'] as const;

/** Seconds a lap for an average driver with a medium wing. */
const TIME_LOST = [0, 0.04, 0.15];
/** Extra chance of a mistake for that same driver. */
const EXTRA_MISTAKES = [0, 0.2, 0.7];
/** Less downforce leaves a car nervous in a gust. */
const WING_FEEL: Record<WingLevel, number> = { low: 1.7, medium: 1, high: 0.8 };

/** How much of the wind a driver feels: 1 at a consistency of 80, less for a steadier one. */
const unsteadiness = (consistency: number) => Math.max(0.35, Math.min(1.8, 1 + (80 - consistency) * 0.035));

/** The wind for a roll from 0 to 1: calm on most days, strong on about one in six. */
export function rollWind(roll: number): WindKind { return roll < 0.45 ? 0 : roll < 0.83 ? 1 : 2; }

/** What a forecast says about a day that is still `daysAhead` away: sometimes one step off. */
export function forecastWind(real: WindKind, roll: number, daysAhead: number): WindKind {
  if (roll >= daysAhead * 0.12) return real;
  return real === 1 ? (roll < daysAhead * 0.06 ? 0 : 2) : 1;
}

/** Seconds a lap the wind costs this driver with this wing. */
export function windLoss(wind: WindKind, consistency: number, wing: WingLevel): number {
  return TIME_LOST[wind] * unsteadiness(consistency) * WING_FEEL[wing];
}

/** How many times more likely a mistake is in this wind. Calm air gives exactly 1. */
export function windMistakes(wind: WindKind, consistency: number, wing: WingLevel): number {
  return 1 + EXTRA_MISTAKES[wind] * unsteadiness(consistency) * WING_FEEL[wing];
}
