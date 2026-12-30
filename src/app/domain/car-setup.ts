/**
 * Car setup per driver (GPD-38): four settings, each with a window that suits this driver at this circuit.
 * The window comes from the circuit and from how the driver likes his car. Practice laps show where it is:
 * the more laps (and the better the driver's feedback), the narrower and truer the green zone.
 * Settings run from 0 to 100; 50 is a middle-of-the-road setup.
 */
import type { CircuitProfile } from './circuit-profiles';
import type { Random } from './race-environment';
import type { PracticeProgramme } from './friday-practice';

export type SetupKey = 'frontWing' | 'rideHeight' | 'suspension' | 'brakeBias';

export const SETUP_SETTINGS: readonly { key: SetupKey; label: string; low: string; high: string }[] = [
  { key: 'frontWing', label: 'Front wing', low: 'Stable rear', high: 'Sharp front' },
  { key: 'rideHeight', label: 'Ride height', low: 'Low', high: 'High' },
  { key: 'suspension', label: 'Suspension', low: 'Soft', high: 'Stiff' },
  { key: 'brakeBias', label: 'Brake bias', low: 'Rear', high: 'Front' },
];

export type SetupValues = [number, number, number, number];

/** How a driver likes his car: how far each setting moves from the circuit's setup, and how wide his window is. */
export type DriverSetupStyle = { offsets: SetupValues; window: number; likes: string };

/** Drivers whose taste in a car the paddock knows. `window` below 1 means he drives around a setup that is off. */
const KNOWN_STYLES: Record<string, { offsets: SetupValues; window: number; likes?: string }> = {
  'Max Verstappen': { offsets: [18, -14, 6, 0], window: 0.85, likes: 'a very sharp front end and a car that sits low; he lives with a loose rear' },
  'Charles Leclerc': { offsets: [14, 0, 4, -8], window: 1, likes: 'a sharp front end, and brakes that let him attack the entry' },
  'Lewis Hamilton': { offsets: [-8, 4, -8, -12], window: 1, likes: 'a stable rear on the brakes and a softer car over the kerbs' },
  'Fernando Alonso': { offsets: [4, 0, 0, 2], window: 0.65, likes: 'whatever he gets: he drives around almost any balance' },
  'Lando Norris': { offsets: [-12, 6, 0, 4], window: 1.1, likes: 'a stable rear he can trust in fast corners' },
  'Oscar Piastri': { offsets: [2, 0, 4, 0], window: 0.8, likes: 'a calm, neutral car, and he adapts quickly' },
  'George Russell': { offsets: [4, -4, 10, 6], window: 0.95, likes: 'a stiff, precise car with strong braking at the front' },
  'Carlos Sainz': { offsets: [-6, 2, -8, 2], window: 1, likes: 'a smooth, compliant car with a stable rear' },
  'Alex Albon': { offsets: [8, 6, -2, 0], window: 0.95, likes: 'a pointy front end and a bit more ride height over the bumps' },
};

const clamp = (value: number, low = 5, high = 95) => Math.max(low, Math.min(high, value));

/** What the offsets say in words, for drivers without a known style. */
export function likesInWords(offsets: SetupValues): string {
  const [front, height, springs, brakes] = offsets;
  const parts: string[] = [];
  if (front >= 8) parts.push('a sharp front end'); else if (front <= -8) parts.push('a stable rear');
  if (height <= -8) parts.push('a car that sits low'); else if (height >= 8) parts.push('a bit more ride height');
  if (springs >= 8) parts.push('a stiff car'); else if (springs <= -8) parts.push('a soft car over the kerbs');
  if (brakes >= 8) parts.push('the brake bias to the front'); else if (brakes <= -8) parts.push('rear brake bias to turn the car');
  if (!parts.length) return 'a neutral car';
  return parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

/** A driver's setup style: known for famous drivers, otherwise his own, fixed for his whole career. */
export function setupStyleFor(name: string, random: Random): DriverSetupStyle {
  const known = KNOWN_STYLES[name];
  if (known) return { offsets: known.offsets, window: known.window, likes: known.likes ?? likesInWords(known.offsets) };
  const offsets = [0, 0, 0, 0].map(() => Math.round((random() - 0.5) * 32)) as SetupValues;
  return { offsets, window: Math.round((0.85 + random() * 0.3) * 100) / 100, likes: likesInWords(offsets) };
}

/** The setup a circuit asks for, before any driver's taste. */
export function circuitSetup(circuit: CircuitProfile): SetupValues {
  const street = circuit.safetyCar - 1;
  return [
    clamp(50 + (circuit.downforce - 50) * 0.3),
    clamp(50 - (circuit.power - 50) * 0.25 + street * 20),
    clamp(50 + (circuit.power - 50) * 0.2 - street * 25),
    clamp(50 + (circuit.downforce - 50) * 0.15),
  ].map(Math.round) as SetupValues;
}

/** Where this driver's window sits at this circuit this weekend. */
export function idealSetup(circuit: CircuitProfile, style: DriverSetupStyle, random: Random): SetupValues {
  const base = circuitSetup(circuit);
  return base.map((value, i) => Math.round(clamp(value + style.offsets[i] + (random() - 0.5) * 10, 8, 92))) as SetupValues;
}

/** 100 is spot on; every point away costs 1.6, less for a driver who copes with any balance. */
export function setupScore(values: readonly number[], ideal: readonly number[], window: number): number {
  const scores = ideal.map((target, i) => Math.max(0, 100 - Math.abs((values[i] ?? 50) - target) * 1.6 * window));
  return scores.reduce((sum, score) => sum + score, 0) / scores.length;
}

/** Seconds a lap a setup is worth: a score of 80 is an ordinary setup, 100 is worth 0.28 s. */
export function setupSeconds(score: number): number {
  return (score - 80) * 0.014;
}

const LEARNING_RATE: Record<PracticeProgramme, number> = { setup: 1, qualifying: 0.6, longRuns: 0.45, wet: 0.5 };
/** Share of the dry-setup learning a lap on a wet track gives. */
export const WET_TRACK_LEARNING = 0.35;

/**
 * How well the team knows this driver's window, from 0 (no idea) to 0.95, after the sessions run so far.
 * About half after a session of setup work, three quarters after two, and clear after three.
 * `learning` is what the manager gets out of practice: 1 is average.
 */
export function setupKnowledge(runs: readonly { laps: number; programme: PracticeProgramme; wet?: boolean }[], feedback: number, learning = 1): number {
  const skill = Math.max(0.6, 1 + (feedback - 84) * 0.02);
  // Laps on a wet track say little about the dry setup.
  const work = runs.reduce((sum, run) => sum + run.laps * LEARNING_RATE[run.programme] * (run.wet ? WET_TRACK_LEARNING : 1), 0) * skill * learning;
  return Math.min(0.95, 1 - Math.exp(-work / 32));
}

/** What the driver says about one setting after running it: plain when it is far off, only a hint when it is close. */
const FEEDBACK_WORDS: Record<SetupKey, [string, string]> = {
  frontWing: ['it won\'t turn in, the front washes wide', 'too pointy, the rear snaps away'],
  rideHeight: ['too low, it bottoms out over the bumps', 'too high, lazy in the fast corners'],
  suspension: ['too soft, it rolls in the corners', 'too stiff, it jumps over the kerbs'],
  brakeBias: ['the rear steps out under braking', 'it locks the fronts into the slow corners'],
};

export function settingFeedback(key: SetupKey, value: number, ideal: number, feedbackSkill: number): string {
  const off = value - ideal, size = Math.abs(off);
  // A driver who gives poor feedback does not feel a setting that is only a little off.
  if (size < 5 || (size < 12 && feedbackSkill < 78)) return 'Feels right';
  const words = FEEDBACK_WORDS[key][off > 0 ? 1 : 0];
  if (size >= 25) return `Way off: ${words}`;
  if (size >= 12) return words.charAt(0).toUpperCase() + words.slice(1);
  return `A touch: ${words}`;
}

/** What the circuit asks for, in words, for each setting. */
export function trackNeeds(circuit: CircuitProfile): string[] {
  const base = circuitSetup(circuit);
  const say: [string, string, string][] = [
    ['Fast and open: keep the rear stable', 'A balanced front end', 'Twisty: a sharp front end helps'],
    ['Smooth surface: it can sit low', 'Normal ride height', 'Bumps and kerbs: run it higher'],
    ['Kerbs and bumps: a softer car', 'Middle stiffness', 'Fast sweeps: a stiff platform'],
    ['Light braking: bias to the rear', 'Middle brake bias', 'Heavy stops: brake bias forward'],
  ];
  return base.map((value, i) => say[i][value < 45 ? 0 : value > 55 ? 2 : 1]);
}

/** The engineer's first guess before any running: the circuit's setup, with part of the driver's taste. */
export function engineerGuess(circuit: CircuitProfile, style: DriverSetupStyle, engineer: number): number[] {
  const share = Math.max(0.2, Math.min(0.8, (engineer - 50) / 50));
  return circuitSetup(circuit).map((value, i) => Math.round(clamp(value + style.offsets[i] * share, 0, 100)));
}

export type SetupZone = { from: number; to: number; centre: number };

/** The green zone the data show. Little running: wide and maybe a little off. Lots of running: narrow and true. */
export function knownZone(ideal: number, knowledge: number, random: Random): SetupZone {
  const centre = clamp(ideal + (random() - 0.5) * (1 - knowledge) * 30, 0, 100);
  const half = 5 + (1 - knowledge) * 20;
  return { from: Math.round(clamp(centre - half, 0, 100)), to: Math.round(clamp(centre + half, 0, 100)), centre: Math.round(centre) };
}

/** How sure the team is about the setup: how well it sits in the green zones, and how much those zones say. */
export function setupConfidence(values: readonly number[], zones: readonly SetupZone[], knowledge: number): number {
  const fit = zones.map((zone, i) => {
    const value = values[i] ?? 50;
    const outside = value < zone.from ? zone.from - value : value > zone.to ? value - zone.to : 0;
    return Math.max(0, 100 - outside * 3);
  });
  const mean = fit.reduce((sum, score) => sum + score, 0) / Math.max(1, fit.length);
  return Math.round(mean * (0.4 + 0.6 * knowledge));
}

/** How a rival team's setup turns out: better with drivers who give good feedback. 84 on average. */
export function rivalSetupScore(feedback: number, random: Random): number {
  return Math.max(40, Math.min(100, 72 + (feedback - 84) * 0.8 + random() * 24));
}

/** Seconds a Friday lap is slower for the fuel a programme carries: long runs are heavy, qualifying runs light. */
export const PRACTICE_FUEL_SECONDS: Record<PracticeProgramme, number> = { qualifying: 0, setup: 0.7, wet: 0.9, longRuns: 1.5 };
