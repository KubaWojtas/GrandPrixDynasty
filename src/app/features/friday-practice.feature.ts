import * as practice from '../domain/friday-practice';
import * as setup from '../domain/car-setup';
import * as lapPace from '../domain/lap-pace';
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
    // The engineer sets up any car the player did not set up by hand, from what the laps showed.
    for (const car of state.cars) if (!state.touched.includes(car.driver)) state.setups = { ...state.setups, [car.driver]: this.engineerSetupFor(car.driver) };
    state.times = this.practiceLapTimes();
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
    if (!this.careerStarted) return 0;
    const car = this.practiceCarFor(driverName);
    return (car ? (session === 'qualifying' ? car.outcome.qualifyingGain : car.outcome.raceGain) : 0) + this.setupSecondsFor(driverName);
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
    return (session === 'qualifying' ? gains.qualifyingGain : gains.raceGain) + this.rivalSetupSeconds(teamName);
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

  // ---- Setup finder ----

  /** How a driver likes his car. Fixed for his career. */
  driverSetupStyle(this: AppComponent, driverName: string): setup.DriverSetupStyle {
    return setup.setupStyleFor(driverName, this.hashRandom(`setup-style-${driverName}`));
  }
  setupLikes(this: AppComponent, driverName: string): string {
    return `${driverName.split(' ').slice(-1)[0]} likes ${this.driverSetupStyle(driverName).likes}.`;
  }
  /** Where this driver's window really is this weekend. The player only sees it through practice. */
  idealSetupFor(this: AppComponent, driverName: string): setup.SetupValues {
    return setup.idealSetup(this.nextCircuitProfile, this.driverSetupStyle(driverName), this.hashRandom(`setup-ideal-${this.seasonYear}-${this.nextRound}-${driverName}`));
  }
  /** How well the team knows the driver's window: nothing before Friday, more with every lap. */
  setupKnowledgeFor(this: AppComponent, driverName: string): number {
    const car = this.practiceCarFor(driverName);
    if (!car) return 0;
    const asset = this.fantasyDriverAssets.find(item => (item.displayName || item.name) === driverName);
    return setup.setupKnowledge(car.outcome.laps, car.outcome.programme, this.driverAttributeValue(driverName, 'feedback', asset?.rating ?? 80));
  }
  /** The green zones the data show, or none before practice. */
  setupZonesFor(this: AppComponent, driverName: string): setup.SetupZone[] | null {
    const knowledge = this.setupKnowledgeFor(driverName);
    if (!knowledge) return null;
    const random = this.hashRandom(`setup-zone-${this.seasonYear}-${this.nextRound}-${driverName}`);
    return this.idealSetupFor(driverName).map(ideal => setup.knownZone(ideal, knowledge, random));
  }
  setupValuesFor(this: AppComponent, driverName: string): number[] {
    return this.fridayPracticeView()?.setups[driverName] ?? setup.circuitSetup(this.nextCircuitProfile);
  }
  /** The middle of every green zone; before practice, the setup the circuit asks for. */
  engineerSetupFor(this: AppComponent, driverName: string): number[] {
    return this.setupZonesFor(driverName)?.map(zone => zone.centre) ?? [...setup.circuitSetup(this.nextCircuitProfile)];
  }
  /** Parc fermé: the setup is fixed from qualifying until the race is over. */
  setupLocked(this: AppComponent): boolean {
    return this.wingLevelLocked;
  }
  setSetupValue(this: AppComponent, driverName: string, index: number, value: number): void {
    if (this.setupLocked() || !Number.isFinite(value)) return;
    const state = this.fridayPracticeNow();
    const values = [...this.setupValuesFor(driverName)];
    values[index] = Math.max(0, Math.min(100, Math.round(value)));
    state.setups = { ...state.setups, [driverName]: values };
    if (!state.touched.includes(driverName)) state.touched = [...state.touched, driverName];
    this.save();
  }
  applyEngineerSetup(this: AppComponent, driverName: string): void {
    if (this.setupLocked()) return;
    const state = this.fridayPracticeNow();
    state.setups = { ...state.setups, [driverName]: this.engineerSetupFor(driverName) };
    state.touched = state.touched.filter(name => name !== driverName);
    this.save();
  }
  /** What the setup is worth on track, in seconds a lap. */
  setupSecondsFor(this: AppComponent, driverName: string): number {
    if (!this.careerStarted) return 0;
    return setup.setupSeconds(setup.setupScore(this.setupValuesFor(driverName), this.idealSetupFor(driverName), this.driverSetupStyle(driverName).window));
  }
  /** How sure the engineers are, from what they can see: null before practice. */
  setupConfidenceFor(this: AppComponent, driverName: string): number | null {
    const zones = this.setupZonesFor(driverName);
    return zones ? setup.setupConfidence(this.setupValuesFor(driverName), zones, this.setupKnowledgeFor(driverName)) : null;
  }
  /** One row per setting for the setup finder. */
  setupRows(this: AppComponent, driverName: string): { label: string; low: string; high: string; value: number; zone: setup.SetupZone | null; status: string; tone: string }[] {
    const values = this.setupValuesFor(driverName);
    const zones = this.setupZonesFor(driverName);
    return setup.SETUP_SETTINGS.map((setting, i) => {
      const zone = zones?.[i] ?? null, value = values[i];
      const status = !zone ? 'Unknown' : value < zone.from ? 'Too low' : value > zone.to ? 'Too high' : 'In the window';
      return { label: setting.label, low: setting.low, high: setting.high, value, zone, status, tone: !zone ? 'soft' : status === 'In the window' ? 'good' : 'warn' };
    });
  }
  /** The driver the setup finder shows: the one the player picked, or the first car. */
  setupFinderDriver(this: AppComponent): string {
    const names = this.fantasyDriverAssets.map(asset => asset.displayName || asset.name);
    return names.includes(this.setupFinderDriverName) ? this.setupFinderDriverName : names[0] ?? '';
  }
  trackByIndex(this: AppComponent, index: number): number { return index; }
  /** A rival team's setup, fixed for the weekend: an ordinary setup is worth nothing, a great one a little. */
  rivalSetupSeconds(this: AppComponent, teamName: string): number {
    return setup.setupSeconds(setup.rivalSetupScore(this.teamFeedback(teamName), this.hashRandom(`setup-rival-${this.seasonYear}-${this.nextRound}-${teamName}`)));
  }

  // ---- Practice times ----

  /** Everyone's best Friday lap. Pace, setup and Friday gains count, and so does the fuel each programme carries. */
  practiceLapTimes(this: AppComponent): practice.PracticeTime[] {
    const base = this.circuitLapSeconds(this.nextRace.name);
    const random = this.hashRandom(`friday-practice-times-${this.seasonYear}-${this.nextRound}`);
    const rows: practice.PracticeTime[] = [];
    for (const team of this.constructors) {
      if (team.name === this.selectedCareerConstructorName) continue;
      const fuel = setup.PRACTICE_FUEL_SECONDS[this.rivalPracticeProgramme(team.name)];
      for (const driver of team.drivers) {
        const pace = lapPace.paceRating(driver.rating, this.rivalRating(team.name, team.rating), this.rivalReliability(team.name, team.reliability));
        rows.push({ name: driver.name, team: team.name, own: false, lap: base + (100 - pace) * 0.035 + this.trackFitFor(team.name, false) - this.rivalPracticeGain(team.name, 'qualifying') + fuel + (random() - 0.5) * 0.5 });
      }
    }
    const reliability = this.managedTeamReliability(this.selectedCareerConstructor?.reliability ?? 80);
    for (const car of this.fridayPracticeView()?.cars ?? []) {
      const asset = this.fantasyDriverAssets.find(item => (item.displayName || item.name) === car.driver);
      if (!asset) continue;
      const pace = lapPace.paceRating(asset.rating, this.effectiveConstructorRating, reliability);
      const lap = base + (100 - pace) * 0.035 - this.managedCarLapTimeGain + this.trackFitFor(this.playerEntryTeamName(car.driver), true)
        - this.practiceGainFor(car.driver, 'qualifying') + setup.PRACTICE_FUEL_SECONDS[car.outcome.programme] + (car.outcome.incident ? 0.4 : 0) + (random() - 0.5) * 0.5;
      rows.push({ name: car.driver, team: this.selectedCareerConstructorName, own: true, lap });
    }
    return rows.sort((a, b) => a.lap - b.lap).map(row => ({ ...row, lap: Math.round(row.lap * 1000) / 1000 }));
  }
  /** The top of the Friday times, with your cars always in. */
  practiceTimesShown(this: AppComponent): { position: number; name: string; team: string; own: boolean; time: string; gap: string; color: string }[] {
    const times = this.fridayPracticeView()?.times ?? [];
    const fastest = times[0]?.lap ?? 0;
    return times.map((row, i) => ({ row, position: i + 1 })).filter(({ row, position }) => position <= 8 || row.own)
      .map(({ row, position }) => ({ position, name: row.name, team: row.team, own: row.own, time: this.formatLapTime(row.lap), gap: position === 1 ? '' : `+${(row.lap - fastest).toFixed(3)}`, color: this.teamColor(row.team) }));
  }
}
