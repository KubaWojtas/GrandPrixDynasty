type ProfileResult = { name: string; team?: string; position: number; points: number; status?: string };
type ProfileRace = { round: number; name: string; results?: ProfileResult[]; fantasyResults?: ProfileResult[]; qualifying?: ProfileResult[]; fantasyQualifying?: ProfileResult[] };

export type DriverSeasonRace = { round: number; race: string; team: string; grid: number | null; finish: number | null; points: number; out: boolean };
export type DriverSeasonStats = {
  starts: number; wins: number; podiums: number; points: number; retirements: number;
  bestFinish: number | null; averageFinish: number | null; averageGrid: number | null;
  races: DriverSeasonRace[];
};

const isOut = (result: ProfileResult) => result.position <= 0 || /retired|dnf|disqualified|dsq/i.test(result.status ?? '');
const average = (values: number[]) => (values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length * 10) / 10 : null);

/** One driver's season from the finished races: every start, with grid and finish, and the totals. */
export function driverSeasonStats(name: string, races: readonly ProfileRace[]): DriverSeasonStats {
  const rows: DriverSeasonRace[] = [];
  for (const race of races) {
    const result = [...(race.fantasyResults ?? []), ...(race.results ?? [])].find(item => item.name === name);
    if (!result) continue;
    const grid = [...(race.fantasyQualifying ?? []), ...(race.qualifying ?? [])].find(item => item.name === name)?.position ?? null;
    const out = isOut(result);
    rows.push({ round: race.round, race: race.name, team: result.team ?? '', grid: grid && grid > 0 ? grid : null, finish: out ? null : result.position, points: result.points || 0, out });
  }
  const finishes = rows.filter(row => row.finish !== null).map(row => row.finish as number);
  return {
    starts: rows.length,
    wins: finishes.filter(position => position === 1).length,
    podiums: finishes.filter(position => position <= 3).length,
    points: rows.reduce((sum, row) => sum + row.points, 0),
    retirements: rows.filter(row => row.out).length,
    bestFinish: finishes.length ? Math.min(...finishes) : null,
    averageFinish: average(finishes),
    averageGrid: average(rows.filter(row => row.grid !== null).map(row => row.grid as number)),
    races: rows.sort((a, b) => a.round - b.round),
  };
}

/** An attribute the team has not measured is shown rounded to the nearest five, as an estimate. */
export function estimatedAttribute(value: number): number { return Math.max(0, Math.min(100, Math.round(value / 5) * 5)); }
