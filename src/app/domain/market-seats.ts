/**
 * Keeps the driver market in step with the grid. Transfers, retirements and emergency cover each change both, and an entry
 * that was left behind made a driver look free while still racing, so one driver could end up in two cars.
 */
export type MarketEntry = { name: string; currentTeam: string; racesRemaining: number };

export const FREE_AGENT = 'Free Agent';

/**
 * Returns the market with one entry per driver, each naming the team the driver really races for.
 * `seats` maps every driver with a race seat to the team; `standingAside` holds drivers who are out injured and get their seat back.
 */
export function marketMatchingSeats<T extends MarketEntry>(market: readonly T[], seats: ReadonlyMap<string, string>, standingAside: ReadonlySet<string>): T[] {
  const kept = new Map<string, T>();
  for (const entry of market) {
    const earlier = kept.get(entry.name);
    if (!earlier || (earlier.currentTeam !== seats.get(entry.name) && entry.currentTeam === seats.get(entry.name))) kept.set(entry.name, entry);
  }
  for (const entry of kept.values()) {
    const team = seats.get(entry.name);
    if (team) entry.currentTeam = team;
    else if (entry.currentTeam !== FREE_AGENT && entry.currentTeam !== 'Retired' && !standingAside.has(entry.name)) {
      entry.currentTeam = FREE_AGENT;
      entry.racesRemaining = 0;
    }
  }
  return [...kept.values()];
}
