import * as sprint from '../domain/sprint-weekends';
import * as setup from '../domain/car-setup';
import * as lapPace from '../domain/lap-pace';
import { sprintLapsFor } from '../domain/race-rules';
import { pointsForPosition } from '../domain/classification';
import { reversedTopTen } from '../domain/leagues';
import { REPAIR_SHARE } from '../domain/league-seasons';
import { retirementOf } from '../domain/retirement';
import type { Race, Result } from '../app.models';
import type { AppComponent } from '../app.component';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "12–14 Mar" or "30 Apr–2 May" for a race on this Sunday. */
export function weekendDates(sunday: string | null): string {
  if (!sunday) return '';
  const end = new Date(`${sunday}T12:00:00Z`), start = new Date(end.getTime() - 2 * 86_400_000);
  const month = (day: Date) => MONTHS[day.getUTCMonth()];
  return `${start.getUTCDate()}${month(start) === month(end) ? '' : ` ${month(start)}`}–${end.getUTCDate()} ${month(end)}`;
}

/**
 * Sprint weekends: one practice session, sprint qualifying, the sprint, and then qualifying and the Grand Prix as always.
 * The sprint runs through the same qualifying and race code; `sprintPending` tells that code which of the two it is.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class SprintWeekendFeature {
  /** Whether this round of the current season has a sprint. */
  sprintRound(this: AppComponent, name: string): boolean {
    return this.lowerLeague || this.careerStarted && this.seasonYear >= this.sprintsFrom && sprint.isSprintRace(name, this.seasonYear);
  }
  sprintWeekendNow(this: AppComponent): boolean { return !this.seasonComplete && this.sprintRound(this.nextRace.name); }
  sprintLaps(this: AppComponent): number { return this.lowerLeague ? this.leagueSprintLaps() : sprintLapsFor(this.nextCircuitProfile); }
  /** Read-only: this weekend's plan and result, or an empty one. */
  sprintView(this: AppComponent): sprint.SprintState {
    const state = this.sprintWeekend;
    return state.year === this.seasonYear && state.round === this.nextRound ? state : sprint.emptySprint(this.seasonYear, this.nextRound);
  }
  /** The sprint of this weekend has been raced and the Grand Prix has not. */
  sprintRaced(this: AppComponent): boolean { return this.sprintWeekendNow() && this.sprintView().results.length > 0; }
  /** This weekend's sprint still has to be qualified for or raced. */
  sprintPending(this: AppComponent): boolean { return this.sprintWeekendNow() && !this.sprintView().results.length; }
  /** The order in which the cars line up: that of qualifying, but a lower league starts its sprint race with the first ten reversed. */
  startingOrder(this: AppComponent): Result[] { return this.lowerLeague && this.sprintPending() ? reversedTopTen(this.qualifyingDisplayResults) : this.qualifyingDisplayResults; }
  /** Keeps every random roll of the sprint apart from those of the Grand Prix. */
  sprintSeed(this: AppComponent): string { return this.sprintPending() ? 'sprint-' : ''; }
  practiceSessionTotal(this: AppComponent): number { return this.sprintWeekendNow() ? 1 : 3; }

  // ---- Before the start ----

  sprintPlanFor(this: AppComponent, driver: string): sprint.SprintPlan { return this.sprintView().plans[driver] ?? {}; }
  /** The tyre you chose, or the one that is quickest over the whole sprint. */
  sprintTyreFor(this: AppComponent, driver: string): sprint.SprintTyre {
    return this.sprintPlanFor(driver).tyre ?? lapPace.bestCompoundForStint(this.sprintLaps(), [], this.nextCircuitProfile.tyreWear) as sprint.SprintTyre;
  }
  setSprintTyre(this: AppComponent, driver: string, tyre: sprint.SprintTyre): void { this.changeSprintPlan(driver, { tyre }); }
  setSprintApproach(this: AppComponent, driver: string, approach: sprint.SprintApproach): void { this.changeSprintPlan(driver, { approach }); }
  changeSprintPlan(this: AppComponent, driver: string, change: sprint.SprintPlan): void {
    if (!this.sprintPending() || this.liveRaceActive) return;
    const state = this.sprintView();
    this.sprintWeekend = { ...state, plans: { ...state.plans, [driver]: { ...state.plans[driver], ...change } } };
    this.save();
  }
  /** Hands each car its approach once the sprint is on the grid. */
  applySprintApproaches(this: AppComponent): void {
    for (const [driver, { approach }] of Object.entries(this.sprintView().plans)) {
      if (approach) { this.racePaceByDriver[driver] = approach === 'attack' ? 'push' : 'conserve'; this.raceBattleByDriver[driver] = approach === 'attack' ? 'attack' : 'balanced'; }
    }
  }

  // ---- The result ----

  /** Plays what is left of sprint qualifying and the sprint in one go: casual careers, simulated seasons and "Show result only". */
  playSprintOut(this: AppComponent): void {
    if (!this.sprintPending() || this.liveRaceActive) return;
    for (let session = 0; this.qualifyingRound !== this.nextRound && session < 3; session++) this.runQualifying();
    if (this.qualifyingRound === this.nextRound) this.simulateRace(true);
  }
  /** Saturday's chequered flag: points, wear and repairs, and the weekend goes back to qualifying. */
  finishSprint(this: AppComponent, race: Race): void {
    const results = [...race.results, ...race.fantasyResults].sort((a, b) => a.position - b.position);
    const last = race.liveSnapshots?.[race.liveSnapshots.length - 1]?.entries ?? [];
    this.keepWearFromRace(race);
    const repairs = this.fantasyDriverAssets.flatMap(asset => {
      const name = asset.displayName || asset.name, car = last.find(entry => entry.fantasy && entry.name === name);
      const cause = car?.status === 'DNF' ? retirementOf(name, race.raceEvents ?? [])?.cause ?? '' : '';
      const repair = sprint.sprintRepair(name, car?.damage, !!cause && !cause.endsWith(' failure'));
      return repair ? this.lowerLeague ? { ...repair, cost: Math.round(repair.cost * REPAIR_SHARE * this.leagueRules.money) } : repair : [];
    });
    this.sprintWeekend = {
      ...this.sprintView(), laps: race.totalLaps ?? 0, weather: race.weather ?? '', repairs,
      results: results.map(({ name, team, position, points, status, gap, fantasy }) => ({ name, team, position, points, status, gap, fantasy })),
    };
    for (const repair of repairs) {
      if (this.lowerLeague) this.spendLeagueMoney('repairs', `${repair.name}: repairs after the sprint race`, repair.cost);
      else this.recordFinance(`${repair.name}: repairs after the sprint`, repair.cost, 'expense');
    }
    this.learnFromSprint(race);
    // One qualifying sets both grids in a lower league, so Sunday's grid is ready.
    if (this.lowerLeague) { this.save(); return; }
    this.clearQualifying();
    // The order for Sunday gets its own screen, so the one of the sprint must not count as seen.
    this.qualifyingResultSeenRound = 0;
    this.strategyScreenOpen = false;
    this.save();
  }
  /** The drivers felt the car for a whole sprint, so the team knows the setup better. */
  learnFromSprint(this: AppComponent, race: Race): void {
    const state = this.fridayPracticeNow();
    const cars = this.fantasyDriverAssets.map(asset => {
      const driver = asset.displayName || asset.name, used = [...this.setupValuesFor(driver)], ideal = this.idealSetupFor(driver);
      const laps = (race.liveSnapshots ?? []).filter(lap => lap.entries.some(entry => entry.fantasy && entry.name === driver && entry.status !== 'DNF')).length;
      const feedback = setup.SETUP_SETTINGS.map((setting, i) => setup.settingFeedback(setting.key, used[i], ideal[i], this.driverAttributeValue(driver, 'feedback', asset.rating)));
      return { driver, programme: 'longRuns' as const, laps, setup: used, feedback, report: '', incident: null };
    });
    state.log = [...state.log, { session: 2, cars, times: [], reads: [], ...(/[123]/.test(race.sky ?? '') ? { wet: true } : {}) }];
    state.session = 2;
    state.ran = true;
  }
  /** On Sunday evening: the Grand Prix keeps the sprint, and everybody's weekend points include it. */
  addSprintToRace(this: AppComponent, race: Race): void {
    const state = this.sprintWeekend;
    if (race.sprint || state.year !== this.seasonYear || state.round !== race.round || !state.results.length) return;
    race.sprint = { laps: state.laps, weather: state.weather, results: state.results };
    for (const result of [...race.results, ...race.fantasyResults]) {
      const points = state.results.find(row => row.name === result.name && row.fantasy === result.fantasy)?.points ?? 0;
      if (points) { result.sprintPoints = points; result.points += points; }
    }
    race.fantasyPoints = race.fantasyResults.reduce((sum, result) => sum + result.points, 0);
  }
  /** The season's races for the standings: between Saturday and Sunday the sprint already counts. */
  scoredRaces(this: AppComponent): Pick<Race, 'results' | 'fantasyResults' | 'fantasyPoints'>[] {
    if (!this.sprintRaced()) return this.completedRaces;
    const fantasyResults = this.sprintWeekend.results.filter(row => row.fantasy);
    return [...this.completedRaces, { results: this.sprintWeekend.results.filter(row => !row.fantasy), fantasyResults, fantasyPoints: fantasyResults.reduce((sum, row) => sum + row.points, 0) }];
  }
  /** Points for a place in the race that is being classified. */
  pointsForPlace(this: AppComponent, race: Race, position: number): number {
    if (race.sprintRace && this.lowerLeague) return this.leagueRules.sprintPoints[position - 1] ?? 0;
    return race.sprintRace ? sprint.sprintPointsFor(position) : pointsForPosition(position);
  }

  // ---- Screens ----

  get sprintTyres(): readonly sprint.SprintTyre[] { return sprint.SPRINT_TYRES; }
  sprintQualiSteps(this: AppComponent): { name: string; text: string; state: string }[] {
    const next = this.qualifyingStage || 1, out = this.qualiDropouts();
    return [`Medium tyre, slowest ${out.q1} drop out`, `Medium tyre, slowest ${out.q2} drop out`, 'Soft tyre, the last ten']
      .map((text, i) => ({ name: `SQ${i + 1}`, text, state: i + 1 < next ? 'Done' : i + 1 === next ? 'Next' : 'Later' }));
  }
  /** Your cars in the last session they drove. */
  sprintQualiCars(this: AppComponent): { name: string; place: number; state: string; lap: string; through: boolean }[] {
    return this.fantasyDriverAssets.map(asset => {
      const name = asset.displayName || asset.name;
      const row = [this.q3Results, this.q2Results, this.q1Results].map(rows => rows.find(item => item.fantasy && item.name === name)).find(item => !!item);
      if (!row) return { name, place: 0, state: 'Ready for SQ1', lap: '', through: false };
      const out = row.status.startsWith('Eliminated');
      return { name, place: row.position, state: out ? row.status.replace('Eliminated', 'Out in') : `Through to SQ${this.qualifyingStage}`, lap: row.gap, through: !out };
    });
  }
  /** Your points of the last sprint weekend, per driver and for the team. */
  sprintWeekendPoints(this: AppComponent): { race: string; rows: { name: string; sprint: number; race: number; total: number }[] } | null {
    const race = [...this.completedRaces].reverse().find(item => item.sprint);
    if (!race) return null;
    const rows = race.fantasyResults.map(row => ({ name: row.name, sprint: row.sprintPoints ?? 0, race: row.points - (row.sprintPoints ?? 0), total: row.points }));
    const sum = (key: 'sprint' | 'race' | 'total') => rows.reduce((total, row) => total + row[key], 0);
    return { race: race.name.replace(/ Grand Prix$/, ''), rows: [...rows, { name: this.selectedCareerConstructorName, sprint: sum('sprint'), race: sum('race'), total: sum('total') }] };
  }
  /** The season's rounds with their dates and which of them have a sprint. */
  roundList(this: AppComponent): { round: number; name: string; sprint: boolean; dates: string }[] {
    return this.calendar.map((race, i) => ({ round: i + 1, name: race.name, sprint: this.sprintRound(race.name), dates: weekendDates(this.calendarDateIsoForRound(i + 1)) }))
      .filter(row => this.openSections['allRounds'] || (row.round >= this.nextRound && row.round < this.nextRound + 8));
  }
  sprintRoundCount(this: AppComponent): number { return this.calendar.filter(race => this.sprintRound(race.name)).length; }

  sprintRows(this: AppComponent): { position: number; name: string; own: boolean; out: boolean; color: string; points: string }[] {
    return this.sprintView().results.filter(row => row.position <= 8 || row.fantasy).map(row => ({ position: row.position, name: row.name, own: row.fantasy,
      out: row.status === 'DNF', color: this.teamColor(row.team), points: row.points ? `${row.points} point${row.points === 1 ? '' : 's'}` : row.status === 'DNF' ? 'Out' : 'No points' }));
  }
  sprintPointsTable(this: AppComponent): { place: number; points: number }[] { return (this.lowerLeague ? this.leagueRules.sprintPoints : sprint.SPRINT_POINTS).map((points, i) => ({ place: i + 1, points })); }
  /** What the engineer says about the choice for one car, from its place on the grid. */
  sprintAdvice(this: AppComponent, driver: string): string {
    const place = this.sprintGridPlace(driver), tyre = this.sprintTyreFor(driver);
    const start = !place ? '' : place <= 8 ? 'He starts in the points. ' : place <= 11 ? `${place === 9 ? 'One place' : `${place - 8} places`} from the points. ` : 'Far from the points. ';
    return start + (tyre === 'Soft' ? 'Soft gives a better start, but may fade in the last laps.' : tyre === 'Medium' ? 'Medium is quick and lasts the sprint.' : 'Hard starts slowly and stays the same to the end.');
  }
  sprintGridPlace(this: AppComponent, driver: string): number { return this.startingOrder().findIndex(row => row.fantasy && row.name === driver) + 1; }
  sprintCarNotes(this: AppComponent): { name: string; damage: string; good: boolean; engine: string }[] {
    return this.fantasyDriverAssets.map(asset => {
      const name = asset.displayName || asset.name, repair = this.sprintView().repairs.find(row => row.name === name), unit = this.powerUnitState(asset);
      return { name, good: !repair, damage: repair ? `${repair.text}. Repaired before ${this.lowerLeague ? 'Sunday' : 'qualifying'}, €${Math.round(repair.cost / 1000)}k` : 'No damage',
        engine: this.lowerLeague ? '' : unit.engineBroken ? 'The engine failed' : `${this.engineAllocationLabel(asset)}, ${Math.max(0, 100 - Math.round(unit.engineWearPercent))}% left` };
    });
  }
}
