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

/** How you handle his home race. Without a choice the crowd has its normal effect. */
export type HomeChoice = 'enjoy' | 'quiet';
export type HomeChoices = { race: string; drivers: Record<string, HomeChoice> };
export const noHomeChoices = (): HomeChoices => ({ race: '', drivers: {} });
export const HOME_CHOICES: readonly { key: HomeChoice; label: string; detail: string }[] = [
  { key: 'enjoy', label: 'Let him enjoy it', detail: 'He meets the fans. A little faster, but slightly more mistakes.' },
  { key: 'quiet', label: 'Keep him quiet', detail: 'Less pressure, and less lift: half of what the crowd does.' },
];
/** From the save. */
export function restoreHomeChoices(raw: unknown): HomeChoices {
  const data = raw as Partial<HomeChoices> | null | undefined;
  if (!data || typeof data.race !== 'string' || !data.drivers || typeof data.drivers !== 'object') return noHomeChoices();
  return { race: data.race, drivers: Object.fromEntries(Object.entries(data.drivers).filter(([, choice]) => choice === 'enjoy' || choice === 'quiet')) };
}

/** Good form lifts him, bad form weighs on him. */
export type Form = -1 | 0 | 1;
/** `behind`: for each recent race how many places he finished behind what his car should do. */
export function formFrom(behind: readonly number[]): Form {
  const average = behind.reduce((sum, places) => sum + places, 0) / (behind.length || 1);
  return average <= -2 ? 1 : average >= 2 ? -1 : 0;
}

/** Seconds a lap, below zero is faster, and the share of extra mistakes. */
export type Effect = { pace: number; mistakes: number };
/** `title`: the pressure of the title fight, which he feels anyway. `expected`: his car should finish in the points. */
export type HomeSituation = { personality: string; composure: number; style: OnTrackStyle; title: number; form: Form; expected: boolean; choice?: HomeChoice };

/** What is added to the home pressure when everybody expects points. */
const EXPECTED_PRESSURE = 0.15;
const FORM: Effect = { pace: -0.01, mistakes: -0.04 };
const ENJOY: Effect = { pace: -0.015, mistakes: 0.08 };

/** What the crowd does: pressure, which works through his character, and a direct part from his form and your choice. */
export function crowdEffect(i: HomeSituation): { pressure: number; direct: Effect } {
  const calm = i.choice === 'quiet' ? 0.5 : 1, fans = i.choice === 'enjoy' ? 1 : 0;
  // Title fight and crowd together never go above the full pressure.
  const pressure = Math.max(0, Math.min(1 - i.title, HOME_PRESSURE + (i.expected ? EXPECTED_PRESSURE : 0))) * calm;
  return { pressure, direct: { pace: FORM.pace * i.form * calm + ENJOY.pace * fans, mistakes: FORM.mistakes * i.form * calm + ENJOY.mistakes * fans } };
}
const underPressure = (i: HomeSituation, pressure: number): Effect => ({ pace: pressurePace(i.personality, i.composure, pressure, i.style), mistakes: pressure * i.style.pressureMistakes });

/** Everything together, against the same race away from home. */
export function crowdTotal(i: HomeSituation): Effect {
  const { pressure, direct } = crowdEffect(i), title = i.title * i.style.pressureMistakes;
  return { pace: underPressure(i, pressure).pace + direct.pace, mistakes: (1 + title + pressure * i.style.pressureMistakes) * (1 + direct.mistakes) / (1 + title) - 1 };
}
/** The reasons apart, before your choice. */
export function crowdParts(i: HomeSituation): { character: Effect; form: Effect; expectations: Effect } {
  const plain = { ...i, choice: undefined }, base = crowdEffect({ ...plain, form: 0, expected: false }).pressure;
  return { character: underPressure(i, base), form: { pace: FORM.pace * i.form, mistakes: FORM.mistakes * i.form }, expectations: underPressure(i, crowdEffect(plain).pressure - base) };
}

type Verdict = 'lift' | 'pressure' | 'both' | 'none';
function verdict({ pace, mistakes }: Effect, least = 1): Verdict {
  const faster = pace < -0.005 * least, slower = pace > 0.005 * least, wilder = mistakes > 0.02 * least, calmer = mistakes < -0.02 * least;
  return (faster && wilder) || (slower && calmer) ? 'both' : slower || wilder ? 'pressure' : faster || calmer ? 'lift' : 'none';
}
const TAGS: Record<Verdict, { tag: string; tone: string }> = { lift: { tag: 'Lift', tone: 'good' }, pressure: { tag: 'Pressure', tone: 'warn' }, both: { tag: 'Both', tone: 'soft' }, none: { tag: 'No effect', tone: 'soft' } };
/** One reason counts from a smaller effect than the whole. */
export const effectTag = (effect: Effect): { tag: string; tone: string } => TAGS[verdict(effect, 0.3)];

export const crowdTitle = (total: Effect): string => ({ lift: 'Lifted by the crowd', pressure: 'The crowd weighs on him', both: 'It can go either way', none: 'The crowd changes little' })[verdict(total)];
/** For example "0.02 s a lap faster, 8% more mistakes". */
export function crowdNumbers({ pace, mistakes }: Effect): string {
  const seconds = Math.abs(pace).toFixed(2), percent = Math.round(Math.abs(mistakes) * 100);
  return `${seconds === '0.00' ? 'No time won or lost' : `${seconds} s a lap ${pace < 0 ? 'faster' : 'slower'}`}, ${percent ? `${percent}% ${mistakes > 0 ? 'more' : 'fewer'} mistakes` : 'no more mistakes than usual'}`;
}
/** The place on the scale, from 0 to 100. Ten percent of mistakes weigh as much as a hundredth of a second a lap. */
export function scaleAt({ pace, mistakes }: Effect): number {
  return Math.round(Math.max(0, Math.min(100, 50 - (pace + mistakes * 0.1) / 0.06 * 50)));
}

/** One line before his home race. */
export function homeLine(name: string, total: Effect): string {
  const effect = { lift: 'The crowd lifts him.', pressure: 'The crowd puts extra pressure on him.', both: total.pace < 0 ? 'The crowd makes him faster, but also more likely to make a mistake.' : 'The crowd makes him slower, but also more careful.', none: 'The crowd does not change how he drives.' }[verdict(total)];
  return `Home race for ${name}. ${effect}`;
}
