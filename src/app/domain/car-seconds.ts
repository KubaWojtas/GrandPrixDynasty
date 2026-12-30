import { CAR_POINT_SECONDS } from './lap-pace';

/** Seconds a lap for a number of car rating points, in hundredths. The player reads cars in seconds only. */
export function carSeconds(points: number): number {
  return Math.round(points * CAR_POINT_SECONDS * 100) / 100 + 0;
}

/** "−0.12 s" is faster and "+0.12 s" is slower. */
export function signedSeconds(seconds: number): string {
  const size = Math.abs(seconds).toFixed(2);
  return `${size === '0.00' ? '' : seconds < 0 ? '−' : '+'}${size} s`;
}
