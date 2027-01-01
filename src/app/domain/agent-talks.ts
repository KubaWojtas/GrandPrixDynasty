/**
 * Agents who take time to answer. An offer to a driver or a staff member is no longer answered on the spot: it
 * waits for a few days, and the reply arrives by mail. While it waits, a rival team can sign them, and a driver
 * who hears that a bigger team wants him can wait to see what that team does. This module holds the pure rules;
 * features/agent-talks.feature.ts holds the state and the mail.
 */

/** `match`: a rival offered one of your drivers a contract for next season, and his agent asks whether you match it. */
export type TalkKind = 'market' | 'renewal' | 'staff' | 'match';
/** The answer-by clause: how long they have to accept or counter. */
export type AnswerBy = 'none' | 'week' | '3days';
export type TalkStatus = 'waiting' | 'ready' | 'counter' | 'waiting-week';

export type TalkRumour = { team: string; real: boolean };

export type PendingTalk = {
  id: string;
  kind: TalkKind;
  target: string;
  /** For drivers on the market: the team they were at when the offer went out. */
  team?: string;
  sentIso: string;
  /** The day the next answer arrives (or, once answered, the day the offer lapses). */
  replyIso: string;
  status: TalkStatus;
  /** The talk as it stood when it was sent, or after the agent's answer, so it can be picked up again. */
  snapshot: Record<string, unknown>;
  answerBy: AnswerBy;
  pushed?: boolean;
  rumour?: TalkRumour;
  /** The rival team he is waiting for, when no answer-by date stops him. */
  waitingFor?: string;
  waitedWeek?: boolean;
  /** Races of the season already run when this wait began: only later results change his price. */
  racesAtSend?: number;
  mailId?: string;
};

/** A rival team agreed terms with a driver while you waited: he joins them next season. */
/** A driver who has agreed to join a rival next season. `announced: false` is a deal still kept quiet; `date` is when it was agreed or announced. */
export type RivalDriverDeal = { driver: string; team: string; year: number; announced?: boolean; date?: string };
/** A promise that a driver races alongside his idol. It breaks when the idol leaves before the end year. */
export type TeammatePromise = { driver: string; idol: string; startYear: number; untilYear: number };

export type AgentTalksState = {
  pending: PendingTalk[];
  rivalDeals: RivalDriverDeal[];
  revealedWishes: string[];
  promises: TeammatePromise[];
  /** Rival offers to your drivers already made, one per driver each season. */
  matchedKeys: string[];
  /** What each agent thinks of you, 0 to 100, by name. Missing means neutral. */
  opinions: Record<string, number>;
  sequence: number;
};

export const emptyAgentTalks = (): AgentTalksState => ({ pending: [], rivalDeals: [], revealedWishes: [], promises: [], matchedKeys: [], opinions: {}, sequence: 0 });

/** How much an idol teammate or a dream team weighs when a driver compares offers. */
export const WISH_BONUS = 8;
/** The extra pull of a written promise to race alongside the idol. */
export const PROMISE_BONUS = 6;
/** How long an answered offer stays open before it lapses. */
export const OFFER_OPEN_DAYS = 7;

export function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((Date.parse(`${toIso}T12:00:00Z`) - Date.parse(`${fromIso}T12:00:00Z`)) / 86_400_000);
}

/**
 * Days until the answer. A generous offer is answered the next day. Staff take one or two days; a driver two or
 * three, and a hard-bargain agent or a star driver three to five. A driver without a team during the season
 * (`unattached`) has nothing to wait for and takes one or two days.
 */
export function replyDelayDays(input: { kind: TalkKind; generous: boolean; hardBargain: boolean; star: boolean; unattached?: boolean; seed: number }): number {
  const seed = Math.abs(Math.floor(input.seed));
  if (input.generous) return 1;
  if (input.kind === 'staff' || input.unattached) return 1 + (seed % 2);
  if (input.hardBargain || input.star) return 3 + (seed % 3);
  return 2 + (seed % 2);
}

/** A result that changes what a driver asks: a collision or a crash put him out of the race. */
export type WaitResult = { race: string; kind: 'win' | 'podium' | 'crash' | 'collision' };
const FORM_SHIFT: Record<WaitResult['kind'], number> = { win: 0.1, podium: 0.06, crash: -0.06, collision: -0.06 };
/** The most his results can move his price, up or down. */
export const FORM_LIMIT = 0.15;

export const limitForm = (shift: number): number => Math.max(-FORM_LIMIT, Math.min(FORM_LIMIT, shift));

/** What the results while you waited add to his price: 0.06 is 6% more. */
export function formShift(results: readonly WaitResult[]): number {
  return limitForm(results.reduce((sum, result) => sum + FORM_SHIFT[result.kind], 0));
}

/** "His podium at the Monaco Grand Prix has raised his price.", or '' without such results. */
export function formLine(results: readonly WaitResult[]): string {
  if (!results.length) return '';
  const shift = formShift(results), many = results.length > 1;
  const story = results.map(result => `his ${result.kind} at the ${result.race}`).join(' and ');
  const effect = Math.abs(shift) < 0.001 ? 'balance each other out' : `${many ? 'have' : 'has'} ${shift > 0 ? 'raised' : 'lowered'} his price`;
  return `H${story.slice(1)} ${effect}.`;
}

/** Days a driver waits to see whether a bigger team makes its move. */
export function rivalWaitDays(seed: number): number {
  return 5 + (Math.abs(Math.floor(seed)) % 5);
}

export function answerByDays(answerBy: AnswerBy): number | null {
  return answerBy === '3days' ? 3 : answerBy === 'week' ? 7 : null;
}

/** A driver asked to answer quickly wants a little more; a star wants more. */
export function rushPremium(answerBy: AnswerBy, star: boolean): number {
  if (answerBy === '3days') return star ? 0.03 : 0.01;
  if (answerBy === 'week') return star ? 0.015 : 0;
  return 0;
}

/** "tomorrow", "in about 3 days": never an exact promise for longer waits. */
export function replyWhenLabel(todayIso: string, replyIso: string): string {
  const days = daysBetween(todayIso, replyIso);
  if (days <= 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days <= 3) return `in about ${days} days`;
  return days <= 7 ? 'within a week' : 'in a week or two';
}

/** The chance (0-100), each race weekend, that a rival offers one of your drivers a contract for next season. */
export function rivalMatchChance(input: { rating: number; loyalty: number }): number {
  return 20 + (input.rating >= 85 ? 20 : input.rating >= 80 ? 10 : 0) + (input.loyalty < 55 ? 15 : 0);
}

/** The chance (0-100) that talks leak to the press: the agent's habit, and less with an answer-by date. */
export function leakChance(input: { leakRisk: number; answerBy: AnswerBy }): number {
  return Math.max(5, Math.min(60, 10 + Math.round(input.leakRisk / 2) - (input.answerBy === 'none' ? 0 : 5)));
}

/** The chance (0-100) that a rival signs a driver who was asked to wait a week. */
export function waitWeekRivalChance(input: { rivalBid: boolean; realRumour: boolean; star: boolean }): number {
  return 20 + (input.rivalBid ? 20 : 0) + (input.realRumour ? 20 : 0) + (input.star ? 10 : 0);
}

/** Drivers a young driver can look up to, when they race in the game. */
export const IDOLS = ['Max Verstappen', 'Lewis Hamilton', 'Fernando Alonso', 'Charles Leclerc', 'Lando Norris'];
/** Teams drivers dream of; Ferrari most of all. */
const DREAM_TEAMS = ['Ferrari', 'Ferrari', 'Ferrari', 'McLaren', 'Mercedes', 'Red Bull Racing', 'Williams'];

export type DriverWish = { kind: 'idol'; name: string } | { kind: 'team'; team: string } | null;

/**
 * What a driver wants beyond money and the car. Most young drivers have an idol on the grid; some older ones a
 * team they always wanted to drive for. Many have no wish at all.
 */
export function driverWish(input: { name: string; age: number; seed: number; idolsOnGrid: readonly string[]; teams: readonly string[] }): DriverWish {
  const seed = Math.abs(Math.floor(input.seed));
  const idols = input.idolsOnGrid.filter(idol => idol !== input.name);
  if (input.age <= 24 && idols.length && seed % 100 < 65) return { kind: 'idol', name: idols[Math.floor(seed / 100) % idols.length] };
  const dreams = DREAM_TEAMS.filter(team => input.teams.includes(team));
  if (dreams.length && seed % 100 < (input.age <= 24 ? 80 : 30)) return { kind: 'team', team: dreams[Math.floor(seed / 100) % dreams.length] };
  return null;
}

export function wishLine(name: string, wish: DriverWish): string {
  const first = name.split(' ')[0];
  if (!wish) return `${first} has no special wish: the offer and the car decide.`;
  return wish.kind === 'idol'
    ? `${first} has always looked up to ${wish.name}. Racing alongside him would count for a lot.`
    : `${first} has always wanted to drive for ${wish.team}.`;
}

/** How much a wish pulls towards a team: the idol drives there, or it is the dream team. */
export function wishBonus(wish: DriverWish, team: string, teamDrivers: readonly string[]): number {
  if (!wish) return 0;
  if (wish.kind === 'idol') return teamDrivers.includes(wish.name) ? WISH_BONUS : 0;
  return wish.team === team ? WISH_BONUS : 0;
}

const isIso = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
const text = (value: unknown, max = 80): string => (typeof value === 'string' ? value.slice(0, max) : '');

/** Reads the saved state back, dropping anything malformed. */
export function restoreAgentTalks(raw: unknown): AgentTalksState {
  const state = emptyAgentTalks();
  if (!raw || typeof raw !== 'object') return state;
  const data = raw as Record<string, unknown>;
  const kinds: TalkKind[] = ['market', 'renewal', 'staff', 'match'];
  const statuses: TalkStatus[] = ['waiting', 'ready', 'counter', 'waiting-week'];
  const answers: AnswerBy[] = ['none', 'week', '3days'];
  if (Array.isArray(data['pending'])) {
    for (const item of data['pending'].slice(0, 30)) {
      if (!item || typeof item !== 'object') continue;
      const talk = item as Record<string, unknown>;
      if (!kinds.includes(talk['kind'] as TalkKind) || !statuses.includes(talk['status'] as TalkStatus) || !isIso(talk['sentIso']) || !isIso(talk['replyIso']) || !text(talk['target'])) continue;
      const rumour = talk['rumour'] as Record<string, unknown> | undefined;
      state.pending.push({
        id: text(talk['id']) || `talk-${state.pending.length}`,
        kind: talk['kind'] as TalkKind,
        target: text(talk['target']),
        team: text(talk['team']) || undefined,
        sentIso: talk['sentIso'] as string,
        replyIso: talk['replyIso'] as string,
        status: talk['status'] as TalkStatus,
        snapshot: talk['snapshot'] && typeof talk['snapshot'] === 'object' ? talk['snapshot'] as Record<string, unknown> : {},
        answerBy: answers.includes(talk['answerBy'] as AnswerBy) ? talk['answerBy'] as AnswerBy : 'none',
        pushed: talk['pushed'] === true || undefined,
        rumour: rumour && text(rumour['team']) ? { team: text(rumour['team']), real: rumour['real'] === true } : undefined,
        waitingFor: text(talk['waitingFor']) || undefined,
        waitedWeek: talk['waitedWeek'] === true || undefined,
        racesAtSend: Number.isInteger(talk['racesAtSend']) ? talk['racesAtSend'] as number : undefined,
        mailId: text(talk['mailId']) || undefined,
      });
    }
  }
  if (Array.isArray(data['rivalDeals'])) {
    for (const item of data['rivalDeals'].slice(0, 30)) {
      const deal = item as Record<string, unknown>;
      if (deal && text(deal['driver']) && text(deal['team']) && Number.isInteger(deal['year'])) state.rivalDeals.push({ driver: text(deal['driver']), team: text(deal['team']), year: deal['year'] as number, ...(deal['announced'] === false ? { announced: false } : {}), ...(typeof deal['date'] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(deal['date']) ? { date: deal['date'] } : {}) });
    }
  }
  if (Array.isArray(data['revealedWishes'])) state.revealedWishes = data['revealedWishes'].filter(name => typeof name === 'string').map(name => text(name)).slice(0, 200);
  if (Array.isArray(data['promises'])) {
    for (const item of data['promises'].slice(0, 20)) {
      const promise = item as Record<string, unknown>;
      if (promise && text(promise['driver']) && text(promise['idol']) && Number.isInteger(promise['startYear']) && Number.isInteger(promise['untilYear'])) {
        state.promises.push({ driver: text(promise['driver']), idol: text(promise['idol']), startYear: promise['startYear'] as number, untilYear: promise['untilYear'] as number });
      }
    }
  }
  if (Array.isArray(data['matchedKeys'])) state.matchedKeys = data['matchedKeys'].filter(key => typeof key === 'string').map(key => text(key, 120)).slice(-40);
  const opinions = data['opinions'];
  if (opinions && typeof opinions === 'object') state.opinions = Object.fromEntries(Object.entries(opinions).filter(([, value]) => Number.isFinite(value)).slice(0, 40).map(([name, value]) => [text(name), Math.max(0, Math.min(100, value as number))]));
  state.sequence = Number.isInteger(data['sequence']) ? Math.max(0, data['sequence'] as number) : state.pending.length;
  return state;
}
