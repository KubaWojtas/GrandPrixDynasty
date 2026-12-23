import type { AppComponent } from '../app.component';
import type { Race } from '../app.models';
import { chooseSeasonRival, evaluateWeekendGoal, headToHead, rivalPrincipalQuote, teamStrengthRank, weekendGoalFor, type GoalCar, type HeadToHead, type WeekendGoal, type WeekendGoalRecord } from '../domain/weekend-goals';

const stableCache = new WeakMap<object, Map<string, { json: string; value: unknown }>>();
/** Returns the previous value when nothing changed, so the template sees a stable object between checks. */
function stable<T>(owner: object, key: string, value: T): T {
  let cache = stableCache.get(owner);
  if (!cache) { cache = new Map(); stableCache.set(owner, cache); }
  const json = JSON.stringify(value);
  const previous = cache.get(key);
  if (previous && previous.json === json) return previous.value as T;
  cache.set(key, { json, value });
  return value;
}

/**
 * Weekend goals with rewards, and the season rival with a head-to-head score and press quotes.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class WeekendGoalsFeature {
  /** Names the season's rival once per season; announces it in the inbox when a new one is chosen. */
  ensureSeasonRival(this: AppComponent, announce = true): void {
    if (!this.careerStarted || !this.selectedCareerConstructorName) return;
    if (this.seasonRivalTeam && this.seasonRivalYear === this.seasonYear && this.constructors.some(team => team.name === this.seasonRivalTeam)) return;
    const rival = chooseSeasonRival(this.constructors.map(team => ({ name: team.name, rating: this.rivalRating(team.name, team.rating) })), this.selectedCareerConstructorName);
    if (!rival) return;
    this.seasonRivalTeam = rival;
    this.seasonRivalYear = this.seasonYear;
    if (announce) this.addCareerMail('paddock', `${rival} team principal`, `${this.seasonYear} rival: ${rival}`, `The paddock has picked its battle of the season: ${this.selectedCareerConstructorName} against ${rival}, two cars of almost equal pace. ${rivalPrincipalQuote(rival, 'season-start', String(this.seasonYear))} Every race counts towards the head-to-head score on HQ.`, this.nextRound);
  }

  /** Car strength rank of your team in the current field. */
  playerStrengthRank(this: AppComponent): number {
    return teamStrengthRank(this.constructors.map(team => ({ name: team.name, rating: this.rivalRating(team.name, team.rating) })), this.selectedCareerConstructorName);
  }

  /** The goal for a round, from what was known before that weekend. */
  weekendGoalForRound(this: AppComponent, round: number): WeekendGoal | null {
    if (!this.careerStarted || !this.seasonRivalTeam) return null;
    const previous = this.completedRaces.filter(race => race.round < round).slice(-1)[0];
    const lastRaceHadRetirement = !!previous && (previous.fantasyResults ?? previous.results.filter(result => result.fantasy)).some(result => /dnf/i.test(result.status));
    return stable(this, `goal-${this.seasonYear}-${round}`, weekendGoalFor({ year: this.seasonYear, round, strengthRank: this.playerStrengthRank(), fieldSize: this.constructors.length, rival: this.seasonRivalTeam, lastRaceHadRetirement }));
  }

  /** This weekend's goal, while the season is running. */
  currentWeekendGoal(this: AppComponent): WeekendGoal | null { return this.seasonComplete ? null : this.weekendGoalForRound(this.nextRound); }

  /** Goal status against the lap being shown in the live race. */
  liveWeekendGoalStatus(this: AppComponent): { met: boolean; summary: string } | null {
    const goal = this.currentWeekendGoal();
    const snapshot = this.liveRaceLapSnapshot;
    if (!goal || !snapshot) return null;
    const cars: GoalCar[] = snapshot.entries.map(entry => ({ name: entry.name, team: entry.team, position: entry.position, status: entry.status, fantasy: entry.fantasy, grid: entry.startingGridPosition }));
    return stable(this, 'live-goal', evaluateWeekendGoal(goal, cars, this.seasonRivalTeam));
  }

  goalCarsForRace(this: AppComponent, race: Race): GoalCar[] {
    const final = race.liveSnapshots?.[race.liveSnapshots.length - 1];
    if (final) return final.entries.map(entry => ({ name: entry.name, team: entry.team, position: entry.position, status: entry.status, fantasy: entry.fantasy, grid: entry.startingGridPosition }));
    const grid = new Map((race.qualifying ?? []).map(result => [result.name, result.position]));
    return race.results.map(result => ({ name: result.name, team: result.team, position: result.position, status: result.status, fantasy: result.fantasy, grid: grid.get(result.name) }));
  }

  /** Scores the weekend goal, pays the reward, adjusts board confidence and lets the rival react. Runs once per race. */
  settleWeekendGoal(this: AppComponent, race: Race): void {
    if (this.weekendGoalLog.some(record => record.year === this.seasonYear && record.round === race.round)) return;
    const goal = this.weekendGoalForRound(race.round);
    if (!goal) return;
    const result = evaluateWeekendGoal(goal, this.goalCarsForRace(race), this.seasonRivalTeam);
    const boardChange = result.met ? goal.rewardBoard : goal.missBoard;
    if (result.met) this.recordFinance(`Weekend goal met: ${goal.title}`, goal.rewardBudget, 'income', race.round);
    this.boardConfidence = Math.max(0, Math.min(100, this.boardConfidence + boardChange));
    const record: WeekendGoalRecord = { year: this.seasonYear, round: race.round, kind: goal.kind, title: goal.title, met: result.met, summary: result.summary, rewardBudget: result.met ? goal.rewardBudget : 0, boardChange };
    this.weekendGoalLog = [record, ...this.weekendGoalLog].slice(0, 120);
    this.reactToRivalAfterRace(race);
  }

  /** Head-to-head against the season rival this season, optionally including a race not yet archived. */
  rivalHeadToHead(this: AppComponent, extra?: Race): HeadToHead {
    const races = this.completedRaces.filter(race => !extra || race.round !== extra.round);
    const list = extra ? [...races, extra] : races;
    return headToHead(list.sort((a, b) => a.round - b.round).map(race => ({ results: race.results, fantasyResults: race.fantasyResults })), this.seasonRivalTeam);
  }

  /** The rival team principal talks to the press after streaks and turnarounds. */
  reactToRivalAfterRace(this: AppComponent, race: Race): void {
    const rival = this.seasonRivalTeam;
    if (!rival) return;
    const before = this.rivalHeadToHead();
    const after = this.rivalHeadToHead(race);
    const sender = `${rival} team principal`;
    const key = `${this.seasonYear}-${race.round}`;
    if (after.streakOwner === 'rival' && (after.streak === 3 || (after.streak > 3 && after.streak % 5 === 0))) {
      this.addCareerMail('paddock', sender, `${rival} mock your recent form`, `${rival} have finished ahead of you ${after.streak} races in a row. ${rivalPrincipalQuote(rival, 'rival-streak', key)} Head-to-head: you ${after.wins} – ${after.losses} ${rival}.`, race.round);
    } else if (after.lastWinner === 'you' && before.streakOwner === 'rival' && before.streak >= 2) {
      this.addCareerMail('paddock', sender, `You strike back against ${rival}`, `Your team ended ${rival}'s run of ${before.streak} wins in the head-to-head. ${rivalPrincipalQuote(rival, 'you-strike-back', key)} Head-to-head: you ${after.wins} – ${after.losses} ${rival}.`, race.round);
    } else if (after.streakOwner === 'you' && after.streak === 4) {
      this.addCareerMail('paddock', sender, `${rival} admit they are behind`, `Four races in a row ahead of ${rival}. ${rivalPrincipalQuote(rival, 'you-dominate', key)} Head-to-head: you ${after.wins} – ${after.losses} ${rival}.`, race.round);
    }
  }

  weekendGoalRecordFor(this: AppComponent, year: number, round: number): WeekendGoalRecord | null {
    return this.weekendGoalLog.find(record => record.year === year && record.round === round) ?? null;
  }

  /** Goals met and set this season, for HQ. */
  weekendGoalSeasonScore(this: AppComponent): { met: number; total: number } {
    const records = this.weekendGoalLog.filter(record => record.year === this.seasonYear);
    return stable(this, 'goal-score', { met: records.filter(record => record.met).length, total: records.length });
  }

  /** Last five head-to-head results, oldest first. */
  rivalRecentForm(this: AppComponent): ('you' | 'rival' | 'level')[] {
    const form = [...this.completedRaces].sort((a, b) => a.round - b.round).map(race => {
      const h2h = headToHead([{ results: race.results, fantasyResults: race.fantasyResults }], this.seasonRivalTeam);
      return h2h.wins ? 'you' as const : h2h.losses ? 'rival' as const : 'level' as const;
    }).slice(-5);
    return stable(this, 'rival-form', form);
  }

  rivalHeadToHeadNow(this: AppComponent): HeadToHead { return stable(this, 'h2h', this.rivalHeadToHead()); }

  formatGoalReward(this: AppComponent, goal: WeekendGoal): string {
    return `€${Math.round(goal.rewardBudget / 1000)}k · board +${goal.rewardBoard}${goal.missBoard < 0 ? ` (miss: ${goal.missBoard})` : ''}`;
  }
}
