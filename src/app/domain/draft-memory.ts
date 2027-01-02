/** What the home screen shows of draft mode. Apart from the draft itself, so the start of the game stays small. */
export const DRAFT_KEY = 'gpd-draft-season-v1';

/** Some browsers refuse storage altogether; asking for it only on use keeps that inside the checks below. */
export const browserStorage: Pick<Storage, 'getItem' | 'setItem'> = {
  getItem: key => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
};

export function storedDraft(storage: Pick<Storage, 'getItem'>): any {
  try { return JSON.parse(storage.getItem(DRAFT_KEY) ?? 'null'); } catch { return null; }
}
/** The best score, also when the rest of the stored draft is damaged. */
export function readBest(storage: Pick<Storage, 'getItem'>): number | null {
  const best = storedDraft(storage)?.best;
  return Number.isFinite(best) ? best : null;
}

/** Your draft groups as they were last seen, so they show without waiting for Firebase. */
export type GroupCard = { name: string; status: string; turn: boolean };
const KEY = 'gpd-draft-groups';
export function readGroupCards(storage: Pick<Storage, 'getItem'>): GroupCard[] {
  try { const cards = JSON.parse(storage.getItem(KEY) ?? '[]'); return Array.isArray(cards) ? cards.filter(card => typeof card?.name === 'string').map(({ name, status, turn }) => ({ name, status: typeof status === 'string' ? status : '', turn: turn === true })) : []; } catch { return []; }
}
export function writeGroupCards(storage: Pick<Storage, 'setItem'>, cards: GroupCard[]): void {
  try { storage.setItem(KEY, JSON.stringify(cards)); } catch { /* Then the home screen offers to start or join one. */ }
}

/** How far you have watched the season of the last draft in a group. Everyone goes at their own speed, so it stays in this browser. */
export type GroupSeason = { seed: string; round: number };
const SEASONS_KEY = 'gpd-draft-group-seasons';
function storedSeasons(storage: Pick<Storage, 'getItem'>): Record<string, GroupSeason> {
  try { const seasons = JSON.parse(storage.getItem(SEASONS_KEY) ?? '{}'); return seasons && typeof seasons === 'object' ? seasons : {}; } catch { return {}; }
}
export function readGroupSeason(storage: Pick<Storage, 'getItem'>, code: string): GroupSeason | null {
  const season = storedSeasons(storage)[code];
  return typeof season?.seed === 'string' && Number.isInteger(season.round) ? season : null;
}
export function writeGroupSeason(storage: Pick<Storage, 'getItem' | 'setItem'>, code: string, season: GroupSeason): void {
  try { storage.setItem(SEASONS_KEY, JSON.stringify({ ...storedSeasons(storage), [code]: season })); } catch { /* Then a reload starts the season again. */ }
}
