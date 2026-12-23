/**
 * The real history of the eleven teams on the grid. Pure data and functions: no Angular, no component state.
 *
 * Totals are as of the end of the 2026 season (Wikipedia, "List of Formula One constructors", after the 2026 Abu
 * Dhabi Grand Prix), counted under the team's current name. A career that starts in 2026 plays that season itself,
 * so `realTeamRecord` takes the 2026 results off again.
 */

export type RealTeam = {
  name: string;
  /** The first season under this name. */
  since: number;
  base: string;
  engine: string;
  /** Race wins, constructors' titles and drivers' titles under this name, up to the end of 2026. */
  wins: number;
  constructorsTitles: number;
  driversTitles: number;
  /** The last constructors' title under this name, or 0. */
  lastTitle: number;
  /** Where the team comes from, in one or two sentences. */
  story: string;
};

const TEAMS: readonly RealTeam[] = [
  { name: 'Ferrari', since: 1950, base: 'Maranello, Italy', engine: 'Ferrari', wins: 250, constructorsTitles: 16, driversTitles: 15, lastTitle: 2008, story: 'The only team that has raced in every season since the first world championship in 1950. The most successful team in the sport.' },
  { name: 'McLaren', since: 1966, base: 'Woking, United Kingdom', engine: 'Mercedes', wins: 206, constructorsTitles: 10, driversTitles: 13, lastTitle: 2025, story: 'Founded by Bruce McLaren. Champions with Senna and Prost in the late 1980s, and again in 2024 and 2025.' },
  { name: 'Mercedes', since: 2010, base: 'Brackley, United Kingdom', engine: 'Mercedes', wins: 144, constructorsTitles: 9, driversTitles: 10, lastTitle: 2026, story: 'Grew from Tyrrell, BAR, Honda and Brawn, which won both titles in 2009. Won eight constructors\' titles in a row from 2014. Mercedes also raced in 1954 and 1955.' },
  { name: 'Red Bull Racing', since: 2005, base: 'Milton Keynes, United Kingdom', engine: 'Red Bull Ford', wins: 135, constructorsTitles: 6, driversTitles: 8, lastTitle: 2023, story: 'Grew from Stewart (1997–1999) and Jaguar (2000–2004). Champions with Vettel from 2010 to 2013 and with Verstappen from 2021 to 2024.' },
  { name: 'Williams', since: 1978, base: 'Grove, United Kingdom', engine: 'Mercedes', wins: 114, constructorsTitles: 9, driversTitles: 7, lastTitle: 1997, story: 'Founded by Frank Williams and Patrick Head. One of the great teams of the 1980s and 1990s.' },
  { name: 'Alpine', since: 2021, base: 'Enstone, United Kingdom', engine: 'Mercedes', wins: 1, constructorsTitles: 0, driversTitles: 0, lastTitle: 0, story: 'Started as Toleman in 1981, then raced as Benetton (constructors\' title in 1995), Renault (titles in 2005 and 2006) and Lotus.' },
  { name: 'Aston Martin', since: 2021, base: 'Silverstone, United Kingdom', engine: 'Honda', wins: 0, constructorsTitles: 0, driversTitles: 0, lastTitle: 0, story: 'Started as Jordan in 1991, then raced as Midland, Spyker, Force India and Racing Point. Aston Martin also raced in 1959 and 1960.' },
  { name: 'Racing Bulls', since: 2024, base: 'Faenza, Italy', engine: 'Red Bull Ford', wins: 0, constructorsTitles: 0, driversTitles: 0, lastTitle: 0, story: 'Started as Minardi in 1985, then raced as Toro Rosso and AlphaTauri, which each won a race (2008 and 2020). Red Bull\'s second team.' },
  { name: 'Haas', since: 2016, base: 'Kannapolis, United States', engine: 'Ferrari', wins: 0, constructorsTitles: 0, driversTitles: 0, lastTitle: 0, story: 'An American team founded by Gene Haas, built in close partnership with Ferrari.' },
  { name: 'Audi', since: 2026, base: 'Hinwil, Switzerland', engine: 'Audi', wins: 0, constructorsTitles: 0, driversTitles: 0, lastTitle: 0, story: 'Took over Sauber, which started in 1993 and also raced as BMW Sauber (a win in 2008), Alfa Romeo and Kick Sauber.' },
  { name: 'Cadillac', since: 2026, base: 'Fishers, United States', engine: 'Ferrari', wins: 0, constructorsTitles: 0, driversTitles: 0, lastTitle: 0, story: 'A new American team, the eleventh on the grid from 2026.' },
];

/** What each team won in 2026: wins from the real race results in driver-history.ts, titles from the final standings. */
const SEASON_2026: Record<string, { wins: number; constructorsTitles: number; driversTitles: number }> = {
  Mercedes: { wins: 13, constructorsTitles: 1, driversTitles: 1 },
  'Red Bull Racing': { wins: 5, constructorsTitles: 0, driversTitles: 0 },
  McLaren: { wins: 3, constructorsTitles: 0, driversTitles: 0 },
  Ferrari: { wins: 2, constructorsTitles: 0, driversTitles: 0 },
};

/** The real record of a team before the first season of the career, or null for a team the game does not know. */
export function realTeamRecord(name: string, startSeason: number): RealTeam | null {
  const team = TEAMS.find(item => item.name === name);
  if (!team) return null;
  if (startSeason > 2026) return { ...team };
  const played = SEASON_2026[name] ?? { wins: 0, constructorsTitles: 0, driversTitles: 0 };
  const lastTitle = team.lastTitle === 2026 ? 2021 : team.lastTitle;
  return { ...team, wins: team.wins - played.wins, constructorsTitles: team.constructorsTitles - played.constructorsTitles, driversTitles: team.driversTitles - played.driversTitles, lastTitle };
}
