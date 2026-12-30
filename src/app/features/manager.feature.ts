import type { AppComponent } from '../app.component';
import * as rules from '../domain/manager';
import type { Manager, ManagerStat, ManagerStats, ManagerStyle } from '../domain/manager';
import { countWord } from '../domain/words';
import { BOARD_GOALS } from '../domain/board-goals';

/** What you fill in on "Who are you?". `start` is null once you changed a stat by hand. */
export type ManagerDraft = { name: string; nationality: string; style: ManagerStyle; start: number | null; stats: ManagerStats };
/** An average all-rounder: the game as it plays without a manager. */
export const newManagerDraft = (): ManagerDraft => ({ name: '', nationality: '', style: 'allrounder', start: 50, stats: rules.spreadPoints('allrounder', 50) });

/**
 * You as a manager: making one, your ten stats, the points a season pays, and the principals of the other teams.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class ManagerFeature {
  /** "Who are you?" is on screen: before the team picker, or once in a career from before managers. */
  makingManager(this: AppComponent): boolean { return this.managerMakerOpen || !this.homeScreenOpen && !this.careerStarted && !this.freeAgent && !this.managerReady; }

  openManagerMaker(this: AppComponent): void {
    if (this.manager || !this.careerStarted) return;
    this.managerDraft = newManagerDraft(); this.managerProblem = ''; this.managerMakerOpen = true;
    if (typeof window !== 'undefined') window.scrollTo?.(0, 0);
  }
  leaveManagerMaker(this: AppComponent): void { if (this.managerMakerOpen) this.managerMakerOpen = false; else this.backToHomeScreen(); }

  chooseManagerStyle(this: AppComponent, style: ManagerStyle): void {
    this.managerDraft = { ...this.managerDraft, style, stats: rules.spreadPoints(style, rules.totalPoints(this.managerDraft.stats)) };
  }
  chooseManagerStart(this: AppComponent, points: number): void {
    this.managerDraft = { ...this.managerDraft, start: points, stats: rules.spreadPoints(this.managerDraft.style, points) };
  }
  canChangeManagerStat(this: AppComponent, stat: ManagerStat, step: 1 | -1): boolean {
    const { stats } = this.managerDraft, value = stats[stat] + step;
    return value >= 0 && value <= rules.MAX_STAT && (step < 0 || rules.totalPoints(stats) < rules.MAX_START_POINTS);
  }
  changeManagerStat(this: AppComponent, stat: ManagerStat, step: 1 | -1): void {
    if (!this.canChangeManagerStat(stat, step)) return;
    const { stats } = this.managerDraft;
    this.managerDraft = { ...this.managerDraft, start: null, stats: { ...stats, [stat]: stats[stat] + step } };
  }

  managerFromDraft(this: AppComponent): Manager | null { return rules.restoredManager({ ...this.managerDraft, points: 0 }); }
  /** Continue: on to the team picker, or straight back into a career that had no manager. */
  finishManager(this: AppComponent): void {
    const manager = this.managerFromDraft();
    this.managerProblem = manager ? '' : 'Fill in your name first.';
    if (!manager) return;
    if (this.managerMakerOpen) { this.manager = manager; this.managerMakerOpen = false; this.save(); } else this.managerReady = true;
    if (typeof window !== 'undefined') window.scrollTo?.(0, 0);
  }

  /** Your own stat. Without a manager every stat is average. */
  managerStat(this: AppComponent, stat: ManagerStat): number { return this.manager?.stats[stat] ?? rules.AVERAGE_STAT; }
  /** Who leads another team now: the last one appointed in this career, or the one it started with. */
  principalOf(this: AppComponent, team: string): { name: string; style: ManagerStyle; stats: ManagerStats } {
    const first = this.principals.find(item => item.team === team);
    const name = this.constructorEvolutionHistory.filter(item => item.team === team && item.type === 'principal').slice(-1)[0]?.to ?? first?.name ?? 'Team principal';
    const rating = this.principals.find(item => item.name === name)?.rating ?? this.historicalPrincipalVersions.find(item => item.name === name)?.rating ?? 86;
    return { name, style: rules.principalStyle(name), stats: rules.principalStats(name, rating) };
  }
  /** The stat of whoever leads this team: you, or their principal. A driver without a team has an average one. */
  managerStatOf(this: AppComponent, team: string, stat: ManagerStat): number {
    if (this.isOwnTeam(team)) return this.managerStat(stat);
    return this.constructors.some(item => item.name === team) ? this.principalOf(team).stats[stat] : rules.AVERAGE_STAT;
  }

  /** Trust the board takes away, after what you talk out of it. */
  boardPenalty(this: AppComponent, points: number): number { return Math.round(points * rules.boardAnger(this.managerStat('board'))); }
  /** An academy week that counts double (1), does not count (-1) or is normal (0). */
  youthStep(this: AppComponent, name: string, round: number): number {
    const chance = rules.youthStepChance(this.managerStat('youth'));
    return this.hash(`${this.careerSaveId}|youth-step|${name}|${this.seasonYear}|${round}`) % 1000 < Math.abs(chance) * 1000 ? Math.sign(chance) : 0;
  }

  /** The five things that pay points, and how each one stands. */
  managerRules(this: AppComponent) {
    const raced = this.completedRaces.length > 0, over = this.seasonComplete;
    const paid = over ? this.manager?.seasons.find(item => item.year === this.seasonYear)?.rules : undefined;
    const position = raced ? this.finalFantasyStanding?.position ?? null : null;
    const raceWins = this.completedRaces.filter(race => !race.beforeYou && (race.fantasyResults ?? []).some(row => row.position === 1 && row.status !== 'DNF')).length;
    const titles = Number(position === 1) + Number(raced && !!this.driverStandings[0]?.fantasy);
    return rules.seasonPoints({ finished: true, position, target: BOARD_GOALS[this.boardSeasonGoal].last, raceWins, titles }).map(rule => {
      const met = paid ? paid.includes(rule.key) : rule.met;
      return { ...rule, met, state: met ? (over || rule.key === 'race' ? 'Done' : 'On course') : over ? 'Not this season' : 'Not yet' };
    });
  }
  /** After the last race: pays the points of this season, once. */
  awardManagerPoints(this: AppComponent): void {
    const manager = this.manager;
    if (!manager || manager.seasons.some(item => item.year === this.seasonYear)) return;
    const met = this.managerRules().filter(rule => rule.met), earned = met.reduce((sum, rule) => sum + rule.points, 0);
    this.manager = { ...manager, points: manager.points + earned, spent: {}, seasons: [...manager.seasons, { year: this.seasonYear, earned, rules: met.map(rule => rule.key) }] };
    this.addCareerMail('management', 'Your profile', `You earned ${countWord(earned)} points`, `The ${this.seasonYear} season paid you ${countWord(earned)} points for your stats. Spend them in Team, Your job, or keep them for later.`);
  }
  spendManagerPoint(this: AppComponent, stat: ManagerStat): void {
    const manager = this.manager;
    if (!manager || manager.points < 1 || manager.stats[stat] >= rules.MAX_STAT) return;
    this.manager = { ...manager, points: manager.points - 1, stats: { ...manager.stats, [stat]: manager.stats[stat] + 1 }, spent: { ...manager.spent, [stat]: (manager.spent[stat] ?? 0) + 1 } };
    this.save();
  }

  /** The board or another team waits for an answer. */
  boardWaits(this: AppComponent): boolean { return this.careerDismissed || this.canResolveBoardGovernance || this.investorOfferStatus === 'pending' || this.managerJobOffers.length > 0; }
  managerHeadline(this: AppComponent): { title: string; sub: string } {
    const manager = this.manager;
    if (!manager) return { title: 'Who are you?', sub: 'This career has no manager yet. Nothing changes until you make one.' };
    const season = this.seasonComplete ? manager.seasons.find(item => item.year === this.seasonYear) : undefined;
    return { title: manager.name, sub: season && manager.points ? `You earned ${countWord(season.earned)} points this season. Spend them, or keep them for later.`
      : `${rules.styleName(manager.style)}. Team principal of ${this.selectedCareerConstructorName} since ${this.managerEmployerStartYear}.` };
  }
  /** Your numbers over the whole career, and the teams you led. */
  managerCareer(this: AppComponent): { facts: { name: string; value: string }[]; teams: string[] } {
    const seasons = this.allMySeasons.filter(season => season.year !== this.seasonYear);
    const now = this.completedRaces.flatMap(race => race.fantasyResults ?? []);
    const before = seasons.flatMap(season => (season.raceResults ?? []).flatMap(race => race.driverResults.filter(row => season.driverLineup?.includes(row.name))));
    const places = [...now, ...before].filter(row => row.status !== 'DNF' && row.position > 0).map(row => row.position);
    const finals = seasons.map(season => season.finalPosition).filter((place): place is number => !!place);
    if (this.seasonComplete && this.finalFantasyStanding) finals.push(this.finalFantasyStanding.position);
    const best = (list: number[]) => (list.length ? `P${Math.min(...list)}` : '–');
    return {
      facts: [
        { name: 'Seasons', value: String(seasons.length + 1) }, { name: 'Races', value: String(this.completedRaces.length + seasons.reduce((sum, season) => sum + season.racesCompleted, 0)) },
        { name: 'Wins', value: String(places.filter(place => place === 1).length) }, { name: 'Podiums', value: String(places.filter(place => place <= 3).length) },
        { name: 'Best finish', value: best(places) }, { name: 'Best season', value: best(finals) }
      ],
      teams: [...this.managerEmployerHistory.map(item => `${item.team}, ${item.startYear === item.endYear ? item.startYear : `${item.startYear} to ${item.endYear}`}`), `${this.selectedCareerConstructorName}, ${this.managerEmployerStartYear} to now`]
    };
  }
}
