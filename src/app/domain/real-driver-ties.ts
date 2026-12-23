/**
 * Friendships and rivalries between real drivers that the paddock knows about, as of the end of 2026. A career starts
 * with them, and like every relationship they fade over a few seasons unless something on track renews them.
 * Only well-known ties: drivers who are teammates now get their relationship from the garage instead.
 */

export type RealTie = { a: string; b: string; level: 'close' | 'good' | 'tense'; story: string };

export const REAL_DRIVER_TIES: readonly RealTie[] = [
  { a: 'Lando Norris', b: 'Alex Albon', level: 'close', story: 'Friends since their karting days.' },
  { a: 'George Russell', b: 'Alex Albon', level: 'close', story: 'Friends since they raced each other in karting.' },
  { a: 'Lando Norris', b: 'Carlos Sainz', level: 'close', story: 'Became good friends as teammates at McLaren.' },
  { a: 'Charles Leclerc', b: 'Pierre Gasly', level: 'close', story: 'Friends since childhood.' },
  { a: 'Max Verstappen', b: 'Charles Leclerc', level: 'good', story: 'Rivals since karting, with respect on both sides.' },
  { a: 'Max Verstappen', b: 'Lewis Hamilton', level: 'tense', story: 'Fought a bitter title fight in 2021.' },
  { a: 'Max Verstappen', b: 'George Russell', level: 'tense', story: 'Clashed openly after the 2024 Qatar Grand Prix.' },
  { a: 'Pierre Gasly', b: 'Esteban Ocon', level: 'tense', story: 'Grew up together, then fell out.' },
];

/** How two drivers with a real tie feel about each other at the start. */
export function realTieFeelings(level: RealTie['level']): { respect: number; warmth: number; tension: number } {
  if (level === 'close') return { respect: 62, warmth: 78, tension: 18 };
  if (level === 'good') return { respect: 76, warmth: 44, tension: 30 };
  return { respect: 50, warmth: 30, tension: 66 };
}
