import type { RaceLapSnapshot } from '../app.models';

const cache = new WeakMap<RaceLapSnapshot, RaceLapSnapshot>();

/**
 * What the live race shows before lights out: the cars in grid order on fresh tyres, with no events. The simulator's
 * first snapshot already holds the result of lap 1, so showing that one would give the start away.
 * Cached per snapshot, so the template sees a stable object between checks.
 */
export function startingGridSnapshot(firstLap: RaceLapSnapshot): RaceLapSnapshot {
  const cached = cache.get(firstLap);
  if (cached) return cached;
  const entries = [...firstLap.entries]
    .sort((a, b) => (a.startingGridPosition ?? a.position) - (b.startingGridPosition ?? b.position))
    .map((entry, index) => ({ ...entry, position: index + 1, gap: index === 0 ? 'LEADER' : `P${index + 1}`, status: 'Running', tyreAge: 0, tyreConditionPercent: 100, pitStops: 0, damage: undefined, elapsedSeconds: undefined, lapSeconds: undefined, lapDeltaSeconds: undefined }));
  const grid: RaceLapSnapshot = { ...firstLap, lap: 0, entries, events: [] };
  cache.set(firstLap, grid);
  return grid;
}
