import { BOARD_GOALS, goalForPlace } from '../domain/board-goals';
import { newCareerId } from '../domain/career-seed';
import { pointsForPosition } from '../domain/classification';
import * as free from '../domain/free-agent';
import * as leagues from '../domain/leagues';
import * as moves from '../domain/league-moves';
import * as seasons from '../domain/league-seasons';
import { MANAGER_STATS, totalPoints } from '../domain/manager';
import { circuitProfile } from '../domain/circuit-profiles';
import { lapsForDistance } from '../domain/race-rules';
import { startSeason } from '../domain/start-seasons';
import type { StartRace } from '../domain/start-seasons';
import { countWord } from '../domain/words';
import type { CommandPaletteItem, Race, Result } from '../app.models';
import type { AppComponent } from '../app.component';
import { stable } from './dock.feature';
import { placeWord } from './league.feature';
import { newManagerDraft } from './manager.feature';

export type FreeAgentPage = 'home' | 'inbox' | 'season';
/** Every career without a team starts here: the lower leagues have no other season. */
const FIRST_YEAR = 2027;
const and = (names: readonly string[]) => names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0] ?? '';
const capital = (text: string) => text[0].toUpperCase() + text.slice(1);
const date = (iso: string, options: Intl.DateTimeFormatOptions) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' }).replace(',', '');
const longDay = (iso: string) => date(iso, { day: 'numeric', month: 'long' });

/**
 * A career without a team: waiting for offers, signing one, and taking over a team in the middle of its season.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class FreeAgentFeature {
  startWithoutTeam(this: AppComponent): void {
    const manager = this.managerFromDraft();
    if (this.careerStarted || !manager || this.replacingCareer && !this.clearReplacedCareer()) return;
    this.backUpLegacySave();
    this.manager = manager; this.managerReady = false; this.managerDraft = newManagerDraft();
    this.setOwnTeam(null);
    // The name on a backup or a cloud save; signing puts the name of the team here.
    this.teamName = 'No team';
    this.showF1Grid();
    this.applyStartSeason(FIRST_YEAR);
    this.seasonYear = FIRST_YEAR;
    this.careerSaveId = newCareerId('free agent', Math.random);
    this.careerCalendarDateIso = free.marketOpens(FIRST_YEAR);
    this.careerMail = [];
    this.freeAgent = free.newFreeAgent(manager.stats, FIRST_YEAR, this.careerSaveId);
    free.openMarket(this.freeAgent, this.freeDay());
    this.freeAgentPage = 'home';
    this.homeScreenOpen = false;
    this.addCareerMail('management', 'Paddock contacts', 'Looking for a team', `Your name is known a little, and teams will call when they need a manager. The better they know you, the higher the league. An offer has a last day, so do not wait too long: teams stop looking when their season starts. After that a job only comes free when a team lets its manager go.`);
    this.mailFreeOffers(this.freeAgent.offers);
    this.save();
    if (typeof window !== 'undefined') window.scrollTo?.(0, 0);
  }
  freeDay(this: AppComponent): free.FreeDay { return { year: this.seasonYear, today: this.careerCalendarDateIso, seed: this.careerSaveId, stats: this.manager!.stats }; }

  // ---- Waiting ----

  /** One day before the season. Once the leagues race: until Sunday, or until something needs you. */
  waitWithoutTeam(this: AppComponent): void {
    const agent = this.freeAgent;
    if (!agent) return;
    if (free.yearIsOver(agent, this.seasonYear)) { this.sitOutSeason(); return; }
    const day = this.freeDay(), sunday = this.freeWaitDay();
    do {
      const news = free.nextDay(agent, day);
      this.careerCalendarDateIso = day.today;
      this.mailFreeNews(news);
      if (news.some(item => item.kind === 'offer') || agent.offers.some(offer => offer.until === day.today)) break;
    } while (day.today < sunday);
    this.save();
  }
  freeWaitDay(this: AppComponent): string {
    const today = Date.parse(`${this.careerCalendarDateIso}T12:00:00Z`), days = this.leaguesRacing().length ? 7 - new Date(today).getUTCDay() : 1;
    return new Date(today + days * 86400000).toISOString().slice(0, 10);
  }
  leaguesRacing(this: AppComponent): seasons.AnyLeague[] { return free.ALL_LEAGUES.filter(league => free.seasonOf(this.freeAgent!.world, league, this.seasonYear).raced); }
  mailFreeOffers(this: AppComponent, offers: readonly free.FreeOffer[]): void {
    for (const offer of offers) this.addCareerMail('management', offer.team, `${offer.team} wants to talk`, `We race in ${offer.league} and need a team principal. We pay ${this.shortMoney(offer.salary)} a year. Give us an answer by ${longDay(offer.until)}.`);
  }
  mailFreeNews(this: AppComponent, news: readonly free.FreeNews[]): void {
    const agent = this.freeAgent!, day = this.freeDay();
    for (const item of news) {
      if (item.kind === 'offer') this.mailFreeOffers(agent.offers.filter(offer => offer.league === item.league && offer.team === item.team));
      if (item.kind === 'gone') this.addCareerMail('management', item.team, 'We found somebody else', `We did not hear from you, so the job in ${item.league} is taken.`);
      if (item.kind === 'sacked') {
        const need = free.neededReputation(agent.world, item.league, item.team, true), known = free.knownAs(agent, item.league, item.team, day);
        this.addCareerMail('management', 'Paddock contacts', `${item.team} lets its manager go`, `${item.team} is ${placeWord(item.place)} in ${item.league} and wanted the top ${item.goal}. The job is open for two weeks. ${known >= need ? 'They could call you.' : `They want a manager with a reputation of ${need}.`}`);
      }
    }
  }
  askFreeContacts(this: AppComponent): void {
    const agent = this.freeAgent;
    if (!agent) return;
    const offer = free.askContacts(agent, this.freeDay());
    if (offer) this.mailFreeOffers([offer]);
    this.save();
  }
  /** Follows all leagues as results until the next year. */
  sitOutSeason(this: AppComponent): void {
    const agent = this.freeAgent;
    if (!agent) return;
    const day = this.freeDay(), year = day.year;
    free.sitOut(agent, day);
    this.seasonYear = day.year; this.careerCalendarDateIso = day.today;
    const champion = agent.world.f1.history.find(row => row.year === year)?.drivers[0]?.name;
    this.addCareerMail('management', 'Paddock contacts', `A new year without a team`, `${champion ? `${champion} won the ${year} world title. ` : ''}People forget quickly, so your reputation is ${agent.world.reputation} now. Teams are looking again for ${day.year}.`);
    this.mailFreeOffers(agent.offers);
    this.freeAgentPage = 'home';
    this.save();
    if (typeof window !== 'undefined') window.scrollTo?.(0, 0);
  }

  // ---- Signing ----

  freeOffer(this: AppComponent, league: seasons.AnyLeague, team: string): free.FreeOffer | undefined { return this.freeAgent?.offers.find(offer => offer.league === league && offer.team === team); }
  askMoreForFreeOffer(this: AppComponent, league: seasons.AnyLeague, team: string): void {
    const offer = this.freeOffer(league, team);
    if (!offer) return;
    moves.askForMore(this.freeAgent!.world, offer, this.seasonYear, this.careerSaveId);
    this.save();
  }
  /** Your career starts at this team. During a season its rounds, points and place come along, and the owner pays for the rounds that are left. */
  signFreeOffer(this: AppComponent, league: seasons.AnyLeague, team: string): void {
    const offer = this.freeOffer(league, team);
    if (!offer) return;
    const { world } = this.freeAgent!, year = this.seasonYear, today = this.careerCalendarDateIso, goal = this.freeOfferGoal(offer);
    const rounds = league === 'F1' ? world.f1.races : seasons.fullRounds(world.others.find(row => row.id === league)!, year, this.careerSaveId);
    const places = league === 'F1' ? startSeason(FIRST_YEAR).races : leagues.leagueRaces(leagues.LEAGUES[league]);
    const races = rounds.map((round, i) => this.raceBeforeYou(round, places[i], league, team));
    this.freeAgent = null;
    if (league === 'F1') {
      world.f1.races = [];
      this.parkedLeagues = world;
      this.openF1Job(world, offer, races);
      this.boardSeasonGoal = this.boardMinimumGoal = goalForPlace(goal);
      this.addCareerMail('management', team, 'Welcome to F1', `${races.length ? `You start after round ${races.length} of ${this.seasonRaceCount}, and the points so far stay with the team. ` : ''}You build your own car, you have a factory, and the board looks at every race. Your contract runs until the end of ${this.managerContractEndYear}.`);
    } else {
      moves.enterLeague(world, league, team, year, world.reputation, this.careerSaveId);
      world.salary = offer.salary;
      world.contract = { until: year + offer.years - 1, short: false };
      if (races.length) {
        world.goals = world.goals.map(row => row.key === 'place' ? { ...row, place: goal } : row);
        // The owner does not hold the months before you came against you.
        world.misses = -1;
      }
      this.leagueState = world;
      this.applyLeague();
      this.startCareer(this.constructors.find(row => row.name === team)!, { year, league: world, races });
    }
    this.careerCalendarDateIso = today;
    this.managerEmployerStartYear = year;
    this.save();
  }
  /** A round that was worked out as a quick result, as a finished race of the team you take over. */
  raceBeforeYou(this: AppComponent, round: seasons.QuickRound, { country, circuit }: StartRace, league: seasons.AnyLeague, team: string): Race {
    const row = (item: seasons.QuickRow, i: number, more: Partial<Result>): Result => ({ name: item.name, team: item.team, position: i + 1, points: item.points, status: 'Finished', gap: '', fantasy: item.team === team, ...more });
    const sprint = round.sprint?.map((item, i) => row(item, i, {}));
    const results = round.results.map((item, i) => {
      const sprintPoints = sprint?.find(other => other.name === item.name)?.points ?? 0, bonusPoints = item.out ? 0 : item.points - pointsForPosition(i + 1);
      return row(item, i, { points: item.points + sprintPoints, status: item.out ? 'DNF' : 'Finished', gap: item.out ? 'DNF' : i ? '' : 'Winner', ...(sprintPoints ? { sprintPoints } : {}), ...(bonusPoints ? { bonusPoints } : {}) });
    });
    const quali = round.quali.map((item, i) => row(item, i, { status: 'Qualified', gap: this.formatLapTime(round.pole + item.gap) }));
    const mine = (rows: Result[]) => rows.filter(item => item.fantasy), others = (rows: Result[]) => rows.filter(item => !item.fantasy);
    return {
      round: round.round, name: round.race, country, results: others(results), fantasyResults: mine(results), winner: `${results[0].name}${results[0].fantasy ? ' (Your Team)' : ''}`,
      fantasyPoints: mine(results).reduce((sum, item) => sum + item.points, 0), qualifying: others(quali), fantasyQualifying: mine(quali), beforeYou: true,
      ...(sprint ? { sprint: { laps: lapsForDistance(circuitProfile(round.race, circuit), league === 'F1' ? 100 : leagues.LEAGUES[league].sprintKm), weather: '', results: sprint } } : {}),
    };
  }

  // ---- The screen ----

  /** The place this team wants from you this season. */
  freeOfferGoal(this: AppComponent, offer: free.FreeOffer): number {
    const { world } = this.freeAgent!, teams = free.teamsIn(world, offer.league), rank = seasons.rankOf({ teams }, offer.team);
    const { raced } = free.seasonOf(world, offer.league, this.seasonYear);
    if (raced) return free.takeoverGoal(rank, free.tableOf(world, offer.league).teams.findIndex(row => row.name === offer.team) + 1);
    return offer.league === 'F1' ? BOARD_GOALS[goalForPlace(rank)].last : seasons.goalPlace(rank);
  }
  freeAgentView(this: AppComponent) {
    const agent = this.freeAgent!, { world } = agent, { stats } = this.manager!, year = this.seasonYear, day = this.freeDay(), reputation = world.reputation;
    const state = free.ALL_LEAGUES.map(league => ({ league, ...free.seasonOf(world, league, year) }));
    const racing = state.filter(row => row.raced), waiting = state.filter(row => !row.raced), over = free.yearIsOver(agent, year), lastCall = racing.length > 0 && waiting.length > 0;
    const starts = [...new Set(waiting.map(row => row.days[0]))].map(first => ({ first, names: waiting.filter(row => row.days[0] === first).map(row => row.league) }));
    const startText = starts.map(({ first, names }, i) => `${and(names)} ${names.length > 1 ? 'start' : 'starts'}${i || racing.length ? '' : ' racing'} on ${longDay(first)}.`).join(' ');
    const count = agent.offers.length, next = this.freeWaitDay();
    return stable(this, 'free-agent', {
      kicker: `Free agent, ${date(day.today, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}`,
      title: `No team. ${lastCall && agent.offers.some(offer => !offer.open) ? 'Last call' : count ? `${capital(countWord(count))} offer${count === 1 ? '' : 's'}` : 'No offers'}.`,
      sub: over ? 'The season is over. Teams look for new managers in February.'
        : !waiting.length ? 'Every league is racing. A job comes free when a team lets its manager go.'
        : `${racing.length ? `${and(racing.map(row => row.league))} are racing. ` : ''}${startText}`,
      reputation, seasonsOut: year - FIRST_YEAR,
      reputationText: `${year === FIRST_YEAR ? `You start with 10, plus half of your ${totalPoints(stats)} stat points. ` : ''}Results raise it once you have a team. A season without a team costs 3.`,
      offers: agent.offers.map(offer => {
        const { raced, total } = free.seasonOf(world, offer.league, year), stat = MANAGER_STATS.find(row => row.key === offer.stat)!, goal = this.freeOfferGoal(offer);
        const place = free.tableOf(world, offer.league).teams.findIndex(row => row.name === offer.team) + 1, wants = goal === 1 ? 'the title' : `the top ${goal}`;
        return {
          league: offer.league, team: offer.team, color: this.leagueColor(offer.league, offer.team), asked: offer.asked,
          text: `${raced ? `${placeWord(place)} after ${raced} of ${total} rounds, wants ${wants}.` : `Wants ${wants}.`} Looks for ${stat.name.toLowerCase()}, and yours is ${stats[offer.stat]}.`,
          money: `${this.shortMoney(offer.salary)} a year`, years: raced ? `Until the end of ${year + offer.years - 1}` : `${offer.years} years`, answer: `Answer by ${this.shortDate(offer.until)}`,
          note: offer.asked === 'yes' ? 'They pay what you asked.' : offer.asked === 'no' ? 'They do not pay more.' : '',
        };
      }),
      leagues: [...free.ALL_LEAGUES].reverse().map(league => {
        const teams = free.teamsIn(world, league), need = Math.min(...teams.map(team => free.neededReputation(world, league, team.name)));
        const able = teams.filter(team => free.knownAs(agent, league, team.name, day) >= free.neededReputation(world, league, team.name)).length, short = need - reputation;
        return { league, need, open: able > 0, text: able === teams.length ? 'All teams can hire you' : able && short <= 0 ? 'The smaller teams can hire you' : able ? 'A few teams can hire you' : `${short} point${short === 1 ? '' : 's'} short` };
      }),
      contacts: { open: free.canAskContacts(agent, day.today) && !over, text: agent.answer && !free.canAskContacts(agent, day.today) ? agent.answer : 'Once a week. Can bring one extra offer.' },
      canSitOut: racing.length > 0 && !over,
      step: over ? { label: `Go to ${year + 1}`, hint: 'New offers in February' }
        : racing.length ? { label: `Wait until ${date(next, { weekday: 'short', day: 'numeric', month: 'short' })}`, hint: 'Stops when an offer needs you' }
        : { label: 'Wait one day', hint: `${date(next, { weekday: 'short', day: 'numeric', month: 'short' })}, offers can change` },
    });
  }
  openFreeAgentPage(this: AppComponent, page: FreeAgentPage): void {
    this.freeAgentPage = page;
    if (page === 'inbox') this.markInboxRead();
    if (typeof window !== 'undefined') window.scrollTo?.(0, 0);
  }
  /** What the search finds while you have no team. */
  freeAgentCommands(this: AppComponent): CommandPaletteItem[] {
    return [
      { id: 'home', label: 'Home', description: 'Your offers and your reputation', category: 'Screen', icon: '⌂', tab: 'home' },
      { id: 'inbox', label: 'Inbox', description: 'Letters from teams and contacts', category: 'Screen', icon: '✉', tab: 'inbox' },
      { id: 'season', label: 'Season', description: 'Results and tables of every league', category: 'Screen', icon: '◎', tab: 'season' },
    ];
  }
}
