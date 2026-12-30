/**
 * A new team you make yourself: it joins the grid as the twelfth team.
 * Pure data and functions: no Angular, no component state.
 */
import { ENGINE_POWER } from './circuit-profiles';

export type OwnTeamDriver = { name: string; rating: number };
export type OwnTeam = { name: string; color: string; engine: string; drivers: [OwnTeamDriver, OwnTeamDriver] };

/** What a new team has to spend before its first season. */
export const OWN_TEAM_MONEY = 40_000_000;
export const OWN_TEAM_RELIABILITY = 76;
export const MAX_TEAM_NAME = 24;
export const OWN_TEAM_COLORS: readonly { name: string; color: string }[] = [
  { name: 'Purple', color: '#a66cff' }, { name: 'Lime', color: '#d4e15f' }, { name: 'Pink', color: '#ff5c9f' }, { name: 'Teal', color: '#1bc1c1' },
  { name: 'Bronze', color: '#c78b49' }, { name: 'Green', color: '#7ddc8f' }, { name: 'Gold', color: '#e5b053' }
];

/** The engines for sale, strongest first. You pay once: the other teams do not pay for their engine either. */
export function ownTeamEngines(): { name: string; power: number; price: number }[] {
  return Object.entries(ENGINE_POWER).map(([name, power]) => ({ name, power, price: (power - 76) * 1_000_000 })).sort((a, b) => b.power - a.power);
}

/** The rating of the new car: always the slowest on the grid, and a little better with a stronger engine. */
export function ownCarRating(engine: string): number { return 74 + ((ENGINE_POWER[engine] ?? 88) - 88) * 0.25; }

const tidy = (name: string): string => name.trim().replace(/\s+/g, ' ');

/** Why this name cannot be used, or '' when it can. Many records are kept per team name, with | between their parts. */
export function ownTeamNameProblem(name: string, taken: readonly string[]): string {
  const text = tidy(name), key = text.toLowerCase();
  if (!text) return 'Give your team a name first.';
  if (text.length > MAX_TEAM_NAME) return `Use at most ${MAX_TEAM_NAME} characters.`;
  if (!/^[\p{L}\p{N}][\p{L}\p{N} .&'-]*$/u.test(text)) return 'Use letters, numbers and spaces only.';
  if (key === 'free agent' || text in {} || taken.some(team => team.toLowerCase() === key)) return 'This name is already taken.';
  return '';
}

export function ownTeam(name: string, color: string, engine: string, drivers: [OwnTeamDriver, OwnTeamDriver]): OwnTeam {
  return { name: tidy(name), color, engine, drivers: drivers.map(driver => ({ name: driver.name, rating: driver.rating })) as [OwnTeamDriver, OwnTeamDriver] };
}

/** The new team of a save, or null when there is none or it cannot be read. */
export function restoredOwnTeam(saved: any): OwnTeam | null {
  const drivers = saved?.drivers;
  if (typeof saved?.name !== 'string' || ownTeamNameProblem(saved.name, [])) return null;
  if (!/^#[0-9a-f]{6}$/i.test(saved.color) || !Object.hasOwn(ENGINE_POWER, saved.engine)) return null;
  if (!Array.isArray(drivers) || drivers.length !== 2 || drivers.some(driver => typeof driver?.name !== 'string' || !Number.isFinite(driver.rating))) return null;
  return ownTeam(saved.name, saved.color, saved.engine, [drivers[0], drivers[1]]);
}
