/**
 * Storylines: conversations by mail that start from something that happened, take a few steps and are remembered for
 * the whole career. This file knows the rules every story shares; a story itself (when it fits, its texts and its
 * endings) lives in its own file, such as story-no-renewal.ts.
 */
export interface StoryOption { key: string; label: string }
export interface StoryMessage { from: 'them' | 'you'; text: string }
/** One building block of a mail, with the versions to choose from. The first block also gives the subject. */
export interface LetterPart { key: string; versions: { subject?: string; body: string }[] }

export interface RunningStory {
  id: string; kind: string; person: string; cause: string; year: number;
  /** Whose turn it is: yours to answer the mail, or theirs to reply on `replyIso`. */
  waitingFor: 'you' | 'them';
  answers: string[]; thread: StoryMessage[]; mailId: string; replyIso: string;
  /** The sum both sides talk about, fixed when the story starts. */
  amount: number;
}
export interface PastStory { kind: string; person: string; cause: string; year: number; answers: string[]; ending: string }
export interface StoryPromise {
  person: string; type: 'upgrade' | 'pay' | 'number-one'; text: string; year: number;
  /** Last race (counted over the whole career) to keep it, for an upgrade. */
  dueRace: number;
  /** The yearly salary you offered, for pay. */
  amount: number; status: 'open' | 'kept' | 'broken';
}
export interface StorylineState {
  running: RunningStory[]; past: PastStory[]; promises: StoryPromise[];
  /** How often each text was used in this career. */
  uses: Record<string, number>;
  /** Races finished in this career, and that number when the last story started. */
  races: number; lastStart: number | null;
}

export const MAX_RUNNING_STORIES = 2;
export const RACES_BETWEEN_STORIES = 3;
/** Seasons a story rests before it can happen to someone else. */
export const STORY_REST_SEASONS = 3;
export const UPGRADE_PROMISE_RACES = 8;

export const emptyStorylines = (): StorylineState => ({ running: [], past: [], promises: [], uses: {}, races: 0, lastStart: null });

export function canStart(state: StorylineState, wish: { kind: string; person: string; year: number }): boolean {
  if (state.running.length >= MAX_RUNNING_STORIES || state.running.some(story => story.person === wish.person)) return false;
  if (state.lastStart !== null && state.races - state.lastStart < RACES_BETWEEN_STORIES) return false;
  return ![...state.running, ...state.past].some(story => story.kind === wish.kind
    && (story.person === wish.person || wish.year - story.year <= STORY_REST_SEASONS));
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
      mailId: isText(item.mailId) ? item.mailId : '', replyIso: isText(item.replyIso) ? item.replyIso : '', amount: count(item.amount),
    })),
    past: list(raw.past).filter(item => known(item) && isText(item.ending)).map(item => ({ kind: item.kind, person: item.person, cause: item.cause, year: item.year, answers: texts(item.answers), ending: item.ending })),
    promises: list(raw.promises).filter(item => isText(item.person) && isText(item.text) && ['upgrade', 'pay', 'number-one'].includes(item.type) && ['open', 'kept', 'broken'].includes(item.status))
      .map(item => ({ person: item.person, type: item.type, text: item.text, year: count(item.year), dueRace: count(item.dueRace), amount: count(item.amount), status: item.status })),
    uses: raw.uses && typeof raw.uses === 'object' ? Object.fromEntries(Object.entries(raw.uses).filter((entry): entry is [string, number] => count(entry[1]) > 0).map(([key, value]) => [key, count(value)])) : {},
    races: count(raw.races),
    lastStart: Number.isFinite(raw.lastStart) ? count(raw.lastStart) : null,
  };
}
