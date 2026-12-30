/*
 * A career without a team: how well you are known, who offers you a job, and what happens in the leagues while you wait. The rules are in
 * docs/superpowers/specs/2026-12-30-lower-leagues-design.md. Pure functions; everything random comes from a seed.
 */
import { addDays } from './agent-talks';
import { LADDER, leagueRaces, LEAGUES } from './leagues';
import type { LeagueId } from './leagues';
import { gridOf, KNOWN_ENOUGH, offerFrom, winter } from './league-moves';
import { anyLeague, f1Table, goalPlace, jobOffer, list, newWorld, num, playF1Until, playOthersUntil, quickTable, raceDayIn, rankOf, restoreLeague, roll, text } from './league-seasons';
import type { AnyLeague, JobOffer, LeagueState } from './league-seasons';
import { MANAGER_STATS, totalPoints } from './manager';
import type { ManagerStat, ManagerStats } from './manager';
import { startSeason } from './start-seasons';

/** `stat` is what the team looks for. `open` is a job that came free during the season. */
export type FreeOffer = JobOffer & { stat: ManagerStat; until: string; open: boolean };
export type FreeAgent = {
  /** Every league with nobody of yours in it. Its reputation is how well you are known. */
  world: LeagueState;
  offers: FreeOffer[];
  /** Teams that let their manager go this season, and the last day of that job. */
  jobs: { league: AnyLeague; team: string; until: string }[];
  /** "league|team" of everybody who made you an offer this year, or let a manager go. */
  asked: string[]; sacked: string[];
  /** The last day you asked your contacts, and what they said. */
  contacts: string; answer: string;
};
/** Where and when you are. The days and years move on in here. */
export type FreeDay = { year: number; today: string; seed: string; stats: ManagerStats };
export type FreeNews = { kind: 'offer' | 'gone'; league: AnyLeague; team: string } | { kind: 'sacked'; league: AnyLeague; team: string; place: number; goal: number };

export const ALL_LEAGUES: readonly AnyLeague[] = ['F1', ...LADDER];
/** A stat this good is worth this much reputation at a team that looks for it. */
const GOOD_STAT = 6, STAT_BONUS = 5;
const TROUBLE_DISCOUNT = 3, SIT_OUT_COST = 3, MOST_OFFERS = 3, JOB_DAYS = 14, CONTACT_DAYS = 7;
/** So many places below its goal makes a team change its manager. */
const TOO_LOW = 3, SACK_CHANCE = 0.2;

export const marketOpens = (year: number): string => `${year}-02-01`;
export const reputationFrom = (stats: ManagerStats): number => 10 + Math.round(totalPoints(stats) / 2);

/** Which leagues can hire somebody with this reputation, before the game knows the teams of the year. */
export function knownText(reputation: number): string {
  const [f1, f2, f3] = [KNOWN_ENOUGH.F1, KNOWN_ENOUGH.F2, KNOWN_ENOUGH.F3];
  if (reputation >= f1) return 'Even the smallest F1 teams can hire you.';
  if (reputation >= f2) return 'F3 and F4 teams and the smaller F2 teams can hire you.';
  return reputation >= f3 ? 'F4 teams and the smaller F3 teams can hire you.' : reputation >= 25 ? 'F4 teams can hire you.' : 'The smaller F4 teams can hire you.';
}
export function newFreeAgent(stats: ManagerStats, year: number, seed: string): FreeAgent {
  return { world: { ...newWorld(LADDER[0], year, seed), reputation: reputationFrom(stats) }, offers: [], jobs: [], asked: [], sacked: [], contacts: '', answer: '' };
}

export const teamsIn = (world: LeagueState, league: AnyLeague): { name: string; rating: number }[] => league === 'F1' ? world.f1.teams : gridOf(world, league).teams;
export const tableOf = (world: LeagueState, league: AnyLeague) => league === 'F1' ? f1Table(world) : quickTable(world.others.find(row => row.id === league)!);
const raceDays = (league: AnyLeague, year: number): string[] => (league === 'F1' ? startSeason(2027).races : leagueRaces(LEAGUES[league])).map(race => raceDayIn(race.dateIso, year));
export function seasonOf(world: LeagueState, league: AnyLeague, year: number): { days: string[]; raced: number; total: number; /** The last day to sign before the first race weekend. */ closes: string } {
  const days = raceDays(league, year), raced = (league === 'F1' ? world.f1 : world.others.find(row => row.id === league)!).races.length;
  return { days, raced, total: days.length, closes: addDays(days[0], -3) };
}

/** The reputation a team asks for. The weakest team of a league asks least, and a team in trouble is less strict. */
export function neededReputation(world: LeagueState, league: AnyLeague, team: string, trouble = false): number {
  const teams = teamsIn(world, league), above = teams.find(row => row.name === team)!.rating - Math.min(...teams.map(row => row.rating));
  return KNOWN_ENOUGH[league] + Math.round(above * (league === LADDER[LADDER.length - 1] ? 1 : 0.5)) - (trouble ? TROUBLE_DISCOUNT : 0);
}
export const wantedStat = (league: AnyLeague, team: string, { seed, year }: Pick<FreeDay, 'seed' | 'year'>): ManagerStat =>
  MANAGER_STATS[Math.floor(roll(`${seed}|wants|${year}|${league}|${team}`) * MANAGER_STATS.length)].key;
/** Your reputation in the eyes of one team. */
export const knownAs = ({ world }: FreeAgent, league: AnyLeague, team: string, day: FreeDay): number => world.reputation + (day.stats[wantedStat(league, team, day)] >= GOOD_STAT ? STAT_BONUS : 0);
const wouldHire = (agent: FreeAgent, league: AnyLeague, team: string, day: FreeDay, trouble = false): boolean => knownAs(agent, league, team, day) >= neededReputation(agent.world, league, team, trouble);

const keyOf = (row: { league: AnyLeague; team: string }) => `${row.league}|${row.team}`;
function addOffer(agent: FreeAgent, league: AnyLeague, team: string, day: FreeDay, until: string, open: boolean): FreeOffer {
  const offer: FreeOffer = { ...offerFrom(agent.world, league, teamsIn(agent.world, league).find(row => row.name === team)!, 'own'), stat: wantedStat(league, team, day), until, open };
  if (open) offer.years = 2;
  agent.offers.push(offer);
  agent.asked.push(keyOf(offer));
  return offer;
}
/** Before the season: an offer from a team in one of these leagues that knows you well enough and did not ask before. */
function offerBeforeSeason(agent: FreeAgent, day: FreeDay, leagues: readonly AnyLeague[], key: string): FreeOffer | null {
  const teams = leagues.filter(league => day.today <= seasonOf(agent.world, league, day.year).closes)
    .flatMap(league => teamsIn(agent.world, league).map(({ name }) => ({ league, team: name }))).filter(row => !agent.asked.includes(keyOf(row)) && !agent.offers.some(offer => offer.team === row.team) && wouldHire(agent, row.league, row.team, day));
  if (!teams.length) return null;
  const random = (what: string) => roll(`${day.seed}|free|${day.today}|${key}|${what}`), { league, team } = teams[Math.floor(random('team') * teams.length)];
  const { closes } = seasonOf(agent.world, league, day.year), until = addDays(day.today, 5 + Math.floor(random('days') * 8));
  return addOffer(agent, league, team, day, until < closes ? until : closes, false);
}
/** Somebody in the lowest league always needs a manager, until its season starts. */
function keepLastJob(agent: FreeAgent, day: FreeDay): FreeOffer | null {
  const last = LADDER[LADDER.length - 1];
  if (day.today > seasonOf(agent.world, last, day.year).closes || agent.offers.some(offer => offer.league === last)) return null;
  const offer = offerBeforeSeason(agent, day, [last], 'last');
  if (offer) return offer;
  const before = [...agent.asked.filter(key => key.startsWith(`${last}|`)).slice(-1), ...agent.offers.map(row => `${last}|${row.team}`)];
  agent.asked = agent.asked.filter(key => !key.startsWith(`${last}|`));
  // Whoever is hardly known can still start at the smallest team.
  const smallest = [...teamsIn(agent.world, last)].sort((a, b) => a.rating - b.rating), next = offerBeforeSeason(agent, day, [last], 'again');
  return next ?? addOffer(agent, last, (smallest.find(team => !before.includes(`${last}|${team.name}`)) ?? smallest[0]).name, day, addDays(day.today, 7), false);
}
/** The first offers of a year: one from the highest league that wants you, one from above the lowest league, and one from the lowest. */
export function openMarket(agent: FreeAgent, day: FreeDay): void {
  const best = ALL_LEAGUES.find(league => teamsIn(agent.world, league).some(team => wouldHire(agent, league, team.name, day)));
  if (best) offerBeforeSeason(agent, day, [best], 'first');
  offerBeforeSeason(agent, day, ALL_LEAGUES.slice(0, -1), 'second');
  if (!keepLastJob(agent, day) && agent.offers.length < 2) offerBeforeSeason(agent, day, ALL_LEAGUES, 'third');
}

/** How far every team is below the place its owner expects. Only while a new manager can still change something. */
function teamsInTrouble(world: LeagueState, league: AnyLeague, year: number, least: number) {
  const { raced, total } = seasonOf(world, league, year);
  if (raced < Math.max(2, Math.ceil(total / 4)) || total - raced < Math.max(3, Math.ceil(total / 4))) return [];
  const table = tableOf(world, league).teams, teams = teamsIn(world, league);
  return teams.map(({ name }) => ({ league, team: name, place: table.findIndex(row => row.name === name) + 1, goal: goalPlace(rankOf({ teams }, name)) })).filter(row => row.place - row.goal >= least);
}

/** One more day without a team: the leagues race, teams change their manager, and offers come and go. */
export function nextDay(agent: FreeAgent, day: FreeDay): FreeNews[] {
  const { world } = agent, news: FreeNews[] = [], raced = () => ALL_LEAGUES.map(league => seasonOf(world, league, day.year).raced), before = raced();
  day.today = addDays(day.today, 1);
  playF1Until(world, day.year, day.today, day.seed);
  playOthersUntil(world, day.year, day.today, day.seed);
  raced().forEach((round, i) => {
    if (round === before[i]) return;
    for (const row of teamsInTrouble(world, ALL_LEAGUES[i], day.year, TOO_LOW)) {
      if (agent.sacked.includes(keyOf(row)) || roll(`${day.seed}|sacked|${day.year}|${keyOf(row)}|${round}`) >= SACK_CHANCE) continue;
      agent.sacked.push(keyOf(row));
      agent.jobs.push({ league: row.league, team: row.team, until: addDays(day.today, JOB_DAYS) });
      news.push({ kind: 'sacked', ...row });
    }
  });
  // A job in the last rounds of a season is not worth a new manager.
  agent.jobs = agent.jobs.filter(job => { const { raced: done, total } = seasonOf(world, job.league, day.year); return job.until >= day.today && total - done >= 2; });
  const gone = agent.offers.filter(offer => offer.until < day.today || offer.open && !agent.jobs.some(job => keyOf(job) === keyOf(offer)));
  agent.offers = agent.offers.filter(offer => !gone.includes(offer));
  news.push(...gone.map(({ league, team }): FreeNews => ({ kind: 'gone', league, team })));
  const chance = roll(`${day.seed}|free|${day.today}`), found: (FreeOffer | null)[] = [];
  if (agent.offers.length < MOST_OFFERS && chance < 0.4) found.push(offerForOpenJob(agent, day));
  if (agent.offers.length < MOST_OFFERS && chance < 0.15) found.push(offerBeforeSeason(agent, day, ALL_LEAGUES, 'day'));
  found.push(keepLastJob(agent, day));
  for (const offer of found) if (offer) news.push({ kind: 'offer', league: offer.league, team: offer.team });
  return news;
}
function offerForOpenJob(agent: FreeAgent, day: FreeDay): FreeOffer | null {
  const job = agent.jobs.find(row => !agent.offers.some(offer => offer.team === row.team) && wouldHire(agent, row.league, row.team, day, true));
  return job ? addOffer(agent, job.league, job.team, day, job.until, true) : null;
}

export const canAskContacts = (agent: FreeAgent, today: string): boolean => !agent.contacts || addDays(agent.contacts, CONTACT_DAYS) <= today;
/** Once a week. During a season your contacts also know who is about to change manager. */
export function askContacts(agent: FreeAgent, day: FreeDay): FreeOffer | null {
  if (!canAskContacts(agent, day.today)) return null;
  agent.contacts = day.today;
  let offer: FreeOffer | null = null;
  if (roll(`${day.seed}|contacts|${day.today}`) < 0.6) {
    offer = offerForOpenJob(agent, day) ?? offerBeforeSeason(agent, day, ALL_LEAGUES, 'contacts');
    const tip = offer ? undefined : ALL_LEAGUES.flatMap(league => teamsInTrouble(agent.world, league, day.year, TOO_LOW - 1)).find(row => !agent.sacked.includes(keyOf(row)) && wouldHire(agent, row.league, row.team, day, true));
    if (tip) {
      agent.sacked.push(keyOf(tip));
      agent.jobs.push({ league: tip.league, team: tip.team, until: addDays(day.today, JOB_DAYS) });
      offer = offerForOpenJob(agent, day);
    }
  }
  agent.answer = offer ? `They found you a talk with ${offer.team} in ${offer.league}.` : 'Nobody they know needs a manager this week.';
  return offer;
}

/** The rest of the year goes by without you, and the next one starts in February. */
export function sitOut(agent: FreeAgent, day: FreeDay): void {
  const { world } = agent, { year, seed } = day;
  playF1Until(world, year, `${year}-12-31`, seed);
  playOthersUntil(world, year, `${year}-12-31`, seed);
  winter(world, { year, seed, quickF1: true });
  world.reputation = Math.max(0, world.reputation - SIT_OUT_COST);
  Object.assign(agent, { offers: [], jobs: [], asked: [], sacked: [], contacts: '', answer: '' } satisfies Partial<FreeAgent>);
  day.year = year + 1;
  day.today = marketOpens(day.year);
  openMarket(agent, day);
}
/** Nobody races any more this year. */
export const yearIsOver = (agent: FreeAgent, year: number): boolean => ALL_LEAGUES.every(league => { const { raced, total } = seasonOf(agent.world, league, year); return raced >= total; });

/** The place the owner wants from somebody who comes in halfway: better than now, but no more than the car can do. */
export const takeoverGoal = (rank: number, place: number): number => Math.max(goalPlace(rank), place - 1);

export function restoreFreeAgent(raw: any): FreeAgent | null {
  const world = raw && typeof raw === 'object' ? restoreLeague(raw.world, true) : null;
  if (!world) return null;
  const names = (value: unknown): string[] => (Array.isArray(value) ? value : []).map(text).filter(Boolean).slice(0, 60);
  const inLeague = (row: any): boolean => anyLeague(row.league) && (row.league === 'F1' || world.others.some(league => league.id === (row.league as LeagueId))) && teamsIn(world, row.league).some(team => team.name === row.team);
  return {
    world, contacts: text(raw.contacts), answer: text(raw.answer), asked: names(raw.asked), sacked: names(raw.sacked),
    offers: list(raw.offers, 6).filter(row => inLeague(row) && MANAGER_STATS.some(stat => stat.key === row.stat)).map(row => ({ ...jobOffer(row), salary: num(row.salary), stat: row.stat, until: text(row.until), open: row.open === true })),
    jobs: list(raw.jobs, 45).filter(inLeague).map(row => ({ league: row.league, team: text(row.team), until: text(row.until) })),
  };
}
