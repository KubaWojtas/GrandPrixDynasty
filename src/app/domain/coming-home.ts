/** How the cars come home on the live map: each drives on to the line and then rolls out, in the order they cross it. */

/** Part of a lap the first car rolls on after the line, and how much earlier each next car stops. */
const ROLL = 0.3, SPACE = 0.011, SHORTEST = 0.04;
/** Laps of time the last car gets to roll out. */
const ROLL_TIME = 0.6;

/** Laps from the start of the last lap until every car stands still. `behind` holds each car's distance to the leader on the road, in laps. */
export const homeAfter = (behind: readonly number[]): number => 1 + Math.max(0, ...behind) + ROLL_TIME;

/** Where a car is on its last lap (1 is the line). `order` counts the cars that cross before it. */
export function rollOut(driven: number, order: number): number {
  if (driven <= 1) return driven;
  const roll = Math.max(SHORTEST, ROLL - SPACE * order);
  return 1 + roll * (1 - Math.exp((1 - driven) / roll));
}
