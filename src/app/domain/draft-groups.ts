/**
 * Draft with friends: everyone picks in turn from the same open cards, and then all teams race each other in one season.
 * The group keeps only the order and the picks. Every screen works the teams and the races out from that, so nobody can send in a score.
 */
import { AccountProblem, problemText } from './account-save';
import { chemistry } from './draft-chemistry';
import { benchDriver, DRAFT_ROLES, draftRandom, openCards } from './draft-picks';
import type { DraftCard, DraftCatalogue, DraftDriverRole, DraftPicks, DraftRole } from './draft-picks';
import { DRAFT_TEAM_COLOR, placeWord, realTeams, simulateSharedSeason, type DraftSeasonResult } from './draft-season';
import { SEASON_PLAYED } from './draft-state';
import { DRAFT_VERSION } from './draft-memory';
import type { GroupCard } from './draft-memory';

export const GROUP_SIZE = 8;
export const NAME_LENGTH = 24;
export const PICK_SECONDS = 60;
/** So many cards more than players are open in a round, so the last one still has a choice. `firestore.rules` counts on it too. */
export const SPARE_CARDS = 4;

/** `seats` are the players in the order of the first round, which turns around every round. `picks` are the places of the picked cards on the table. `round` is the race the whole group is at, and not there before the first one.
 * `bench` says for players who changed it which of their three picks is the reserve. `version` is the one of the cards and races, and not there in the first drafts. */
export type GroupDraft = { seed: string; seats: string[]; picks: number[]; round?: number; bench?: Record<string, DraftDriverRole>; version?: number };
/** `order` holds the players as they joined: the first one starts the drafts. `at` is when the turn began, by the clock of the server. `me` is your own id in this group. */
export type DraftGroup = { code: string; name: string; order: string[]; players: Record<string, { name: string }>; past: GroupDraft[]; draft: GroupDraft | null; at: number; me: string };

/** Letters and digits that are not mistaken for each other. */
const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const newCode = (): string => {
  let code = '';
  // Values past the last whole set of letters are skipped, so every letter is as likely.
  while (code.length < 8) for (const value of crypto.getRandomValues(new Uint8Array(16))) if (value < 248 && code.length < 8) code += CODE_LETTERS[value % CODE_LETTERS.length];
  return code;
};
/** What a player typed, without the dash and the spaces. Empty when it cannot be a code. */
export function readCode(text: string): string {
  const code = text.toUpperCase().replace(/[\s-]/g, '');
  return code.length === 8 && [...code].every(letter => CODE_LETTERS.includes(letter)) ? code : '';
}
export const showCode = (code: string): string => `${code.slice(0, 4)}-${code.slice(4)}`;
export const cleanName = (name: string): string => name.trim().replace(/\s+/g, ' ').slice(0, NAME_LENGTH);

/** Whose turn it is: 1, 2, 3 and then 3, 2, 1, so nobody always picks first. */
export const seatOfPick = (seats: number, pick: number): number => Math.floor(pick / seats) % 2 ? seats - 1 - pick % seats : pick % seats;
export const allPicked = ({ seats, picks }: GroupDraft): boolean => picks.length >= seats.length * DRAFT_ROLES.length;

/** False for a draft from before the cards or races changed: its teams are known, its season is not. */
export const playable = ({ version }: GroupDraft): boolean => version === DRAFT_VERSION;
/** The drivers as they were rated in the first drafts, because the picks are places in the order of those ratings. */
const firstCards = (catalogue: DraftCatalogue): DraftCatalogue => ({ ...catalogue, drivers: catalogue.drivers.map(card => ({ ...card, rating: card.before ?? card.rating })) });

export type TableCard = { card: DraftCard; seat: number | null };
/** `round` counts from 0. `cards` are the open cards of this round, and `seat` whose turn it is, both of the last round when the draft is done. */
export type DraftTable = { teams: DraftPicks[]; round: number; role: DraftRole; cards: TableCard[]; seat: number; last: { seat: number; card: DraftCard } | null; done: boolean };

/** The draft as it lies on the table after these picks. */
export function draftTable(catalogue: DraftCatalogue, draft: GroupDraft): DraftTable {
  if (!draft.version) catalogue = firstCards(catalogue);
  const { seed, seats, picks } = draft, teams: DraftPicks[] = seats.map(() => ({})), drivers: string[] = [];
  let cards: TableCard[] = [], last: DraftTable['last'] = null;
  const round = Math.min(Math.floor(picks.length / seats.length), DRAFT_ROLES.length - 1);
  for (let now = 0; now <= round; now++) {
    const role = DRAFT_ROLES[now];
    cards = openCards(catalogue, role, drivers, seats.length + SPARE_CARDS, draftRandom(`${seed}|${role}|open`)).map(card => ({ card, seat: null }));
    for (const [index, place] of picks.slice(now * seats.length, (now + 1) * seats.length).entries()) {
      const seat = seatOfPick(seats.length, now * seats.length + index), taken = cards[place];
      taken.seat = seat;
      teams[seat][role] = taken.card;
      last = { seat, card: taken.card };
      if (now < 3) drivers.push(taken.card.name);
    }
  }
  const done = allPicked(draft);
  return { teams: done ? teams.map((team, index) => benchDriver(team, draft.bench?.[seats[index]] ?? 'reserve')) : teams, round, role: DRAFT_ROLES[round], cards, seat: seatOfPick(seats.length, Math.min(picks.length, seats.length * DRAFT_ROLES.length - 1)), last, done };
}
/** How the cards of a round lie on the screen: in a random order that is the same for everyone. The places themselves stay from best to worst, because `firestore.rules` counts on that. */
export function tableOrder({ seed }: GroupDraft, { role, cards }: DraftTable): number[] {
  const random = draftRandom(`${seed}|${role}|order`);
  return cards.map((_, place) => ({ place, lot: random() })).sort((a, b) => a.lot - b.lot).map(({ place }) => place);
}
/** The best card that is left. The cards lie from best to worst. */
export const bestLeft = ({ cards }: DraftTable): number => cards.findIndex(({ seat }) => seat === null);

/** Colours that no real team has. Your own team is gold, as in a draft on your own. */
export const FRIEND_COLORS = ['#c58bff', '#7fd6a0', '#c6e24a', '#ffb59e', '#e064d4', '#b98a5a', '#f2e6a0', '#5fa8ad'];
export type GroupSeat = { id: string; name: string; color: string; own: boolean };
/** Who sits where. Someone who left the group keeps the team, without the name. */
export const seatsOf = ({ players, me }: DraftGroup, ids: string[]): GroupSeat[] =>
  ids.map((id, index) => ({ id, name: players[id]?.name ?? `Player ${index + 1}`, color: id === me ? DRAFT_TEAM_COLOR : FRIEND_COLORS[index], own: id === me }));

/** The season of a draft in which everyone has picked, told for your team. */
export function groupSeason(catalogue: DraftCatalogue, group: DraftGroup, draft: GroupDraft): DraftSeasonResult {
  const { teams } = draftTable(catalogue, draft), seats = seatsOf(group, draft.seats);
  return simulateSharedSeason(seats.map(({ name, color }, index) => ({ name, color, picks: teams[index] as Required<DraftPicks>, chemistry: chemistry(catalogue, teams[index]) })), draft.seats.indexOf(group.me), `${draft.seed}|season`);
}
export const seasonDone = ({ round }: GroupDraft): boolean => round === SEASON_PLAYED;
/** The words above the teams of a draft that cannot be raced any more. */
export const EARLIER_DRAFT = { title: 'From an earlier version', note: 'The draft has changed since, so this one has no result.' };
/** The words above the teams until the season is finished. */
export function seasonTitle(group: DraftGroup, { seats, round }: GroupDraft): { title: string; note: string } {
  if (round) return { title: 'The season is going on', note: `Round ${round} of ${SEASON_PLAYED - 1}. ${seats.includes(group.me) ? 'Everyone sees the same race.' : 'You had no team in this draft. The result shows here when the season is finished.'}` };
  return { title: 'All teams are picked', note: `${fieldText(seats.length)} Everyone sees the same race at the same time.` };
}

/** `place` is the one in the championship, and null while the season is not to be told yet. `chemistry` is null for a draft from before there was any. */
export type GroupRow = GroupSeat & { picks: DraftPicks; chemistry: number | null; place: number | null; points: number; wins: number };
/** The players of a draft with their teams: from best to worst with a season, and otherwise as they sit. */
export function groupRows(catalogue: DraftCatalogue, group: DraftGroup, draft: GroupDraft, season: DraftSeasonResult | null): GroupRow[] {
  const { teams } = draftTable(catalogue, draft);
  const rows = seatsOf(group, draft.seats).map((seat, index): GroupRow => {
    const standing = season?.drafted[index];
    return { ...seat, picks: teams[index], chemistry: playable(draft) ? chemistry(catalogue, teams[index]) : null, place: standing ? season!.constructors.indexOf(standing) + 1 : null, points: standing?.points ?? 0, wins: standing?.wins ?? 0 };
  });
  return season ? rows.sort((a, b) => a.place! - b.place!) : rows;
}

/** Who won a draft. It never changes, and working it out takes a season, so it is kept. */
const winners = new Map<string, string>();
function winner(catalogue: DraftCatalogue, group: DraftGroup, draft: GroupDraft): string {
  return winners.get(draft.seed) ?? winners.set(draft.seed, groupRows(catalogue, group, draft, groupSeason(catalogue, group, draft))[0].id).get(draft.seed)!;
}

const COUNT = ['Nobody', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven'];
const count = (number: number): string => COUNT[number].toLowerCase();
const ROLE_NAMES: Record<DraftRole, [string, string]> = {
  driver1: ['first driver', 'first drivers'], driver2: ['second driver', 'second drivers'], reserve: ['reserve driver', 'reserve drivers'], engine: ['engine', 'engines'], principal: ['team principal', 'team principals'],
};
const cardName = ({ name, season }: DraftCard): string => `${name} ${season}`;

export function lobbyTitle({ order }: DraftGroup): { title: string; note: string } {
  return { title: order.length === 1 ? 'Invite your friends' : `${COUNT[order.length]} players have joined`, note: 'Send the link or the code to your friends. Two to eight players can join, without an account.' };
}
/** Who your teams will race. */
export const fieldText = (players: number): string => `Your teams race ${count(realTeams(players).length)} real teams on the 2027 grid.`;

/** The words above and below the open cards. */
export function pickTitle(seats: GroupSeat[], { seat, round, role, last }: DraftTable): { title: string; note: string; after: string } {
  const now = seats[seat], [one, more] = ROLE_NAMES[role], own = seats.findIndex(player => player.own), turn = (index: number): number => round % 2 ? seats.length - 1 - index : index;
  const note = `Round ${round + 1} of ${DRAFT_ROLES.length}: ${now.own ? `your ${one}` : more}.${last ? ` ${seats[last.seat].own ? 'You' : seats[last.seat].name} picked ${cardName(last.card)}.` : ''}`;
  let after = 'Press another card to change your mind. Once you confirm, your pick is final.';
  if (own < 0) after = 'This draft had started when you joined. You can take part in the next one.';
  else if (turn(own) > turn(seat)) after = turn(own) === turn(seat) + 1 ? 'You are next.' : `Your turn comes after ${seats[turn(turn(own) - 1)].name}.`;
  else if (!now.own) {
    const final = seats[turn(seats.length - 1)], next = DRAFT_ROLES[round + 1];
    after = next ? `After ${final.name}, round ${round + 2} starts: the ${ROLE_NAMES[next][1]}. ${final.name} then picks first, and you are ${placeWord(seats.length - turn(own))}.` : `After ${final.name}, the season can start.`;
  }
  return { title: now.own ? 'Your pick' : `${now.name} is picking`, note, after };
}

/** What the season of a draft brought. `drafts` are the ones you know the end of. */
export function resultTitle(catalogue: DraftCatalogue, group: DraftGroup, rows: GroupRow[], drafts: GroupDraft[]): { title: string; note: string } {
  const [best] = rows, own = rows.findIndex(row => row.own), won = (id: string): number => drafts.filter(draft => playable(draft) && winner(catalogue, group, draft) === id).length;
  const drafted = (number: number): string => `${number} ${number === 1 ? 'draft' : 'drafts'}`;
  const mine = own < 0 ? 'You had no team in this draft.' : `You finish ${placeWord(rows[own].place!)}${own ? `, ${placeWord(own + 1)} of the ${count(rows.length)} of you` : ''}.`;
  const total = best.own ? `You have won ${drafted(won(best.id))}.` : `${best.name} has won ${drafted(won(best.id))}, you ${won(group.me) || 'none'}.`;
  return { title: `${best.own ? 'You win' : `${best.name} wins`} the ${best.place === 1 ? 'title' : 'draft'}`, note: `${mine} ${total}` };
}
export const winsText = (wins: number): string => wins ? `${wins} ${wins === 1 ? 'win' : 'wins'}` : 'No wins';

/** What the home screen shows of your groups: first where something waits for you. */
export const groupCards = (groups: DraftGroup[]): GroupCard[] => groups.map((group): GroupCard => {
  const { name, draft } = group, going = !!draft && !allPicked(draft), season = !!draft && !going && !seasonDone(draft) && playable(draft);
  return { name, turn: going || season, status: going ? 'A draft is going on.' : season ? draft.round ? 'The season is going on.' : 'The season can start.' : 'Waiting for the next draft.' };
}).sort((a, b) => Number(b.turn) - Number(a.turn));

const PROBLEMS: Readonly<Record<string, string>> = {
  'permission-denied': 'The group did not accept this. It may have changed: refresh and try again.',
  'not-found': 'This group does not exist any more.',
  'resource-exhausted': 'The groups are busy today. Try again tomorrow.',
  unavailable: 'The group could not be reached. Check your connection and try again.',
  'auth/network-request-failed': 'The group could not be reached. Check your connection and try again.',
  'auth/operation-not-allowed': 'Playing without an account is not open yet.',
  'auth/admin-restricted-operation': 'Playing without an account is not open yet.',
  'auth/too-many-requests': 'Too many tries. Wait a few minutes and try again.',
};
/** What went wrong, in words for the player. */
export function groupProblem(error: unknown): string {
  if (error instanceof AccountProblem) return error.message;
  const code = String((error as { code?: unknown } | null)?.code ?? '').replace('firestore/', '');
  return PROBLEMS[code] ?? (problemText(error).startsWith('Your account could not be reached') ? PROBLEMS['unavailable'] : 'That did not work. Try again later.');
}
