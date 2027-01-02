/** One moment of a full-screen film: the drawing and the words beside it. */
export type FilmTone = '' | 'good' | 'bad';
export type FilmFrame = { art: string; kick: string; head: string; tone: FilmTone; sub: string; facts: { label: string; value: string; tone?: FilmTone }[] };

export const clamp = (x: number, low = 0, high = 1): number => Math.min(high, Math.max(low, x));
/** How far `t` is between two moments, from 0 to 1. */
export const part = (t: number, from: number, to: number): number => clamp((t - from) / (to - from));
export const mix = (a: number, b: number, share: number): number => a + (b - a) * share;
export const easeOut = (x: number): number => 1 - Math.pow(1 - x, 4);
export const easeInOut = (x: number): number => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
export const num = (value: number): string => value.toFixed(1);
/** Names and team colours can be typed by a player, and a film is drawn as markup. */
export const safe = (text: string): string => text.replace(/[&<>"']/g, sign => `&#${sign.charCodeAt(0)};`);
export const short = (text: string, most: number): string => text.length > most ? `${text.slice(0, most - 1).trimEnd()}…` : text;
/** The own row of a list: a tint of the team colour. */
export const ownTint = (color: string): string => `color-mix(in srgb,${color} 20%,#121722)`;
