import { historyKey } from './driver-history';
import { type OnTrackStyle, pressurePace } from './driver-mindset';

/** The country each real driver races for, written as in the calendar. A driver who is not listed has no known home. */
const REAL: Record<string, readonly string[]> = {
  Australia: ['Oscar Piastri', 'James Wharton'],
  Brazil: ['Gabriel Bortoleto', 'Rafael Câmara', 'Emerson Fittipaldi Jr.', 'Pedro Clerot'],
  Canada: ['Lance Stroll'],
  Denmark: ['Noah Strømsted'],
  Finland: ['Valtteri Bottas', 'Tuukka Taponen'],
  France: ['Esteban Ocon', 'Isack Hadjar', 'Pierre Gasly', 'Théophile Naël', 'Enzo Deligny', 'Alessandro Giusti'],
  Germany: ['Nico Hülkenberg', 'Oliver Goethe'],
  Italy: ['Kimi Antonelli', 'Brando Badoer', 'Nicola Lacorte', 'Matteo De Palo', 'Emanuele Olivieri'],
  Japan: ['Yuki Tsunoda', 'Hiyu Yamakoshi', 'Sho Tsuboi', 'Kean Nakamura-Berta', 'Taito Kato', 'Kanato Le'],
  Mexico: ['Sergio Pérez', 'Noel León', 'Rafael Villagómez', 'Ernesto Rivera'],
  Monaco: ['Charles Leclerc'],
  Netherlands: ['Max Verstappen', 'Laurens van Hoepen'],
  'New Zealand': ['Liam Lawson'],
  Norway: ['Martinius Stenshorne'],
  Argentina: ['Franco Colapinto'],
  Colombia: ['Sebastián Montoya'],
  Paraguay: ['Joshua Dürksen'],
  Poland: ['Roman Bilinski', 'Maciej Gładysz'],
  'South Korea': ['Michael Shin'],
  Spain: ['Carlos Sainz', 'Fernando Alonso', 'Mari Boya'],
  Thailand: ['Alex Albon', 'Tasanapol Inthraphuvasak', 'Nandhavud Bhirombhakdi'],
  'United Arab Emirates': ['Rashid Al Dhaheri'],
  'United Kingdom': ['Lando Norris', 'Lewis Hamilton', 'George Russell', 'Oliver Bearman', 'Arvid Lindblad', 'Freddie Slater'],
  'United States': ['Ugo Ugochukwu', 'Sebastian Wheldon', 'James Egozi'],
};
/** Invented drivers come from where their surname does. These are all the surnames the game gives out. */
const SURNAMES: Record<string, readonly string[]> = {
  Australia: ['Walker'], Belgium: ['De Wilde', 'Dubois'], Brazil: ['Silva'], Bulgaria: ['Petrov'], Canada: ['Campbell'], Croatia: ['Kovac'], 'Czech Republic': ['Novak'],
  Denmark: ['Sørensen', 'Lind'], Finland: ['Virtanen'], France: ['Moreau', 'Laurent', 'Martin'], Germany: ['Fischer', 'Meyer'], Hungary: ['Varga'], India: ['Sharma'], Ireland: ['O’Connor'],
  Italy: ['Rossi', 'Ricci', 'Moretti', 'Romano'], Japan: ['Sato', 'Tanaka', 'Nakamura'], Lebanon: ['Haddad'], Mexico: ['Herrera'], Netherlands: ['Janssen', 'Visser'], Norway: ['Berg'],
  Poland: ['Nowak'], Portugal: ['Costa', 'Almeida'], Serbia: ['Petrovic'], Spain: ['Marin', 'Ruiz'], Sweden: ['Lindberg', 'Andersson'], Switzerland: ['Keller'],
  'United Kingdom': ['Bennett', 'Mercer', 'Bell'], 'United States': ['Cole'],
};
const byKey = (countries: Record<string, readonly string[]>) => new Map(Object.entries(countries).flatMap(([country, names]) => names.map(name => [historyKey(name), country] as const)));
const COUNTRY_BY_NAME = byKey(REAL), COUNTRY_BY_SURNAME = byKey(SURNAMES);

/** Where a driver is at home, or '' when nobody knows. */
export function homeCountry(name: string): string {
  const key = historyKey(name);
  // A name that was given out twice ends in a number.
  return COUNTRY_BY_NAME.get(key) ?? COUNTRY_BY_SURNAME.get(key.replace(/^\S+ /, '').replace(/ \d+$/, '')) ?? '';
}

/** How heavily the home crowd weighs on a driver, where a title fight at its worst is 1. */
export const HOME_PRESSURE = 0.5;

/** What a home race adds to the mood after the race. */
export function homeMorale(finish: number, out: boolean): number { return out ? -2 : finish >= 1 && finish <= 3 ? 3 : 0; }

/** One line before his home race. `pressure` is what the crowd adds to what he already feels. */
export function homeLine(name: string, personality: string, composure: number, pressure: number, style: OnTrackStyle): string {
  const pace = pressurePace(personality, composure, pressure, style), mistakes = pressure * style.pressureMistakes;
  const faster = pace < -0.005, wilder = mistakes > 0.02;
  const effect = pace > 0.005 || (wilder && !faster) ? 'The crowd puts extra pressure on him.'
    : faster ? (wilder ? 'The crowd makes him faster, but also more likely to make a mistake.' : 'The crowd lifts him.')
    : mistakes < -0.02 ? 'The crowd lifts him.' : 'The crowd does not change how he drives.';
  return `Home race for ${name}. ${effect}`;
}
