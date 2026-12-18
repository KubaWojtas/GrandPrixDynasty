/**
 * The hidden scores behind a driver's personality, each from 1 to 20. The player only sees the personality that fits
 * them best. On track a driver behaves like a mix, so two hotheads are not the same.
 */
import { basePersonality, drivingStyle, PERSONALITIES, type OnTrackStyle, type Personality } from './driver-mindset';
import type { HiddenPersonalityTrait } from '../app.models';

export const HIDDEN_SCORES = ['professionalism', 'ambition', 'pressure', 'temperament', 'teamwork'] as const;
export type HiddenScore = typeof HIDDEN_SCORES[number];
/** Pressure: how well they cope with it. Temperament: how calm they stay. */
export type HiddenScores = Record<HiddenScore, number>;

const TYPICAL: Record<Personality, HiddenScores> = {
  'The Perfectionist': { professionalism: 18, ambition: 13, pressure: 9, temperament: 13, teamwork: 10 },
  'The Team Player': { professionalism: 13, ambition: 8, pressure: 12, temperament: 14, teamwork: 18 },
  'The Ambitious Star': { professionalism: 12, ambition: 18, pressure: 13, temperament: 9, teamwork: 5 },
  'The Hothead': { professionalism: 9, ambition: 13, pressure: 7, temperament: 4, teamwork: 8 },
  'The Veteran': { professionalism: 15, ambition: 7, pressure: 16, temperament: 17, teamwork: 11 },
  'The Future Champion': { professionalism: 15, ambition: 16, pressure: 18, temperament: 12, teamwork: 12 },
};

const within = (value: number, low: number, high: number): number => Math.max(low, Math.min(high, value));

/** `nameSeed` is the same in every career, `careerSeed` differs: the same driver is never exactly the same person twice. */
export function hiddenScores(name: string, nameSeed: number, careerSeed: number, shift: Partial<HiddenScores> = {}): HiddenScores {
  const typical = TYPICAL[basePersonality(name, nameSeed)];
  return Object.fromEntries(HIDDEN_SCORES.map((key, index) => {
    const spread = ((careerSeed >>> (index * 6)) % 7) - 3;
    return [key, within(typical[key] + spread + (shift[key] ?? 0), 1, 20)];
  })) as HiddenScores;
}

/** How much of each personality is in a driver; together 1. Nobody is a veteran before turning 30. */
export function personalityMix(scores: HiddenScores, age?: number): { personality: Personality; share: number }[] {
  const weights = PERSONALITIES.filter(personality => personality !== 'The Veteran' || age === undefined || age >= 30).map(personality => {
    const distance = HIDDEN_SCORES.reduce((sum, key) => sum + (scores[key] - TYPICAL[personality][key]) ** 2, 0);
    return { personality, share: Math.exp(-distance / 40) };
  });
  const total = weights.reduce((sum, item) => sum + item.share, 0);
  return weights.map(item => ({ ...item, share: item.share / total })).sort((a, b) => b.share - a.share);
}

export function mixedStyle(scores: HiddenScores, age?: number): OnTrackStyle {
  const mix = personalityMix(scores, age), blend = (key: keyof OnTrackStyle) => Math.round(mix.reduce((sum, item) => sum + item.share * drivingStyle(item.personality)[key], 0) * 1000) / 1000;
  return { attack: blend('attack'), contact: blend('contact'), mistakes: blend('mistakes'), pressurePace: blend('pressurePace'), pressureMistakes: blend('pressureMistakes') };
}

/** Percent of the possible growth that is lost. A professional driver reaches more of the same potential; ambition helps a little. */
export function wastedTalent(scores: HiddenScores): number {
  return within(Math.round((18 - scores.professionalism) * 3.7 + (13 - scores.ambition) * 0.8), 0, 60);
}

const TRAITS: Record<HiddenPersonalityTrait, readonly number[]> = {
  'model-citizen': [18, 12, 15, 16, 16], 'fickle': [6, 11, 8, 9, 9], 'professional': [17, 12, 13, 13, 12], 'perfectionist': [18, 14, 8, 11, 9],
  'resilient': [13, 12, 18, 15, 12], 'workaholic': [16, 17, 11, 11, 9], 'pressure-sensitive': [12, 12, 5, 11, 12], 'ambitious': [12, 19, 13, 9, 7],
  'team-player': [13, 8, 12, 14, 18], 'independent': [11, 12, 13, 9, 4],
};

/** The hidden trait that fits the scores best. It decides how well a driver works with a mentor. */
export function leadingTrait(scores: HiddenScores): HiddenPersonalityTrait {
  const distance = (trait: HiddenPersonalityTrait) => HIDDEN_SCORES.reduce((sum, key, index) => sum + (scores[key] - TRAITS[trait][index]) ** 2, 0);
  return (Object.keys(TRAITS) as HiddenPersonalityTrait[]).reduce((best, trait) => distance(trait) < distance(best) ? trait : best);
}

/** A good mentor makes a driver more professional and calmer under pressure; a bad match does the opposite. */
export function mentoredShift(shift: Partial<HiddenScores> | undefined, good: boolean): Partial<HiddenScores> {
  const step = good ? 2 : -2;
  return cleanShift({ ...shift, professionalism: (shift?.professionalism ?? 0) + step, pressure: (shift?.pressure ?? 0) + step });
}

/** Keeps only what can be a real change, also when it comes out of a save. */
export function cleanShift(value: unknown): Partial<HiddenScores> {
  const given = (value && typeof value === 'object' ? value : {}) as Partial<HiddenScores>;
  return Object.fromEntries(HIDDEN_SCORES.filter(key => Number.isFinite(given[key]) && given[key] !== 0).map(key => [key, within(Math.round(given[key]!), -4, 4)]));
}

const SCOUT_NOTES: Record<HiddenScore, [low: string, high: string]> = {
  professionalism: ['does not always put the work in', 'is very professional'], ambition: ['is content with what they have', 'is very ambitious'],
  pressure: ['struggles under pressure', 'thrives under pressure'], temperament: ['loses their temper quickly', 'stays very calm'], teamwork: ['puts themselves first', 'puts the team first'],
};

/** What a thorough scout notices: only scores that really stand out, never the numbers. */
export function scoutNote(scores: HiddenScores): string {
  const notes = HIDDEN_SCORES.flatMap(key => scores[key] >= 17 ? [SCOUT_NOTES[key][1]] : scores[key] <= 6 ? [SCOUT_NOTES[key][0]] : []);
  return notes.length ? ` According to people who know them, this driver ${notes.length > 1 ? `${notes.slice(0, -1).join(', ')} and ${notes.at(-1)}` : notes[0]}.` : '';
}
