/**
 * The other team principals as people: what they think of you (0 to 100), what they remember, what they call about
 * and the deals you have with them. Opinions belong to the person, not to the team.
 */
export type DealKind = 'reserve' | 'staff' | 'drivers';
export type TeaseCause = 'slow-stop' | 'retired' | 'win' | 'podium' | 'beat-them' | 'behind-them';
export type SignedKind = 'staff' | 'driver' | 'junior';
export type Memory = { text: string; iso: string; change: number };
export type Opinion = { score: number; memories: Memory[] };
/** `driverId` is the reserve driver you have from them. */
export type Deal = { kind: DealKind; team: string; principal: string; year: number; driverId?: string };
/**
 * A call that is on its way (`due` lies ahead) or waits for your answer. `about` is the race or the person it is about,
 * `race` counts the races of this season when it was made, and `later` is set once you chose to call back.
 */
export type Call = { kind: 'tease' | 'complaint' | 'deal'; about: string; cause?: TeaseCause | SignedKind; deal?: DealKind; team: string; principal: string; due: string; year: number; race: number; version: number; rang: boolean; later: boolean; mailId: string };
export type RivalPrincipals = { opinions: Record<string, Opinion>; deals: Deal[]; call: Call | null; lastCall: { year: number; race: number } | null };
export type Answer = { key: string; label: string; detail: string; change: number; morale: number; reply: string };
export type Attitude = { label: 'Hostile' | 'Cool' | 'Polite' | 'Friendly'; tone: 'bad' | 'warn' | 'calm' | 'good' };

export const START_SCORE = 50;
export const CHANGE = { staff: -12, driver: -10, junior: -8, callOut: -6, ignoreBait: 3, kept: 10, broken: -20, laugh: 3, tease: -5, calm: 4, silent: -2 };
/** Races a call waits for your answer, and races between two calls. */
export const CALL_RACES = 2;
export const RACES_BETWEEN_CALLS = 3;
/** Out of 100: the chance of a call after a race that gives a reason for one. */
export const CALL_CHANCE = 42;
export const MAX_DEALS = 2;
const MEMORIES_KEPT = 8;
const OPINIONS_KEPT = 60;
const MORALE = 2;

export const noRivalPrincipals = (): RivalPrincipals => ({ opinions: {}, deals: [], call: null, lastCall: null });
const clamp = (value: number) => Math.max(0, Math.min(100, Math.round(value)));
const signed = (team: string, year: number) => (deal: Deal) => deal.team === team && deal.year === year;

export const scoreOf = (state: RivalPrincipals, principal: string): number => state.opinions[principal]?.score ?? START_SCORE;
export function attitude(score: number): Attitude {
  return score < 25 ? { label: 'Hostile', tone: 'bad' } : score < 45 ? { label: 'Cool', tone: 'warn' } : score < 65 ? { label: 'Polite', tone: 'calm' } : { label: 'Friendly', tone: 'good' };
}
/** How a memory felt, in one word. */
export function feeling(change: number): { label: string; tone: Attitude['tone'] } {
  return change <= -10 ? { label: 'Angry', tone: 'bad' } : change < 0 ? { label: 'Annoyed', tone: 'warn' } : change >= 10 ? { label: 'Grateful', tone: 'good' } : { label: 'Pleased', tone: 'good' };
}

export function remember(state: RivalPrincipals, principal: string, memory: Memory): RivalPrincipals {
  const before = state.opinions[principal] ?? { score: START_SCORE, memories: [] };
  const opinion = { score: clamp(before.score + memory.change), memories: [memory, ...before.memories].slice(0, MEMORIES_KEPT) };
  const { [principal]: _old, ...others } = state.opinions;
  return { ...state, opinions: Object.fromEntries([...Object.entries(others).slice(-(OPINIONS_KEPT - 1)), [principal, opinion]]) };
}
/** Every winter a quarter of what they feel fades. */
export function winterFade(state: RivalPrincipals): RivalPrincipals {
  return { ...state, opinions: Object.fromEntries(Object.entries(state.opinions).map(([name, item]) => [name, { ...item, score: clamp(item.score + (START_SCORE - item.score) / 4) }])) };
}

export const dealWith = (state: RivalPrincipals, team: string, year: number): Deal | undefined => state.deals.find(signed(team, year));
/** The deal that says you leave these people of that team alone. */
export function dealAgainst(state: RivalPrincipals, team: string, year: number, kind: SignedKind): Deal | undefined {
  return state.deals.find(deal => signed(team, year)(deal) && (kind === 'driver' ? deal.kind === 'drivers' : kind === 'staff' && deal.kind !== 'drivers'));
}
export const dealText = (kind: DealKind): string => ({ reserve: 'Their reserve driver is yours, and you leave their staff alone', staff: 'Neither of you approaches the other\'s staff', drivers: 'Neither of you bids for the other\'s drivers' })[kind];

/**
 * The teams that may go after your people, from the list the game would choose from. Friendly principals leave you alone
 * and hostile ones come twice as often. Teams nobody feels anything about give the same list back; it can be empty.
 */
export function teamsAfterYou(state: RivalPrincipals, teams: string[], year: number, kind: SignedKind, principalOf: (team: string) => string): string[] {
  const free = teams.filter(team => {
    const deal = dealWith(state, team, year);
    return kind === 'junior' || !deal || deal.kind !== (kind === 'driver' ? 'drivers' : 'staff');
  });
  return free.flatMap(team => { const { label } = attitude(scoreOf(state, principalOf(team))); return label === 'Friendly' ? [] : label === 'Hostile' ? [team, team] : [team]; });
}
/** Added to the chance, out of 100, that they make a counter-offer to keep somebody: at most 15 either way. */
export const keepShift = (score: number): number => Math.round((START_SCORE - score) * 0.3);

// ---- What they say --------------------------------------------------------------------------------------------

type Words = { quote: string; text: string };
const TEASES: Record<TeaseCause, (about: string) => Words[]> = {
  'slow-stop': about => [
    { quote: 'Nice car. Shame about the pit stop.', text: `I had time for a coffee while your crew was busy in ${about}. Tell them we all enjoyed the show.` },
    { quote: 'Did you lose a wheel nut?', text: `My crew asked me to send you a stopwatch after ${about}. I said you would not want to know.` },
  ],
  retired: about => [
    { quote: 'I saw your car being pushed away.', text: `Is there a handle on it, or did they use the wing? I hope it goes further next time than in ${about}.` },
    { quote: 'You do know the race has a finish line?', text: `We looked for you there after ${about}. Both of my cars say hello.` },
  ],
  win: about => [
    { quote: 'Enjoy it while it lasts.', text: `A win in ${about}, well done. Frame the picture, because you will not get another one soon.` },
    { quote: 'Even a stopped clock is right sometimes.', text: `You won in ${about} and I have to hear about it all week. We will be back.` },
  ],
  podium: about => [
    { quote: 'Careful, it is high up there.', text: `I saw you under the podium in ${about}. Do not get used to the view.` },
    { quote: 'Who let you up there?', text: `The podium in ${about} looked a little small for your smile. We will take that place back.` },
  ],
  'beat-them': about => [
    { quote: 'We let you past. Once.', text: `You were ahead of both our cars in ${about}. My engineers have not slept since, so be warned.` },
    { quote: 'Fine. That one is yours.', text: `You finished ahead of us in ${about}. I hope you took a picture of the results.` },
  ],
  'behind-them': about => [
    { quote: 'How is the view from back there?', text: `You must know our rear wings very well after ${about}. We can send you a drawing.` },
    { quote: 'We waited for you at the finish.', text: `Both our cars were ahead of yours in ${about}. We nearly went home.` },
  ],
};
const COMPLAINTS: Record<SignedKind, (about: string) => Words[]> = {
  staff: about => [{ quote: 'You could have called me first.', text: `${about} was one of my best people, and I had to hear it from the lawyers. What were you thinking?` }, { quote: 'Are you building a team, or taking mine?', text: `I worked for years with ${about}. You came with a bag of money, and now there is an empty desk here.` }],
  driver: about => [{ quote: 'You took my driver.', text: `${about} was part of our plans. I do not forget something like this quickly.` }, { quote: 'I hope he was worth it.', text: `You went behind my back for ${about}. We could have talked about it like adults.` }],
  junior: about => [{ quote: 'We raised him, and you take him.', text: `${about} came to us as a boy. You paid the fee, but that is not the same as doing the work.` }],
};
const DEALS: Record<DealKind, (about: string) => Words> = {
  reserve: about => ({ quote: 'I have a driver who needs laps.', text: `You have no reserve driver. Take ${about} for the rest of the season, and stay away from my staff.` }),
  staff: () => ({ quote: 'Let us leave each other\'s staff alone.', text: 'Every year we make each other\'s people more expensive. Until the end of this season I do not call yours, and you do not call mine.' }),
  drivers: () => ({ quote: 'Hands off each other\'s drivers.', text: 'Your two drivers are not for me, and mine are not for you. Let us keep it that way until the end of the season.' }),
};

export function callWords(call: Call): Words {
  if (call.kind === 'deal') return DEALS[call.deal!](call.about);
  const list = call.kind === 'tease' ? TEASES[call.cause as TeaseCause](call.about) : COMPLAINTS[call.cause as SignedKind](call.about);
  return list[call.version % list.length];
}

export function callAnswers(call: Call): Answer[] {
  const back = (label: string, reply: string): Answer => ({ key: 'tease', label, detail: 'Your drivers love it. It will be remembered.', change: CHANGE.tease, morale: MORALE, reply });
  if (call.kind === 'deal') return [
    { key: 'accept', label: 'Accept the deal', detail: call.deal === 'reserve' ? 'A reserve driver now. You are expected to keep your word.' : 'It holds until the end of the season. You are expected to keep your word.', change: 0, morale: 0, reply: '“Good. Then we understand each other.”' },
    { key: 'refuse', label: 'Refuse politely', detail: 'Nothing changes between you.', change: 0, morale: 0, reply: '“A pity. The offer was serious.”' },
    back('Tease them back', '“So that is how you do business. Noted.”'),
  ];
  if (call.kind === 'complaint') return [
    { key: 'calm', label: 'Explain yourself', detail: 'It takes away some of the anger.', change: CHANGE.calm, morale: 0, reply: '“I still do not like it. But thank you for being straight with me.”' },
    { key: 'business', label: 'Say it is business', detail: 'Nothing changes between you.', change: 0, morale: 0, reply: '“Then do not complain when I do the same.”' },
    back('Laugh about it', '“You think this is funny? We will see.”'),
  ];
  return [
    { key: 'laugh', label: 'Laugh it off', detail: 'They like people who can take a joke.', change: CHANGE.laugh, morale: 0, reply: '“That is the spirit. See you at the next race.”' },
    { key: 'quiet', label: 'Keep it short', detail: 'Nothing changes between you.', change: 0, morale: 0, reply: '“No time for a joke? Fine. See you at the next race.”' },
    back('Tease them back', '“Very funny. Wait until the next race.”'),
  ];
}
/** What they remember of your answer, or nothing when it changed nothing. */
export function answerMemory(call: Call, answer: Answer): string {
  if (!answer.change) return '';
  if (answer.key === 'tease') return call.kind === 'deal' ? 'You made fun of an offer' : call.kind === 'complaint' ? `You laughed about ${call.about}` : `You teased back after ${call.about}`;
  return answer.key === 'calm' ? `You explained the move of ${call.about}` : `You laughed about a joke after ${call.about}`;
}

// ---- Saves ---------------------------------------------------------------------------------------------------

const isText = (value: unknown): value is string => typeof value === 'string' && !!value;
const KINDS: DealKind[] = ['reserve', 'staff', 'drivers'];
function restoreCall(raw: any): Call | null {
  if (!raw || ![raw.about, raw.team, raw.principal, raw.due].every(item => typeof item === 'string') || !raw.team || !raw.principal || ![raw.year, raw.race].every(Number.isInteger)) return null;
  const fits = raw.kind === 'deal' ? KINDS.includes(raw.deal) : raw.kind === 'tease' ? Object.hasOwn(TEASES, raw.cause) : raw.kind === 'complaint' && Object.hasOwn(COMPLAINTS, raw.cause);
  if (!fits) return null;
  return { kind: raw.kind, about: raw.about, ...(raw.cause ? { cause: raw.cause } : {}), ...(raw.deal ? { deal: raw.deal } : {}), team: raw.team, principal: raw.principal, due: raw.due, year: raw.year, race: raw.race,
    version: Number.isInteger(raw.version) ? Math.abs(raw.version) : 0, rang: !!raw.rang, later: !!raw.later, mailId: typeof raw.mailId === 'string' ? raw.mailId : '' };
}
export function restoreRivalPrincipals(raw: unknown): RivalPrincipals {
  const data = raw as any;
  if (!data || typeof data !== 'object') return noRivalPrincipals();
  const opinions = Object.entries(data.opinions && typeof data.opinions === 'object' ? data.opinions : {}).filter(([, item]: any) => item && Number.isFinite(item.score)).map(([name, item]: any) => [name, {
    score: clamp(item.score), memories: (Array.isArray(item.memories) ? item.memories : []).filter((memory: any) => memory && isText(memory.text) && isText(memory.iso) && Number.isFinite(memory.change)).slice(0, MEMORIES_KEPT),
  }]);
  const deals = (Array.isArray(data.deals) ? data.deals : []).filter((deal: any) => deal && KINDS.includes(deal.kind) && isText(deal.team) && isText(deal.principal) && Number.isInteger(deal.year));
  const last = data.lastCall;
  return { opinions: Object.fromEntries(opinions.slice(-OPINIONS_KEPT)), deals, call: restoreCall(data.call), lastCall: last && Number.isInteger(last.year) && Number.isInteger(last.race) ? { year: last.year, race: last.race } : null };
}
