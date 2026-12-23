import * as practice from '../domain/friday-practice';
import type { FridayPracticeState, PracticeProgramme } from '../domain/friday-practice';
import type { AppComponent } from '../app.component';

/**
 * Friday practice (GPD-38): how each car spends Friday. One programme per car for the whole day; the engineer
 * reports in words. Rival teams run programmes too, and theirs work for them the same way. Practice runs when
 * the player starts it, or before qualifying with the engineer's choice for any car left without a plan.
 */
export class FridayPracticeFeature {
  /** This weekend's Friday, or a fresh one when the saved state belongs to an earlier weekend. */
  fridayPracticeNow(this: AppComponent): FridayPracticeState {
    const state = this.fridayPractice;
    if (state.year === this.seasonYear && state.round === this.nextRound) return state;
    return this.fridayPractice = practice.emptyFridayPractice(this.seasonYear, this.nextRound);
  }
  /** Read-only view for templates: never replaces the saved state. */
  fridayPracticeView(this: AppComponent): FridayPracticeState | null {
    const state = this.fridayPractice;
    return state.year === this.seasonYear && state.round === this.nextRound ? state : null;
  }
  practiceRainChance(this: AppComponent): number {
    return Math.max(0, ...this.weekendForecast.map(day => day.rainChance));
  }
  practiceProgrammeOptions(this: AppComponent): typeof practice.PRACTICE_PROGRAMMES {
    const wet = this.practiceRainChance() >= practice.WET_RUNNING_RAIN_CHANCE;
    return practice.PRACTICE_PROGRAMMES.filter(item => item.id !== 'wet' || wet);
  }
  /** The programme chosen for a seat, or the engineer's pick when none is chosen. */
  practicePlanFor(this: AppComponent, seat: number): PracticeProgramme {
    const chosen = this.fridayPracticeView()?.plan[seat];
    return chosen && this.practiceProgrammeOptions().some(item => item.id === chosen) ? chosen : this.engineerPracticeProgramme(seat);
  }
  practicePlanChosen(this: AppComponent, seat: number): boolean {
    return !!this.fridayPracticeView()?.plan[seat];
  }
  engineerPracticeProgramme(this: AppComponent, seat: number): PracticeProgramme {
    return practice.engineerProgramme(this.practiceRainChance(), this.nextCircuitProfile.tyreWear, seat);
  }
  setPracticeProgramme(this: AppComponent, seat: number, programme: PracticeProgramme): void {
    const state = this.fridayPracticeNow();
    if (state.ran) return;
    const plan = [...state.plan];
    while (plan.length <= seat) plan.push('');
    plan[seat] = programme;
    state.plan = plan;
    this.save();
  }
  practiceProgrammeNote(this: AppComponent, programme: PracticeProgramme): string {
    return practice.PRACTICE_PROGRAMMES.find(item => item.id === programme)?.note ?? '';
  }
  practiceProgrammeLabel(this: AppComponent, programme: PracticeProgramme): string {
    return practice.PRACTICE_PROGRAMMES.find(item => item.id === programme)?.label ?? programme;
  }
  /** The practice card shows from the end of the last race until qualifying starts. */
  fridayPracticeOpen(this: AppComponent): boolean {
    return this.careerStarted && this.draftComplete && !this.seasonComplete && !this.liveRaceActive && !this.pendingRace
      && this.qualifyingRound !== this.nextRound && !this.qualifyingStage && this.fantasyDriverAssets.length > 0;
  }
  /** The card: the plan until qualifying, then the engineer's report until the race is over. */
  fridayPracticeShown(this: AppComponent): boolean {
    return this.careerStarted && this.draftComplete && !this.seasonComplete && (this.fridayPracticeOpen() || !!this.fridayPracticeView()?.ran);
  }
  /** Friday comes in race week: before then the plan can be set but not run. */
  canRunFridayPractice(this: AppComponent): boolean {
    return this.fridayPracticeOpen() && this.calendarDaysUntilRaceWeekend <= 0 && !this.fridayPracticeView()?.ran;
  }
  /** Run Friday. `engineer` lets the engineer pick for both cars; otherwise only for a car without a plan. */
  runFridayPractice(this: AppComponent, engineer = false, quiet = false): void {
    if (!this.fridayPracticeOpen() || this.fridayPracticeView()?.ran) return;
    const state = this.fridayPracticeNow();
    const key = `${this.seasonYear}-${this.nextRound}`;
    state.engineerChose = engineer || this.fantasyDriverAssets.every((_, seat) => !state.plan[seat]);
    state.cars = this.fantasyDriverAssets.map((asset, seat) => {
      const driver = asset.displayName || asset.name;
      const programme = engineer ? this.engineerPracticeProgramme(seat) : this.practicePlanFor(seat);
      const feedback = this.driverAttributeValue(driver, 'feedback', asset.rating);
      const outcome = practice.runProgramme(programme, feedback, this.hashRandom(`friday-practice-${key}-${seat}-${driver}`));
      const unit = this.powerUnitState(asset);
      unit.engineWearPercent = Math.min(99, unit.engineWearPercent + outcome.engineWearPercent);
      return { driver, outcome, report: practice.engineerReport(outcome) };
    });
    state.plan = state.cars.map(car => car.outcome.programme);
    const readRandom = this.hashRandom(`friday-practice-reads-${key}`);
    const watched = this.constructors.filter(team => team.name !== this.selectedCareerConstructorName)
      .sort((a, b) => this.rivalRating(b.name, b.rating) - this.rivalRating(a.name, a.rating)).slice(0, 3);
    state.reads = watched.map(team => practice.rivalRead(team.name, this.rivalPracticeProgramme(team.name), readRandom));
    state.ran = true;
    this.save();
    if (quiet) return;
    this.toast = `Friday practice done at ${this.nextRace.name}. The engineer's report is in.`;
    setTimeout(() => this.toast = '', 3500);
  }
  /** Before qualifying: a Friday nobody ran is run with the plan, or the engineer's choice. */
  ensureFridayPractice(this: AppComponent): void {
    if (this.careerStarted && !this.fridayPracticeView()?.ran) this.runFridayPractice(false, true);
  }
  practiceCarFor(this: AppComponent, driverName: string): practice.PracticeCar | null {
    if (!this.careerStarted) return null;
    const state = this.fridayPracticeView();
    return state?.ran ? state.cars.find(car => car.driver === driverName) ?? null : null;
  }
  /** Seconds a lap your car gained on Friday, for qualifying or the race. */
  practiceGainFor(this: AppComponent, driverName: string, session: 'qualifying' | 'race'): number {
    const car = this.practiceCarFor(driverName);
    return car ? (session === 'qualifying' ? car.outcome.qualifyingGain : car.outcome.raceGain) : 0;
  }
  practiceWetSetupFor(this: AppComponent, driverName: string): number {
    return this.practiceCarFor(driverName)?.outcome.wetSetup ?? 1;
  }
  /** What a rival team ran this Friday. Fixed per weekend, so it is the same whenever it is asked. */
  rivalPracticeProgramme(this: AppComponent, teamName: string): PracticeProgramme {
    return practice.rivalProgramme(this.practiceRainChance(), this.hashRandom(`friday-practice-rival-${this.seasonYear}-${this.nextRound}-${teamName}`));
  }
  /** Seconds a lap a rival team gained on Friday. Rivals run their programmes in a career only. */
  rivalPracticeGain(this: AppComponent, teamName: string, session: 'qualifying' | 'race'): number {
    if (!this.careerStarted) return 0;
    const gains = practice.programmeGains(this.rivalPracticeProgramme(teamName), this.teamFeedback(teamName));
    return session === 'qualifying' ? gains.qualifyingGain : gains.raceGain;
  }
  rivalPracticeWetSetup(this: AppComponent, teamName: string): number {
    return this.careerStarted ? practice.programmeGains(this.rivalPracticeProgramme(teamName), this.teamFeedback(teamName)).wetSetup : 1;
  }
  /** The team has seen the tyres wear here on long runs. */
  practiceTyreRead(this: AppComponent): boolean {
    return !!this.fridayPracticeView()?.cars.some(car => car.outcome.tyreRead);
  }
  /**
   * How far the race plan's tyre wear is off without long runs: 4 to 12% too high or too low, fixed per weekend.
   * Outside a career, and once long runs are done, the plan uses the real wear.
   */
  tyreReadError(this: AppComponent): number {
    if (!this.careerStarted || this.practiceTyreRead()) return 1;
    const random = this.hashRandom(`friday-practice-tyre-read-${this.seasonYear}-${this.nextRound}`);
    const size = 0.04 + random() * 0.08;
    return random() < 0.5 ? 1 - size : 1 + size;
  }
}
