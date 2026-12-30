/**
 * The real seasons a new career can start in: the grid, the car and driver ratings and the calendar.
 * Pure data: no Angular, no component state.
 *
 * 2026 is the season the game was first built on. Saves made before the start year was saved have no start
 * year and stay in 2026.
 *
 * 2027 follows the real 2026 results (final standings after 23 rounds):
 * - Cars follow the constructors' table: Mercedes 736 points, Ferrari 545, Red Bull 485, McLaren 484,
 *   Racing Bulls 116, Alpine 89, Haas 32, Audi 29, Williams 16, Aston Martin 7, Cadillac 0.
 * - Drivers move at most 6 points, mainly on how they did against their teammate, so a slow car does not ruin
 *   a good driver. Antonelli, the 2026 champion with 10 wins, rises most.
 * - The only change in the line-up is Rafael Câmara replacing Esteban Ocon at Haas.
 * - The calendar is the 24-race 2027 calendar, from Bahrain on 12–14 March to Abu Dhabi on 10–12 December.
 */

export type StartSeasonYear = 2026 | 2027;

/** The seasons offered when a new career starts, oldest first. */
export const START_SEASON_YEARS: readonly StartSeasonYear[] = [2026, 2027];

/** The season a new career starts in unless the player picks another. */
export const DEFAULT_START_SEASON: StartSeasonYear = 2027;

/** The season of a save that does not say which season it started in. */
export const LEGACY_START_SEASON: StartSeasonYear = 2026;

export type StartDriver = { name: string; rating: number };
export type StartTeam = { name: string; color: string; rating: number; reliability: number; drivers: [StartDriver, StartDriver] };
export type StartRace = {
  /** The name races, seeds and circuit profiles use, e.g. "Australian". */
  name: string;
  /** The full name in the real-world calendar, e.g. "Australian Grand Prix". */
  title: string;
  country: string;
  circuit: string;
  /** The venue as the real-world calendar shows it. */
  venue: string;
  /** The weekend as people write it, e.g. "6–8 Mar". */
  date: string;
  /** The Sunday of the race weekend. */
  dateIso: string;
  /** A typical air temperature for the weekend, in °C. */
  temperature: number;
};
/** A race that was planned for the season but dropped from it. */
export type CancelledRace = { title: string; country: string; venue: string; date: string; afterRound: number };
export type StartSeason = { year: StartSeasonYear; teams: StartTeam[]; races: StartRace[]; cancelled: CancelledRace[] };

const team = (name: string, color: string, rating: number, reliability: number, first: StartDriver, second: StartDriver): StartTeam =>
  ({ name, color, rating, reliability, drivers: [first, second] });
const race = (name: string, title: string, country: string, circuit: string, venue: string, date: string, dateIso: string, temperature: number): StartRace =>
  ({ name, title, country, circuit, venue, date, dateIso, temperature });

const SEASON_2026: StartSeason = {
  year: 2026,
  teams: [
    team('McLaren', '#ff8700', 94, 92, { name: 'Lando Norris', rating: 94 }, { name: 'Oscar Piastri', rating: 92 }),
    team('Ferrari', '#e8002d', 93, 89, { name: 'Charles Leclerc', rating: 93 }, { name: 'Lewis Hamilton', rating: 90 }),
    team('Red Bull Racing', '#3671c6', 92, 88, { name: 'Max Verstappen', rating: 98 }, { name: 'Isack Hadjar', rating: 82 }),
    team('Mercedes', '#27f4d2', 90, 91, { name: 'George Russell', rating: 91 }, { name: 'Kimi Antonelli', rating: 86 }),
    team('Aston Martin', '#229971', 84, 84, { name: 'Fernando Alonso', rating: 88 }, { name: 'Lance Stroll', rating: 80 }),
    team('Williams', '#64c4ff', 83, 82, { name: 'Alex Albon', rating: 85 }, { name: 'Carlos Sainz', rating: 87 }),
    team('Haas', '#b6babd', 80, 81, { name: 'Esteban Ocon', rating: 82 }, { name: 'Oliver Bearman', rating: 81 }),
    team('Racing Bulls', '#6692ff', 81, 80, { name: 'Liam Lawson', rating: 80 }, { name: 'Arvid Lindblad', rating: 78 }),
    team('Alpine', '#ff87bc', 79, 79, { name: 'Pierre Gasly', rating: 83 }, { name: 'Franco Colapinto', rating: 78 }),
    team('Audi', '#f50537', 80, 82, { name: 'Nico Hülkenberg', rating: 82 }, { name: 'Gabriel Bortoleto', rating: 79 }),
    team('Cadillac', '#eeeeee', 77, 80, { name: 'Sergio Pérez', rating: 84 }, { name: 'Valtteri Bottas', rating: 82 }),
  ],
  races: [
    race('Australian', 'Australian Grand Prix', 'Australia', 'Albert Park Circuit', 'Melbourne · Albert Park', '6–8 Mar', '2026-03-08', 24),
    race('Chinese', 'Chinese Grand Prix', 'China', 'Shanghai International Circuit', 'Shanghai International Circuit', '13–15 Mar', '2026-03-15', 18),
    race('Japanese', 'Japanese Grand Prix', 'Japan', 'Suzuka International Racing Course', 'Suzuka International Racing Course', '27–29 Mar', '2026-03-29', 19),
    race('Miami', 'Miami Grand Prix', 'United States', 'Miami International Autodrome', 'Miami International Autodrome', '1–3 May', '2026-05-03', 31),
    race('Canadian', 'Canadian Grand Prix', 'Canada', 'Circuit Gilles-Villeneuve', 'Circuit Gilles-Villeneuve', '22–24 May', '2026-05-24', 30),
    race('Monaco', 'Monaco Grand Prix', 'Monaco', 'Circuit de Monaco', 'Circuit de Monaco', '5–7 Jun', '2026-06-07', 29),
    race('Barcelona-Catalunya', 'Barcelona-Catalunya Grand Prix', 'Spain', 'Circuit de Barcelona-Catalunya', 'Circuit de Barcelona-Catalunya', '12–14 Jun', '2026-06-14', 20),
    race('Austrian', 'Austrian Grand Prix', 'Austria', 'Red Bull Ring', 'Red Bull Ring', '26–28 Jun', '2026-06-28', 23),
    race('British', 'British Grand Prix', 'United Kingdom', 'Silverstone Circuit', 'Silverstone Circuit', '3–5 Jul', '2026-07-05', 27),
    race('Belgian', 'Belgian Grand Prix', 'Belgium', 'Circuit de Spa-Francorchamps', 'Circuit de Spa-Francorchamps', '17–19 Jul', '2026-07-19', 21),
    race('Hungarian', 'Hungarian Grand Prix', 'Hungary', 'Hungaroring', 'Hungaroring', '24–26 Jul', '2026-07-26', 19),
    race('Dutch', 'Dutch Grand Prix', 'Netherlands', 'Circuit Zandvoort', 'Circuit Zandvoort', '21–23 Aug', '2026-08-23', 18),
    race('Italian', 'Italian Grand Prix', 'Italy', 'Autodromo Nazionale Monza', 'Autodromo Nazionale Monza', '4–6 Sep', '2026-09-06', 28),
    race('Madrid', 'Madrid Grand Prix', 'Spain', 'Madring street circuit', 'Madrid IFEMA', '11–13 Sep', '2026-09-13', 18),
    race('Azerbaijan', 'Azerbaijan Grand Prix', 'Azerbaijan', 'Baku City Circuit', 'Baku City Circuit', '25–27 Sep', '2026-09-26', 27),
    race('Malaysia', 'Malaysian Grand Prix', 'Malaysia', 'Sepang International Circuit', 'Sepang International Circuit', '2–4 Oct', '2026-10-04', 29),
    race('Singapore', 'Singapore Grand Prix', 'Singapore', 'Marina Bay Street Circuit', 'Marina Bay Street Circuit', '9–11 Oct', '2026-10-11', 25),
    race('United States', 'United States Grand Prix', 'United States', 'Circuit of The Americas', 'Circuit of The Americas', '23–25 Oct', '2026-10-25', 30),
    race('Mexico City', 'Mexico City Grand Prix', 'Mexico', 'Autódromo Hermanos Rodríguez', 'Autódromo Hermanos Rodríguez', '30 Oct–1 Nov', '2026-11-01', 29),
    race('São Paulo', 'São Paulo Grand Prix', 'Brazil', 'Interlagos', 'Interlagos', '6–8 Nov', '2026-11-08', 22),
    race('Las Vegas', 'Las Vegas Grand Prix', 'United States', 'Las Vegas Strip Circuit', 'Las Vegas Strip Circuit', '20–22 Nov', '2026-11-22', 25),
    race('Qatar', 'Qatar Grand Prix', 'Qatar', 'Lusail International Circuit', 'Lusail International Circuit', '27–29 Nov', '2026-11-29', 18),
    race('Abu Dhabi', 'Abu Dhabi Grand Prix', 'United Arab Emirates', 'Yas Marina Circuit', 'Yas Marina Circuit', '4–6 Dec', '2026-12-06', 30),
  ],
  cancelled: [
    { title: 'Bahrain Grand Prix', country: 'Bahrain', venue: 'Sakhir · removed from revised calendar', date: '10–12 Apr', afterRound: 3 },
    { title: 'Saudi Arabian Grand Prix', country: 'Saudi Arabia', venue: 'Jeddah · removed from revised calendar', date: '17–19 Apr', afterRound: 3 },
  ],
};

const SEASON_2027: StartSeason = {
  year: 2027,
  teams: [
    team('McLaren', '#ff8700', 91, 91, { name: 'Lando Norris', rating: 94 }, { name: 'Oscar Piastri', rating: 90 }),
    team('Ferrari', '#e8002d', 92, 89, { name: 'Charles Leclerc', rating: 92 }, { name: 'Lewis Hamilton', rating: 91 }),
    team('Red Bull Racing', '#3671c6', 91, 88, { name: 'Max Verstappen', rating: 98 }, { name: 'Isack Hadjar', rating: 84 }),
    team('Mercedes', '#27f4d2', 95, 92, { name: 'George Russell', rating: 90 }, { name: 'Kimi Antonelli', rating: 92 }),
    team('Aston Martin', '#229971', 77, 80, { name: 'Fernando Alonso', rating: 87 }, { name: 'Lance Stroll', rating: 79 }),
    team('Williams', '#64c4ff', 79, 81, { name: 'Alex Albon', rating: 84 }, { name: 'Carlos Sainz', rating: 87 }),
    team('Haas', '#b6babd', 81, 82, { name: 'Rafael Câmara', rating: 78 }, { name: 'Oliver Bearman', rating: 83 }),
    team('Racing Bulls', '#6692ff', 84, 82, { name: 'Liam Lawson', rating: 82 }, { name: 'Arvid Lindblad', rating: 79 }),
    team('Alpine', '#ff87bc', 83, 81, { name: 'Pierre Gasly', rating: 83 }, { name: 'Franco Colapinto', rating: 80 }),
    team('Audi', '#f50537', 80, 82, { name: 'Nico Hülkenberg', rating: 81 }, { name: 'Gabriel Bortoleto', rating: 81 }),
    team('Cadillac', '#eeeeee', 76, 79, { name: 'Sergio Pérez', rating: 83 }, { name: 'Valtteri Bottas', rating: 82 }),
  ],
  races: [
    race('Bahrain', 'Bahrain Grand Prix', 'Bahrain', 'Bahrain International Circuit', 'Sakhir · Bahrain International Circuit', '12–14 Mar', '2027-03-14', 27),
    race('Saudi Arabian', 'Saudi Arabian Grand Prix', 'Saudi Arabia', 'Jeddah Corniche Circuit', 'Jeddah Corniche Circuit', '19–21 Mar', '2027-03-21', 26),
    race('Australian', 'Australian Grand Prix', 'Australia', 'Albert Park Circuit', 'Melbourne · Albert Park', '2–4 Apr', '2027-04-04', 22),
    race('Japanese', 'Japanese Grand Prix', 'Japan', 'Suzuka International Racing Course', 'Suzuka International Racing Course', '9–11 Apr', '2027-04-11', 18),
    race('Chinese', 'Chinese Grand Prix', 'China', 'Shanghai International Circuit', 'Shanghai International Circuit', '16–18 Apr', '2027-04-18', 19),
    race('Miami', 'Miami Grand Prix', 'United States', 'Miami International Autodrome', 'Miami International Autodrome', '30 Apr–2 May', '2027-05-02', 30),
    race('Canadian', 'Canadian Grand Prix', 'Canada', 'Circuit Gilles-Villeneuve', 'Circuit Gilles-Villeneuve', '21–23 May', '2027-05-23', 22),
    race('Monaco', 'Monaco Grand Prix', 'Monaco', 'Circuit de Monaco', 'Circuit de Monaco', '4–6 Jun', '2027-06-06', 23),
    race('Portuguese', 'Portuguese Grand Prix', 'Portugal', 'Algarve International Circuit, Portimão', 'Portimão · Algarve International Circuit', '18–20 Jun', '2027-06-20', 27),
    race('British', 'British Grand Prix', 'United Kingdom', 'Silverstone Circuit', 'Silverstone Circuit', '2–4 Jul', '2027-07-04', 20),
    race('Austrian', 'Austrian Grand Prix', 'Austria', 'Red Bull Ring', 'Red Bull Ring', '9–11 Jul', '2027-07-11', 24),
    race('Belgian', 'Belgian Grand Prix', 'Belgium', 'Circuit de Spa-Francorchamps', 'Circuit de Spa-Francorchamps', '23–25 Jul', '2027-07-25', 20),
    race('Hungarian', 'Hungarian Grand Prix', 'Hungary', 'Hungaroring', 'Hungaroring', '30 Jul–1 Aug', '2027-08-01', 29),
    race('Italian', 'Italian Grand Prix', 'Italy', 'Autodromo Nazionale Monza', 'Autodromo Nazionale Monza', '3–5 Sep', '2027-09-05', 26),
    race('Madrid', 'Madrid Grand Prix', 'Spain', 'Madring street circuit', 'Madrid IFEMA', '10–12 Sep', '2027-09-12', 27),
    race('Azerbaijan', 'Azerbaijan Grand Prix', 'Azerbaijan', 'Baku City Circuit', 'Baku City Circuit', '24–26 Sep', '2027-09-26', 23),
    race('Turkish', 'Turkish Grand Prix', 'Turkey', 'Istanbul Park', 'Istanbul Park', '1–3 Oct', '2027-10-03', 22),
    race('Singapore', 'Singapore Grand Prix', 'Singapore', 'Marina Bay Street Circuit', 'Marina Bay Street Circuit', '8–10 Oct', '2027-10-10', 30),
    race('United States', 'United States Grand Prix', 'United States', 'Circuit of The Americas', 'Circuit of The Americas', '22–24 Oct', '2027-10-24', 26),
    race('Mexico City', 'Mexico City Grand Prix', 'Mexico', 'Autódromo Hermanos Rodríguez', 'Autódromo Hermanos Rodríguez', '29–31 Oct', '2027-10-31', 21),
    race('São Paulo', 'São Paulo Grand Prix', 'Brazil', 'Interlagos', 'Interlagos', '5–7 Nov', '2027-11-07', 24),
    // The race itself runs on Saturday night; like 2026, the game ends every weekend on the Sunday.
    race('Las Vegas', 'Las Vegas Grand Prix', 'United States', 'Las Vegas Strip Circuit', 'Las Vegas Strip Circuit', '19–21 Nov', '2027-11-21', 12),
    race('Qatar', 'Qatar Grand Prix', 'Qatar', 'Lusail International Circuit', 'Lusail International Circuit', '3–5 Dec', '2027-12-05', 25),
    race('Abu Dhabi', 'Abu Dhabi Grand Prix', 'United Arab Emirates', 'Yas Marina Circuit', 'Yas Marina Circuit', '10–12 Dec', '2027-12-12', 26),
  ],
  cancelled: [],
};

const SEASONS: Record<StartSeasonYear, StartSeason> = { 2026: SEASON_2026, 2027: SEASON_2027 };

/** True for a year a career can start in. */
export function isStartSeasonYear(year: unknown): year is StartSeasonYear {
  return START_SEASON_YEARS.includes(year as StartSeasonYear);
}

/** The grid, ratings and calendar of a start season. Each call returns fresh copies, safe to change. */
export function startSeason(year: StartSeasonYear): StartSeason {
  const season = SEASONS[year];
  return {
    year: season.year,
    teams: season.teams.map(item => ({ ...item, drivers: item.drivers.map(driver => ({ ...driver })) as [StartDriver, StartDriver] })),
    races: season.races.map(item => ({ ...item })),
    cancelled: season.cancelled.map(item => ({ ...item })),
  };
}

export type RealWorldRace = { round: number | null; date: string; country: string; name: string; circuit: string; status: 'Scheduled' | 'Cancelled'; dateIso: string | null };

/** The real-world calendar of a start season as the calendar page lists it, with dropped races in their place. */
export function realWorldCalendar(season: StartSeason): RealWorldRace[] {
  return season.races.flatMap((item, index): RealWorldRace[] => [
    { round: index + 1, date: item.date, country: item.country, name: item.title, circuit: item.venue, status: 'Scheduled', dateIso: item.dateIso },
    ...season.cancelled.filter(dropped => dropped.afterRound === index + 1)
      .map((dropped): RealWorldRace => ({ round: null, date: dropped.date, country: dropped.country, name: dropped.title, circuit: dropped.venue, status: 'Cancelled', dateIso: null })),
  ]);
}

const RACE_CODES: Record<string, string> = {
  Australian: 'AUS', Chinese: 'CHN', Japanese: 'JPN', Miami: 'MIA', Canadian: 'CAN', Monaco: 'MON', 'Barcelona-Catalunya': 'BAR', Austrian: 'AUT', British: 'GBR',
  Belgian: 'BEL', Hungarian: 'HUN', Dutch: 'NED', Italian: 'ITA', Madrid: 'MAD', Azerbaijan: 'AZE', Malaysia: 'MAS', Singapore: 'SGP', 'United States': 'USA',
  'Mexico City': 'MEX', 'São Paulo': 'BRA', 'Las Vegas': 'LVG', Qatar: 'QAT', 'Abu Dhabi': 'UAE', Bahrain: 'BHR', 'Saudi Arabian': 'KSA', Portuguese: 'POR', Turkish: 'TUR', Monza: 'MZA',
};

/** The short code of a race, for strips and charts. */
export function raceCode(name: string): string {
  return RACE_CODES[name] ?? name.slice(0, 3).toUpperCase();
}
