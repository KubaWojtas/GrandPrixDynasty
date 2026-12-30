import { fridayGain } from '../domain/buildings';
import * as practice from '../domain/friday-practice';
import * as setup from '../domain/car-setup';
import * as lapPace from '../domain/lap-pace';
import type { FridayPracticeState, PracticeProgramme } from '../domain/friday-practice';
import * as managerRules from '../domain/manager';
import type { AppComponent } from '../app.component';

/**
 * Practice (GPD-38): three sessions, FP1 and FP2 on Friday and FP3 on Saturday morning. In each, every car runs a
 * programme with a setup; the driver says how each setting feels and the green zones of the setup finder narrow.
 * The engineer reports in words. Rival teams run programmes too, and theirs work for them the same way. Sessions
 * the player leaves are run before qualifying with the engineer's choices.
 */
export class FridayPracticeFeature {
  /** This weekend's practice, or a fresh one when the saved state belongs to an earlier weekend. */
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
  /** Sessions run so far this weekend, 0 to 3. */
  practiceSessionsRun(this: AppComponent): number {
    return this.fridayPracticeView()?.session ?? 0;
  }
  /** The next session: FP1, FP2 or FP3 (the last one once all have run). */
  nextPracticeSession(this: AppComponent): typeof practice.PRACTICE_SESSIONS[number] {
    return this.sprintWeekendNow() ? practice.ONLY_PRACTICE : practice.PRACTICE_SESSIONS[Math.min(2, this.practiceSessionsRun())];
  }
  practiceRainChance(this: AppComponent): number {
    return Math.max(0, ...this.weekendForecast.map(day => day.rainChance));
  }
  /** Whether a practice session (0 to 2) is on a wet track. */
  practiceSessionWet(this: AppComponent, session: number): boolean {
    return this.sessionWet((['fp1', 'fp2', 'fp3'] as const)[Math.max(0, Math.min(2, session))]);
  }
  /** The weather of the next session, as the team sees it from the garage. */
  practiceSessionWeather(this: AppComponent): string {
    return this.practiceSessionWet(this.practiceSessionsRun()) ? 'Rain: a wet track, so little to learn about the dry setup' : 'Dry track';
  }
  practiceProgrammeOptions(this: AppComponent): typeof practice.PRACTICE_PROGRAMMES {
    const wet = this.practiceSessionWet(this.practiceSessionsRun()) || this.practiceRainChance() >= practice.WET_RUNNING_RAIN_CHANCE;
    return practice.PRACTICE_PROGRAMMES.filter(item => item.id !== 'wet' || wet);
  }
  /** The programme chosen for a seat in the next session, or the engineer's pick when none is chosen. */
  practicePlanFor(this: AppComponent, seat: number): PracticeProgramme {
    const chosen = this.fridayPracticeView()?.plan[seat];
    return chosen && this.practiceProgrammeOptions().some(item => item.id === chosen) ? chosen : this.engineerPracticeProgramme(seat);
  }
  practicePlanChosen(this: AppComponent, seat: number): boolean {
    return !!this.fridayPracticeView()?.plan[seat];
  }
  engineerPracticeProgramme(this: AppComponent, seat: number): PracticeProgramme {
    const session = this.practiceSessionsRun();
    return practice.engineerProgramme(this.practiceRainChance(), seat, session, this.practiceSessionWet(session));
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
  /** Practice can be planned from the end of the last race until qualifying starts. */
  fridayPracticeOpen(this: AppComponent): boolean {
    return this.careerStarted && this.draftComplete && !this.seasonComplete && !this.liveRaceActive && !this.pendingRace
      && this.qualifyingRound !== this.nextRound && !this.qualifyingStage && this.fantasyDriverAssets.length > 0;
  }
  /** The practice panels: the plan until qualifying, then the engineer's report until the race is over. */
  fridayPracticeShown(this: AppComponent): boolean {
    return this.careerStarted && this.draftComplete && !this.seasonComplete && (this.fridayPracticeOpen() || !!this.fridayPracticeView()?.session);
  }
  /** Practice comes in race week: before then the plan and setup can be set but not run. */
  canRunFridayPractice(this: AppComponent): boolean {
    return this.fridayPracticeOpen() && this.calendarDaysUntilRaceWeekend <= 0 && !this.fridayPracticeView()?.ran;
  }
  /**
   * Run the next session. `engineer` lets the engineer pick the programmes; otherwise only for a car without one.
   * `engineerSetups` lets him set up every car the player has not set up by hand; otherwise each car runs the setup
   * it has, and stays on it for the player to change after the session.
   */
  runPracticeSession(this: AppComponent, engineer = false, quiet = false, engineerSetups = engineer): void {
    if (!this.canRunFridayPractice()) return;
    const failed = this.failedEngineCars()[0];
    if (failed) {
      this.toast = `${failed.displayName || failed.name} has no working engine. Fit a new one before practice.`;
      setTimeout(() => this.toast = '', 4200);
      return;
    }
    const state = this.fridayPracticeNow();
    const index = state.session;
    const info = this.nextPracticeSession();
    const key = `${this.seasonYear}-${this.nextRound}-s${index}`;
    const byEngineer = engineer || this.fantasyDriverAssets.every((_, seat) => !state.plan[seat]);
    // Every car runs the setup it has now; the engineer sets up the ones left to him.
    for (const asset of this.fantasyDriverAssets) {
      const driver = asset.displayName || asset.name;
      const values = engineerSetups && !state.touched.includes(driver) ? this.engineerSetupFor(driver) : [...this.setupValuesFor(driver)];
      state.setups = { ...state.setups, [driver]: values };
    }
    const runs = this.fantasyDriverAssets.map((asset, seat) => {
      const driver = asset.displayName || asset.name;
      const programme = engineer ? this.engineerPracticeProgramme(seat) : this.practicePlanFor(seat);
      const feedbackSkill = this.driverAttributeValue(driver, 'feedback', asset.rating);
      const outcome = practice.sessionShare(practice.runProgramme(programme, feedbackSkill, this.hashRandom(`friday-practice-${key}-${seat}-${driver}`)), fridayGain(this.facilityPower('simulator')));
      const unit = this.powerUnitState(asset);
      unit.engineWearPercent = Math.min(99, unit.engineWearPercent + outcome.engineWearPercent);
      // A failure in a session the player runs can kill the engine: the next session waits for a new one.
      // In a lower league the engine is rented and always gets repaired.
      if (!quiet && !this.lowerLeague && outcome.incident === 'failure' && this.hashRandom(`practice-engine-${key}-${driver}`)() < 0.5) unit.engineBroken = true;
      const used = [...this.setupValuesFor(driver)];
      const ideal = this.idealSetupFor(driver);
      const feedback = setup.SETUP_SETTINGS.map((setting, i) => setup.settingFeedback(setting.key, used[i], ideal[i], feedbackSkill));
      return { driver, outcome, car: { driver, programme, laps: outcome.laps, setup: used, feedback, report: practice.engineerReport(outcome), incident: outcome.incident } };
    });
    state.cars = runs.map(run => {
      const before = state.cars.find(car => car.driver === run.driver);
      const outcome = practice.addOutcome(before?.outcome ?? null, run.outcome);
      return { driver: run.driver, outcome, report: run.car.report };
    });
    state.session = index + 1;
    state.ran = state.session >= this.practiceSessionTotal();
    state.engineerChose = (index === 0 || state.engineerChose) && byEngineer;
    // The plan stays for the next session until the player changes it.
    state.plan = state.plan.slice(0, runs.length);
    const readRandom = this.hashRandom(`friday-practice-reads-${key}`);
    const watched = this.constructors.filter(team => team.name !== this.selectedCareerConstructorName)
      .sort((a, b) => this.rivalRating(b.name, b.rating) - this.rivalRating(a.name, a.rating)).slice(0, 3);
    state.reads = watched.map(team => practice.rivalRead(team.name, this.rivalSessionProgramme(team.name, index), readRandom));
    state.times = this.practiceLapTimes(index, runs.map(run => run.car));
    const wetTrack = this.practiceSessionWet(index);
    state.log = [...state.log, { session: index + 1, cars: runs.map(run => run.car), times: state.times, reads: state.reads, ...(wetTrack ? { wet: true } : {}) }];
    // With the new laps the engineer moves the cars he sets up into the narrower zones.
    if (engineerSetups) for (const run of runs) if (!state.touched.includes(run.driver)) state.setups = { ...state.setups, [run.driver]: this.engineerSetupFor(run.driver) };
    this.save();
    if (quiet) return;
    const broken = this.failedEngineCars()[0];
    this.toast = broken ? `${info.short[0].toUpperCase()}${info.short.slice(1)} done, but ${broken.displayName || broken.name}'s engine failed. Fit a new one before the next session.`
      : `${info.short[0].toUpperCase()}${info.short.slice(1)} done at ${this.nextRace.name}. ${state.ran ? `Practice is over: ${this.sprintWeekendNow() && !this.lowerLeague ? 'sprint qualifying' : 'qualifying'} is next.` : 'The drivers have told the engineers how the car feels.'}`;
    setTimeout(() => this.toast = '', 3500);
  }
  /** Cars whose engine has failed: the weekend waits until they have a new one. */
  failedEngineCars(this: AppComponent): AppComponent['fantasyDriverAssets'] {
    if (!this.careerStarted || this.liveRaceActive || this.qualifyingRound === this.nextRound) return [];
    return this.fantasyDriverAssets.filter(asset => this.powerUnitState(asset).engineBroken);
  }
  /** Run every session that is left. */
  runFridayPractice(this: AppComponent, engineer = false, quiet = false): void {
    if (!this.canRunFridayPractice()) return;
    if (this.failedEngineCars().length) { this.runPracticeSession(engineer, quiet); return; }
    for (let safety = 0; this.canRunFridayPractice() && safety < 3; safety++) this.runPracticeSession(engineer, true, true);
    if (quiet) return;
    this.toast = `Practice done at ${this.nextRace.name}. The engineer's report is in.`;
    setTimeout(() => this.toast = '', 3500);
  }
  /** Before qualifying: sessions nobody ran are run with the plan, or the engineer's choice. */
  ensureFridayPractice(this: AppComponent): void {
    if (this.careerStarted && !this.fridayPracticeView()?.ran) this.runFridayPractice(false, true);
  }
  /** Ask the engineer: both cars get his setup, from what the laps so far showed. */
  askEngineerSetups(this: AppComponent): void {
    for (const asset of this.fantasyDriverAssets) this.applyEngineerSetup(asset.displayName || asset.name);
    this.toast = this.practiceSessionsRun() ? 'The engineers set both cars up from the data so far.' : 'The engineers set both cars up from what they know of the track and the drivers.';
    setTimeout(() => this.toast = '', 3500);
  }
  /** The weekend so far for one of your cars: gains, laps and incidents added up over the sessions. */
  practiceCarFor(this: AppComponent, driverName: string): practice.PracticeCar | null {
    if (!this.careerStarted) return null;
    return this.fridayPracticeView()?.cars.find(car => car.driver === driverName) ?? null;
  }
  /** One car in the latest session, with what the driver said about each setting. */
  latestSessionCar(this: AppComponent, driverName: string): practice.SessionCar | null {
    const log = this.fridayPracticeView()?.log ?? [];
    return log[log.length - 1]?.cars.find(car => car.driver === driverName) ?? null;
  }
  latestSessionLabel(this: AppComponent): string {
    const log = this.fridayPracticeView()?.log ?? [];
    if (!log.length) return '';
    const last = log[log.length - 1].session;
    return this.sprintWeekendNow() ? (last > 1 ? 'Sprint' : practice.ONLY_PRACTICE.label) : practice.PRACTICE_SESSIONS[last - 1].short;
  }
  /** Seconds a lap your car gained in practice, for qualifying or the race. */
  practiceGainFor(this: AppComponent, driverName: string, session: 'qualifying' | 'race'): number {
    if (!this.careerStarted) return 0;
    const car = this.practiceCarFor(driverName);
    return (car ? (session === 'qualifying' ? car.outcome.qualifyingGain : car.outcome.raceGain) : 0) + this.setupSecondsFor(driverName);
  }
  practiceWetSetupFor(this: AppComponent, driverName: string): number {
    return this.practiceCarFor(driverName)?.outcome.wetSetup ?? 1;
  }
  /** What a rival team runs in one session, for the times and the reads. */
  rivalSessionProgramme(this: AppComponent, teamName: string, session: number): PracticeProgramme {
    if (session === 0) return this.rivalPracticeProgramme(teamName);
    return practice.rivalProgramme(this.practiceRainChance(), this.hashRandom(`friday-practice-rival-${this.seasonYear}-${this.nextRound}-${teamName}-s${session}`), this.practiceSessionWet(session));
  }
  /** What a rival team ran this Friday. Fixed per weekend, so it is the same whenever it is asked. */
  rivalPracticeProgramme(this: AppComponent, teamName: string): PracticeProgramme {
    return practice.rivalProgramme(this.practiceRainChance(), this.hashRandom(`friday-practice-rival-${this.seasonYear}-${this.nextRound}-${teamName}`), this.practiceSessionWet(0));
  }
  /** Seconds a lap a rival team gained on Friday. Rivals run their programmes in a career only. */
  rivalPracticeGain(this: AppComponent, teamName: string, session: 'qualifying' | 'race'): number {
    if (!this.careerStarted) return 0;
    const gains = practice.programmeGains(this.rivalPracticeProgramme(teamName), this.teamFeedback(teamName));
    // On a sprint weekend they had one session as well.
    const share = this.sprintWeekendNow() ? practice.SESSION_SHARE : 1;
    return (session === 'qualifying' ? gains.qualifyingGain : gains.raceGain) * share + this.rivalSetupSeconds(teamName);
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
  /** How well the team knows the driver's window: nothing before FP1, more with every lap. */
  setupKnowledgeFor(this: AppComponent, driverName: string): number {
    if (!this.careerStarted) return 0;
    const runs = (this.fridayPracticeView()?.log ?? []).flatMap(entry => entry.cars.filter(car => car.driver === driverName).map(car => ({ ...car, wet: entry.wet })));
    if (!runs.length) return 0;
    const asset = this.fantasyDriverAssets.find(item => (item.displayName || item.name) === driverName);
    return setup.setupKnowledge(runs, this.driverAttributeValue(driverName, 'feedback', asset?.rating ?? 80), managerRules.practiceLearning(this.managerStat('setup')));
  }
  /** The green zones the data show, or none before practice. */
  setupZonesFor(this: AppComponent, driverName: string): setup.SetupZone[] | null {
    const knowledge = this.setupKnowledgeFor(driverName);
    if (!knowledge) return null;
    // A new reading after every session: the zone narrows and moves towards the truth.
    const random = this.hashRandom(`setup-zone-${this.seasonYear}-${this.nextRound}-${driverName}-s${this.practiceSessionsRun()}`);
    return this.idealSetupFor(driverName).map(ideal => setup.knownZone(ideal, knowledge, random));
  }
  setupValuesFor(this: AppComponent, driverName: string): number[] {
    return this.fridayPracticeView()?.setups[driverName] ?? this.engineerSetupFor(driverName);
  }
  /**
   * The engineer's setup: the middle of every green zone. Before practice, his guess from the circuit and part of
   * the driver's taste; a better race engineer knows more of it.
   */
  engineerSetupFor(this: AppComponent, driverName: string): number[] {
    return this.setupZonesFor(driverName)?.map(zone => zone.centre)
      ?? setup.engineerGuess(this.nextCircuitProfile, this.driverSetupStyle(driverName), this.staffEffectiveRating('raceEngineer'));
  }
  /** What the circuit asks for, per setting, in words. */
  trackSetupNeeds(this: AppComponent): string[] {
    return setup.trackNeeds(this.nextCircuitProfile);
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
  setupRows(this: AppComponent, driverName: string): { label: string; low: string; high: string; value: number; zone: setup.SetupZone | null; status: string; tone: string; needs: string; feedback: string }[] {
    const values = this.setupValuesFor(driverName);
    const zones = this.setupZonesFor(driverName);
    const needs = this.trackSetupNeeds();
    const latest = this.latestSessionCar(driverName);
    const label = this.latestSessionLabel();
    return setup.SETUP_SETTINGS.map((setting, i) => {
      const zone = zones?.[i] ?? null, value = values[i];
      const status = !zone ? 'Blind' : value < zone.from ? 'Too low' : value > zone.to ? 'Too high' : 'In the window';
      const feedback = latest?.feedback[i] ? `${label}: ${latest.feedback[i]}` : '';
      return { label: setting.label, low: setting.low, high: setting.high, value, zone, status, tone: !zone ? 'soft' : status === 'In the window' ? 'good' : 'warn', needs: needs[i], feedback };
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
    // One session finds less than three: until the sprint has been raced, rivals miss about what your cars miss.
    return setup.setupSeconds(setup.rivalSetupScore(this.teamFeedback(teamName), this.hashRandom(`setup-rival-${this.seasonYear}-${this.nextRound}-${teamName}`))) - (this.sprintPending() ? 0.04 : 0);
  }

  /** The setup in one line per car, for the screen before Q1. */
  setupSummaryFor(this: AppComponent, driverName: string): { confidence: number | null; settings: { label: string; status: string; tone: string }[] } {
    return { confidence: this.setupConfidenceFor(driverName), settings: this.setupRows(driverName).map(row => ({ label: row.label, status: row.status, tone: row.tone })) };
  }
  /** The latest qualifying session: the top ten and your cars, or the whole field. */
  qualifyingRowsShown(this: AppComponent): { position: number; name: string; own: boolean; out: boolean; time: string; gap: string; color: string }[] {
    const results = this.currentQualifyingSessionResults;
    return results.filter(row => this.qualifyingShowAll || row.position <= 10 || row.fantasy)
      .map(row => ({ position: row.position, name: row.name, own: row.fantasy, out: row.status.startsWith('Eliminated'), time: row.gap, gap: row.position === 1 ? '' : this.qualifyingDelta(row, results), color: this.teamColor(row.team) }));
  }

  // ---- Practice times ----

  /**
   * Everyone's best lap in one session. Pace, setup and practice gains count, the fuel each programme carries, and
   * the track, which gets quicker from FP1 to FP3 as rubber goes down.
   */
  practiceLapTimes(this: AppComponent, session: number, cars: readonly practice.SessionCar[]): practice.PracticeTime[] {
    // A wet track is slower for everyone, less so for a car set up for rain, and spreads the times out.
    const wet = this.practiceSessionWet(session);
    const base = this.circuitLapSeconds(this.nextRace.name) + (2 - session) * 0.35 + (wet ? 3.2 : 0);
    const random = this.hashRandom(`friday-practice-times-${this.seasonYear}-${this.nextRound}-s${session}`);
    const spread = wet ? 1.1 : 0.5;
    const rows: practice.PracticeTime[] = [];
    for (const team of this.constructors) {
      if (team.name === this.selectedCareerConstructorName) continue;
      const fuel = setup.PRACTICE_FUEL_SECONDS[this.rivalSessionProgramme(team.name, session)];
      for (const driver of team.drivers) {
        const pace = lapPace.paceRating(driver.rating, this.rivalRating(team.name, team.rating), this.rivalReliability(team.name, team.reliability));
        rows.push({ name: driver.name, team: team.name, own: false, lap: base + (100 - pace) * 0.035 + this.trackFitFor(team.name, false) - this.rivalPracticeGain(team.name, 'qualifying') + fuel + (wet ? 3.2 * (this.rivalPracticeWetSetup(team.name) - 1) : 0) + (random() - 0.5) * spread });
      }
    }
    const reliability = this.managedTeamReliability(this.selectedCareerConstructor?.reliability ?? 80);
    for (const car of cars) {
      const asset = this.fantasyDriverAssets.find(item => (item.displayName || item.name) === car.driver);
      if (!asset) continue;
      const pace = lapPace.paceRating(asset.rating, this.effectiveConstructorRating, reliability);
      const lap = base + (100 - pace) * 0.035 - this.managedCarLapTimeGain + this.trackFitFor(this.playerEntryTeamName(car.driver), true)
        - this.practiceGainFor(car.driver, 'qualifying') + setup.PRACTICE_FUEL_SECONDS[car.programme] + (car.incident ? 0.4 : 0) + (wet ? 3.2 * (this.practiceWetSetupFor(car.driver) - 1) : 0) + (random() - 0.5) * spread;
      rows.push({ name: car.driver, team: this.selectedCareerConstructorName, own: true, lap });
    }
    return rows.sort((a, b) => a.lap - b.lap).map(row => ({ ...row, lap: Math.round(row.lap * 1000) / 1000 }));
  }
  /** The top of the latest session's times, with your cars always in. */
  practiceTimesShown(this: AppComponent): { position: number; name: string; team: string; own: boolean; time: string; gap: string; color: string }[] {
    const times = this.fridayPracticeView()?.times ?? [];
    const fastest = times[0]?.lap ?? 0;
    return times.map((row, i) => ({ row, position: i + 1 })).filter(({ row, position }) => position <= 8 || row.own)
      .map(({ row, position }) => ({ position, name: row.name, team: row.team, own: row.own, time: this.formatLapTime(row.lap), gap: position === 1 ? '' : `+${(row.lap - fastest).toFixed(3)}`, color: this.teamColor(row.team) }));
  }
}
