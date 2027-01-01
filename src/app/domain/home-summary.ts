import { homeGrid, type HomeGridCar } from './home-grid';
import { SAVE_KEY } from './save-load';
import { DEFAULT_START_SEASON, startSeason } from './start-seasons';

/** What the home screen shows of a career. It is kept next to the save, so the screen does not wait for the game. */
export type HomeSummary = {
  /** There is something to continue: a career, or a manager without a team. */
  started: boolean;
  freeAgent: boolean;
  teamName: string;
  /** Null while there is a career but the game still has to read it. */
  seasonYear: number | null;
  status: string;
  place: string;
  cars: HomeGridCar[];
};
type Store = Pick<Storage, 'getItem' | 'setItem'>;

const KEY = 'gpd-home-summary-v1';
/** Set for one reload: the game then opens on team selection without loading the stored career. Holds which career was put away. */
export const REPLACE_CAREER_KEY = 'gpd-replace-career';

/** Written after each save. Its length ties it to that save, so an imported or restored career never shows old lines. */
export function writeHomeSummary(store: Store, payload: string, summary: HomeSummary): void {
  try { store.setItem(KEY, JSON.stringify({ length: payload.length, summary })); }
  catch { /* No room: the home screen then fills in when the game has loaded. */ }
}

/** What to show before the game has loaded. */
export function readHomeSummary(store: Store): HomeSummary {
  const none: HomeSummary = { started: false, freeAgent: false, teamName: '', seasonYear: null, status: '', place: '', cars: homeGrid(startSeason(DEFAULT_START_SEASON).teams, null, false) };
  try {
    const save = store.getItem(SAVE_KEY);
    if (!save) return none;
    try {
      const { length, summary } = JSON.parse(store.getItem(KEY) ?? '{}');
      if (length === save.length && typeof summary.started === 'boolean' && Array.isArray(summary.cars)) return summary;
    } catch { /* Not readable: treated as missing. */ }
    return { ...none, started: true, status: 'Loading your career…', cars: [] };
  } catch { return none; }
}
