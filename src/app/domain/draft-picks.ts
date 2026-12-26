/**
 * The five picks of draft mode and the cards they offer. Pure functions: the catalogue and the random numbers come
 * from the caller.
 */
export type DraftRole = 'driver1' | 'driver2' | 'reserve' | 'engine' | 'principal';
/** The picks in the order the player makes them. */
export const DRAFT_ROLES: readonly DraftRole[] = ['driver1', 'driver2', 'reserve', 'engine', 'principal'];
export const DRAFT_DRIVER_ROLES = ['driver1', 'driver2', 'reserve'] as const;

export type DraftCard = { name: string; team: string; season: number; rating: number; color: string };
export type DraftCatalogue = { drivers: DraftCard[]; engines: DraftCard[]; principals: DraftCard[] };
export type DraftPicks = Partial<Record<DraftRole, DraftCard>>;

const CARDS_PER_PICK = 3;

export function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** The generator the career uses, so the same text always gives the same numbers. */
export function draftRandom(seed: string): () => number {
  let state = hash(seed);
  return () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 4294967296; };
}

export const sameCard = (a: DraftCard, b: DraftCard): boolean => a.name === b.name && a.team === b.team && a.season === b.season;

/** Three cards for a pick, with three different names. A picked driver never comes back; `not` holds cards to leave out. */
export function draftOptions(catalogue: DraftCatalogue, picks: DraftPicks, role: DraftRole, random: () => number, not: readonly DraftCard[] = []): DraftCard[] {
  const cards = role === 'engine' ? catalogue.engines : role === 'principal' ? catalogue.principals : catalogue.drivers;
  const taken = new Set(DRAFT_DRIVER_ROLES.map(driver => picks[driver]?.name));
  let left = cards.filter(card => !taken.has(card.name) && !not.some(other => sameCard(card, other)));
  const options: DraftCard[] = [];
  while (options.length < CARDS_PER_PICK && left.length) {
    const card = left[Math.floor(random() * left.length)];
    options.push(card);
    left = left.filter(other => other.name !== card.name);
  }
  return options;
}
