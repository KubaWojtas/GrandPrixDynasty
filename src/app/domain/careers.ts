import { isValidCareerSaveText, type SaveStorage } from './save-load';
import type { HomeSummary } from './home-summary';

/**
 * Several careers in one browser. The career you play stays in `localStorage`, where every save goes. The others wait
 * on the career shelf: a long career fills `localStorage` almost on its own.
 */
export type CareerInfo = {
  id: string;
  /** The name you gave it, or empty: then the team names it. */
  name: string;
  /** When it last changed, as an ISO time. */
  playedAt: string;
  /** What its card shows. Null until the game has read the career once. */
  summary: HomeSummary | null;
};
export type CurrentCareer = Omit<CareerInfo, 'summary'>;

export interface CareerShelf {
  list(): Promise<CareerInfo[]>;
  read(id: string): Promise<string | null>;
  put(info: CareerInfo, save: string): Promise<void>;
  rename(id: string, name: string): Promise<void>;
  remove(id: string): Promise<void>;
}

export const CURRENT_CAREER_KEY = 'gpd-current-career-v1';
export const CAREER_NAME_LENGTH = 40;

/** Not from Math.random: that decides what happens in a career. */
export function newSlotId(): string { return Array.from(crypto.getRandomValues(new Uint8Array(8)), byte => byte.toString(16).padStart(2, '0')).join(''); }

/** Which career is in `localStorage`. Null without a career, and for one from before there could be several. */
export function readCurrent(store: Pick<SaveStorage, 'getItem'>): CurrentCareer | null {
  try {
    const { id, name, playedAt } = JSON.parse(store.getItem(CURRENT_CAREER_KEY) ?? 'null') ?? {};
    return typeof id === 'string' && id ? { id, name: typeof name === 'string' ? name : '', playedAt: typeof playedAt === 'string' ? playedAt : '' } : null;
  } catch { return null; }
}
export function writeCurrent(store: Pick<SaveStorage, 'setItem'>, { id, name, playedAt }: CurrentCareer): void { store.setItem(CURRENT_CAREER_KEY, JSON.stringify({ id, name, playedAt })); }

/** True when there is something to keep: a career, or a manager without a team. The start screen also saves, before either. */
export function holdsCareer(save: string | null): save is string {
  if (!save || !isValidCareerSaveText(save)) return false;
  const parsed = JSON.parse(save);
  return Array.isArray(parsed) ? parsed.length > 0 : !!(parsed.careerStarted || parsed.freeAgent || parsed.completedRaces?.length);
}

/** Puts a career on the shelf and reads it back, because the copy in `localStorage` is overwritten next. */
export async function putAway(shelf: CareerShelf, info: CareerInfo, save: string): Promise<void> {
  await shelf.put(info, save);
  if (await shelf.read(info.id) !== save) throw new Error('The career could not be read back.');
}

/** The careers on the shelf, last played first. A career that is open again may still have an old copy there. */
export async function otherCareers(shelf: CareerShelf, currentId: string): Promise<CareerInfo[]> {
  return (await shelf.list()).filter(career => career.id !== currentId).sort((a, b) => b.playedAt.localeCompare(a.playedAt));
}

export function playedLabel(playedAt: string, now = new Date()): string {
  const played = new Date(playedAt);
  if (Number.isNaN(played.getTime())) return '';
  const day = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;
  const ago = day(now) - day(played);
  return ago <= 0 ? 'Played today' : ago === 1 ? 'Played yesterday' : `Played ${played.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`;
}
