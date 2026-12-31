/**
 * Driver traits: what a driver has learned, on top of the type he is (see driver-types.ts). A trait only counts in its
 * own moment of a race. Pure functions: no Angular, no component state.
 */
import type { DriverSkill, DriverSkills } from './driver-types';

export const DRIVER_TRAITS = ['first-lap-hero', 'reads-the-rain', 'tyre-saver', 'hard-to-pass', 'cool-head', 'cracks-under-pressure'] as const;
export type DriverTrait = (typeof DRIVER_TRAITS)[number];
export type TraitProgress = Partial<Record<DriverTrait, number>>;
export type TraitState = { traits: DriverTrait[]; progress: TraitProgress };

/** `edge` is added to the skill while the moment lasts. `wire` is what the race wire says when the trait is at work. */
export const TRAITS: Record<DriverTrait, { label: string; text: string; skill: DriverSkill; edge: number; wire: string }> = {
  'first-lap-hero': { label: 'First-lap hero', text: 'Wins places at the start and at a restart.', skill: 'starts', edge: 10, wire: 'wins places at the start again' },
  'reads-the-rain': { label: 'Reads the rain', text: 'Finds grip on a wet track sooner than others.', skill: 'wetWeather', edge: 5, wire: 'finds grip in the rain where others slide' },
  'tyre-saver': { label: 'Tyre saver', text: 'His tyres last longer in a long stint.', skill: 'tyreManagement', edge: 5, wire: 'still has life in his old tyres' },
  'hard-to-pass': { label: 'Hard to pass', text: 'Keeps a quicker car behind him.', skill: 'defending', edge: 8, wire: 'closes every door' },
  'cool-head': { label: 'Cool head', text: 'Makes fewer mistakes in the last laps and in a title fight.', skill: 'composure', edge: 10, wire: 'stays calm in a close fight' },
  'cracks-under-pressure': { label: 'Cracks under pressure', text: 'Makes more mistakes in the last laps and in a title fight.', skill: 'composure', edge: -10, wire: 'makes a mistake under pressure' },
};
export const MAX_TRAITS = 3;
/** The laps before the flag in which a close car means pressure, and how close in seconds. */
export const PRESSURE_LAPS = 10;
export const PRESSURE_GAP = 1.5;
/** From this tyre age a stint is long. */
export const LONG_STINT = 18;

const OPPOSITE: Partial<Record<DriverTrait, DriverTrait>> = { 'cool-head': 'cracks-under-pressure', 'cracks-under-pressure': 'cool-head' };

/** What the traits add to a skill. Composure only counts under pressure, the caller says when that is. */
export function traitEdge(traits: readonly DriverTrait[], skill: DriverSkill): number {
  return traits.reduce((sum, trait) => sum + (TRAITS[trait].skill === skill ? TRAITS[trait].edge : 0), 0);
}

/** Real drivers of the F1 grid. An empty list means none yet. */
const KNOWN: Record<string, DriverTrait[]> = {
  'Max Verstappen': ['reads-the-rain', 'cool-head'], 'Lewis Hamilton': ['reads-the-rain', 'tyre-saver'], 'Fernando Alonso': ['first-lap-hero', 'hard-to-pass'],
  'Oscar Piastri': ['cool-head'], 'Lando Norris': ['tyre-saver'], 'Sergio Perez': ['tyre-saver'], 'Alex Albon': ['tyre-saver'], 'Carlos Sainz': ['hard-to-pass'],
  'Esteban Ocon': ['hard-to-pass'], 'Lance Stroll': ['first-lap-hero'], 'Nico Hulkenberg': ['reads-the-rain'], 'Valtteri Bottas': ['cool-head'], 'Charles Leclerc': [],
  'George Russell': [], 'Kimi Antonelli': [], 'Isack Hadjar': [], 'Liam Lawson': [], 'Arvid Lindblad': [], 'Yuki Tsunoda': [], 'Oliver Bearman': [], 'Pierre Gasly': [],
  'Franco Colapinto': [], 'Gabriel Bortoleto': [], 'Daniel Ricciardo': [],
};

/** Others start with none to two traits that fit their skills. Nobody starts with a weakness: that comes from his races. */
export function startingTraits(name: string, skills: DriverSkills, rating: number, seed: number): DriverTrait[] {
  const known = KNOWN[name.normalize('NFD').replace(/[\u0300-\u036f]/g, '')];
  if (known) return [...known];
  return DRIVER_TRAITS.filter((trait, index) => TRAITS[trait].edge > 0 && skills[TRAITS[trait].skill] - rating >= 5 && ((seed >>> (index * 4)) % 16) < 6).slice(0, 2);
}

/** One lap of one car, as far as it says something about the driver. Gaps are in seconds; null when there is no car. */
export type TraitLap = { lap: number; position: number; tyreAge: number; pitStops: number; wet: boolean; ahead: number | null; behind: number | null; /** The car behind him. */ chaser?: string; mistake: boolean };
/** What a race showed about a driver: 1 for each trait he raced like. */
export type TraitEvidence = Partial<Record<DriverTrait, number>>;

export const underPressure = (lap: number, totalLaps: number, ahead: number | null, behind: number | null): boolean =>
  lap > totalLaps - PRESSURE_LAPS && Math.min(ahead ?? Infinity, behind ?? Infinity) <= PRESSURE_GAP;

export function raceEvidence(grid: number, laps: readonly TraitLap[], totalLaps: number): TraitEvidence {
  const seen: TraitEvidence = {}, first = laps[0];
  if (!first) return seen;
  const won = grid - first.position;
  if (won >= 2 || (won >= 1 && grid <= 4)) seen['first-lap-hero'] = 1;
  const wet = laps.filter(lap => lap.wet);
  // Rain is rare, so a good wet race teaches more.
  if (wet.length >= 8 && (wet[0].position - wet[wet.length - 1].position >= 2 || wet[wet.length - 1].position === 1)) seen['reads-the-rain'] = 2.5;
  const old = laps.filter(lap => !lap.wet && lap.tyreAge >= LONG_STINT), stint = old.filter(lap => lap.pitStops === old[old.length - 1].pitStops);
  if (stint.length >= 6 && stint[stint.length - 1].position < stint[0].position) seen['tyre-saver'] = 1;
  const chased = laps.map((lap, at) => ({ lap, next: laps[at + 1] })).filter(({ lap, next }) => next && lap.behind !== null && lap.behind <= 1);
  const held = chased.filter(({ lap, next }) => next.chaser === lap.chaser).length;
  const passed = chased.filter(({ lap, next }) => next.chaser !== lap.chaser && next.position > lap.position && next.pitStops === lap.pitStops).length;
  // Trains are common, so a car close behind only counts when it stays there for long and hardly anyone gets by.
  if (held >= 16 && passed <= held * 0.1) seen['hard-to-pass'] = 1;
  const tense = laps.filter(lap => underPressure(lap.lap, totalLaps, lap.ahead, lap.behind));
  if (tense.some(lap => lap.mistake)) seen['cracks-under-pressure'] = 1.5;
  else if (tense.length >= 5) seen['cool-head'] = 1;
  return seen;
}

/** Progress of one race that fits the trait, before his skills count. */
const STEP = 14;
/** What fades after a race that did not show the trait. */
const FADE = 2;
/** Progress needed for the first, second and third trait. */
const NEEDED = [100, 180, 320];
/** Unlearning goes faster than learning, or a bad spell would stay with a driver for years. */
const UNLEARN = 60;

/** From 0.4 to 1.6: how well his skills suit a trait, compared with his own level. */
export function traitFit(trait: DriverTrait, skills: DriverSkills, rating: number): number {
  const above = (skills[TRAITS[trait].skill] - rating) * Math.sign(TRAITS[trait].edge);
  return Math.max(0.4, Math.min(1.6, 1 + above / 12));
}

/** What the next trait takes, or losing the opposite one. */
export function progressNeeded(traits: readonly DriverTrait[], trait: DriverTrait): number {
  const opposite = OPPOSITE[trait];
  return opposite && traits.includes(opposite) ? UNLEARN : NEEDED[Math.min(traits.length, NEEDED.length - 1)];
}

/** Adds what a race taught. At most one trait changes per race. */
export function learnFromRace(state: TraitState, evidence: TraitEvidence, skills: DriverSkills, rating: number): TraitState & { learned?: DriverTrait; lost?: DriverTrait } {
  const progress: TraitProgress = {};
  for (const trait of DRIVER_TRAITS) {
    if (state.traits.includes(trait)) continue;
    const opposite = OPPOSITE[trait], against = opposite && evidence[opposite] ? STEP / 2 : 0;
    // A driver who cracks is seldom calm by nature, so his skills do not slow him down while he unlearns it.
    const fit = Math.max(opposite && state.traits.includes(opposite) ? 1 : 0, traitFit(trait, skills, rating));
    const value = (state.progress[trait] ?? 0) + (evidence[trait] ? evidence[trait]! * STEP * fit : -FADE - against);
    if (value > 0) progress[trait] = Math.round(value * 10) / 10;
  }
  const ready = DRIVER_TRAITS.filter(trait => (progress[trait] ?? 0) >= progressNeeded(state.traits, trait));
  for (const trait of ready) {
    const opposite = OPPOSITE[trait];
    if (opposite && state.traits.includes(opposite)) {
      delete progress[trait];
      return { traits: state.traits.filter(item => item !== opposite), progress, lost: opposite };
    }
    if (state.traits.length >= MAX_TRAITS) { progress[trait] = progressNeeded(state.traits, trait); continue; }
    delete progress[trait];
    return { traits: [...state.traits, trait], progress, learned: trait };
  }
  return { traits: state.traits, progress };
}

/** What is changing in a driver, in words. Empty when nothing is close. */
export function learningLine(state: TraitState): string {
  const next = DRIVER_TRAITS.map(trait => ({ trait, share: (state.progress[trait] ?? 0) / progressNeeded(state.traits, trait) }))
    .filter(item => item.share >= 0.4 && (state.traits.length < MAX_TRAITS || state.traits.includes(OPPOSITE[item.trait]!))).sort((a, b) => b.share - a.share)[0];
  if (!next) return '';
  if (next.trait === 'cracks-under-pressure') return state.traits.includes('cool-head') ? 'He is losing his cool head: he made mistakes under pressure lately.' : 'Late pressure is starting to get to him.';
  if (state.traits.includes('cracks-under-pressure') && next.trait === 'cool-head') return 'He is getting calmer under pressure.';
  return `${next.share >= 0.75 ? 'Close to a new trait' : 'Working on a new trait'}: ${TRAITS[next.trait].label.toLowerCase()}.`;
}

/** Keeps only what can be real, also when it comes out of a save. Undefined for a driver from before traits. */
export function restoreTraits(value: any): { traits?: DriverTrait[]; traitProgress?: TraitProgress } {
  if (!Array.isArray(value?.traits)) return {};
  const traits = DRIVER_TRAITS.filter(trait => value.traits.includes(trait)).filter((trait, _, all) => trait !== 'cracks-under-pressure' || !all.includes('cool-head')).slice(0, MAX_TRAITS);
  const saved = value.traitProgress && typeof value.traitProgress === 'object' ? value.traitProgress : {};
  return { traits, traitProgress: Object.fromEntries(DRIVER_TRAITS.filter(trait => Number.isFinite(saved[trait]) && saved[trait] > 0).map(trait => [trait, Math.min(NEEDED[2], saved[trait])])) };
}
