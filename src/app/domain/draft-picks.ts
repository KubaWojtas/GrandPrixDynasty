/**
 * The five picks of draft mode and the cards they offer. Pure functions: the catalogue and the random numbers come
 * from the caller.
 */
export type DraftRole = 'driver1' | 'driver2' | 'reserve' | 'engine' | 'principal';
/** The picks in the order the player makes them. */
export const DRAFT_ROLES: readonly DraftRole[] = ['driver1', 'driver2', 'reserve', 'engine', 'principal'];
export const DRAFT_DRIVER_ROLES = ['driver1', 'driver2', 'reserve'] as const;
export type DraftDriverRole = typeof DRAFT_DRIVER_ROLES[number];

/** `before` is the rating of a driver in the first drafts, when it was another one. `teams` are the other teams that used an engine that year. */
export type DraftCard = { name: string; team: string; season: number; rating: number; color: string; before?: number; teams?: string[] };
/** `careers` holds the years in which a driver raced for each team, and `mates` the team of two drivers who raced side by side, under both names in order of the alphabet. */
export type DraftCatalogue = { drivers: DraftCard[]; engines: DraftCard[]; principals: DraftCard[]; careers: Record<string, Record<string, number[]>>; mates: Record<string, string> };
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

const cardsFor = (catalogue: DraftCatalogue, role: DraftRole): DraftCard[] => role === 'engine' ? catalogue.engines : role === 'principal' ? catalogue.principals : catalogue.drivers;
/** So many cards out of these, each with another name. */
function drawCards(left: DraftCard[], count: number, random: () => number): DraftCard[] {
  const drawn: DraftCard[] = [];
  while (drawn.length < count && left.length) {
    const card = left[Math.floor(random() * left.length)];
    drawn.push(card);
    left = left.filter(other => other.name !== card.name);
  }
  return drawn;
}

/** The open cards of a round in a draft with friends, the best first. A driver someone has is not on the table again. */
export function openCards(catalogue: DraftCatalogue, role: DraftRole, taken: readonly string[], count: number, random: () => number): DraftCard[] {
  return drawCards(cardsFor(catalogue, role).filter(card => !taken.includes(card.name)), count, random).sort((a, b) => b.rating - a.rating);
}

/** Three cards for a pick, with three different names. A picked driver never comes back; `not` holds cards to leave out. */
export function draftOptions(catalogue: DraftCatalogue, picks: DraftPicks, role: DraftRole, random: () => number, not: readonly DraftCard[] = []): DraftCard[] {
  const taken = new Set(DRAFT_DRIVER_ROLES.map(driver => picks[driver]?.name));
  return drawCards(cardsFor(catalogue, role).filter(card => !taken.has(card.name) && !not.some(other => sameCard(card, other))), CARDS_PER_PICK, random);
}

/** The driver with this role becomes the reserve, and the reserve takes the seat. */
export const benchDriver = (picks: DraftPicks, role: DraftDriverRole): DraftPicks => ({ ...picks, [role]: picks.reserve, reserve: picks[role] });
/** Your three drivers from best to worst, so they stay in place when another one becomes the reserve. */
export const benchChoice = (picks: DraftPicks): { role: DraftDriverRole; card: DraftCard }[] =>
  DRAFT_DRIVER_ROLES.map(role => ({ role, card: picks[role]! })).sort((a, b) => b.card.rating - a.card.rating || a.card.name.localeCompare(b.card.name));
