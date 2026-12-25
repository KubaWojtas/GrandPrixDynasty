/** The starting grid drawn on the home screen: who stands where, in which colour, and which cars are yours. */
export type HomeGridCar = { name: string; color: string; own: boolean; place: number };

type Team = { name: string; color: string; drivers: readonly { name: string; rating: number }[] };
type Row = { name: string; team: string; fantasy?: boolean; note?: string };

/** Cars in championship order. Before the first race, and without a career, the best rated drivers stand in front. */
export function homeGrid(teams: readonly Team[], standings: readonly Row[] | null, raced: boolean): HomeGridCar[] {
  const rating = new Map(teams.flatMap(team => team.drivers.map(driver => [driver.name, driver.rating] as const)));
  // Rows with a note are drivers who scored points this season but have no seat now, so they have no car.
  const rows = standings?.filter(row => !('note' in row)) ?? teams.flatMap(team => team.drivers.map(driver => ({ name: driver.name, team: team.name, fantasy: false })));
  const ordered = raced ? rows : [...rows].sort((a, b) => (rating.get(b.name) ?? 0) - (rating.get(a.name) ?? 0));
  return ordered.map((row, index) => ({ name: row.name, color: teams.find(team => team.name === row.team)?.color ?? '#b6babd', own: !!row.fantasy, place: index + 1 }));
}
