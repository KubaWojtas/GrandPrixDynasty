/** Which close fight the live race shows close up, and where the two cars are drawn. */
type Car = { name: string; position: number; status: string; pitStops: number; elapsedSeconds?: number };
type Lap = { lap: number; entries: readonly Car[] };

/**
 * One lap of a fight. `chaser` was behind when the lap began, `from` seconds back.
 * `to` is his gap at the end of the lap: below zero means he is past, and drives that far ahead.
 */
export type CloseFight = { lap: number; chaser: string; target: string; from: number; to: number; position: number };

/** Seconds: a fight opens when the gap is this small for two laps in a row, and closes above the second value. */
const OPENS = 1, CLOSES = 1.5;
/** The first laps, when everyone is close together. */
const START_LAPS = 2;

/** The fight of one of your cars on the last of these laps: a pass first, then the highest place. `quiet` laps, such as under a Safety Car, do not count. */
export function closeFight(laps: readonly Lap[], own: ReadonlySet<string>, quiet: (lap: number) => boolean): CloseFight | null {
  type Pair = { behind: Car; ahead: Car; gap: number; open: boolean };
  let before = new Map<string, Pair>(), shown: CloseFight[] = [];
  for (const { lap, entries } of laps) {
    const now = new Map<string, Pair>();
    shown = [];
    if (lap > START_LAPS && !quiet(lap)) {
      const order = entries.filter(car => car.status !== 'DNF').sort((a, b) => a.position - b.position);
      order.slice(1).forEach((behind, index) => {
        const ahead = order[index], gap = (behind.elapsedSeconds ?? Infinity) - (ahead.elapsedSeconds ?? 0);
        if ((!own.has(behind.name) && !own.has(ahead.name)) || !Number.isFinite(gap)) return;
        const key = [behind.name, ahead.name].sort().join('|'), was = before.get(key);
        const passed = !!was && was.behind.name === ahead.name;
        const stopped = !!was && was.behind.pitStops + was.ahead.pitStops !== behind.pitStops + ahead.pitStops;
        const open = !!was && !stopped && (was.open ? gap <= CLOSES : was.gap <= OPENS && gap <= OPENS);
        now.set(key, { behind, ahead, gap, open });
        if (was && (open || (passed && was.open && !stopped))) shown.push({ lap, chaser: was.behind.name, target: was.ahead.name, from: was.gap, to: passed ? -gap : gap, position: ahead.position });
      });
    }
    before = now;
  }
  return shown.sort((a, b) => Number(b.to < 0) - Number(a.to < 0) || a.position - b.position)[0] ?? null;
}

export const ROAD = { width: 320, height: 48, front: 280 };
const CAR = 53, ROOM = 190, LANE = 11;
const between = (value: number): number => Math.max(0, Math.min(1, value));

/** Where the car behind drives on the road, and how far both cars have moved to their own side. Side by side, they need a lane each. */
export function closeUpPose(gap: number): { back: number; side: number; scale: number } {
  const seconds = Math.min(CLOSES, Math.abs(gap)), apart = between((0.3 - seconds) / 0.1), alongside = between((0.2 - seconds) / 0.2);
  return { back: ROAD.front - seconds / CLOSES * ROOM - CAR * (1 - alongside), side: LANE * apart, scale: 0.5 - 0.09 * apart };
}
