import type { Result } from '../app.models';

/** Championship points for positions 1 to 10. */
export const POINTS_BY_POSITION: readonly number[] = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];

export function pointsForPosition(position: number): number {
  return POINTS_BY_POSITION[position - 1] ?? 0;
}

/** The fields of a race entry that decide the classification. */
export type ClassifiableEntry = {
  driver: { name: string };
  teamName: string;
  fantasy: boolean;
  status: string;
  elapsed: number;
  completedLaps: number;
  bestLap: number;
  strategy: string;
  pitStops: number;
  passCount?: number;
  lockups?: number;
  penaltySeconds?: number;
};

/** Time penalties count after the chequered flag, so they can change the order. Mutates `elapsed`. */
export function applyTimePenalties(entries: ClassifiableEntry[]): void {
  for (const entry of entries) {
    if (entry.status !== 'DNF' && (entry.penaltySeconds ?? 0) > 0) entry.elapsed += entry.penaltySeconds ?? 0;
  }
}

/** Finishers by race time; retirements after them, by completed laps and then time. */
export function sortByClassification<T extends ClassifiableEntry>(entries: T[]): T[] {
  return [...entries].sort((a, b) => {
    const aFinished = a.status === 'Finished';
    const bFinished = b.status === 'Finished';
    if (aFinished !== bFinished) return aFinished ? -1 : 1;
    if (!aFinished && !bFinished && a.completedLaps !== b.completedLaps) return b.completedLaps - a.completedLaps;
    return a.elapsed - b.elapsed;
  });
}

function plural(count: number, word: string, pluralWord = `${word}s`): string {
  return `${count} ${count === 1 ? word : pluralWord}`;
}

function strategySummary(entry: ClassifiableEntry): string {
  const parts = [entry.strategy, plural(entry.pitStops, 'stop')];
  if (entry.passCount) parts.push(plural(entry.passCount, 'pass', 'passes'));
  if (entry.lockups) parts.push(plural(entry.lockups, 'lock-up'));
  if (entry.penaltySeconds) parts.push(`+${entry.penaltySeconds}s penalty`);
  return parts.join(' · ');
}

/** Turns race entries into the official classification. */
export function classifyRace(
  entries: ClassifiableEntry[],
  laps: number,
  formatRaceTime: (seconds: number) => string,
): Result[] {
  const sorted = sortByClassification(entries);
  const winnerTime = sorted.find(entry => entry.status === 'Finished')?.elapsed ?? 0;
  const fastestLap = sorted
    .filter(entry => entry.status === 'Finished' && entry.completedLaps === laps)
    .sort((a, b) => a.bestLap - b.bestLap)[0];

  return sorted.map((entry, index): Result => {
    const position = index + 1;
    const retired = entry.status === 'DNF';
    let gap = 'DNF';
    if (entry.status === 'Finished') {
      gap = position === 1 ? formatRaceTime(entry.elapsed) : `+${(entry.elapsed - winnerTime).toFixed(3)}s`;
    }
    return {
      name: entry.driver.name,
      team: entry.teamName,
      position,
      points: retired ? 0 : pointsForPosition(position),
      status: retired ? 'DNF' : 'Finished',
      gap,
      fantasy: entry.fantasy,
      fastestLap: entry === fastestLap && position <= 10,
      strategy: strategySummary(entry),
      pitStops: entry.pitStops,
    };
  });
}

/**
 * Rewrites the gaps of an already ordered classification from the race times that decided it. Decisions during the
 * race can change the order, which would otherwise leave the gaps from before. Cars without a time keep theirs.
 */
export function refreshGaps(ordered: Result[], elapsedOf: (result: Result) => number | undefined, formatRaceTime: (seconds: number) => string): void {
  const finishers = ordered.filter(result => result.status !== 'DNF');
  const winnerTime = finishers[0] && elapsedOf(finishers[0]);
  for (const result of ordered) if (result.status === 'DNF') result.gap = 'DNF';
  if (winnerTime === undefined) return;
  finishers.forEach((result, index) => {
    const elapsed = elapsedOf(result);
    if (elapsed !== undefined) result.gap = index === 0 ? formatRaceTime(elapsed) : `+${Math.max(0, elapsed - winnerTime).toFixed(3)}s`;
  });
}

/** Seconds each driver must still be given: the penalties the stewards announced during the race, without those he served at a stop. */
export function announcedTimePenalties(events: readonly string[]): Map<string, number> {
  const penalties = new Map<string, number>();
  for (const event of new Set(events)) {
    const match = event.match(/^PENALTY: (.+?) receives a (\d+)-second time penalty/);
    const served = event.match(/^PENALTY SERVED: (.+?) serves (\d+) seconds/);
    if (match) penalties.set(match[1], (penalties.get(match[1]) ?? 0) + Number(match[2]));
    if (served) penalties.set(served[1], (penalties.get(served[1]) ?? 0) - Number(served[2]));
  }
  for (const [name, seconds] of penalties) if (seconds <= 0) penalties.delete(name);
  return penalties;
}

/** What each penalty did to the order on the road, worded for the race log and the podium screen. */
export function penaltyOutcomes(onTheRoad: readonly string[], official: readonly Result[], penalties: ReadonlyMap<string, number>): string[] {
  return official.filter(result => result.status !== 'DNF' && penalties.has(result.name)).map(result => {
    const before = onTheRoad.indexOf(result.name) + 1;
    const after = official.indexOf(result) + 1;
    return `STEWARDS: ${penalties.get(result.name)}-second penalty for ${result.name} · ${before === after ? `stays P${after}` : `P${before} → P${after}`}`;
  });
}
