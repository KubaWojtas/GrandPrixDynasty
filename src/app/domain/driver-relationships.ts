/**
 * How two drivers get on, and what that means in contract talks. Pure functions: no Angular, no component state.
 *
 * What really happened between two drivers counts in talks. Without any history there is only an expectation from
 * their personalities: that is shown to the player, but nobody asks for more money because of a guess.
 */
import type { PaddockDriverRelationship, TeammateRelationship } from '../app.models';
import { startingFriction } from './driver-mindset';

export type BondLevel = 'close' | 'good' | 'neutral' | 'tense' | 'hostile';
export type Bond = { level: BondLevel; reason: string; /** False when it is only an expectation. */ known: boolean };
export type StaffFit = 'good' | 'neutral' | 'difficult';

const times = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

export function teammateBond(pair: Pick<TeammateRelationship, 'respect' | 'trust' | 'friction' | 'incidents' | 'sharedPodiums'>): Bond {
  const { friction, trust, respect } = pair;
  const level: BondLevel = friction >= 85 || (friction >= 72 && trust < 38) ? 'hostile' : friction >= 55 ? 'tense'
    : trust >= 70 && friction < 35 ? 'close' : friction <= 12 || (respect >= 58 && friction < 48) ? 'good' : 'neutral';
  const facts = [
    ...(pair.incidents ? [`hit each other ${pair.incidents === 1 ? 'once' : `${pair.incidents} times`}`] : []),
    ...(pair.sharedPodiums ? [`shared ${times(pair.sharedPodiums, 'podium', 'podiums')}`] : []),
  ];
  return { level, known: true, reason: facts.length ? `As teammates they ${facts.join(' and ')}.` : 'Know each other as teammates.' };
}

type PaddockFeelings = Pick<PaddockDriverRelationship, 'respect' | 'warmth' | 'tension' | 'battles' | 'contacts' | 'story'>;
/** Two drivers of different teams who have just met. */
export const NEW_PADDOCK_PAIR = { respect: 48, warmth: 42, tension: 18 };
/** From here it is a real rivalry: the price of a seat next to each other goes up. */
export const SERIOUS_TENSION = 52;
/** Enough for every pair on the grid; after that the least interesting ones are forgotten. */
export const MAX_PADDOCK_PAIRS = 250;

const limit = (value: number) => Math.max(0, Math.min(100, value));

/** Fights for points in one season that turn two drivers into respected rivals. */
export const FIGHTS_FOR_RESPECT = 4;
/** Respect that makes a good relationship (see paddockBond). */
export const GOOD_RESPECT = 68;

/** Only a fight that matters counts: both finish in the points, one place apart. */
export const foughtForPoints = (a: { position: number; status?: string }, b: { position: number; status?: string }): boolean =>
  a.status !== 'DNF' && b.status !== 'DNF' && a.position > 0 && b.position > 0 && Math.max(a.position, b.position) <= 10 && Math.abs(a.position - b.position) <= 1;

/** Each season everything moves a quarter of the way back to how strangers feel: a story without anything new fades in about two seasons. */
export function fadedAfterSeason<T extends Pick<PaddockFeelings, 'respect' | 'warmth' | 'tension'>>(pair: T): T {
  const fade = (value: number, start: number) => value + Math.trunc((start - value) / 4);
  return { ...pair, respect: fade(pair.respect, NEW_PADDOCK_PAIR.respect), warmth: fade(pair.warmth, NEW_PADDOCK_PAIR.warmth), tension: fade(pair.tension, NEW_PADDOCK_PAIR.tension) };
}

/** Two drivers fighting for the title late in a season: it gets personal, and each knows how good the other is. */
export function titleFightFeelings(pair: Pick<PaddockFeelings, 'respect' | 'tension'>): { respect: number; tension: number } {
  return { respect: limit(pair.respect + 4), tension: Math.max(pair.tension, SERIOUS_TENSION) };
}

/** Contact is what makes enemies. Fighting for points without touching builds respect, and in time a friendship. */
export function paddockAfterRace(pair: PaddockFeelings, race: { close: boolean; contact: boolean }): Required<Omit<PaddockFeelings, 'story'>> {
  const clean = race.close && !race.contact;
  return {
    battles: pair.battles + (race.close ? 1 : 0), contacts: (pair.contacts ?? 0) + (race.contact ? 1 : 0),
    respect: limit(pair.respect + (clean ? 3 : 0) - (race.contact ? 5 : 0)),
    warmth: limit(pair.warmth + (clean && pair.tension < 35 ? 1 : 0) - (race.contact ? 8 : 0)),
    tension: limit(pair.tension + (race.contact ? 20 : 0)),
  };
}

type RivalPair = Pick<PaddockDriverRelationship, 'driverA' | 'driverB' | 'tension'>;
/** The driver he has the most tension with, among `others`. Undefined when nothing is serious. */
export function strongestRival<T extends RivalPair>(name: string, pairs: readonly T[], others: ReadonlySet<string>): { pair: T; rival: string } | undefined {
  return pairs.filter(pair => pair.tension >= SERIOUS_TENSION && (pair.driverA === name || pair.driverB === name))
    .map(pair => ({ pair, rival: pair.driverA === name ? pair.driverB : pair.driverA })).filter(({ rival }) => rival !== name && others.has(rival)).sort((a, b) => b.pair.tension - a.pair.tension)[0];
}
/** What finishing ahead of his strongest rival adds to a driver's morale, or behind him takes away. */
export const RIVAL_MORALE = 2;

/** How much there is to remember about a pair. */
export const paddockWeight = (pair: PaddockFeelings): number =>
  Math.abs(pair.tension - NEW_PADDOCK_PAIR.tension) + Math.abs(pair.warmth - NEW_PADDOCK_PAIR.warmth) + (pair.contacts ?? 0) * 5 + pair.battles;

export function paddockBond(pair: PaddockFeelings): Bond {
  const { tension, warmth, respect } = pair;
  const level: BondLevel = tension >= 85 || (tension >= 70 && warmth < 35) ? 'hostile' : tension >= SERIOUS_TENSION ? 'tense'
    : warmth >= 68 && tension < 35 ? 'close' : respect >= 68 ? 'good' : 'neutral';
  const facts = [
    ...(pair.contacts ? [`touched on track ${pair.contacts === 1 ? 'once' : `${pair.contacts} times`}`] : []),
    ...(pair.battles ? [`fought for points ${pair.battles === 1 ? 'once' : `${pair.battles} times`}`] : []),
  ];
  const story = [pair.story ?? '', facts.length ? `They ${facts.join(' and ')}.` : ''].filter(Boolean).join(' ');
  return { level, known: true, reason: story || 'Know each other from the paddock.' };
}

const STRENGTH: Record<BondLevel, number> = { hostile: 4, tense: 3, close: 2, good: 1, neutral: 0 };

/** The bond that counts when two drivers have more than one: trouble weighs more than friendship. */
export function strongestBond(bonds: readonly Bond[]): Bond | null {
  return bonds.reduce<Bond | null>((best, bond) => !best || STRENGTH[bond.level] > STRENGTH[best.level] ? bond : best, null);
}

export const bondStrength = (level: BondLevel): number => STRENGTH[level];

/** What to expect from two drivers without a history, from the personalities everyone can see. */
export function expectedBond(a: string, b: string): Bond {
  const friction = startingFriction(a, b);
  if (friction >= 50) return { level: 'tense', known: false, reason: 'Two big personalities: both want to be the first driver.' };
  if (friction <= 20) return { level: 'good', known: false, reason: 'A team player in the garage keeps things calm.' };
  return { level: 'neutral', known: false, reason: 'No history between them yet.' };
}

export function bondTitle(bond: Bond, other: string): string {
  if (!bond.known) return bond.level === 'tense' ? `Could clash with ${other}` : bond.level === 'good' ? `Should get on with ${other}` : `Neutral about ${other}`;
  return { close: `Friends with ${other}`, good: `Respects ${other}`, neutral: `Neutral about ${other}`, tense: `Tense with ${other}`, hostile: `Cannot stand ${other}` }[bond.level];
}

/** Share added to the asking salary because of the teammate: friends come cheaper, rivals want to be paid for it. */
export function teammateSalaryShift(bond: Bond | null): number {
  return !bond?.known ? 0 : { close: -0.05, good: 0, neutral: 0, tense: 0.06, hostile: 0.12 }[bond.level];
}

/** What the bond does in talks; empty when it changes nothing. A driver who already shares the garage cannot refuse it. */
export function bondInTalks(bond: Bond | null, teammate: string, alreadyTeammates = false): string {
  if (bond?.known && bond.level === 'hostile' && !alreadyTeammates) return `Refuses a seat next to ${teammate}.`;
  const shift = teammateSalaryShift(bond);
  return shift ? `Asks for about ${Math.round(Math.abs(shift) * 100)}% ${shift > 0 ? 'more' : 'less'} salary with ${teammate} as teammate.` : '';
}

export function staffFit(compatibility: number): StaffFit {
  return compatibility >= 3 ? 'good' : compatibility <= -2 ? 'difficult' : 'neutral';
}

/** Without a full scout report one estimate in four is a step off. The same driver always gets the same estimate. */
export function estimatedFit(fit: StaffFit, seed: number): StaffFit {
  if (seed % 4 !== 0) return fit;
  return fit !== 'neutral' ? 'neutral' : (seed >>> 2) % 2 ? 'good' : 'difficult';
}
