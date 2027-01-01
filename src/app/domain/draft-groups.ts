/**
 * Draft with friends: a group plays rounds, and in a round everyone drafts from the same cards for one season.
 * The group keeps only what each player did ("moves"). Every screen works the picks and the points out from that, so nobody can send in a score.
 */
import { AccountProblem, problemText } from './account-save';
import { DRAFT_DRIVER_ROLES } from './draft-picks';
import type { DraftCatalogue, DraftPicks } from './draft-picks';
import { simulateDraftSeason } from './draft-season';
import { newDraft, nextRole, pickCard, rerollCards } from './draft-state';
import type { DraftState } from './draft-state';
import type { GroupCard } from './draft-memory';

export const GROUP_SIZE = 8;
export const NAME_LENGTH = 24;
/** The move that asks for three other cards. The moves 0, 1 and 2 pick the card in that place. */
export const OTHER_CARDS = 3;
/** `picked` of a player whose season has run. */
export const SEASON_DONE = 6;

/** `from` is the round a player joined in. `picked` counts the picks in round `at`; five is all of them. */
export type GroupPlayer = { name: string; from: number; at: number; picked: number };
/** `order` holds the players as they joined: the first one starts the rounds. Every round has its own seed. `me` is your own id in this group. */
export type DraftGroup = { code: string; name: string; order: string[]; players: Record<string, GroupPlayer>; seeds: string[]; me: string };
export type GroupResult = { moves: number[]; done: boolean; team: string };
/** The results of a round by player. `open` is false while your own season is not done: then it holds only yours. */
export type GroupRound = { open: boolean; results: Record<string, GroupResult> };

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

/** The draft after these moves. A move that is not possible changes nothing. */
export function replayDraft(catalogue: DraftCatalogue, seed: string, { moves, done, team }: GroupResult): DraftState {
  const state = moves.reduce((draft, move) => move === OTHER_CARDS ? rerollCards(draft, catalogue) : draft.options[move] ? pickCard(draft, catalogue, draft.options[move]) : draft, newDraft(catalogue, seed, null));
  return { ...state, teamName: team, seasons: done && !nextRole(state) ? 1 : 0 };
}
/** The season of a round that counts. */
export function groupSeason(state: DraftState) {
  return state.seasons ? simulateDraftSeason({ name: state.teamName, picks: state.picks as Required<DraftPicks> }, `${state.seed}|season 1`) : null;
}

export const GROUP_COLORS = ['#64c4ff', '#ff87bc', '#b6babd', '#f50537', '#e5b053', '#52e252', '#b58cff', '#229971'];
/** `place` and `points` are null while the season is not done, or not for you to see yet. */
export type GroupRow = { id: string; name: string; color: string; own: boolean; place: number | null; points: number | null; picks: DraftPicks | null; status: string; done: boolean; wins: number };

const COUNT = ['Nothing', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'];
const playersOf = (group: DraftGroup, round: number): string[] => group.order.filter(id => group.players[id] && group.players[id].from <= round);
/** Whether your own season of this round is done. */
export function playedRound(group: DraftGroup, round: number, rounds: Record<number, GroupRound>): boolean {
  const me = group.players[group.me];
  return !!rounds[round]?.results[group.me]?.done || (me?.at === round && me.picked === SEASON_DONE);
}
export const roundNow = (group: DraftGroup): number => group.seeds.length;
export const yourTurn = (group: DraftGroup): boolean => !playedRound(group, roundNow(group), {});
/** Earlier rounds you were there for and have not finished. */
export const openRounds = (group: DraftGroup, rounds: Record<number, GroupRound>): number[] =>
  group.seeds.map((_, index) => index + 1).filter(round => round < roundNow(group) && round >= (group.players[group.me]?.from ?? 1) && !!rounds[round] && !playedRound(group, round, rounds));

function scores(catalogue: DraftCatalogue, group: DraftGroup, round: number, { open, results }: GroupRound) {
  return playersOf(group, round).flatMap(id => {
    const result = results[id], state = open && result?.done ? replayDraft(catalogue, group.seeds[round - 1], result) : null, season = state && groupSeason(state);
    return season ? [{ id, points: season.points, picks: state.picks }] : [];
  }).sort((a, b) => b.points - a.points);
}
/** Rounds won by player. A round counts once a new one has started. Level at the top, both have won it. */
function roundsWon(catalogue: DraftCatalogue, group: DraftGroup, rounds: Record<number, GroupRound>): Record<string, number> {
  const won: Record<string, number> = {};
  for (let round = 1; round < roundNow(group); round++) {
    const table = rounds[round] ? scores(catalogue, group, round, rounds[round]) : [];
    for (const { id, points } of table) if (points === table[0].points) won[id] = (won[id] ?? 0) + 1;
  }
  return won;
}

/** The table of a round: who is done by points, then everyone else as they joined. */
export function groupTable(catalogue: DraftCatalogue, group: DraftGroup, round: number, rounds: Record<number, GroupRound>): GroupRow[] {
  const shown = rounds[round] ?? { open: false, results: {} }, table = scores(catalogue, group, round, shown), won = roundsWon(catalogue, group, rounds);
  const ids = [...table.map(({ id }) => id), ...playersOf(group, round).filter(id => !table.some(row => row.id === id))];
  return ids.map(id => {
    const player = group.players[id], score = table.find(row => row.id === id), result = shown.results[id];
    const picked = result ? result.moves.filter(move => move !== OTHER_CARDS).length : player.at === round ? Math.min(player.picked, 5) : 0;
    const done = !!score || !!result?.done || (player.at === round && player.picked === SEASON_DONE);
    // Of an earlier round that is still hidden, the group does not tell how far the others came.
    const unknown = !result && player.at !== round && round < roundNow(group) && !shown.open && id !== group.me;
    return {
      id, name: player.name, color: GROUP_COLORS[group.order.indexOf(id) % GROUP_SIZE], own: id === group.me, done, wins: won[id] ?? 0,
      points: score?.points ?? null, picks: score?.picks ?? null, place: score ? table.filter(row => row.points > score.points).length + 1 : null,
      status: done ? 'Done' : unknown ? 'Hidden until you are done' : picked ? `${COUNT[picked]} of five picked` : 'Not started yet',
    };
  });
}

/** The headline of a round and the line below it. */
export function groupTitle(group: DraftGroup, round: number, rows: GroupRow[]): { title: string; note: string } {
  const ranked = rows.filter(row => row.place !== null), first = ranked.filter(row => row.place === 1), over = ranked.length === rows.length || round < roundNow(group);
  if (!ranked.length) return { title: `Round ${round}: your turn`, note: rows.length > 1 ? 'The same cards for everyone. You see the other picks and points when your own season is done.' : 'Share the code, so your friends draft from the same cards.' };
  const who = first.length > 1 ? 'level at the top' : first[0].own ? `you ${over ? 'win' : 'lead'}` : `${first[0].name} ${over ? 'wins' : 'leads'}`;
  const count = ranked.length === rows.length ? rows.length === 1 ? 'Your season is done. Share the code, so your friends can join.' : 'Everyone is done.' : `${COUNT[ranked.length]} of ${COUNT[rows.length].toLowerCase()} players ${ranked.length === 1 ? 'is' : 'are'} done.`;
  return { title: `Round ${round}: ${rows.length === 1 ? 'you are done' : who}`, note: `${count} Press a name to see that season.` };
}
export const winsText = (wins: number): string => wins ? `${wins} ${wins === 1 ? 'round' : 'rounds'} won` : 'No rounds won';
export const driverPicks = (picks: DraftPicks) => DRAFT_DRIVER_ROLES.map(role => picks[role]!);

/** What the home screen shows of your groups: first where it is your turn. */
export const groupCards = (groups: DraftGroup[]): GroupCard[] => groups.map(group => ({ name: group.name, round: roundNow(group), turn: yourTurn(group) })).sort((a, b) => Number(b.turn) - Number(a.turn));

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
