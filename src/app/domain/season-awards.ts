type WinnerRace = { winner: string; results?: { name: string; team: string }[]; fantasyResults?: { name: string; team: string }[] };

/** The driver or drivers with the most wins across the whole grid, or null before anyone has won. */
export function mostRaceWins(races: WinnerRace[]): { names: string[]; teams: string[]; wins: number } | null {
  const tally = new Map<string, { wins: number; team: string }>();
  for (const race of races) {
    if (!race.winner) continue;
    const team = [...(race.fantasyResults ?? []), ...(race.results ?? [])].find(result => result.name === race.winner)?.team ?? '';
    const row = tally.get(race.winner);
    tally.set(race.winner, { wins: (row?.wins ?? 0) + 1, team: team || row?.team || '' });
  }
  if (!tally.size) return null;
  const wins = Math.max(...[...tally.values()].map(row => row.wins));
  const leaders = [...tally].filter(([, row]) => row.wins === wins).sort(([a], [b]) => a.localeCompare(b));
  return { names: leaders.map(([name]) => name), teams: [...new Set(leaders.map(([, row]) => row.team).filter(Boolean))], wins };
}
