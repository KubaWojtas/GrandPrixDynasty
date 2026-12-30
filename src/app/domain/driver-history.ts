/** One season of a driver: championship position (null when unknown), points and race wins. */
export type DriverHistorySeason = { year: number; team: string; position: number | null; points: number; wins: number; running?: boolean; /** Only for a season below F1. */ league?: string };

export type ArchivedSeason = {
  year: number;
  league?: string;
  driverStandings?: { name: string; team: string; points: number }[];
  raceResults?: { name: string; winner: string; driverResults: { name: string }[] }[];
};

/** Real final standings from 2001 to 2026 (Jolpica F1): year, team, position, points, wins. */
const REAL_SEASONS: Record<string, [number, string, number | null, number, number][]> = {
  'Alex Albon': [
    [2019, 'Toro Rosso / Red Bull Racing', 8, 92, 0],
    [2020, 'Red Bull Racing', 7, 105, 0],
    [2022, 'Williams', 19, 4, 0],
    [2023, 'Williams', 13, 27, 0],
    [2024, 'Williams', 16, 12, 0],
    [2025, 'Williams', 8, 73, 0],
    [2026, 'Williams', 19, 5, 0],
  ],
  'Arvid Lindblad': [
    [2026, 'Racing Bulls', 11, 38, 0],
  ],
  'Carlos Sainz': [
    [2015, 'Toro Rosso', 15, 18, 0],
    [2016, 'Toro Rosso', 12, 46, 0],
    [2017, 'Toro Rosso / Renault', 9, 54, 0],
    [2018, 'Renault', 10, 53, 0],
    [2019, 'McLaren', 6, 96, 0],
    [2020, 'McLaren', 6, 105, 0],
    [2021, 'Ferrari', 5, 164.5, 0],
    [2022, 'Ferrari', 5, 246, 1],
    [2023, 'Ferrari', 7, 200, 1],
    [2024, 'Ferrari', 5, 290, 2],
    [2025, 'Williams', 9, 64, 0],
    [2026, 'Williams', 16, 11, 0],
  ],
  'Charles Leclerc': [
    [2018, 'Sauber', 13, 39, 0],
    [2019, 'Ferrari', 4, 264, 2],
    [2020, 'Ferrari', 8, 98, 0],
    [2021, 'Ferrari', 7, 159, 0],
    [2022, 'Ferrari', 2, 308, 3],
    [2023, 'Ferrari', 5, 206, 0],
    [2024, 'Ferrari', 3, 356, 3],
    [2025, 'Ferrari', 5, 242, 0],
    [2026, 'Ferrari', 6, 262, 1],
  ],
  'Esteban Ocon': [
    [2016, 'Manor', 23, 0, 0],
    [2017, 'Force India', 8, 87, 0],
    [2018, 'Force India', 12, 49, 0],
    [2020, 'Renault', 12, 62, 0],
    [2021, 'Alpine', 11, 74, 1],
    [2022, 'Alpine', 8, 92, 0],
    [2023, 'Alpine', 12, 58, 0],
    [2024, 'Alpine', 14, 23, 0],
    [2025, 'Haas', 15, 38, 0],
    [2026, 'Haas', 17, 7, 0],
  ],
  'Fernando Alonso': [
    [2001, 'Minardi', null, 0, 0],
    [2003, 'Renault', 6, 55, 1],
    [2004, 'Renault', 4, 59, 0],
    [2005, 'Renault', 1, 133, 7],
    [2006, 'Renault', 1, 134, 7],
    [2007, 'McLaren', 3, 109, 4],
    [2008, 'Renault', 5, 61, 2],
    [2009, 'Renault', 9, 26, 0],
    [2010, 'Ferrari', 2, 252, 5],
    [2011, 'Ferrari', 4, 257, 1],
    [2012, 'Ferrari', 2, 278, 3],
    [2013, 'Ferrari', 2, 242, 2],
    [2014, 'Ferrari', 6, 161, 0],
    [2015, 'McLaren', 17, 11, 0],
    [2016, 'McLaren', 10, 54, 0],
    [2017, 'McLaren', 15, 17, 0],
    [2018, 'McLaren', 11, 50, 0],
    [2021, 'Alpine', 10, 81, 0],
    [2022, 'Alpine', 9, 81, 0],
    [2023, 'Aston Martin', 4, 206, 0],
    [2024, 'Aston Martin', 9, 70, 0],
    [2025, 'Aston Martin', 10, 56, 0],
    [2026, 'Aston Martin', 18, 7, 0],
  ],
  'Franco Colapinto': [
    [2024, 'Williams', 19, 5, 0],
    [2025, 'Alpine', 20, 0, 0],
    [2026, 'Alpine', 12, 35, 0],
  ],
  'Gabriel Bortoleto': [
    [2025, 'Sauber', 19, 19, 0],
    [2026, 'Audi', 14, 15, 0],
  ],
  'George Russell': [
    [2019, 'Williams', 20, 0, 0],
    [2020, 'Williams / Mercedes', 18, 3, 0],
    [2021, 'Williams', 15, 16, 0],
    [2022, 'Mercedes', 4, 275, 1],
    [2023, 'Mercedes', 8, 175, 0],
    [2024, 'Mercedes', 6, 245, 2],
    [2025, 'Mercedes', 4, 319, 2],
    [2026, 'Mercedes', 3, 294, 3],
  ],
  'Isack Hadjar': [
    [2025, 'Racing Bulls', 12, 51, 0],
    [2026, 'Red Bull Racing', 8, 130, 0],
  ],
  'Kimi Antonelli': [
    [2025, 'Mercedes', 7, 150, 0],
    [2026, 'Mercedes', 1, 442, 10],
  ],
  'Lance Stroll': [
    [2017, 'Williams', 12, 40, 0],
    [2018, 'Williams', 18, 6, 0],
    [2019, 'Racing Point', 15, 21, 0],
    [2020, 'Racing Point', 11, 75, 0],
    [2021, 'Aston Martin', 13, 34, 0],
    [2022, 'Aston Martin', 15, 18, 0],
    [2023, 'Aston Martin', 10, 74, 0],
    [2024, 'Aston Martin', 13, 24, 0],
    [2025, 'Aston Martin', 16, 33, 0],
    [2026, 'Aston Martin', 22, 0, 0],
  ],
  'Lando Norris': [
    [2019, 'McLaren', 11, 49, 0],
    [2020, 'McLaren', 9, 97, 0],
    [2021, 'McLaren', 6, 160, 0],
    [2022, 'McLaren', 7, 122, 0],
    [2023, 'McLaren', 6, 205, 0],
    [2024, 'McLaren', 2, 374, 4],
    [2025, 'McLaren', 1, 423, 7],
    [2026, 'McLaren', 4, 284, 3],
  ],
  'Lewis Hamilton': [
    [2007, 'McLaren', 2, 109, 4],
    [2008, 'McLaren', 1, 98, 5],
    [2009, 'McLaren', 5, 49, 2],
    [2010, 'McLaren', 4, 240, 3],
    [2011, 'McLaren', 5, 227, 3],
    [2012, 'McLaren', 4, 190, 4],
    [2013, 'Mercedes', 4, 189, 1],
    [2014, 'Mercedes', 1, 384, 11],
    [2015, 'Mercedes', 1, 381, 10],
    [2016, 'Mercedes', 2, 380, 10],
    [2017, 'Mercedes', 1, 363, 9],
    [2018, 'Mercedes', 1, 408, 11],
    [2019, 'Mercedes', 1, 413, 11],
    [2020, 'Mercedes', 1, 347, 11],
    [2021, 'Mercedes', 2, 387.5, 8],
    [2022, 'Mercedes', 6, 240, 0],
    [2023, 'Mercedes', 3, 234, 0],
    [2024, 'Mercedes', 7, 223, 2],
    [2025, 'Ferrari', 6, 156, 0],
    [2026, 'Ferrari', 5, 283, 1],
  ],
  'Liam Lawson': [
    [2023, 'AlphaTauri', 20, 2, 0],
    [2024, 'Racing Bulls', 21, 4, 0],
    [2025, 'Red Bull Racing / Racing Bulls', 14, 38, 0],
    [2026, 'Racing Bulls / Red Bull Racing', 9, 91, 0],
  ],
  'Max Verstappen': [
    [2015, 'Toro Rosso', 12, 49, 0],
    [2016, 'Toro Rosso / Red Bull Racing', 5, 204, 1],
    [2017, 'Red Bull Racing', 6, 168, 2],
    [2018, 'Red Bull Racing', 4, 249, 2],
    [2019, 'Red Bull Racing', 3, 278, 3],
    [2020, 'Red Bull Racing', 3, 214, 2],
    [2021, 'Red Bull Racing', 1, 395.5, 10],
    [2022, 'Red Bull Racing', 1, 454, 15],
    [2023, 'Red Bull Racing', 1, 575, 19],
    [2024, 'Red Bull Racing', 1, 437, 9],
    [2025, 'Red Bull Racing', 2, 421, 8],
    [2026, 'Red Bull Racing', 2, 341, 5],
  ],
  'Nico Hülkenberg': [
    [2010, 'Williams', 14, 22, 0],
    [2012, 'Force India', 11, 63, 0],
    [2013, 'Sauber', 10, 51, 0],
    [2014, 'Force India', 9, 96, 0],
    [2015, 'Force India', 10, 58, 0],
    [2016, 'Force India', 9, 72, 0],
    [2017, 'Renault', 10, 43, 0],
    [2018, 'Renault', 7, 69, 0],
    [2019, 'Renault', 14, 37, 0],
    [2020, 'Racing Point', 15, 10, 0],
    [2022, 'Aston Martin', 22, 0, 0],
    [2023, 'Haas', 16, 9, 0],
    [2024, 'Haas', 11, 41, 0],
    [2025, 'Sauber', 11, 51, 0],
    [2026, 'Audi', 15, 14, 0],
  ],
  'Oliver Bearman': [
    [2024, 'Ferrari / Haas', 18, 7, 0],
    [2025, 'Haas', 13, 41, 0],
    [2026, 'Haas', 13, 24, 0],
  ],
  'Oscar Piastri': [
    [2023, 'McLaren', 9, 97, 0],
    [2024, 'McLaren', 4, 292, 2],
    [2025, 'McLaren', 3, 410, 7],
    [2026, 'McLaren', 7, 200, 0],
  ],
  'Pierre Gasly': [
    [2017, 'Toro Rosso', 21, 0, 0],
    [2018, 'Toro Rosso', 15, 29, 0],
    [2019, 'Red Bull Racing / Toro Rosso', 7, 95, 0],
    [2020, 'AlphaTauri', 10, 75, 1],
    [2021, 'AlphaTauri', 9, 110, 0],
    [2022, 'AlphaTauri', 14, 23, 0],
    [2023, 'Alpine', 11, 62, 0],
    [2024, 'Alpine', 10, 42, 0],
    [2025, 'Alpine', 18, 22, 0],
    [2026, 'Alpine', 10, 54, 0],
  ],
  'Rafael Camara': [
    [2026, 'Haas', 25, 0, 0],
  ],
  'Ryo Hirakawa': [
    [2026, 'Haas', 21, 1, 0],
  ],
  'Sergio Pérez': [
    [2011, 'Sauber', 16, 14, 0],
    [2012, 'Sauber', 10, 66, 0],
    [2013, 'McLaren', 11, 49, 0],
    [2014, 'Force India', 10, 59, 0],
    [2015, 'Force India', 9, 78, 0],
    [2016, 'Force India', 7, 101, 0],
    [2017, 'Force India', 7, 100, 0],
    [2018, 'Force India', 8, 62, 0],
    [2019, 'Racing Point', 10, 52, 0],
    [2020, 'Racing Point', 4, 125, 1],
    [2021, 'Red Bull Racing', 4, 190, 1],
    [2022, 'Red Bull Racing', 3, 305, 2],
    [2023, 'Red Bull Racing', 2, 285, 2],
    [2024, 'Red Bull Racing', 8, 152, 0],
    [2026, 'Cadillac', 24, 0, 0],
  ],
  'Valtteri Bottas': [
    [2013, 'Williams', 17, 4, 0],
    [2014, 'Williams', 4, 186, 0],
    [2015, 'Williams', 5, 136, 0],
    [2016, 'Williams', 8, 85, 0],
    [2017, 'Mercedes', 3, 305, 3],
    [2018, 'Mercedes', 5, 247, 0],
    [2019, 'Mercedes', 2, 326, 4],
    [2020, 'Mercedes', 2, 223, 2],
    [2021, 'Mercedes', 3, 226, 1],
    [2022, 'Alfa Romeo', 10, 49, 0],
    [2023, 'Alfa Romeo', 15, 10, 0],
    [2024, 'Sauber', 22, 0, 0],
    [2026, 'Cadillac', 23, 0, 0],
  ],
  'Yuki Tsunoda': [
    [2021, 'AlphaTauri', 14, 32, 0],
    [2022, 'AlphaTauri', 17, 12, 0],
    [2023, 'AlphaTauri', 14, 17, 0],
    [2024, 'Racing Bulls', 12, 30, 0],
    [2025, 'Racing Bulls / Red Bull Racing', 17, 33, 0],
    [2026, 'Racing Bulls', 20, 1, 0],
  ],
};

/** Names match with or without accents. */
export const historyKey = (name: string) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const REAL_BY_KEY = new Map(Object.entries(REAL_SEASONS).map(([name, seasons]) => [historyKey(name), seasons]));

/** A driver's real seasons before the given year; empty for drivers the game invents. */
export function realDriverSeasons(name: string, beforeYear: number): DriverHistorySeason[] {
  return (REAL_BY_KEY.get(historyKey(name)) ?? []).filter(([year]) => year < beforeYear)
    .map(([year, team, position, points, wins]) => ({ year, team, position, points, wins }));
}

/** The first season played in the game: real history stops before it. */
export function careerStartYear(archive: readonly ArchivedSeason[], currentYear: number): number {
  return Math.min(currentYear, ...archive.map(season => season.year));
}

/** The driver who won a race: your own winners are saved as "Name (Your Team)". */
export function raceWinnerName(winner: string | undefined): string {
  return (winner ?? '').replace(/\s*\(Your Team\)$/, '').trim();
}

/** Real seasons up to the start of the career, then the seasons played in the game. Oldest first. */
export function driverHistory(name: string, archive: readonly ArchivedSeason[], currentYear: number): DriverHistorySeason[] {
  const played = archive.flatMap(season => {
    const index = (season.driverStandings ?? []).findIndex(row => row.name === name);
    if (index < 0) return [];
    const row = season.driverStandings![index];
    const races = season.raceResults ?? [];
    // The standings list everyone with a seat, also a driver who never started a race.
    if (races.length && !races.some(race => race.driverResults.some(result => result.name === name))) return [];
    return [{ year: season.year, team: row.team, position: index + 1, points: row.points, wins: races.filter(race => raceWinnerName(race.winner) === name).length, ...(season.league ? { league: season.league } : {}) }];
  });
  return [...realDriverSeasons(name, careerStartYear(archive, currentYear)), ...played].sort((a, b) => a.year - b.year);
}

/** Career totals. A season still running counts for points and wins, but nobody is champion yet. */
export function historyTotals(seasons: readonly DriverHistorySeason[]): { titles: number; wins: number; points: number } {
  return {
    titles: seasons.filter(season => !season.running && season.position === 1).length,
    wins: seasons.reduce((sum, season) => sum + season.wins, 0),
    points: Math.round(seasons.reduce((sum, season) => sum + season.points, 0) * 10) / 10,
  };
}
