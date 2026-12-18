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
  const progressSoFar = seasonComplete ? 'final classification' : `after ${racesRun} of ${seasonRaces} rounds`;
  // Before anyone has scored, the table is only sorted by name: nobody leads yet.
  if (!standings.length || racesRun === 0 || standings[0].points <= 0) return { icon: '🏆', title: 'Constructors\' championship', winner: 'Awaiting results', detail: progressSoFar };
  const leader = standings[0];
  const ownIndex = standings.findIndex(row => row.fantasy);
  const own = ownIndex < 0 ? null : standings[ownIndex];
  const points = (row: StandingRow) => `${row.points} point${row.points === 1 ? '' : 's'}`;
  // A team level on points with yours at the top shares the lead; the order of a tie says nothing.
  const sharedLead = !!own && own !== leader && own.points === leader.points;
  const leaderName = leader.fantasy ? `${teamName} (your team)` : leader.name;
  const winner = sharedLead ? `${teamName} (your team) and ${leader.name} level` : seasonComplete ? leaderName : `${leaderName} leads`;
  const yours = !own ? '' : own === leader ? `${seasonComplete ? 'Champions' : 'Leading'} with ${points(own)}` : sharedLead ? `Level at the top with ${points(own)}` : `You: P${ownIndex + 1} with ${points(own)}`;
  const progress = seasonComplete ? 'final classification' : `after ${racesRun} of ${seasonRaces} rounds`;
  return { icon: '🏆', title: 'Constructors\' championship', winner, detail: [yours, progress].filter(Boolean).join(' · ') };
}

type EntryRace = { results?: { name: string }[]; fantasyResults?: { name: string }[] };

/**
 * Why a driver without a race seat is still in the drivers' table. Someone who started the season's first race
 * held a seat and has left; anyone who only joined later and has no seat now was a stand-in.
 * Races are in calendar order.
 */
export function standingsNote(name: string, races: EntryRace[]): string {
  const raced = (race: EntryRace) => [...(race.results ?? []), ...(race.fantasyResults ?? [])].some(result => result.name === name);
  const started = races.filter(raced).length;
  const count = `${started} race${started === 1 ? '' : 's'}`;
  return races.length && raced(races[0]) ? `left the team, ${count}` : `stand-in, ${count}`;
}
