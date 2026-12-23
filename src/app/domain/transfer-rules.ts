/**
 * The rules around driver and staff moves, modelled on real Formula 1 (GPD-23):
 * - gardening leave: senior staff signed from a rival sit out months before they start;
 * - contract options (team option, driver option, automatic extension), performance clauses and a set buyout price;
 * - the super licence for race seats;
 * - the Contract Recognition Board: academy deals are only protected once they are a registered reserve contract;
 * - the rookie rule: every car gives its seat to a rookie in two Friday practice sessions a season;
 * and the paddock around it: journalists of varying reliability, when a signing is announced, where you meet,
 * press conference questions, agents' commission and drivers who bring a personal sponsor.
 * Pure rules only; features/transfer-rules.feature.ts holds the state.
 */

export type StaffRoleKey = 'technicalDirector' | 'raceEngineer' | 'sportingDirector';
export type ContractOption = 'none' | 'team' | 'driver' | 'auto';
export type MeetingPlace = 'motorhome' | 'hotel' | 'private';
export type AnnounceWhen = 'now' | 'summer' | 'end';

/** A staff member signed from a rival, on gardening leave until `startIso`. */
export type StaffArrival = {
  id: string; staffId: string; name: string; role: StaffRoleKey; rating: number; annualSalary: number; years: number;
  fromTeam: string; signedIso: string; startIso: string;
};

/** A signing for next season that has not been announced yet. */
export type Announcement = { driver: string; seatDriver: string; year: number; when: AnnounceWhen; announced: boolean; leaked: boolean };

export type Journalist = { name: string; outlet: string; reliability: number };
/** Fictional reporters: one well informed, one in between, one who prints anything. */
export const JOURNALISTS: readonly Journalist[] = [
  { name: 'Ellen Marsh', outlet: 'The Paddock Insider', reliability: 85 },
  { name: 'Tomas Berg', outlet: 'Pit Lane Podcast', reliability: 65 },
  { name: 'Rico Vance', outlet: 'Grid Gossip', reliability: 40 },
];

export type Rumour = { id: string; date: string; journalist: number; driver: string; team: string; text: string; real: boolean; outcome?: 'right' | 'wrong' };

/** A decision by mail: the choices it offers and what it is about. */
export type TransferChoiceKind = 'team-option' | 'performance-clause' | 'announce' | 'press' | 'crb';
export type TransferChoice = {
  id: string; kind: TransferChoiceKind; mailId?: string; subject: string; driver?: string; staffId?: string; team?: string;
  options: { key: string; label: string }[]; dueIso?: string; amount?: number;
};

export type TransferRulesState = {
  staffArrivals: StaffArrival[];
  announcements: Announcement[];
  rumours: Rumour[];
  choices: TransferChoice[];
  /** Drivers you said you were not talking to, this season. */
  denied: string[];
  /** Rookie Friday practice sessions run this season, per car. */
  rookieOutings: { year: number; seats: [number, number] };
  /** Clauses agreed with a driver who joins next season, put into his contract when he arrives. */
  pendingClauses: Record<string, SignedClauses>;
  /** One-off events already handled (a key per event and season). */
  handled: string[];
  sequence: number;
};

export type SignedClauses = { option: ContractOption; performanceClause: boolean; buyoutPrice: number };

export const emptyTransferRules = (year = 0): TransferRulesState => ({
  staffArrivals: [], announcements: [], rumours: [], choices: [], denied: [], rookieOutings: { year, seats: [0, 0] }, pendingClauses: {}, handled: [], sequence: 0,
});

// ---- Gardening leave -------------------------------------------------------------------------------------------

/** Days a senior person signed from a rival sits out: longer for a technical director and for the best people. */
export function gardeningLeaveDays(role: StaffRoleKey, rating: number): number {
  const base = role === 'technicalDirector' ? 180 : role === 'sportingDirector' ? 120 : 60;
  const extra = role === 'technicalDirector' ? 180 : role === 'sportingDirector' ? 90 : 60;
  return base + Math.round(extra * Math.max(0, Math.min(1, (rating - 70) / 25)));
}

/** What the old team wants to let him start early: part of his salary for the time he would have sat out. */
export function earlyReleaseFee(annualSalary: number, daysLeft: number): number {
  return Math.max(50_000, Math.round((annualSalary * Math.max(0, daysLeft) / 365) * 0.6 / 50_000) * 50_000);
}

// ---- Options, clauses and buyouts --------------------------------------------------------------------------------

/** How a contract option changes the driver's view of the package (positive: he likes it). */
export function optionPackageShift(option: ContractOption): number {
  return option === 'team' ? -3 : option === 'driver' ? 4 : option === 'auto' ? 2 : 0;
}

export const PERFORMANCE_CLAUSE_SHIFT = -3;
/** A set buyout price lets him leave for that sum: drivers like the freedom. */
export const BUYOUT_SHIFT = 3;

export function buyoutPrice(annualSalary: number, years: number): number {
  return Math.round(annualSalary * Math.max(1, years) * 0.6 / 100_000) * 100_000;
}

export const optionLabel = (option: ContractOption): string =>
  option === 'team' ? 'Team option for one more year' : option === 'driver' ? 'Driver option for one more year' : option === 'auto' ? 'Extends by a year when the target is met' : 'No option';

/** A driver with an option of his own takes it when he is happy and the car is not far off. */
export function driverTakesOption(input: { morale: number; loyalty: number; carGap: number }): boolean {
  return input.morale >= 50 && input.loyalty >= 50 && input.carGap <= 3.5;
}

/** The target in the contract, measured on the season so far. */
export function targetMet(target: 'points' | 'podium' | 'championship', input: { driverPoints: number; constructorPosition: number }): boolean {
  if (target === 'points') return input.driverPoints > 0;
  if (target === 'podium') return input.constructorPosition <= 3;
  return input.constructorPosition === 1;
}

/** The team may end the deal when he scores less than half his teammate's points (and the teammate has 20 or more). */
export function performanceClauseTriggered(input: { driverPoints: number; teammatePoints: number }): boolean {
  return input.teammatePoints >= 20 && input.driverPoints < input.teammatePoints * 0.5;
}

// ---- Where you meet and leaks ----------------------------------------------------------------------------------

export function meetingCost(place: MeetingPlace): number {
  return place === 'private' ? 150_000 : place === 'hotel' ? 50_000 : 0;
}

/** Leak chance points added by the place: the motorhome is in full view, a private meeting away from the track is not. */
export function meetingLeakShift(place: MeetingPlace): number {
  return place === 'motorhome' ? 15 : place === 'private' ? -10 : 0;
}

/** A driver feels respected by a private meeting. */
export function meetingPackageShift(place: MeetingPlace): number {
  return place === 'private' ? 2 : 0;
}

export const meetingLabel = (place: MeetingPlace): string =>
  place === 'private' ? 'A private meeting away from the track' : place === 'hotel' ? 'His hotel, after the race' : 'Your motorhome, in the paddock';

/** The weekly chance (0-100) that an unannounced signing leaks. */
export const ANNOUNCEMENT_LEAK_CHANCE = 10;

// ---- The super licence and the Contract Recognition Board -------------------------------------------------------

/** The chance (0-100) to win a hearing about an unregistered junior: better the longer he has been with you. */
export function crbWinChance(academySeasons: number): number {
  return Math.max(15, Math.min(60, 20 + academySeasons * 10));
}

// ---- The rookie rule -------------------------------------------------------------------------------------------

/** Each car gives its seat to a rookie in this many Friday practice sessions a season. */
export const ROOKIE_SESSIONS_PER_CAR = 2;
/** The fine for each session not given to a rookie (a game rule; the FIA sets its own penalties). */
export const ROOKIE_SESSION_FINE = 250_000;

export function rookieSessionsMissing(seats: readonly [number, number]): number {
  return Math.max(0, ROOKIE_SESSIONS_PER_CAR - seats[0]) + Math.max(0, ROOKIE_SESSIONS_PER_CAR - seats[1]);
}

/** A rookie from the feeder series, hired for one Friday practice session when the team has no reserve of its own. */
export const ROOKIE_HIRE_FEE = 150_000;
/** Feeder-series drivers who can be hired for Friday practice when no rookie is free on the market. */
export const FEEDER_ROOKIES = ['Jonas Vidal', 'Marco Lehtinen', 'Sami Okafor', 'Luis Brandt', 'Kenji Arai', 'Tom Wexford'] as const;

// ---- A driver who loses his seat ---------------------------------------------------------------------------------

export type SeatLossReaction = 'gracious' | 'bitter' | 'defiant';

/** How a driver takes the news that his seat is gone: a loyal driver accepts it, an unhappy one is bitter, the rest want to prove you wrong. */
export function seatLossReaction(loyalty: number, morale: number, seed: number): SeatLossReaction {
  if (loyalty >= 60) return 'gracious';
  if (morale < 40) return 'bitter';
  return Math.abs(Math.floor(seed)) % 2 ? 'defiant' : 'bitter';
}

/** Morale change from the reaction itself, on top of losing the seat. Defiance drives him on. */
export const SEAT_LOSS_MORALE: Record<SeatLossReaction, number> = { gracious: 0, bitter: -4, defiant: 3 };

export function seatLossQuote(reaction: SeatLossReaction, leaked: boolean): string {
  if (reaction === 'gracious') return 'I have had good years here and I am grateful. I will give everything until the last race.';
  if (reaction === 'defiant') return 'Fine. I will spend the rest of the season showing them they got it wrong.';
  return leaked ? 'I read it in the papers like everyone else. After all these races I expected more respect.' : 'It is their decision. I do not agree with it, and I will not pretend I do.';
}

// ---- Paddock gossip ----------------------------------------------------------------------------------------------

/** The team a driver of this rank plausibly fits, as an index into teams sorted from strongest: the best drivers go to the best teams. */
export function plausibleTeamIndex(driverRank: number, teamCount: number): number {
  return Math.max(0, Math.min(teamCount - 1, Math.floor(Math.max(0, driverRank) / 2)));
}

// ---- Agents' commission and personal sponsors ----------------------------------------------------------------------

/** The agent's cut of the first year's salary, paid by the team on signing. */
export function agentCommissionPct(style: string): number {
  return style === 'hard-bargain' ? 10 : style === 'ambition-first' ? 8 : style === 'pragmatic' ? 6 : 5;
}

/** Some drivers bring a personal sponsor that pays the team each season he races for it. */
export function personalSponsor(input: { rating: number; seed: number }): number {
  const seed = Math.abs(Math.floor(input.seed));
  if (input.rating >= 82 || seed % 100 >= 35) return 0;
  return 1_000_000 + (Math.floor(seed / 100) % 4) * 750_000;
}

// ---- Journalists ------------------------------------------------------------------------------------------------

/** Whether a journalist's story is true: the better the journalist, the more often. */
export function storyIsTrue(reliability: number, seed: number): boolean {
  return Math.abs(Math.floor(seed)) % 100 < reliability;
}

export const reliabilityLabel = (reliability: number): string =>
  reliability >= 80 ? 'usually right' : reliability >= 60 ? 'right more often than not' : 'often wrong';

// ---- Saving ------------------------------------------------------------------------------------------------------

const text = (value: unknown, max = 160): string => (typeof value === 'string' ? value.slice(0, max) : '');
const isIso = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
const list = (value: unknown, max: number): Record<string, unknown>[] =>
  Array.isArray(value) ? value.filter(item => item && typeof item === 'object').slice(0, max) as Record<string, unknown>[] : [];

export function restoreTransferRules(raw: unknown): TransferRulesState {
  const state = emptyTransferRules();
  if (!raw || typeof raw !== 'object') return state;
  const data = raw as Record<string, unknown>;
  const roles: StaffRoleKey[] = ['technicalDirector', 'raceEngineer', 'sportingDirector'];
  for (const item of list(data['staffArrivals'], 6)) {
    if (!roles.includes(item['role'] as StaffRoleKey) || !isIso(item['signedIso']) || !isIso(item['startIso']) || !text(item['name'])) continue;
    state.staffArrivals.push({
      id: text(item['id']), staffId: text(item['staffId']), name: text(item['name']), role: item['role'] as StaffRoleKey,
      rating: Number(item['rating']) || 70, annualSalary: Number(item['annualSalary']) || 0, years: Number(item['years']) || 2,
      fromTeam: text(item['fromTeam']), signedIso: item['signedIso'], startIso: item['startIso'],
    });
  }
  const whens: AnnounceWhen[] = ['now', 'summer', 'end'];
  for (const item of list(data['announcements'], 10)) {
    if (!text(item['driver']) || !Number.isInteger(item['year'])) continue;
    state.announcements.push({ driver: text(item['driver']), seatDriver: text(item['seatDriver']), year: item['year'] as number, when: whens.includes(item['when'] as AnnounceWhen) ? item['when'] as AnnounceWhen : 'end', announced: item['announced'] === true, leaked: item['leaked'] === true });
  }
  for (const item of list(data['rumours'], 30)) {
    if (!isIso(item['date']) || !text(item['driver'])) continue;
    const outcome = item['outcome'] === 'right' || item['outcome'] === 'wrong' ? item['outcome'] : undefined;
    state.rumours.push({ id: text(item['id']), date: item['date'], journalist: Math.max(0, Math.min(JOURNALISTS.length - 1, Number(item['journalist']) || 0)), driver: text(item['driver']), team: text(item['team']), text: text(item['text'], 300), real: item['real'] === true, outcome });
  }
  const kinds: TransferChoiceKind[] = ['team-option', 'performance-clause', 'announce', 'press', 'crb'];
  for (const item of list(data['choices'], 20)) {
    if (!kinds.includes(item['kind'] as TransferChoiceKind)) continue;
    const options = list(item['options'], 5).map(option => ({ key: text(option['key'], 30), label: text(option['label'], 80) })).filter(option => option.key);
    state.choices.push({
      id: text(item['id']), kind: item['kind'] as TransferChoiceKind, mailId: text(item['mailId']) || undefined, subject: text(item['subject']),
      driver: text(item['driver']) || undefined, staffId: text(item['staffId']) || undefined, team: text(item['team']) || undefined,
      options, dueIso: isIso(item['dueIso']) ? item['dueIso'] : undefined, amount: Number.isFinite(item['amount']) ? item['amount'] as number : undefined,
    });
  }
  if (Array.isArray(data['denied'])) state.denied = data['denied'].map(name => text(name)).filter(Boolean).slice(0, 20);
  const outings = data['rookieOutings'] as Record<string, unknown> | undefined;
  if (outings && Number.isInteger(outings['year']) && Array.isArray(outings['seats'])) {
    const seats = outings['seats'] as unknown[];
    state.rookieOutings = { year: outings['year'] as number, seats: [Math.max(0, Number(seats[0]) || 0), Math.max(0, Number(seats[1]) || 0)] };
  }
  const options: ContractOption[] = ['none', 'team', 'driver', 'auto'];
  const clauses = data['pendingClauses'];
  if (clauses && typeof clauses === 'object') {
    for (const [name, value] of Object.entries(clauses as Record<string, Record<string, unknown>>).slice(0, 10)) {
      if (!value || typeof value !== 'object') continue;
      state.pendingClauses[name.slice(0, 80)] = { option: options.includes(value['option'] as ContractOption) ? value['option'] as ContractOption : 'none', performanceClause: value['performanceClause'] === true, buyoutPrice: Math.max(0, Number(value['buyoutPrice']) || 0) };
    }
  }
  if (Array.isArray(data['handled'])) state.handled = data['handled'].map(key => text(key)).filter(Boolean).slice(-200);
  state.sequence = Number.isInteger(data['sequence']) ? Math.max(0, data['sequence'] as number) : 0;
  return state;
}
