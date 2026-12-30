/**
 * The leagues below F1: teams, drivers, calendar and race rules. A new league is one more entry in LEAGUES.
 * The teams, line-ups and rounds are the real ones of 2027; ratings are the game's own. The F4 drivers are invented. Pure data and functions.
 */
import { startSeason } from './start-seasons';
import type { StartRace } from './start-seasons';

export type LeagueId = 'F2' | 'F3' | 'F4';
export type LeagueStartDriver = { name: string; rating: number; potential: number; age: number };
export type LeagueTeam = { name: string; color: string; rating: number; drivers: [LeagueStartDriver, LeagueStartDriver] };
export type League = {
  id: LeagueId;
  /** The real season its teams and rounds come from. */
  year: 2027;
  teams: LeagueTeam[];
  /** Its rounds, by the names of the F1 races it travels with. */
  rounds: string[];
  /** Rounds of a league that does not travel with F1. */
  races?: StartRace[];
  /** Race distances in km. The feature race needs a pit stop, the sprint race does not. */
  sprintKm: number; featureKm: number;
  sprintPoints: number[]; polePoints: number; fastestLapPoints: number;
  /** How much longer a lap takes than in F1. */
  lapFactor: number;
  /** What everything costs and pays, against F2, and what a manager earns. */
  money: number; wage: number;
  /** Drivers: the rating that costs nothing, the rating of the weakest newcomers and how young they are, and the age at which a driver without a contract has to go. */
  par: number; newcomer: number; newcomerAge: number; lastAge: number;
  /** Super licence points for the final places, from the FIA table. */
  licence: number[];
};

const driver = (name: string, rating: number, potential: number, age: number): LeagueStartDriver => ({ name, rating, potential, age });
const team = (name: string, color: string, rating: number, ...drivers: [LeagueStartDriver, LeagueStartDriver]): LeagueTeam => ({ name, color, rating, drivers });

const round = (name: string, venue: string, date: string, dateIso: string, temperature: number, country = 'Italy'): StartRace => ({ name, title: name, country, circuit: venue, venue, date, dateIso, temperature });

export const LEAGUES: Record<LeagueId, League> = {
  F2: {
    id: 'F2',
    year: 2027,
    teams: [
      team('Campos Racing', '#2f6bff', 84, driver('Ugo Ugochukwu', 73, 83, 20), driver('Théophile Naël', 71, 80, 20)),
      team('Rodin Motorsport', '#5fb3a8', 82, driver('Brando Badoer', 68, 77, 21), driver('Noel León', 75, 82, 22)),
      team('Invicta Racing', '#f5c22e', 81, driver('Freddie Slater', 75, 87, 18), driver('Noah Strømsted', 72, 80, 20)),
      team('MP Motorsport', '#ff6b1a', 80, driver('Laurens van Hoepen', 75, 81, 21), driver('Martinius Stenshorne', 74, 81, 21)),
      team('DAMS', '#1fa0e0', 78, driver('Sebastián Montoya', 72, 77, 22), driver('Hiyu Yamakoshi', 67, 75, 20)),
      team('ART Grand Prix', '#b9bcc7', 77, driver('Tuukka Taponen', 72, 80, 20), driver('Tasanapol Inthraphuvasak', 72, 78, 21)),
      team('Trident', '#3f6fe8', 75, driver('James Wharton', 68, 75, 21), driver('John Bennett', 67, 72, 23)),
      team('Hitech', '#dfe3ea', 74, driver('Joshua Dürksen', 75, 80, 23), driver('Roman Bilinski', 68, 73, 23)),
      team('Van Amersfoort Racing', '#ff8a3d', 71, driver('Mari Boya', 72, 77, 23), driver('Rafael Villagómez', 66, 69, 25)),
      team('Prema Racing', '#e0202f', 70, driver('Sho Tsuboi', 73, 74, 31), driver('Nicola Lacorte', 64, 73, 19)),
      team('LN4 Fusion', '#c7f03c', 67, driver('Emerson Fittipaldi Jr.', 68, 77, 20), driver('Oliver Goethe', 72, 77, 22)),
    ],
    rounds: ['Bahrain', 'Saudi Arabian', 'Australian', 'Canadian', 'Monaco', 'British', 'Austrian', 'Italian', 'Madrid', 'Azerbaijan', 'Turkish', 'Mexico City', 'Qatar', 'Abu Dhabi'],
    sprintKm: 120, featureKm: 170,
    sprintPoints: [10, 8, 6, 5, 4, 3, 2, 1], polePoints: 2, fastestLapPoints: 1,
    lapFactor: 1.13,
    money: 1, wage: 1, par: 71, newcomer: 63, newcomerAge: 17, lastAge: 25,
    licence: [40, 40, 40, 30, 20, 10, 8, 6, 4, 3],
  },
  F3: {
    id: 'F3',
    year: 2027,
    // The real teams have three cars. The game has two for everybody, so the third driver of a team is left out.
    teams: [
      team('Campos Racing', '#2f6bff', 84, driver('Mattia Colnaghi', 69, 83, 18), driver('Ernesto Rivera', 67, 80, 18)),
      team('Trident', '#3f6fe8', 83, driver('Kean Nakamura-Berta', 70, 85, 19), driver('Sebastian Wheldon', 67, 81, 18)),
      team('MP Motorsport', '#ff6b1a', 81, driver('Maciej Gładysz', 69, 81, 19), driver('Matteo De Palo', 68, 80, 19)),
      team('ART Grand Prix', '#b9bcc7', 80, driver('Taito Kato', 71, 84, 19), driver('Emanuele Olivieri', 67, 82, 18)),
      team('Van Amersfoort Racing', '#ff8a3d', 78, driver('Enzo Deligny', 68, 79, 18), driver('Rashid Al Dhaheri', 65, 77, 18)),
      team('Rodin Motorsport', '#5fb3a8', 77, driver('Pedro Clerot', 71, 80, 20), driver('Alessandro Giusti', 69, 77, 20)),
      team('Prema Racing', '#e0202f', 75, driver('Jin Nakamura', 68, 79, 19), driver('Alex Powell', 65, 78, 19)),
      team('Hitech', '#dfe3ea', 73, driver('Kanato Le', 66, 74, 21), driver('Michael Shin', 65, 72, 22)),
      team('DAMS', '#1fa0e0', 70, driver('Nandhavud Bhirombhakdi', 63, 73, 20), driver('Gerrard Xie', 62, 72, 20)),
      team('LN4 Fusion', '#c7f03c', 68, driver('James Egozi', 65, 78, 19), driver('Gabriel Gomez', 64, 75, 20)),
    ],
    rounds: ['Bahrain', 'Saudi Arabian', 'Australian', 'Canadian', 'Monaco', 'British', 'Austrian', 'Italian', 'Madrid', 'Turkish'],
    sprintKm: 100, featureKm: 150,
    sprintPoints: [10, 9, 8, 7, 6, 5, 4, 3, 2, 1], polePoints: 2, fastestLapPoints: 1,
    lapFactor: 1.2,
    money: 0.45, wage: 0.55, par: 66, newcomer: 57, newcomerAge: 16, lastAge: 23,
    licence: [30, 25, 20, 15, 12, 9, 7, 5, 3, 2],
  },
  F4: {
    id: 'F4',
    year: 2027,
    // The Italian championship. Its drivers are 15 to 17 years old, so the game invents them.
    teams: [
      team('US Racing', '#2456c8', 84, driver('Ivo Ricci', 58, 84, 17), driver('Jonas Sato', 56, 73, 16)),
      team('Prema Racing', '#e0202f', 83, driver('Mateo Berg', 59, 82, 16), driver('Enzo Petrov', 57, 68, 16)),
      team('R-ace GP', '#f0b429', 80, driver('Gabriel Kovac', 56, 71, 16), driver('Rafael Herrera', 57, 80, 16)),
      team('Van Amersfoort Racing', '#ff8a3d', 78, driver('Jamie Tanaka', 55, 79, 16), driver('Luca Ruiz', 58, 81, 16)),
      team('Trident', '#3f6fe8', 76, driver('Oliver Walker', 57, 74, 17), driver('Emil Sørensen', 59, 70, 15)),
      team('Jenzer Motorsport', '#3fbf6b', 74, driver('Elias Meyer', 57, 72, 17), driver('Santiago Keller', 59, 73, 15)),
      team('PHM Racing', '#c3c8d4', 73, driver('Kai Campbell', 55, 74, 16), driver('Callum Rossi', 54, 67, 16)),
      team('Maffi Racing', '#c04bd8', 71, driver('Finn Novak', 53, 75, 15), driver('Tomás O’Connor', 53, 68, 16)),
      team('LN4 Fusion', '#c7f03c', 70, driver('Oscar Romano', 54, 69, 17), driver('Haruto Marin', 54, 65, 16)),
      team('Mathilda Racing', '#36c5d0', 68, driver('Leo Moretti', 56, 72, 16), driver('Samir Laurent', 54, 68, 15)),
      team('Alpha 54 Racing', '#8a6bff', 67, driver('Diego Janssen', 55, 71, 15), driver('Noah Almeida', 53, 70, 16)),
    ],
    rounds: [],
    races: [
      round('Misano', 'Misano World Circuit', '7–9 May', '2027-05-09', 22),
      round('Vallelunga', 'Autodromo Vallelunga', '25–27 Jun', '2027-06-27', 29),
      round('Mugello', 'Autodromo del Mugello', '23–25 Jul', '2027-07-25', 30),
      round('Misano II', 'Misano World Circuit', '6–8 Aug', '2027-08-08', 30),
      round('Imola', 'Autodromo Enzo e Dino Ferrari, Imola', '10–12 Sep', '2027-09-12', 25),
      round('Monza', 'Autodromo Nazionale Monza', '24–26 Sep', '2027-09-26', 22),
      round('Barcelona', 'Circuit de Barcelona-Catalunya', '8–10 Oct', '2027-10-10', 22, 'Spain'),
    ],
    sprintKm: 85, featureKm: 130,
    sprintPoints: [10, 8, 6, 5, 4, 3, 2, 1], polePoints: 2, fastestLapPoints: 1,
    lapFactor: 1.4,
    money: 0.22, wage: 0.32, par: 60, newcomer: 52, newcomerAge: 15, lastAge: 19,
    licence: [12, 10, 7, 5, 3, 2, 1],
  },
};
/** The leagues below F1, highest first. */
export const LADDER = Object.keys(LEAGUES) as LeagueId[];
export const isLeagueId = (id: unknown): id is LeagueId => typeof id === 'string' && Object.hasOwn(LEAGUES, id);

export function leagueRaces(league: League): StartRace[] {
  if (league.races) return league.races;
  const races = startSeason(league.year).races;
  return league.rounds.map(name => races.find(race => race.name === name)!);
}

/** The sprint race starts with the first ten of qualifying in reverse order. */
export function reversedTopTen<T>(order: readonly T[]): T[] { return [...order.slice(0, 10).reverse(), ...order.slice(10)]; }

/** Everybody has the same car, so a better team is worth much less on the track than in F1. */
export const teamPace = (rating: number): number => Math.round((76 + (rating - 75) * 0.4) * 10) / 10;
/** Every car comes from the same factory. */
export const LEAGUE_RELIABILITY = 86;

const PLACES: Record<string, string> = {
  Australian: 'Australia', Austrian: 'Austria', Belgian: 'Belgium', Brazilian: 'Brazil', British: 'Silverstone', Canadian: 'Canada', Chinese: 'China', Dutch: 'Zandvoort', Hungarian: 'Hungary',
  Italian: 'Monza', Japanese: 'Japan', Malaysian: 'Malaysia', Portuguese: 'Portugal', 'Saudi Arabian': 'Saudi Arabia', Spanish: 'Spain', Turkish: 'Turkey',
};
/** Where a race is, for a sentence without "Grand Prix". */
export const racePlace = (name: string): string => PLACES[name] ?? name;
