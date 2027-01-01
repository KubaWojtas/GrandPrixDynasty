/** One thing that changed the fan base this season. `count` is how often the same thing happened. */
export type FanMove = { title: string; detail: string; change: number; count?: number };
/** What the fans last knew of a driver. `left`: they already reacted to his departure, with this part of the loss. `ownChoice`: leaving was not your decision. */
export type FanDriver = { share: number; end?: number; extended?: number; left?: number; ownChoice?: boolean };
export type FanState = { team: string; year: number; /** The score when this season's list began. */ start: number; moves: FanMove[]; drivers: Record<string, FanDriver> };
export const noFanState = (): FanState => ({ team: '', year: 0, start: USUAL_FANS, moves: [], drivers: {} });

/** The part of a driver's own fans who go when he does, and how much of that when leaving was not your decision. */
export const LEAVING_FANS = 0.4, OWN_CHOICE = 0.5;
/** What every sponsor's satisfaction loses when you let the favourite go. */
export const SPONSOR_WORRY = 5;
export const USUAL_FANS = 50;
export const DRY_RACES = 3, DRY_LOSS = 3;
const MOVES_KEPT = 40;

const clamp = (value: number): number => Math.max(0, Math.min(100, Math.round(value)));

/** What a gain is worth at this score: the more fans you have, the harder it is to find new ones. At least 1 until the top. */
export const gainAt = (score: number, gain: number): number => gain <= 0 || score >= 100 ? 0 : Math.min(100 - score, Math.max(1, Math.round(gain * Math.min(1, (100 - score) / 50))));

/** The fans after a race: for a win, or else a podium. Less when the car should finish there anyway. */
export const resultGain = (best: number, expectedBest: number): number => best === 1 ? (expectedBest <= 1 ? 2 : 4) : best >= 2 && best <= 3 ? (expectedBest <= 3 ? 1 : 3) : 0;
/** A famous driver brings fans along. */
export const arrivalGain = (rating: number): number => Math.max(0, Math.min(5, Math.round((rating - 80) / 2)));
/** What leaves with a driver. */
export const departureLoss = (score: number, share: number, part = 1): number => Math.round(score * share / 100 * LEAVING_FANS * part);

export type DriverPull = { name: string; rating: number; /** His finishes for you this season. */ places: readonly number[]; renewals: number; left?: number };
/** Whom the fans come for, in whole percents that add up to 100. */
export function fanShares(drivers: readonly DriverPull[], teamReputation: number): { drivers: Record<string, number>; team: number } {
  const pull = (driver: DriverPull) => {
    const results = driver.places.reduce((sum, place) => sum + (place === 1 ? 4 : place <= 3 ? 2.5 : place <= 10 ? 0.5 : 0), 0);
    return (Math.max(3, driver.rating - 60) + Math.min(20, results) + Math.min(9, driver.renewals * 3)) * (1 - LEAVING_FANS * (driver.left ?? 0));
  };
  const pulls = drivers.map(pull), total = pulls.reduce((sum, value) => sum + value, 0) + 15 + teamReputation * 0.15;
  const shares = Object.fromEntries(drivers.map((driver, index) => [driver.name, Math.round(pulls[index] / total * 100)]));
  return { drivers: shares, team: 100 - Object.values(shares).reduce((sum, share) => sum + share, 0) };
}

/** Adds a move to the list, the newest first. The same thing again is one line. */
export function withMove(moves: readonly FanMove[], move: FanMove): FanMove[] {
  const same = moves.find(item => item.title === move.title && item.detail === move.detail && item.change * move.change > 0);
  return [same ? { ...same, change: same.change + move.change, count: (same.count ?? 1) + 1 } : move, ...moves.filter(item => item !== same)].slice(0, MOVES_KEPT);
}

/** What more or fewer fans than the usual 50 do to a new sponsor offer. */
export const fanSponsorFactor = (score: number): number => 1 + (score - USUAL_FANS) / 500;

/** From the save. Anything that does not look right is left out. */
export function restoreFanState(raw: unknown): FanState {
  const data = raw as Partial<FanState> | null | undefined;
  if (!data || typeof data !== 'object' || typeof data.team !== 'string' || !Number.isInteger(data.year)) return noFanState();
  const moves = (Array.isArray(data.moves) ? data.moves : []).filter(move => move && typeof move.title === 'string' && typeof move.detail === 'string' && Number.isFinite(move.change)).slice(0, MOVES_KEPT);
  const drivers = Object.entries(data.drivers && typeof data.drivers === 'object' ? data.drivers : {}).filter(([, driver]) => driver && Number.isFinite(driver.share));
  return { team: data.team, year: data.year!, start: Number.isFinite(data.start) ? clamp(data.start!) : USUAL_FANS, moves, drivers: Object.fromEntries(drivers) };
}
