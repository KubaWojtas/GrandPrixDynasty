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

type StandingRow = { name: string; points: number; fantasy?: boolean };

/**
 * The constructors' award names the actual champion (or the leader while the season runs) and says
 * where your team stands. It never names your team as the winner unless it really leads.
 */
export function constructorsAward(standings: StandingRow[], teamName: string, racesRun: number, seasonRaces: number, seasonComplete: boolean): { icon: string; title: string; winner: string; detail: string } {
  const leader = standings[0];
  const ownIndex = standings.findIndex(row => row.fantasy);
  const own = ownIndex < 0 ? null : standings[ownIndex];
  const leaderName = leader ? (leader.fantasy ? `${teamName} (your team)` : leader.name) : 'Awaiting results';
  const winner = !leader ? leaderName : seasonComplete ? leaderName : `${leaderName} leads`;
  const yours = !own ? '' : own === leader ? `${seasonComplete ? 'Champions' : 'Leading'} with ${own.points} point${own.points === 1 ? '' : 's'}` : `You: P${ownIndex + 1} with ${own.points} point${own.points === 1 ? '' : 's'}`;
  const progress = seasonComplete ? 'final classification' : `after ${racesRun} of ${seasonRaces} rounds`;
  return { icon: '🏆', title: 'Constructors\' championship', winner, detail: [yours, progress].filter(Boolean).join(' · ') };
}

type EntryRace = { results?: { name: string }[]; fantasyResults?: { name: string }[] };

/** Why a driver without a race seat is still in the drivers' table: a stand-in, or someone who has left. */
export function standingsNote(name: string, races: EntryRace[]): string {
  const started = races.filter(race => [...(race.results ?? []), ...(race.fantasyResults ?? [])].some(result => result.name === name)).length;
  const count = `${started} race${started === 1 ? '' : 's'}`;
  return started * 2 < races.length ? `stand-in, ${count}` : `left the team, ${count}`;
}
