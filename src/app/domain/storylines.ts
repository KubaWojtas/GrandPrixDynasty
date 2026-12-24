/**
 * Storylines: conversations by mail that start from something that happened, take a few steps and are remembered for
 * the whole career. This file knows the rules every story shares; a story itself (when it fits, its texts and its
 * endings) lives in its own file, such as story-no-renewal.ts.
 */
import { ENGINE_POWER } from './circuit-profiles';

export interface StoryOption { key: string; label: string }
export interface StoryMessage { from: 'them' | 'you'; text: string }
/** One building block of a mail, with the versions to choose from. The first block also gives the subject. */
export interface LetterPart { key: string; versions: { subject?: string; body: string }[] }

export interface RunningStory {
  id: string; kind: string; person: string; cause: string; year: number;
  /** Whose turn it is: yours to answer the mail, or theirs to reply on `replyIso`. */
  waitingFor: 'you' | 'them';
  answers: string[]; thread: StoryMessage[]; mailId: string; replyIso: string;
  /** The sum both sides talk about, fixed when the story starts. In 'car-say': 1 when the part came before his reply. */
  amount: number;
  /** The teammate it is about, when the story is about both. In a car story the rival, or the second area. */
  other?: string;
  /** What a car story is about: the id of a part or a package, or an area of the car. */
  about?: string;
}
export interface PastStory { kind: string; person: string; cause: string; year: number; answers: string[]; ending: string; other?: string }
export interface StoryPromise {
  person: string; type: 'upgrade' | 'pay' | 'number-one' | 'lead' | 'training' | 'say' | 'sponsor-result' | 'sponsor-driver' | 'sponsor-race' | 'junior-seat' | 'junior-reserve' | 'junior-practice'; text: string; year: number;
  /** Last race (counted over the whole career) to keep it, for an upgrade. For 'lead' the race after which the results decide. */
  dueRace: number;
  /** The part of the car the upgrade has to be for; without it any part counts. For a sponsor the driver or the race. */
  area?: string;
  /** For a sponsor: the place to reach, and what it costs when you do not. */
  place?: number; stake?: number;
  /** For a driver a sponsor wants: he already drove for you, and you talked to him. */
  own?: boolean; met?: boolean;
  /** The yearly salary you offered, for pay, or the bonus from a sponsor. */
  amount: number; status: 'open' | 'kept' | 'broken';
}
/** What a car story changes for a while. It ends after `untilRace` (counted over the career), and all but a head start also end with `year`. */
export interface StoryEffect {
  type: 'reliability' | 'head-start' | 'ban' | 'car-limit' | 'stand-in' | 'staff-rating';
  /** Points of reliability or of a staff rating, or the percentage by which the chance of a failed test drops, or millions off the spending limit. */
  amount: number;
  untilRace: number; year: number;
  /** The area whose next part has the head start, the package that the FIA does not allow, or the job of a staff member. */
  area?: string;
  /** Why, for the car page or the Staff page. */
  text?: string;
  /** The id of the assistant who stands in, or of the staff member with another rating. */
  person?: string;
}
/** Something you agreed with the owner. It ends with `untilYear`, or when the team or the owner changes. */
export interface OwnerAgreement {
  /** A place this season for money, top three places over some seasons, or a driver to sign or to talk to. */
  type: 'target' | 'plan' | 'sign' | 'talk';
  year: number; untilYear: number;
  position: number; amount: number;
  /** Seasons that counted for a plan, or 1 when you had the talk. */
  met: number;
  person: string;
}
export interface StorylineState {
  running: RunningStory[]; past: PastStory[]; promises: StoryPromise[];
  /** How often each text was used in this career. */
  uses: Record<string, number>;
  /** Races finished in this career, and that number when the last story started. */
  races: number; lastStart: number | null;
  effects: StoryEffect[];
  agreements: OwnerAgreement[];
  /** Per team that changed its engine: the new supplier, the one before, and the first season with the new one. */
  engines: Record<string, { supplier: string; before: string; from: number }>;
}

export const MAX_RUNNING_STORIES = 2;
export const RACES_BETWEEN_STORIES = 3;
/** Seasons a story rests before it can happen to someone else. */
export const STORY_REST_SEASONS = 3;
export const UPGRADE_PROMISE_RACES = 8;
/** Races he has to stay ahead of his teammate before you owe him number one status. */
export const LEAD_PROMISE_RACES = 6;

/** What a driver story knows about him. */
export interface StoryFacts {
  name: string; team: string; teammate: string; personality: string; matePersonality: string; ambition: string;
  loyalty: number; morale: number; motivation: number; age: number;
  /** Points ahead of his teammate this season. */
  lead: number;
  /** Races he finished ahead of his teammate, out of the races both finished. */
  wins: number; duels: number;
  /** Year of the last promise you broke or kept with him, or 0. */
  brokenYear: number; keptYear: number; kept: number; broken: number;
  /** Last season he drove for you. */
  lastYear: number;
  budget: number;
}
/** One story: its mails, your answers and how it can end. `roll` runs from 0 to 99. */
export interface StoryScript<F = StoryFacts> {
  /** Every reason and every ending, with the line about it on the driver page. */
  causes: Record<string, string>; endings: Record<string, string>;
  opening(cause: string, f: F): LetterPart[];
  options(cause: string, f: F): StoryOption[];
  /** The mail in which he wants another answer, or null when his next mail is his decision. */
  reply?(cause: string, answers: readonly string[], f: F): { letter: LetterPart[]; options: StoryOption[] } | null;
  ending(cause: string, answers: readonly string[], f: F, roll: number): string;
  letter(cause: string, ending: string, f: F): LetterPart[];
}
export const PROUD: readonly string[] = ['The Hothead', 'The Ambitious Star'];
/** A chance never becomes certain in either direction. */
export const chance = (value: number): number => Math.max(3, Math.min(92, Math.round(value)));
export const body = (...texts: string[]) => texts.map(text => ({ body: text }));
export const surname = (name: string): string => name.split(' ').slice(-1)[0];

/** One line about a promise from an earlier time, only when there was one. */
export function memory(f: { brokenYear: number; keptYear: number }): LetterPart[] {
  if (f.brokenYear) return [{ key: 'memory-broken', versions: body(
    `You also broke a promise to me in ${f.brokenYear}. I have not forgotten that.`,
    `And I still think about ${f.brokenYear}, when you did not keep your word.`,
    `It does not help that your promise in ${f.brokenYear} came to nothing.`) }];
  if (f.keptYear) return [{ key: 'memory-kept', versions: body(
    `You kept your word in ${f.keptYear}, so you deserve to hear this from me first.`,
    `I remember that you did what you promised in ${f.keptYear}. That is why I am writing to you myself.`,
    `You were honest with me in ${f.keptYear}, so I will be honest with you.`) }];
  return [];
}

export const emptyStorylines = (): StorylineState => ({ running: [], past: [], promises: [], uses: {}, races: 0, lastStart: null, effects: [], agreements: [], engines: {} });

export function canStart(state: StorylineState, wish: { kind: string; person: string; year: number; /** The same person may tell it again after the rest. */ repeats?: boolean }): boolean {
  if (state.running.length >= MAX_RUNNING_STORIES || state.running.some(story => story.person === wish.person)) return false;
  if (state.lastStart !== null && state.races - state.lastStart < RACES_BETWEEN_STORIES) return false;
  return ![...state.running, ...state.past].some(story => story.kind === wish.kind
    && ((!wish.repeats && story.person === wish.person) || wish.year - story.year <= STORY_REST_SEASONS));
}

/** The version with the fewest uses in this career, and counts it. `seed` settles a tie. */
export function pickText(uses: Record<string, number>, key: string, versions: number, seed: number): number {
  const used = (index: number) => uses[`${key}#${index}`] ?? 0;
  const all = Array.from({ length: versions }, (_, index) => index);
  const least = Math.min(...all.map(used));
  const open = all.filter(index => used(index) === least);
  const pick = open[Math.abs(Math.floor(seed)) % open.length];
  uses[`${key}#${pick}`] = least + 1;
  return pick;
}

const isText = (value: unknown): value is string => typeof value === 'string';
const list = (value: unknown): any[] => Array.isArray(value) ? value.filter(item => item && typeof item === 'object') : [];
const count = (value: unknown): number => Number.isFinite(value) && (value as number) >= 0 ? Math.floor(value as number) : 0;

export function restoreStorylines(raw: any): StorylineState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return emptyStorylines();
  const known = (item: any) => isText(item.kind) && isText(item.person) && isText(item.cause) && Number.isFinite(item.year);
  const texts = (value: unknown): string[] => Array.isArray(value) ? value.filter(isText) : [];
  return {
    running: list(raw.running).filter(item => known(item) && isText(item.id) && ['you', 'them'].includes(item.waitingFor)).slice(0, MAX_RUNNING_STORIES).map(item => ({
      id: item.id, kind: item.kind, person: item.person, cause: item.cause, year: item.year, waitingFor: item.waitingFor, answers: texts(item.answers),
      thread: list(item.thread).filter(line => ['them', 'you'].includes(line.from) && isText(line.text)).map(line => ({ from: line.from, text: line.text })),
      mailId: isText(item.mailId) ? item.mailId : '', replyIso: isText(item.replyIso) ? item.replyIso : '', amount: count(item.amount), ...(isText(item.other) ? { other: item.other } : {}), ...(isText(item.about) ? { about: item.about } : {}),
    })),
    past: list(raw.past).filter(item => known(item) && isText(item.ending)).map(item => ({ kind: item.kind, person: item.person, cause: item.cause, year: item.year, answers: texts(item.answers), ending: item.ending, ...(isText(item.other) ? { other: item.other } : {}) })),
    promises: list(raw.promises).filter(item => isText(item.person) && isText(item.text) && ['upgrade', 'pay', 'number-one', 'lead', 'training', 'say', 'sponsor-result', 'sponsor-driver', 'sponsor-race', 'junior-seat', 'junior-reserve', 'junior-practice'].includes(item.type) && ['open', 'kept', 'broken'].includes(item.status))
      .map(item => ({ person: item.person, type: item.type, text: item.text, year: count(item.year), dueRace: count(item.dueRace), amount: count(item.amount), status: item.status, ...(isText(item.area) ? { area: item.area } : {}), ...(count(item.place) ? { place: count(item.place) } : {}), ...(count(item.stake) ? { stake: count(item.stake) } : {}), ...(item.own === true ? { own: true } : {}), ...(item.met === true ? { met: true } : {}) })),
    uses: raw.uses && typeof raw.uses === 'object' ? Object.fromEntries(Object.entries(raw.uses).filter((entry): entry is [string, number] => count(entry[1]) > 0).map(([key, value]) => [key, count(value)])) : {},
    races: count(raw.races),
    lastStart: Number.isFinite(raw.lastStart) ? count(raw.lastStart) : null,
    effects: list(raw.effects).filter(item => ['reliability', 'head-start', 'ban', 'car-limit', 'stand-in', 'staff-rating'].includes(item.type) && Number.isFinite(item.amount) && Math.abs(item.amount) <= 100 && Number.isFinite(item.year))
      .map(item => ({ type: item.type, amount: item.amount, untilRace: count(item.untilRace), year: item.year, ...(isText(item.area) ? { area: item.area } : {}), ...(isText(item.text) ? { text: item.text } : {}), ...(isText(item.person) ? { person: item.person } : {}) })),
    agreements: list(raw.agreements).filter(item => ['target', 'plan', 'sign', 'talk'].includes(item.type) && Number.isFinite(item.year) && Number.isFinite(item.untilYear))
      .map(item => ({ type: item.type, year: item.year, untilYear: item.untilYear, position: count(item.position), amount: count(item.amount), met: count(item.met), person: isText(item.person) ? item.person : '' })),
    engines: raw.engines && typeof raw.engines === 'object' ? Object.fromEntries(Object.entries(raw.engines as Record<string, any>).filter(([, deal]) => deal && deal.supplier in ENGINE_POWER && deal.before in ENGINE_POWER && count(deal.from)).map(([team, deal]) => [team, { supplier: deal.supplier, before: deal.before, from: count(deal.from) }])) : {},
  };
}
