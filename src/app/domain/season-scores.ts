export type ScoredRace = { results: { name: string; team: string; points: number }[]; fantasyResults?: { name: string; team: string; points: number }[] };
/** Points this season, the team of the last race, and whether that was the player's team. */
export type SeasonScore = { points: number; team: string; own: boolean };

/** Everybody who raced this season with all their points, whatever team they scored them for. */
export function seasonScores(races: readonly ScoredRace[], withOwnTeam: boolean): Map<string, SeasonScore> {
  const scores = new Map<string, SeasonScore>();
  const add = (result: { name: string; team: string; points: number }, own: boolean) =>
    scores.set(result.name, { points: (scores.get(result.name)?.points ?? 0) + result.points, team: result.team, own });
  for (const race of races) {
    for (const result of race.results) add(result, false);
    if (withOwnTeam) for (const result of race.fantasyResults ?? []) add(result, true);
  }
  return scores;
}
