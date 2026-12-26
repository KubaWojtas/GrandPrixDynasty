/**
 * A draft in progress. It has its own place in the browser storage, so it can never touch the career save.
 */
import { DRAFT_ROLES, draftOptions, draftRandom, sameCard } from './draft-picks';
import type { DraftCard, DraftCatalogue, DraftPicks, DraftRole } from './draft-picks';

export const DRAFT_KEY = 'gpd-draft-season-v1';

/** Some browsers refuse storage altogether; asking for it only on use keeps that inside the checks below. */
export const browserStorage: Pick<Storage, 'getItem' | 'setItem'> = {
  getItem: key => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
};

/** `round` of a season that was played race by race to its end. */
export const SEASON_PLAYED = 25;

/**
 * `options` are the cards on offer now, `seasons` counts the seasons run with these picks, `best` is the best score ever.
 * `round` is the race on screen when the season is played race by race, and 0 when it ran in one go.
 */
export type DraftState = { seed: string; picks: DraftPicks; options: DraftCard[]; rerolled: boolean; teamName: string; seasons: number; round: number; best: number | null };

/** The pick the player makes now, or null when all five are made. */
export function nextRole(state: Pick<DraftState, 'picks'>): DraftRole | null {
  return DRAFT_ROLES.find(role => !state.picks[role]) ?? null;
}

function offer(state: DraftState, catalogue: DraftCatalogue, not?: readonly DraftCard[]): DraftCard[] {
  const role = nextRole(state);
  return role ? draftOptions(catalogue, state.picks, role, draftRandom(`${state.seed}|${role}|${state.rerolled ? 'second' : 'first'}`), not) : [];
}

export function newDraft(catalogue: DraftCatalogue, seed: string, best: number | null): DraftState {
  const state: DraftState = { seed, picks: {}, options: [], rerolled: false, teamName: '', seasons: 0, round: 0, best };
  return { ...state, options: offer(state, catalogue) };
}

export function pickCard(state: DraftState, catalogue: DraftCatalogue, card: DraftCard): DraftState {
  const role = nextRole(state);
  if (!role || !state.options.some(option => sameCard(option, card))) return state;
  const next: DraftState = { ...state, picks: { ...state.picks, [role]: card }, rerolled: false };
  return { ...next, options: offer(next, catalogue) };
}

/** Three other cards, once per pick. */
export function rerollCards(state: DraftState, catalogue: DraftCatalogue): DraftState {
  if (state.rerolled || !nextRole(state)) return state;
  const next: DraftState = { ...state, rerolled: true };
  return { ...next, options: offer(next, catalogue, state.options) };
}

const isCard = (card: any): card is DraftCard => !!card && typeof card.name === 'string' && typeof card.team === 'string'
  && typeof card.color === 'string' && Number.isFinite(card.season) && Number.isFinite(card.rating);

function parsed(storage: Pick<Storage, 'getItem'>): any {
  try { return JSON.parse(storage.getItem(DRAFT_KEY) ?? 'null'); } catch { return null; }
}

/** The stored draft, or null when there is none or when it is damaged. */
export function readDraft(storage: Pick<Storage, 'getItem'>): DraftState | null {
  const saved = parsed(storage);
  if (!saved || typeof saved.seed !== 'string' || !saved.picks || typeof saved.picks !== 'object' || !Array.isArray(saved.options) || !saved.options.every(isCard)) return null;
  const made = DRAFT_ROLES.filter(role => saved.picks[role]);
  // Picks are made in order, and there are cards on offer until the last one is made.
  if (!made.every((role, index) => role === DRAFT_ROLES[index] && isCard(saved.picks[role]))) return null;
  if ((made.length === DRAFT_ROLES.length) !== (saved.options.length === 0)) return null;
  const whole = (value: unknown): number => Math.max(0, Math.floor(Number(value) || 0));
  return {
    seed: saved.seed, picks: Object.fromEntries(made.map(role => [role, saved.picks[role]])), options: saved.options, rerolled: saved.rerolled === true,
    teamName: typeof saved.teamName === 'string' ? saved.teamName : '', seasons: whole(saved.seasons), round: Math.min(SEASON_PLAYED, whole(saved.round)), best: readBest(storage),
  };
}

/** The best score, also when the rest of the stored draft is damaged. */
export function readBest(storage: Pick<Storage, 'getItem'>): number | null {
  const best = parsed(storage)?.best;
  return Number.isFinite(best) ? best : null;
}

/** False when the browser refuses to store it: the draft goes on, but a reload loses it. */
export function writeDraft(storage: Pick<Storage, 'setItem'>, state: DraftState): boolean {
  try { storage.setItem(DRAFT_KEY, JSON.stringify(state)); return true; } catch { return false; }
}
