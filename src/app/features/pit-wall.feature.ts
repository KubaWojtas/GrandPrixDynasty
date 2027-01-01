import * as carDamage from '../domain/car-damage';
import { tyreCondition } from '../domain/lap-pace';
import { isRainTyre, punctureRisk } from '../domain/tyre-life';
import { RACE_LAP_MS } from './race-finish.feature';
import type { TrackMapCar } from '../pit-wall/track-map.component';
import type { AppComponent } from '../app.component';
import type { CareerMail, FantasyAsset } from '../app.models';
import { raceCode } from '../domain/start-seasons';
import { stable } from './dock.feature';
import { contractDecisionStage } from '../domain/contract-expiry';
import * as lapPace from '../domain/lap-pace';
import * as allocation from '../domain/power-unit-allocation';

export type PwTone = 'good' | 'warn' | 'accent' | 'soft' | 'blue' | 'purple' | '';
export type PwPodiumStep = { position: number; name: string; team: string; color: string; own: boolean; note: string };
export type PwClassRow = { position: number; name: string; team: string; color: string; gap: string; points: number; own: boolean; out: boolean };
export type PwDeskItem = { id: string; subject: string; sender: string; initials: string; tone: string; when: string; urgent: boolean };
export type PwChip = { label: string; value: string; tone?: PwTone; gap?: string; tyre?: string; health?: number; ring?: string };
export type PwAction = { key: string; label: string };
export type PwFact = { label: string; value: string; tone?: PwTone };
export type RaceStage = 'practice' | 'qualifying' | 'sprint' | 'grid' | 'plan' | 'live' | 'results' | 'done';
export type FlowStep = { label: string; note: string; state: 'done' | 'now' | 'next' };
export type StripRound = { label: string; result: string; bar: number; state: 'done' | 'dnf' | 'next' | 'later'; tone: PwTone };
export type PwDriverCard = { seat: string; name: string; rating: number; morale: number; moraleTone: PwTone; form: string; formDot: { x: number; y: number } | null; formNote: string; tags: { label: string; tone: PwTone }[] };
export type PwBar = { name: string; value: number; width: number; color: string; own: boolean };
export type PwFight = { rival: string; own: number; theirs: number; line: string; max: number; bars: PwBar[]; board: string; boardValue: number; boardTone: PwTone };
export type PwSkill = { label: string; value: number; tone: PwTone };
export type PwDriverPanel = { name: string; seat: string; rating: number; skills: PwSkill[]; tags: { label: string; tone: PwTone }[]; quote: string };
export type PwGridCar = { position: number; name: string; color: string; own: boolean };
export type PwStint = { tyre: string; laps: number; width: number };
export type PwTiming = { position: number; name: string; color: string; gap: string; tyre: string; own: boolean; health: number; ring: string };
/** `staffId` is set for staff, so their name opens the staff profile. */
export type PwContractRow = { name: string; role: string; ends: string; salary: string; status: string; tone: PwTone; staffId?: string };
export type PwPaceRow = { name: string; gap: number; width: number; color: string; own: boolean };
export type PwQualiCard = { name: string; kicker: string; target: number; pace: number; paceTone: PwTone; tags: { label: string; tone: PwTone }[]; quote: string };
export type PwTyreCurve = { tyre: string; color: string; points: string; falls: number };
export type PwStartOdds = { name: string; position: number; gain: number; hold: number; lose: number };
export type PwPlanOption = { key: 'conservative' | 'balanced' | 'aggressive'; label: string; tyres: string; lost: number; quickest: boolean };
export type PwDriverPlan = { asset: FantasyAsset; name: string; grid: number; start: string; stints: PwStint[]; stops: number; options: PwPlanOption[] };
export type PwGapCar = { name: string; position: number; color: string; own: boolean; x: number; lx: number };
export type PwLiveCar = { name: string; position: number; tyre: string; letter: string; health: number; ring: string; age: number; fuel: number | null; pits: number; ahead: string; /** What the wrong tyres cost on this track, and a stop you planned; empty when there is none. */ grip: string; stop: string };
export type PitPopup = {
  kicker: string; title: string; drivers: { name: string; short: string; position: number }[];
  car: PwLiveCar; left: number; behind: string;
  /** The field as dots on a line, in percent; null when he is lapped. */
  field: { dots: { x: number; color: string; own: boolean }[]; now: number; after: number } | null;
  after: { position: number; text: string };
  /** The weather now and next with the track from wet (0) to dry (100); null on a dry day. */
  weather: { title: string; text: string; sure: string; dry: number } | null;
  /** Waiting a few laps for the weather, when that makes sense. */
  wait: { laps: number; tyre: string; text: string } | null;
  pick: 'stop' | 'stay' | 'push' | 'wait'; cost: number; costText: string; stay: string; push: string;
  tyre: string; tyres: { name: string; letter: string; ring: string; note: string; used: boolean; chosen: boolean }[];
};
export type PwWage = { label: string; value: number; color: string; width: number };

const surname = (name: string) => name.split(' ').slice(-1)[0];
export const TYRE_RING: Record<string, string> = { Soft: '#f53b45', Medium: '#e5b053', Hard: '#d9dee7', Intermediate: '#4cc38a', Wet: '#4a8fe0' };

const toneOf = (value: number, good = 70, warn = 50): PwTone => value >= good ? 'good' : value >= warn ? 'warn' : 'accent';

/**
 * The pit wall screens from the Penpot concepts: header chips and facts, the weekend flow,
 * and the panels on Home, Drivers, Staff, Market, Contracts and the race weekend.
 * Every value comes from data the game already keeps.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class PitWallFeature {
  /** Where the player is in the race weekend. */
  /** After Q3 the final order shows on its own screen first: who is on pole is the moment of the day. */
  qualifyingResultPending(this: AppComponent): boolean {
    return this.gameMode !== 'casual' && this.qualifyingRound === this.nextRound && this.qualifyingResultSeenRound !== this.nextRound && !this.liveRaceActive && !this.pendingRace;
  }
  showGridAfterQualifying(this: AppComponent): void {
    this.qualifyingResultSeenRound = this.nextRound;
    this.qualifyingShowAll = false;
  }
  /** The final qualifying order: the top ten and your cars, or everyone. */
  qualifyingFinalRows(this: AppComponent): { position: number; name: string; own: boolean; time: string; gap: string; color: string }[] {
    const results = this.qualifyingDisplayResults;
    return results.filter(row => this.qualifyingShowAll || row.position <= 10 || row.fantasy)
      .map(row => ({ position: row.position, name: row.name, own: row.fantasy, time: row.gap, gap: row.position === 1 ? 'Pole' : this.qualifyingDelta(row, results), color: this.teamColor(row.team) }));
  }
  raceStage(this: AppComponent): RaceStage {
    if (this.seasonComplete) return 'done';
    if (this.showRaceSummary) return 'results';
    if (this.liveRaceActive) return 'live';
    if (this.sprintPending() && this.qualifyingRound === this.nextRound) return this.qualifyingResultPending() ? 'qualifying' : 'sprint';
    if (this.qualifyingRound === this.nextRound && this.qualifyingResults.length) return this.strategyScreenOpen ? 'plan' : this.qualifyingResultPending() ? 'qualifying' : 'grid';
    // Friday comes before qualifying once the team is at the track (GPD-38).
    if (this.gameMode !== 'casual' && this.canRunFridayPractice()) return 'practice';
    return 'qualifying';
  }

  /**
   * Weekend mode: from race week (day 0) until the results are in, the game shows only the race weekend. Every step
   * of the flow has its own screen, the dock and the other pages are hidden, and mail waits until after the race.
   * Casual careers simulate the weekend in one go, so they never enter it.
   */
  weekendMode(this: AppComponent): boolean {
    if (!this.careerStarted || this.gameMode === 'casual' || this.seasonComplete || this.careerDismissed || !this.draftComplete) return false;
    if (this.liveRaceActive || this.pendingRace || this.showRaceSummary) return true;
    return this.calendarDaysUntilRaceWeekend <= 0;
  }
  /** The ways out during the weekend: his home race until qualifying starts, and a driver contract that must be settled before the final race. */
  weekendDetourAllowed(this: AppComponent): boolean {
    if (this.homeRaceOpen() && !this.homeChoiceLocked()) return true;
    return this.activeTab === 'team' && this.qualifyingStage === 0 && this.undecidedDriverContracts().length > 0
      && contractDecisionStage(this.racesLeftThisSeason()) === 'must-decide';
  }
  /** Keeps the player on the weekend screen: called on every check of the app. */
  holdWeekendScreen(this: AppComponent): void {
    if (!this.weekendMode() || this.activeTab === 'race' || this.weekendDetourAllowed()) return;
    this.activeTab = 'race';
    this.activeDockSection = 'season';
    this.commandPaletteOpen = false;
    this.dockFlyoutSection = '';
  }
  /** Which panel the header shows on its right. */
  heroSideKind(this: AppComponent): string {
    if (this.leagueView()) return this.leagueView() === 'home' ? 'league' : this.leagueView() === 'offer' ? 'offer' : 'default';
    if (this.homeRaceOpen()) return 'grandstand';
    if (this.activeTab === 'career' && this.careerHqTab === 'overview') return this.seasonComplete ? 'default' : 'circuit';
    if (this.activeTab === 'staff') return 'default';
    if (this.activeTab === 'inbox') return this.inboxDesk().length ? 'desk' : 'default';
    if (this.activeTab === 'development' && this.carViewTab === 'spec') return 'car';
    if (this.activeTab === 'development' && this.carViewTab === 'development') return 'cap';
    if (this.activeTab === 'history' && this.activeDockSection === 'business') return this.careerHqTab === 'sponsors' ? 'sponsors' : this.careerHqTab === 'fans' ? 'fans' : this.careerHqTab === 'transactions' ? 'ledger' : 'funds';
    if (this.activeTab === 'calendar') return this.seasonComplete ? 'default' : 'season-track';
    if (this.activeTab === 'standings') return this.completedRaces.length ? 'points' : 'default';
    if (this.activeTab !== 'race') return 'default';
    const stage = this.raceStage();
    if (this.sprintWeekendNow() && ['practice', 'qualifying', 'sprint'].includes(stage)) return 'sprint';
    if (stage === 'practice' || stage === 'qualifying') return 'circuit-track';
    return stage === 'grid' ? 'grid' : stage === 'plan' ? 'stints' : stage === 'live' ? 'track' : 'default';
  }

  /** The eight steps of a sprint weekend. */
  sprintWeekendFlow(this: AppComponent): FlowStep[] {
    const stage = this.raceStage(), pending = this.sprintPending(), sprint = stage === 'results' ? this.lastRaceSummary?.sprint : this.sprintView();
    const at = stage === 'results' ? 7 : stage === 'live' ? (pending ? 2 : 6) : stage === 'practice' ? 0 : stage === 'sprint' ? 2 : stage === 'qualifying' ? (pending ? 1 : 3) : stage === 'grid' ? 4 : 5;
    const places = this.ownGridPositions().map(place => `P${place}`).join(', ');
    const points = (sprint?.results ?? []).filter(row => row.fantasy).reduce((sum, row) => sum + row.points, 0);
    const notes: [string, string, string][] = [
      ['Practice', this.fridayPracticeView()?.engineerChose ? "Engineer's choice" : 'Done', 'One session'],
      ['Sprint quali', pending && places ? places : 'Done', 'SQ1 to SQ3'],
      ['Sprint', `${points} point${points === 1 ? '' : 's'}`, `${this.sprintLaps()} laps`],
      ['Qualifying', places || 'Done', 'Q1 to Q3'],
      ['Grid', places || 'Set', 'After Q3'],
      ['Race plan', 'Set', 'Tyres & stops'],
      ['Race', 'Finished', `${this.nextCircuitProfile.laps} laps`],
      ['Results', 'Done', 'Points & money'],
    ];
    return stable(this, 'pw-flow', notes.map(([label, done, next], i) => ({ label, state: i < at ? 'done' : i === at ? 'now' : 'next',
      note: i < at ? done : i > at ? next : stage === 'live' ? `Now · lap ${this.liveRaceLap}` : 'Now' } as FlowStep)));
  }

  /** The six steps of the weekend, with a short note under each. */
  weekendFlow(this: AppComponent): FlowStep[] {
    if (this.lowerLeague) return this.leagueWeekendFlow();
    const stage = this.raceStage();
    if (stage === 'results' ? this.lastRaceSummary?.sprint : this.sprintWeekendNow()) return this.sprintWeekendFlow();
    const order: RaceStage[] = ['practice', 'qualifying', 'grid', 'plan', 'live', 'results'];
    const friday = this.fridayPracticeView();
    const at = Math.max(0, order.indexOf(stage));
    const grid = this.ownGridPositions();
    const gridNote = grid.length ? grid.map(p => `P${p}`).join(' · ') : '';
    const notes: [string, string, string][] = [
      ['Practice', friday?.ran ? (friday.engineerChose ? "Engineer's choice" : 'Done') : 'Not run', friday?.session ? `FP${friday.session} done` : 'FP1 · FP2 · FP3'],
      ['Qualifying', gridNote || 'Done', this.qualifyingStage ? `Q${this.qualifyingStage} next` : 'Q1 to Q3'],
      ['Grid', gridNote || 'Set', 'After Q3'],
      ['Race plan', 'Set', 'Tyres & stops'],
      ['Race', 'Finished', `${this.nextCircuitProfile.laps} laps`],
      ['Results', 'Done', 'Points & money'],
    ];
    // Practice only counts as done once Friday has run: before race week the flow waits on it.
    const practiceWaiting = !friday?.ran && at === order.indexOf('qualifying') && !this.qualifyingStage;
    return stable(this, 'pw-flow', notes.map(([label, done, next], i) => ({
      label,
      state: i === 0 && practiceWaiting ? 'next' : i < at ? 'done' : i === at ? 'now' : 'next',
      note: i === 0 && practiceWaiting ? next : i < at ? done : i === at ? (stage === 'live' && i === 4 ? `Now · lap ${this.liveRaceLap}` : stage === 'practice' ? `Now · ${this.nextPracticeSession().short}` : 'Now') : next,
    } as FlowStep)));
  }

  weekendFlowDone(this: AppComponent): number { return this.weekendFlow().filter(step => step.state === 'done').length; }

  ownGridPositions(this: AppComponent): number[] {
    if (this.qualifyingRound !== this.nextRound) return [];
    return this.qualifyingDisplayResults.filter(row => row.fantasy).map(row => this.raceGridPositionForResult(row)).sort((a, b) => a - b);
  }

  /** The race weekend header: a title per step. */
  raceHeroTitle(this: AppComponent): { kicker: string; title: string; sub: string; green: boolean } {
    const stage = this.raceStage(), race = this.nextRace.name;
    const kicker = (day: string) => `Round ${this.nextRound} · ${race} Grand Prix · ${day}`;
    const own = this.qualifyingDisplayResults.filter(row => row.fantasy);
    const value = (() => {
      const league = this.lowerLeague ? this.leagueRaceTitle() : null;
      if (league) return league;
      if (stage === 'practice') { const next = this.nextPracticeSession(); return { kicker: kicker(next.day), title: next.label, sub: this.practiceSessionWeather(), green: false }; }
      if (stage === 'sprint') return { kicker: kicker('Saturday'), title: 'The sprint', sub: `${this.sprintLaps()} laps, no pit stop needed. ${own.map(row => `${surname(row.name)} starts P${row.position}`).join(', ')}.`, green: false };
      if (stage === 'qualifying' && this.sprintPending()) return { kicker: kicker('Friday'), title: 'Sprint qualifying', sub: this.qualifyingRound === this.nextRound ? `${this.qualifyingDisplayResults[0]?.name ?? '—'} starts the sprint first.` : `${this.sessionWet('sq') ? 'Wet track. ' : ''}Sets the grid for the sprint only. SQ${this.qualifyingStage || 1} is next, ${this.qualifyingStage > 1 ? this.qualifyingPool.filter(car => !car.eliminated).length : this.fieldSize()} cars are left.`, green: false };
      if (stage === 'qualifying' && this.sprintRaced() && !this.qualifyingStage) { const cars = this.sprintView().results.filter(row => row.fantasy), pts = cars.reduce((sum, row) => sum + row.points, 0); return { kicker: kicker('Saturday'), title: `${pts} point${pts === 1 ? '' : 's'}`, sub: `Sprint: ${cars.map(row => `${surname(row.name)} ${row.status === 'DNF' ? 'out' : `P${row.position}`}`).join(', ')}.`, green: pts > 0 }; }
      if (stage === 'qualifying') { const out = this.qualiDropouts(); return { kicker: kicker('Saturday'), title: 'Qualifying', sub: this.qualifyingRound === this.nextRound ? `Pole: ${this.qualifyingDisplayResults[0]?.name ?? '—'}` : `${this.sessionWet('q') ? 'Wet track · ' : ''}${this.qualifyingStage ? `Q${this.qualifyingStage} next` : 'Q1, Q2 and Q3'} · bottom ${out.q1} drop out in Q1, ${out.q2} in Q2 · ${this.nextCircuitTraits[0] || this.nextCircuitProfile.character}`, green: false }; }
      if (stage === 'grid') return { kicker: kicker('Sunday'), title: 'The grid', sub: own.map(row => `${surname(row.name)} starts P${this.raceGridPositionForResult(row)}`).join(' · ') || 'Qualifying is done', green: false };
      if (stage === 'plan') return { kicker: kicker('Sunday'), title: 'Race plan', sub: 'Set tyres, stops and approach for both cars before lights out', green: false };
      if (stage === 'live') { const cars = [...this.liveOwnCars].sort((a, b) => a.position - b.position); return { kicker: `Live · ${race} ${this.pendingRace?.sprintRace ? 'Sprint' : 'Grand Prix'} · ${this.pendingRace?.totalLaps ?? this.nextCircuitProfile.laps} laps`, title: this.liveRaceLap === 1 ? 'Lights out!' : `Lap ${this.liveRaceLap}`, sub: this.liveFlagLine(), green: false }; }
      if (stage === 'results') { const pts = this.lastRaceSummary?.fantasyPoints ?? 0; return { kicker: `Chequered flag · ${this.lastRaceSummary?.name ?? race} Grand Prix`, title: `${pts} point${pts === 1 ? '' : 's'}`, sub: (this.lastRaceSummary?.fantasyResults ?? []).map(r => `${surname(r.name)} ${r.status === 'DNF' ? 'out' : 'P' + r.position}`).join(' · '), green: pts > 0 }; }
      return { kicker: `Season ${this.seasonYear}`, title: 'Season done', sub: 'Every race of the season has been run', green: false };
    })();
    return stable(this, 'pw-race-title', value);
  }

  /** Small chips under the headline of each page. */
  heroChips(this: AppComponent): PwChip[] {
    return stable(this, 'pw-chips', this.buildHeroChips());
  }

  buildHeroChips(this: AppComponent): PwChip[] {
    if (this.leagueView()) return [];
    const tab = this.activeTab, hq = this.careerHqTab;
    const drivers = this.fantasyDriverAssets;
    const profile = this.nextCircuitProfile;
    const wear = profile.tyreWear >= 1.2 ? 'High wear' : profile.tyreWear <= 0.85 ? 'Low wear' : 'Normal wear';
    const sunday = this.weekendForecast[this.weekendForecast.length - 1];
    if (tab === 'career' && hq === 'overview') {
      if (this.seasonComplete) return [];
      const goal = this.currentWeekendGoal();
      return [
        ...(goal ? [{ label: 'Goal', value: goal.title }] : []),
        { label: 'Car', value: `${this.carGapNote().value} ${this.carGapNote().note}` },
        ...(sunday ? [{ label: 'Race day', value: `${sunday.condition} ${sunday.temperature}°C` }] : []),
        { label: 'Tyres', value: wear, tone: wear === 'High wear' ? 'warn' as PwTone : '' as PwTone },
      ];
    }
    if (tab === 'race') {
      const stage = this.raceStage();
      // Practice shows the track in the header instead of chips.
      if (stage === 'practice' || stage === 'sprint' || (this.sprintWeekendNow() && stage === 'qualifying')) return [];
      if (stage === 'qualifying') return [
        ...(this.currentWeekendGoal() ? [{ label: 'Goal', value: this.currentWeekendGoal()!.title }] : []),
        { label: 'Car', value: `${this.carGapNote().value} ${this.carGapNote().note}` },
        { label: 'Wing', value: this.wingLevelSummary.split(':')[0] },
        { label: 'Tyres', value: wear, tone: wear === 'High wear' ? 'warn' as PwTone : '' as PwTone },
      ];
      if (stage === 'plan') return [
        ...this.fantasyDriverAssets.map(asset => ({ label: surname(this.driverName(asset)), value: this.driverStopKind(asset) === 'two' ? '2-stop' : '1-stop', tone: (this.driverStopKind(asset) === 'two' ? 'warn' : '') as PwTone })),
        { label: 'Pace', value: this.plannedPaceMode === 'push' ? 'Push' : this.plannedPaceMode === 'conserve' ? 'Save tyres' : 'Balanced' },
        { label: 'Fights', value: this.plannedBattleMode === 'attack' ? 'Attack' : this.plannedBattleMode === 'defend' ? 'Defend' : 'Balanced' },
      ];
      if (stage === 'grid') return this.qualifyingDisplayResults.filter(row => row.fantasy).map(row => ({ label: surname(row.name), value: `P${this.raceGridPositionForResult(row)}`, tone: this.raceGridPositionForResult(row) <= 10 ? 'good' as PwTone : '' as PwTone }));
      // Live: each of your cars as a timing-board line: position, name, gap to the leader and a tyre-life ring.
      if (stage === 'live') return this.raceTiming().filter(row => row.own).map(row => ({ label: `P${row.position}`, value: row.name, tone: row.position <= 10 ? 'good' as PwTone : '' as PwTone, gap: row.gap, tyre: row.tyre, health: row.health, ring: row.ring }));
      return [];
    }
    if (tab === 'inbox') return [
      { label: 'Decisions', value: String(this.actionableMailCount), tone: (this.actionableMailCount ? 'accent' : 'good') as PwTone },
      { label: 'Unread', value: String(this.unreadMailCount) },
    ];
    if (tab === 'drivers') {
      const pair = drivers.length >= 2 ? this.teammateRelationship() : null;
      return [
        ...drivers.map(d => ({ label: surname(this.driverName(d)), value: `${this.contractState(d).role === 'number-one' ? 'Lead' : this.contractState(d).role === 'number-two' ? 'Second' : 'Equal'} · ${d.rating}` })),
        ...(pair ? [{ label: 'Relationship', value: this.teammateRelationshipLabel(pair), tone: (pair.friction >= 50 ? 'warn' : 'good') as PwTone }] : []),
      ];
    }
    if (tab === 'staff') {
      const vacant = this.staffRoleCards.filter(role => !this.staffRoster[role.key]);
      const move = this.staffCareerMoves[0];
      return [
        ...(move ? [{ label: 'At risk', value: surname(move.staffName), tone: 'accent' as PwTone }] : []),
        ...(vacant.length ? [{ label: 'Empty', value: vacant.length === 1 ? vacant[0].title : `${vacant.length} jobs`, tone: 'warn' as PwTone }] : []),
      ];
    }
    if (tab === 'market') return [
      ...(this.marketNegotiationDriver ? [{ label: 'Talks', value: surname(this.marketNegotiationDriver.name), tone: 'warn' as PwTone }] : []),
      { label: 'Academy', value: `${this.academyRoster.length} driver${this.academyRoster.length === 1 ? '' : 's'}` },
      { label: 'Market', value: `${this.careerDriverMarket.length} drivers` },
    ];
    if (tab === 'team' && this.isContractsDestination()) return [
      { label: 'Expiring', value: String(this.expiringTeamContractCount), tone: (this.expiringTeamContractCount ? 'warn' : 'good') as PwTone },
      { label: 'Wage bill', value: this.shortMoney(this.pwWageTotal()) },
    ];
    if (tab === 'team' && hq === 'teamOverview') {
      const morale = drivers.length ? drivers.reduce((sum, d) => sum + this.driverMoraleValue(this.driverName(d)), 0) / drivers.length : 0;
      return [
        { label: 'Morale', value: String(Math.round(morale)), tone: toneOf(morale) },
        { label: 'Wage bill', value: this.shortMoney(this.pwWageTotal()) },
        { label: 'Expiring', value: String(this.expiringTeamContractCount), tone: (this.expiringTeamContractCount ? 'warn' : 'good') as PwTone },
      ];
    }
    return [];
  }

  /** Outlined buttons next to the red one. */
  heroActions(this: AppComponent): PwAction[] {
    const tab = this.activeTab, hq = this.careerHqTab;
    if (this.leagueView()) return stable(this, 'pw-actions', this.leagueActions());
    const list: PwAction[] = [];
    if (tab === 'race') {
      const stage = this.raceStage();
      if (stage === 'live' && !this.liveRaceOver) {
        list.push({ key: 'playpause', label: this.autoRaceHandleActive ? 'Pause' : this.liveRaceLap === 0 ? 'Lights out' : 'Resume' });
        list.push({ key: 'skip', label: 'Skip to next call' });
        list.push({ key: 'finish', label: 'Simulate to the flag' });
      }
      if (stage === 'qualifying' && !this.qualifyingStage && !this.weekendMode()) list.push({ key: 'setup', label: 'Wing & engines' });
      if ((stage === 'practice' || stage === 'qualifying') && !this.homeChoiceLocked() && this.homeDrivers().length) list.push({ key: 'home-race', label: this.homeRaceHero().title });
      if (stage === 'grid') list.push({ key: 'fullgrid', label: this.pwFullGrid ? 'Hide full grid' : 'Full grid' });
      if (stage === 'plan') list.push({ key: 'grid', label: 'Back to the grid' });
      if (stage === 'sprint') list.push({ key: 'sprint-result', label: 'Show result only' });
      if (stage === 'practice' && !this.failedEngineCars().length) { list.push({ key: 'ask-engineer', label: 'Ask the engineer' }); list.push({ key: 'engineer', label: 'Simulate the rest of practice' }); }
      if (stage === 'qualifying' && this.qualifyingRound !== this.nextRound) list.push({ key: 'q-all', label: this.qualifyingStage ? 'Simulate the rest' : 'Simulate qualifying' });
    }
    if (tab === 'inbox' && this.unreadMailCount) list.push({ key: 'readall', label: 'Mark all read' });
    if (tab === 'drivers') list.push({ key: 'market', label: 'Find a driver' });
    if (tab === 'staff') list.push({ key: 'hire', label: 'Hire staff' });
    if (tab === 'market') list.push({ key: 'drivers', label: 'Your drivers' });
    if (tab === 'team' && hq === 'teamOverview') list.push({ key: 'board', label: 'Your job' });
    if (tab === 'team' && this.isContractsDestination()) list.push({ key: 'drivers', label: 'Your drivers' });
    return stable(this, 'pw-actions', list);
  }

  runHeroAction(this: AppComponent, key: string): void {
    if (key === 'plan') this.openStrategyScreen();
    else if (key === 'grid') this.strategyScreenOpen = false;
    else if (key === 'fullgrid') { this.pwFullGrid = !this.pwFullGrid; if (this.pwFullGrid) setTimeout(() => document.querySelector('.final-grid-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' })); }
    else if (key === 'playpause') { if (!this.pendingRaceDecision) this.autoRace(); }
    else if (key === 'skip') { if (!this.pendingRaceDecision) this.skipToNextDecision(); }
    else if (key === 'finish') { if (!this.pendingRaceDecision) this.finishRace(); }
    else if (key === 'setup') document.querySelector('.race-circuit')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    else if (key === 'league-winter') this.openLeaguePage('winter');
    else if (key === 'home-race') this.openHomeRace();
    else if (key === 'compare') this.navigateDock('car', 'development');
    else if (key === 'market') this.navigateDock('team', 'market');
    else if (key === 'drivers') this.navigateDock('team', 'drivers');
    else if (key === 'hire') { this.navigateDock('team', 'staff'); this.staffTab = 'hire'; }
    else if (key === 'board') this.openJobView('board');
    else if (key === 'readall') this.markInboxRead();
    else if (key === 'engineer') this.runFridayPractice(true);
    else if (key === 'ask-engineer') this.askEngineerSetups();
    else if (key === 'q-all') this.runFullQualifying();
    else if (key === 'sprint-result') this.playSprintOut();
  }

  /** The numbers top right. Null keeps budget, standing and board. */
  heroFacts(this: AppComponent): PwFact[] | null {
    return stable(this, 'pw-facts', this.buildHeroFacts());
  }

  buildHeroFacts(this: AppComponent): PwFact[] | null {
    const tab = this.activeTab;
    if (this.lowerLeague && tab !== 'race') return this.leagueFacts();
    const drivers = this.fantasyDriverAssets;
    const profile = this.nextCircuitProfile;
    if (tab === 'race') {
      const stage = this.raceStage();
      if (stage === 'live') {
        const total = this.pendingRace?.totalLaps ?? profile.laps;
        const cars = [...this.liveOwnCars].sort((a, b) => a.position - b.position);
        return [{ label: 'Laps left', value: String(Math.max(0, total - this.liveRaceLap)) }, { label: 'Best car', value: cars.length ? `P${cars[0].position}` : '–', tone: cars.length && cars[0].position <= 10 ? 'good' : '' }, { label: 'Pit loss', value: `${profile.pitLoss.toFixed(1)} s` }];
      }
      if (stage === 'done') return null;
      const sunday = this.weekendForecast[this.weekendForecast.length - 1];
      const saturday = this.weekendForecast[1];
      const friday = this.weekendForecast[0];
      if (this.sprintWeekendNow() && ['practice', 'qualifying', 'sprint'].includes(stage) && friday && saturday) {
        const rain = (label: string, day: typeof friday) => ({ label, value: `${day.rainChance}%`, tone: (day.rainChance >= 50 ? 'warn' : '') as PwTone });
        const laps = this.sprintLaps();
        if (stage === 'practice') return [{ label: 'Air Fri', value: `${friday.temperature}°C` }, rain('Rain Sat', saturday), { label: 'Sprint', value: `${laps} laps` }, { label: 'Race', value: `${profile.laps} laps` }];
        if (stage === 'sprint') return [{ label: 'Air Sat', value: `${saturday.temperature}°C` }, rain('Rain Sat', saturday), { label: 'Laps', value: String(laps) }, { label: 'Points', value: 'Top 8' }];
        if (this.sprintPending()) return [{ label: 'Air Fri', value: `${friday.temperature}°C` }, rain('Rain Fri', friday), { label: 'Tyre', value: this.qualifyingStage === 3 ? 'Soft' : 'Medium' }, { label: 'Sprint', value: `${laps} laps` }];
        if (this.sprintRaced() && !this.qualifyingStage) {
          const own = this.championshipStandings.findIndex(row => row.fantasy);
          return [{ label: 'Air Sat', value: `${saturday.temperature}°C` }, rain('Rain Sat', saturday), { label: 'Teams', value: `P${own + 1}` }, { label: 'Points', value: String(this.championshipStandings[own]?.points ?? 0) }];
        }
      }
      if (stage === 'practice' && friday) return [{ label: 'Air Fri', value: `${friday.temperature}°C` }, { label: 'Rain Fri', value: `${friday.rainChance}%`, tone: (friday.rainChance >= 50 ? 'warn' : '') as PwTone }, ...(saturday ? [{ label: 'Rain Sat', value: `${saturday.rainChance}%`, tone: (saturday.rainChance >= 50 ? 'warn' : '') as PwTone }] : []), { label: 'Laps', value: String(profile.laps) }];
      if (stage === 'plan') return [{ label: 'Laps', value: String(profile.laps) }, { label: 'Pit loss', value: `${profile.pitLoss.toFixed(1)} s` }, { label: 'Safety car', value: profile.safetyCar >= 1.25 ? 'High' : profile.safetyCar <= 0.8 ? 'Low' : 'Medium', tone: (profile.safetyCar >= 1.25 ? 'warn' : '') as PwTone }];
      if (stage === 'qualifying' && saturday) return [{ label: 'Air Sat', value: `${saturday.temperature}°C` }, { label: 'Rain Sat', value: `${saturday.rainChance}%`, tone: (saturday.rainChance >= 50 ? 'warn' : '') as PwTone }, ...(sunday ? [{ label: 'Rain Sun', value: `${sunday.rainChance}%`, tone: (sunday.rainChance >= 50 ? 'warn' : '') as PwTone }] : []), { label: 'Laps', value: String(profile.laps) }];
      return [{ label: 'Laps', value: String(profile.laps) }, { label: 'Pit loss', value: `${profile.pitLoss.toFixed(1)} s` }, ...(sunday ? [{ label: 'Rain Sun', value: `${sunday.rainChance}%`, tone: (sunday.rainChance >= 50 ? 'warn' : '') as PwTone }] : [])];
    }
    if (tab === 'drivers' && drivers.length) {
      const avg = drivers.reduce((sum, d) => sum + d.rating, 0) / drivers.length;
      const morale = drivers.reduce((sum, d) => sum + this.driverMoraleValue(this.driverName(d)), 0) / drivers.length;
      const points = drivers.reduce((sum, d) => sum + this.fantasyDriverPoints(this.driverName(d)), 0);
      return [{ label: 'Avg rating', value: String(Math.round(avg)) }, { label: 'Points', value: String(points) }, { label: 'Morale', value: String(Math.round(morale)), tone: toneOf(morale) }];
    }
    if (tab === 'inbox') { const next = this.inboxDesk()[0]; return [{ label: 'Unread', value: String(this.unreadMailCount) }, { label: 'Decisions', value: String(this.actionableMailCount), tone: this.actionableMailCount ? 'accent' : 'good' }, { label: 'Next deadline', value: next ? next.when : 'None', tone: next ? 'warn' : 'good' }]; }
    if (tab === 'staff') return [{ label: 'Jobs', value: `${this.staffFilledSlots} of ${this.staffRoleCards.length}`, tone: this.staffFilledSlots === this.staffRoleCards.length ? 'good' : 'warn' }, { label: 'Payroll', value: this.shortMoney(this.staffAnnualPayroll) }, { label: 'Budget', value: this.shortMoney(this.careerBudget) }];
    if (tab === 'market') return [{ label: 'Budget', value: this.shortMoney(this.careerBudget) }, { label: 'Academy', value: String(this.academyRoster.length) }, { label: 'Expiring', value: String(this.marketExpiringCount), tone: this.marketExpiringCount ? 'warn' : 'good' }];
    if (tab === 'team' && this.isContractsDestination()) return [{ label: 'Wage bill', value: this.shortMoney(this.pwWageTotal()) }, { label: 'Budget', value: this.shortMoney(this.careerBudget), tone: 'good' }, { label: 'Expiring', value: String(this.expiringTeamContractCount), tone: this.expiringTeamContractCount ? 'warn' : 'good' }];
    return null;
  }

  /** Home: the season as a strip of rounds, with your best finish in each. */
  seasonStrip(this: AppComponent): StripRound[] {
    const done = this.completedRaces.length;
    return stable(this, 'pw-strip', this.calendar.map((race, i) => {
      const label = raceCode(race.name);
      if (i < done) {
        const results = this.completedRaces[i]?.fantasyResults ?? [];
        const finished = results.filter(r => r.status !== 'DNF' && r.position > 0).map(r => r.position);
        if (!finished.length) return { label, result: 'DNF', bar: 8, state: 'dnf', tone: 'accent' } as StripRound;
        const best = Math.min(...finished);
        return { label, result: `P${best}`, bar: Math.max(8, Math.round((21 - best) / 20 * 100)), state: 'done', tone: best <= 3 ? 'good' : best <= 10 ? '' : 'soft' } as StripRound;
      }
      return { label, result: i === done && this.calendarDaysUntilRaceWeekend > 0 ? `${this.calendarDaysUntilRaceWeekend} days` : '', bar: 0, state: i === done ? 'next' : 'later', tone: '' } as StripRound;
    }));
  }

  seasonStripSummary(this: AppComponent): string {
    const points = this.fantasyTotal;
    const podiums = this.completedRaces.reduce((sum, race) => sum + (race.fantasyResults ?? []).filter(r => r.position > 0 && r.position <= 3 && r.status !== 'DNF').length, 0);
    const n = this.completedRaces.length;
    return `${n} race${n === 1 ? '' : 's'} · ${points} point${points === 1 ? '' : 's'} · ${podiums} podium${podiums === 1 ? '' : 's'}`;
  }

  /** Home: one card per race seat, with form over the last six races. */
  homeDriverCards(this: AppComponent): PwDriverCard[] {
    return stable(this, 'pw-driver-cards', this.fantasyDriverAssets.map(asset => this.buildDriverCard(asset)));
  }

  buildDriverCard(this: AppComponent, asset: FantasyAsset): PwDriverCard {
    const name = this.driverName(asset);
    const role = this.contractState(asset).role;
    const morale = Math.round(this.driverMoraleValue(name));
    const finishes = this.completedRaces.slice(-6).map(race => (race.fantasyResults ?? []).find(r => r.name === name)).filter(r => !!r).map(r => r!.status === 'DNF' || r!.position <= 0 ? 22 : r!.position);
    const step = finishes.length > 1 ? 160 / (finishes.length - 1) : 0;
    const coords = finishes.map((pos, i) => ({ x: Math.round(i * step), y: Math.round(4 + (Math.min(this.constructors.length * 2, pos) - 1) / (this.constructors.length * 2 - 1) * 32) }));
    const retention = this.driverRetentionFor(name);
    const tags: { label: string; tone: PwTone }[] = [];
    if (retention && retention.yearsLeft <= 1) tags.push({ label: retention.yearsLeft === 0 ? 'Contract ended' : `Contract ends ${this.seasonYear}`, tone: 'warn' });
    tags.push({ label: this.driverMoraleLabel(name), tone: toneOf(morale) });
    const health = this.driverHealthStatus(name);
    if (health) tags.push({ label: health.condition === 'illness' ? 'Ill' : 'Injured', tone: 'accent' });
    else tags.push({ label: this.driverTypeLabel(name), tone: 'soft' });
    return {
      seat: role === 'number-one' ? 'Lead' : role === 'number-two' ? 'Second' : 'Equal status',
      name, rating: asset.rating, morale, moraleTone: toneOf(morale, 65, 45),
      form: coords.map(c => `${c.x},${c.y}`).join(' '), formDot: coords.length ? coords[coords.length - 1] : null,
      formNote: finishes.length ? `Form · last ${finishes.length} race${finishes.length === 1 ? '' : 's'}` : 'No races yet',
      tags,
    };
  }

  /** Home: you against your season rival, and the top of the table. */
  homeFight(this: AppComponent): PwFight {
    const rows = this.championshipStandings;
    const own = rows.find(row => row.fantasy);
    const rival = this.seasonRivalTeam || rows.find(row => !row.fantasy)?.name || '';
    const theirs = rows.find(row => row.name === rival)?.points ?? 0;
    const mine = own?.points ?? 0;
    const gap = theirs - mine;
    const max = Math.max(1, ...rows.map(row => row.points));
    const ownIndex = rows.findIndex(row => row.fantasy);
    const shown = rows.slice(0, 5);
    if (ownIndex >= 5 && own) shown.push(own);
    const board = this.boardConfidence;
    return stable(this, 'pw-fight', {
      rival, own: mine, theirs, max,
      line: !this.completedRaces.length ? `${rival} is the team to beat this season. The first race decides who leads.` : gap > 0 ? `${gap} point${gap === 1 ? '' : 's'} to catch ${rival}.` : gap < 0 ? `${-gap} point${gap === -1 ? '' : 's'} ahead of ${rival}. Keep it that way.` : `Level with ${rival}.`,
      bars: shown.map(row => ({ name: row.fantasy ? (this.selectedCareerConstructorName || row.name) : row.name, value: row.points, width: this.completedRaces.length ? Math.max(4, Math.round(row.points / max * 100)) : 4, color: row.fantasy ? '#ff3b47' : this.teamColor(row.name), own: !!row.fantasy })),
      board: this.homeBoardMood(), boardValue: Math.round(board), boardTone: toneOf(board, 60, 40),
    });
  }

  /** Home header, right side: the circuit of the next race. */
  homeCircuit(this: AppComponent): { name: string; facts: string; character: string; traits: string[] } {
    const p = this.nextCircuitProfile;
    return stable(this, 'pw-circuit', { name: this.nextRace.circuit || p.shortName, facts: `${p.laps} laps · pit loss ${p.pitLoss.toFixed(1)} s`, character: p.character, traits: this.nextCircuitTraits.slice(0, 3) });
  }

  homeHeroTitle(this: AppComponent): { title: string; sub: string } {
    const days = this.calendarDaysUntilRaceWeekend;
    if (this.seasonComplete) return { title: 'Season done', sub: `${this.seasonYear} is over. Look back, then plan the next year` };
    if (days > 0) return { title: `${days} day${days === 1 ? '' : 's'}`, sub: `until the ${this.nextRace.name} Grand Prix · ${this.nextRaceStartLabel()}` };
    return { title: 'Race week', sub: `The ${this.nextRace.name} Grand Prix is this weekend` };
  }

  nextRaceStartLabel(this: AppComponent): string {
    const iso = this.nextCalendarRaceStartIso;
    return iso ? this.shortDate(iso, true) : '';
  }

  /** Drivers page: one panel per race seat. */
  driverPanels(this: AppComponent): PwDriverPanel[] {
    const keys: { key: 'qualifying' | 'racePace' | 'consistency' | 'tyreManagement'; label: string }[] = [
      { key: 'qualifying', label: 'Qualifying' }, { key: 'racePace', label: 'Race pace' }, { key: 'consistency', label: 'Consistency' }, { key: 'tyreManagement', label: 'Tyre care' },
    ];
    return stable(this, 'pw-driver-panels', this.fantasyDriverAssets.map(asset => {
      const name = this.driverName(asset);
      const card = this.buildDriverCard(asset);
      const skills = keys.map(item => { const value = Math.round(this.driverAttributeValue(name, item.key, asset.rating)); return { label: item.label, value, tone: toneOf(value, 82, 72) }; });
      return { name, seat: card.seat, rating: asset.rating, skills, tags: card.tags, quote: this.driverRelationOpening(name) };
    }));
  }

  openDriverTalks(this: AppComponent, name: string): void { this.openDriverPage(name); this.driversTab = 'talks'; }

  /** Race header, right side: the front of the grid and your cars. */
  raceStartLine(this: AppComponent): PwGridCar[] {
    const rows = this.qualifyingDisplayResults.map(row => ({ position: this.raceGridPositionForResult(row), name: surname(row.name), color: row.fantasy ? '#ff3b47' : this.teamColor(row.team), own: row.fantasy })).sort((a, b) => a.position - b.position);
    const front = rows.filter(row => row.position <= 6 || row.own).slice(0, 8);
    return stable(this, 'pw-start-line', front);
  }

  /** Grid page: the cars around your best starter. */
  raceAround(this: AppComponent): { driver: string; rows: (PwGridCar & { team: string; tyre: string })[] } | null {
    const tyreOf = (name: string) => { const asset = this.fantasyDriverAssets.find(a => this.driverName(a) === name); return asset ? this.startingTyreChoice(asset) : ''; };
    const rows = this.qualifyingDisplayResults.map(row => ({ position: this.raceGridPositionForResult(row), name: row.name, team: row.team, color: row.fantasy ? '#ff3b47' : this.teamColor(row.team), own: row.fantasy, tyre: row.fantasy ? tyreOf(row.name) : '' })).sort((a, b) => a.position - b.position);
    const best = rows.find(row => row.own);
    if (!best) return null;
    const at = rows.indexOf(best);
    return stable(this, 'pw-around', { driver: best.name, rows: rows.slice(Math.max(0, at - 1), at + 2) });
  }

  /** Grid page: what can happen before and at the start. */
  raceStartFacts(this: AppComponent): { label: string; value: string }[] {
    const p = this.nextCircuitProfile;
    const level = (v: number) => v >= 1.25 ? 'High' : v <= 0.8 ? 'Low' : 'Medium';
    const sunday = this.weekendForecast[this.weekendForecast.length - 1];
    return stable(this, 'pw-start-facts', [
      { label: 'Race distance', value: `${p.laps} laps` },
      { label: 'Time lost in a stop', value: `${p.pitLoss.toFixed(1)} s` },
      { label: 'Safety Car chance', value: level(p.safetyCar) },
      { label: 'Overtaking', value: p.overtaking >= 1.15 ? 'Easy' : p.overtaking <= 0.6 ? 'Hard' : 'Average' },
      ...(sunday ? [{ label: 'Rain on Sunday', value: `${sunday.rainChance}%` }] : []),
    ]);
  }

  /**
   * Qualifying: the expected one-lap order, with the same pace formula as runQualifying
   * but without the random spread and the weather. A guide for the player, not the result.
   */
  expectedQualifyingField(this: AppComponent): { name: string; team: string; seconds: number; own: boolean }[] {
    const rows: { name: string; team: string; seconds: number; own: boolean }[] = [];
    for (const team of this.constructors) for (const driver of team.drivers) {
      if (this.careerStarted && team.name === this.selectedCareerConstructorName) continue;
      const skill = this.driverAttributeValue(driver.name, 'qualifying', driver.rating);
      const pace = lapPace.paceRating(driver.rating, this.rivalRating(team.name, team.rating), this.rivalReliability(team.name, team.reliability)) + (skill - driver.rating) * .65 - (this.trackFitFor(team.name, false) - lapPace.setupGain(this.teamFeedback(team.name))) / .035;
      rows.push({ name: driver.name, team: team.name, seconds: (100 - pace) * .035 + this.rivalLapTimeAdjustment(driver.name), own: false });
    }
    const teamRating = this.managedTeamRating(this.selectedCareerConstructor?.rating ?? 80);
    const reliability = this.managedTeamReliability(this.selectedCareerConstructor?.reliability ?? 80);
    for (const asset of this.fantasyDriverAssets) {
      const name = this.driverName(asset), team = this.playerEntryTeamName(name);
      const skill = this.driverAttributeValue(name, 'qualifying', asset.rating);
      const pace = lapPace.paceRating(asset.rating, teamRating, reliability) + (skill - asset.rating) * .65 - (this.trackFitFor(team, true) - lapPace.setupGain(this.teamFeedback(team))) / .035;
      rows.push({ name, team: this.selectedCareerConstructorName || 'Your Team', seconds: (100 - pace) * .035 - this.managedCarLapTimeGain + this.driverLapTimeAdjustment(name), own: true });
    }
    return rows.sort((a, b) => a.seconds - b.seconds);
  }

  /** Qualifying, left panel: the fastest car, your cars and the car just ahead of each. */
  qualiPaceReadout(this: AppComponent): PwPaceRow[] {
    const field = this.expectedQualifyingField();
    if (!field.length) return [];
    const picks = new Set<number>([0]);
    field.forEach((row, i) => { if (row.own) { picks.add(i); if (i > 0) picks.add(i - 1); } });
    const best = field[0].seconds;
    const shown = [...picks].sort((a, b) => a - b).slice(0, 6).map(i => field[i]);
    const max = Math.max(0.1, ...shown.map(row => row.seconds - best));
    return stable(this, 'pw-quali-pace', shown.map(row => ({ name: surname(row.name), gap: row.seconds - best, width: Math.round((row.seconds - best) / max * 100), color: row.own ? '#ff3b47' : this.teamColor(row.team), own: row.own })));
  }

  /** Qualifying, left panel: time lost to wear over a stint for each dry tyre at this circuit. */
  qualiTyreCurves(this: AppComponent): { curves: PwTyreCurve[]; laps: number } {
    const p = this.nextCircuitProfile, laps = 32;
    const colors: Record<string, string> = { Soft: '#f53b45', Medium: '#e5b053', Hard: '#d9dee7' };
    const lossAt = (tyre: string, age: number) => lapPace.tyreDegradation({ tyreAge: age, tyreIsWet: false, trackTemperatureFactor: 1, tyreWearFactor: p.tyreWear, tyre });
    const cap = 2.5;
    const curves = (['Soft', 'Medium', 'Hard'] as const).map(tyre => {
      const points = Array.from({ length: laps + 1 }, (_, age) => `${Math.round(age / laps * 300)},${Math.round(8 + Math.min(cap, lossAt(tyre, age)) / cap * 84)}`).join(' ');
      // Falls off: the first lap where a lap costs a second more than on a fresh set.
      const falls = Array.from({ length: 60 }, (_, age) => age).find(age => lossAt(tyre, age) >= 1) ?? 60;
      return { tyre, color: colors[tyre], points, falls };
    });
    return stable(this, 'pw-quali-tyres', { curves, laps });
  }

  /** Qualifying, middle: one card per car, with the place the pace points to. */
  qualiCards(this: AppComponent): PwQualiCard[] {
    const field = this.expectedQualifyingField();
    return stable(this, 'pw-quali-cards', this.fantasyDriverAssets.map((asset, i) => {
      const name = this.driverName(asset), state = this.powerUnitState(asset);
      const pace = Math.round(this.driverAttributeValue(name, 'qualifying', asset.rating));
      const gearbox = Math.round(100 - state.gearboxWearPercent), engine = Math.round(100 - state.engineWearPercent);
      const morale = this.driverMoraleValue(name);
      return {
        name, kicker: `Car ${i + 1} · rating ${asset.rating}`,
        target: Math.max(1, field.findIndex(row => row.own && row.name === name) + 1),
        pace, paceTone: toneOf(pace, 82, 72),
        tags: this.lowerLeague ? [{ label: `Morale ${Math.round(morale)}`, tone: toneOf(morale, 65, 45) === 'good' ? 'soft' : toneOf(morale, 65, 45) }] : [
          { label: `Engine ${allocation.unitsUsed(state.engineReplacements)} of ${allocation.ENGINE_ALLOCATION} · ${engine}%`, tone: toneOf(engine, 60, 30) === 'good' ? 'soft' : toneOf(engine, 60, 30) },
          { label: gearbox >= 95 ? 'Gearbox fresh' : `Gearbox ${gearbox}%`, tone: toneOf(gearbox, 60, 30) },
          { label: `Morale ${Math.round(morale)}`, tone: toneOf(morale, 65, 45) === 'good' ? 'soft' : toneOf(morale, 65, 45) },
        ],
        quote: this.driverRelationOpening(name),
      } as PwQualiCard;
    }));
  }

  /** How many cars drop out in Q1 and Q2 with this field. */
  qualiDropouts(this: AppComponent): { q1: number; q2: number } {
    const over = Math.max(0, this.fieldSize() - 10), q1 = Math.ceil(over / 2);
    return { q1, q2: over - q1 };
  }
  fieldSize(this: AppComponent): number { return this.constructors.reduce((sum, team) => sum + team.drivers.length, 0); }

  /** Grid, middle: the chance to gain, hold or lose places on lap 1, from start skill and grid slot. */
  raceStartOdds(this: AppComponent): PwStartOdds[] {
    const rows = this.qualifyingDisplayResults.filter(row => row.fantasy).map(row => {
      const position = this.raceGridPositionForResult(row);
      const skill = this.driverAttributeValue(row.name, 'starts', this.fantasyDriverAssets.find(a => this.driverName(a) === row.name)?.rating ?? lapPace.AVERAGE_SKILL);
      const edge = (skill - lapPace.AVERAGE_SKILL) * 0.008;
      const slot = Math.min(position, 16);
      const gain = position === 1 ? 0 : Math.max(0.05, Math.min(0.6, 0.18 + slot * 0.012 + edge));
      const lose = Math.max(0.05, Math.min(0.6, 0.32 - slot * 0.008 - edge));
      const g = Math.round(gain * 100), l = Math.round(lose * 100);
      return { name: row.name, position, gain: g, lose: l, hold: 100 - g - l };
    }).sort((a, b) => a.position - b.position);
    return stable(this, 'pw-start-odds', rows);
  }

  raceStartNote(this: AppComponent): string {
    const best = this.fantasyDriverAssets.map(a => ({ name: this.driverName(a), skill: this.driverAttributeValue(this.driverName(a), 'starts', a.rating) })).sort((a, b) => b.skill - a.skill)[0];
    if (!best) return '';
    const word = best.skill >= lapPace.AVERAGE_SKILL + 4 ? 'a strong launch' : best.skill <= lapPace.AVERAGE_SKILL - 4 ? 'a slow launch' : 'an average launch';
    return `${surname(best.name)} has ${word} (start skill ${Math.round(best.skill)}). Cars further back gain more places on lap 1.`;
  }

  /** Grid, left: one line of advice for the start. */
  raceAroundNote(this: AppComponent): string {
    const around = this.raceAround();
    if (!around) return '';
    const at = around.rows.findIndex(row => row.own);
    const ahead = at > 0 ? around.rows[at - 1] : null, behind = around.rows[at + 1];
    const p = this.nextCircuitProfile;
    const pass = p.overtaking >= 1.15 ? 'Overtaking is easy here, so a calm start costs little.' : p.overtaking <= 0.6 ? 'Overtaking is hard here, so every place on lap 1 counts.' : 'Overtaking is possible here, but places are cheapest at the start.';
    return `${ahead ? `${surname(ahead.name)} starts just ahead on P${ahead.position}. ` : 'Nobody starts ahead of you. '}${behind ? `${surname(behind.name)} lines up behind. ` : ''}${pass}`;
  }

  /** Race header, right side: the plan as stints across the race. */
  raceStintPlan(this: AppComponent): { title: string; stints: PwStint[]; laps: number } {
    const kind = this.strategyChartFocus === 'two' ? 'two' : 'one';
    const stints = this.strategyPlanStints(kind);
    const laps = stints.length ? stints[stints.length - 1].to : this.nextCircuitProfile.laps;
    return stable(this, 'pw-stints', { title: kind === 'two' ? 'Two-stop plan' : 'One-stop plan', laps, stints: stints.map(s => ({ tyre: s.tyre, laps: s.laps, width: Math.max(8, Math.round(s.laps / Math.max(1, laps) * 100)) })) });
  }

  /** Race plan: the stops each car will make with its chosen approach, the same rule simulateRace uses. */
  driverStopKind(this: AppComponent, asset: FantasyAsset): 'one' | 'two' {
    const choice = this.strategyChoice(asset);
    return choice === 'aggressive' ? 'two' : choice === 'conservative' ? 'one' : this.strategyChartFocus === 'two' ? 'two' : 'one';
  }

  /** Race plan: one row per car with its stints and the three approaches to pick from. */
  racePlanDrivers(this: AppComponent): PwDriverPlan[] {
    const one = this.strategyOneStopTotal, two = this.strategyTwoStopTotal;
    const seq = (start: string, kind: 'one' | 'two') => [start, ...this.strategyPlanTyres(kind).slice(1)].map(t => t.slice(0, 1)).join(' · ');
    return stable(this, 'pw-plan-drivers', this.fantasyDriverAssets.map(asset => {
      const name = this.driverName(asset), start = this.startingTyreChoice(asset), kind = this.driverStopKind(asset);
      const raw = this.strategyPlanStints(kind);
      const laps = raw.length ? raw[raw.length - 1].to : this.strategyRaceLaps;
      const stints = raw.map((s, i) => ({ tyre: i === 0 ? start : s.tyre, laps: s.laps, width: Math.max(8, Math.round(s.laps / Math.max(1, laps) * 100)) }));
      const result = this.qualifyingDisplayResults.find(row => row.fantasy && row.name === name);
      const ours = this.strategyChartFocus === 'two' ? 'two' : 'one';
      return {
        asset, name, start, stints, stops: kind === 'two' ? 2 : 1,
        grid: result ? this.raceGridPositionForResult(result) : 0,
        options: [
          { key: 'conservative', label: 'Careful · 1 stop', tyres: seq(start, 'one'), lost: one, quickest: one <= two },
          { key: 'balanced', label: `Our plan · ${ours === 'two' ? '2 stops' : '1 stop'}`, tyres: seq(start, ours), lost: ours === 'two' ? two : one, quickest: (ours === 'two' ? two : one) <= (this.oneStopAllowed ? Math.min(one, two) : two) },
          { key: 'aggressive', label: 'Attacking · 2 stops', tyres: seq(start, 'two'), lost: two, quickest: two < one || !this.oneStopAllowed },
        ].filter(option => this.oneStopAllowed || option.key !== 'conservative'),
      } as PwDriverPlan;
    }));
  }

  /** Live race: every running car with its gap to the leader in seconds (lapped cars sit at the end). */
  liveGaps(this: AppComponent): { entry: NonNullable<AppComponent['liveRaceLapSnapshot']>['entries'][number]; gap: number }[] {
    const entries = [...(this.liveRaceLapSnapshot?.entries ?? [])].filter(e => !/dnf|retired|out/i.test(e.status || '')).sort((a, b) => a.position - b.position);
    const lead = entries[0];
    // On the grid the cars stand one slot apart (about 0.2 s at racing speed), not by finishing gaps.
    if (this.liveRaceLap < 1) return entries.map((entry, i) => ({ entry, gap: i * 0.2 }));
    return entries.map(entry => {
      let gap = lead && entry.elapsedSeconds != null && lead.elapsedSeconds != null ? entry.elapsedSeconds - lead.elapsedSeconds : NaN;
      if (!Number.isFinite(gap)) { const m = /([\d.]+)/.exec(entry.gap || ''); gap = entry === lead ? 0 : /lap/i.test(entry.gap || '') ? 999 : m ? parseFloat(m[1]) : 0; }
      return { entry, gap: Math.max(0, gap) };
    });
  }

  /** Live race, header: the field on one line by gap, with a slanted name per car and where a stop now would put each of your cars. */
  liveGapLine(this: AppComponent): { max: number; ticks: { x: number; label: string }[]; cars: PwGapCar[]; ghosts: { x: number; lx: number; text: string }[] } {
    const rows = this.liveGaps();
    const finite = rows.filter(r => r.gap < 999).map(r => r.gap);
    const flag = this.pendingRace ? this.neutralisationOnLap(this.pendingRace, this.liveRaceLap) : '';
    const loss = (car: { entry: Parameters<AppComponent['pitStopSeconds']>[0] }) => this.pitStopSeconds(car.entry, flag);
    const own = rows.filter(r => r.entry.fantasy && r.gap < 999).sort((a, b) => a.entry.position - b.entry.position);
    const reach = Math.max(...finite, 0, ...own.map(r => r.gap + loss(r)));
    const max = Math.max(20, Math.ceil(reach / 10) * 10 + 10);
    const pos = (g: number) => Math.min(100, g / max * 100);
    const cars = rows.map(({ entry, gap }) => ({ name: surname(entry.name), position: entry.position, color: entry.fantasy ? '#f53b45' : this.teamColor(entry.team), own: entry.fantasy, x: gap >= 999 ? 100 : pos(gap), lx: 0 } as PwGapCar));
    const step = max > 60 ? 20 : 10;
    const ticks = Array.from({ length: Math.floor(max / step) + 1 }, (_, i) => ({ x: pos(i * step), label: i ? `+${i * step} s` : 'Leader' }));
    const laps = this.pendingRace?.totalLaps ?? 0;
    const ghosts = this.liveRaceLap > 0 && this.liveRaceLap < laps - 1 ? own.map(car => {
      const after = car.gap + loss(car);
      const place = rows.filter(r => r !== car && r.gap < after).length + 1;
      return { x: pos(after), lx: pos(after), text: `Box ${surname(car.entry.name)}: P${place}` };
    }) : [];
    // Car names and pit rejoin labels share one slanted row: each sits a small step apart, then shifts back to fit the line.
    const labels: { x: number; lx: number }[] = [...cars, ...ghosts].sort((a, b) => a.x - b.x);
    const stepX = 1.25;
    labels.forEach((label, i) => { label.lx = i ? Math.max(label.x, labels[i - 1].lx + stepX) : label.x; });
    for (let i = labels.length - 1; i >= 0; i--) labels[i].lx = Math.min(labels[i].lx, i < labels.length - 1 ? labels[i + 1].lx - stepX : 98.5);
    return stable(this, 'pw-gap-line', { max, ticks, cars, ghosts });
  }

  /** Live race, under the lap counter: track state and weather, since the chips already show positions. */
  liveFlagLine(this: AppComponent): string {
    const flag = { red: 'Red flag', sc: 'Safety Car', yellow: 'Yellow flag', green: 'Green flag' }[this.liveTrackFlag()?.kind ?? 'green'];
    const left = Math.max(0, (this.pendingRace?.totalLaps ?? 0) - this.liveRaceLap);
    return `${flag} · ${this.liveWeatherLabel} · ${left} lap${left === 1 ? '' : 's'} to go`;
  }

  /** Live race: the race wire, the moments that matter: flags, Safety Cars, spins, retirements, weather and anything with your own cars. */
  liveWire(this: AppComponent): { lap: number; label: string; text: string; tone: string }[] {
    const snaps = (this.pendingRace?.liveSnapshots ?? []).slice(0, Math.max(0, this.liveRaceLap));
    const own = this.fantasyDriverAssets.map(asset => (asset.displayName || asset.name || '').toLowerCase()).filter(name => name.length > 2);
    const mine = (text: string) => own.some(name => text.includes(name) || text.includes(name.split(' ').slice(-1)[0]));
    const list: { lap: number; label: string; text: string; tone: string }[] = [];
    const seen = new Set<string>();
    snaps.forEach((snap, i) => (snap.events ?? []).forEach(event => {
      // Snapshots repeat recent events, so each one counts once, at the lap it first shows up.
      if (seen.has(event)) return;
      seen.add(event);
      // Every retirement has its own box, from liveOutList.
      if (/ retires on lap \d+/.test(event)) return;
      // Fights have their own cards, from fightCards.
      if (/ (attacks|tries to pass|defends against pressure from) .+ on lap/.test(event)) return;
      const text = event.toLowerCase(), kind = this.raceEventClass(event);
      const big = ['event-red-flag', 'event-safety-car', 'event-yellow-flag', 'event-weather', 'event-incident'].includes(kind) || /spin|crash/.test(text);
      if (!big && !mine(text)) return;
      if (kind === 'event-strategy' || /^(team decision|track):/.test(text) || (/^pit wall:/.test(text) && !mine(text))) return;
      const label = kind === 'event-trait' ? 'Driver trait' : /spin/.test(text) ? 'Spin' : /defend|holds off|keeps .* behind/.test(text) ? 'Defending' : this.sentence(this.raceEventLabel(event).split(' / ')[0].toLowerCase());
      const tone = kind === 'event-red-flag' || kind === 'event-incident' ? 'bad' : kind === 'event-safety-car' || kind === 'event-yellow-flag' ? 'warn' : mine(text) ? 'own' : '';
      const named = /\blap (\d+)/i.exec(event);
      const lap = named ? Number(named[1]) : i + 1;
      // One item per kind of moment per lap, so a Safety Car does not fill the whole wire.
      if (tone !== 'own' && list.some(item => item.lap === lap && item.label === label)) return;
      list.push({ lap, label, text: event.replace(/^TRAIT: /, ''), tone });
    }));
    // A trait is named once a race, so the other moments of that lap do not push it off the wire.
    list.sort((a, b) => a.lap - b.lap || Number(a.label === 'Driver trait') - Number(b.label === 'Driver trait'));
    // One row of four together with the fights.
    return stable(this, 'pw-wire', list.slice(this.fightCards().length - 4).reverse());
  }

  /** Live race: every car that is out so far, with the lap and what stopped it. */
  liveOutList(this: AppComponent): { name: string; lap: number; cause: string; text: string }[] {
    const out = (this.liveRaceLap ? this.liveRaceLapSnapshot?.entries ?? [] : []).filter(entry => entry.status === 'DNF').map(({ name }) => {
      const why = this.liveRetirement(name);
      if (!why) return { name, lap: this.liveRaceLap, cause: 'Retired', text: `${name} is out of the race.` };
      const text = why.cause === 'Crash' ? `${name} crashes after a mistake and is out.` : `${name} is out: ${why.cause.toLowerCase()}.${why.cause === 'Broken suspension' ? ` ${why.explanation}` : ''}`;
      return { name, lap: why.lap, cause: why.cause, text };
    });
    return stable(this, 'pw-out', out.sort((a, b) => a.lap - b.lap));
  }

  /** Live race: opens the pit options for one driver as a pop-up and holds the race while it is open. */
  pwOpenPit(this: AppComponent, driverName: string): void {
    this.selectedStrategyDriver = driverName; this.pitTyre = '';
    if (this.autoRaceHandle) { this.stopAutoRace(); this.pwPitPaused = true; }
    if (!this.strategyPlannerOpen) this.toggleStrategyPlanner(); else this.save();
  }

  /** The pit pop-up: the car, where a stop puts him, the tyres and what the engineer would do. */
  pitPopupView(this: AppComponent): PitPopup | null {
    const race = this.pendingRace, entry = this.selectedStrategyEntry, lap = this.liveRaceLap;
    const rows = this.liveGaps(), index = rows.findIndex(row => row.entry === entry), car = this.liveCars().find(item => item.name === entry?.name);
    const pit = this.strategyPlannerOptions.find(option => option.key === 'weather-pit') ?? this.strategyPlannerOptions.find(option => option.key === 'pit');
    if (!race || !entry || !car || !pit || index < 0) return null;
    const flag = this.neutralisationOnLap(race, lap), weather = this.pitWeather(race, lap), wait = this.waitForWeather(race, entry, lap), left = this.strategyLapsRemaining;
    const cost = this.pitStopSeconds(entry, flag), winBack = cost - pit.netSeconds, repair = carDamage.repairSeconds(entry.damage);
    const names = weather || isRainTyre(entry.tyre) ? ['Soft', 'Medium', 'Hard', 'Intermediate', 'Wet'] : ['Soft', 'Medium', 'Hard'], used = this.usedDryTyre(race, entry, lap), engineer = this.engineerTyre(race, entry, lap);
    const tyre = names.includes(this.pitTyre) && this.pitTyre !== used ? this.pitTyre : engineer;
    const note = (name: string) => {
      if (name === used) return 'Used already';
      if (weather && (this.rainOnLap(race, lap) || isRainTyre(name))) return weather.notes[name];
      if (isRainTyre(name)) return 'Only for rain';
      const lasts = punctureRisk(tyreCondition(name, left, this.raceTyreWear(race, entry))) === 0;
      return `${name === 'Soft' ? 'Quickest' : name === 'Medium' ? 'Quick' : 'Slowest'}, ${lasts ? 'can reach the flag' : 'needs another stop'}`;
    };
    const gap = rows[index].gap, after = gap + cost, running = rows.filter((row, i) => i !== index && row.gap < 999);
    const front = running.filter(row => row.gap < after).pop(), back = running.find(row => row.gap >= after);
    const near = [front && { d: after - front.gap, text: `behind ${surname(front.entry.name)}` }, back && { d: back.gap - after, text: `ahead of ${surname(back.entry.name)}` }].filter(item => !!item).sort((a, b) => a.d - b.d)[0];
    const line = this.liveGapLine(), next = rows[index + 1], key = this.recommendedStrategyKey;
    return stable(this, 'pit-popup', {
      kicker: `Pit wall · ${race.name.replace(/ (Grand Prix|GP)$/, '')} · Lap ${lap} of ${race.totalLaps}`, title: `Box ${surname(entry.name)}?`,
      drivers: this.strategyPlannerDrivers.map(driver => ({ name: driver.name, short: surname(driver.name), position: driver.position })),
      car, left, behind: next && next.gap < 999 && gap < 999 ? `${(next.gap - gap).toFixed(1)} s to ${surname(next.entry.name)}` : 'Nobody close',
      field: gap >= 999 ? null : { dots: line.cars.map(({ x, color, own }) => ({ x, color, own })), now: gap / line.max * 100, after: Math.min(100, after / line.max * 100) },
      after: { position: rows.filter((row, i) => i !== index && (row.gap >= 999 ? i < index : row.gap < after)).length + 1, text: near ? `${near.d.toFixed(1)} s ${near.text}${near.d < 4.5 && !flag ? ', in traffic' : ', no traffic'}` : '' },
      weather: weather && { title: weather.title, text: weather.text, sure: weather.sure, dry: weather.dry }, wait,
      pick: wait && key !== 'weather-pit' && isRainTyre(entry.tyre) ? 'wait' : key === 'stay' ? 'stay' : key === 'overcut' ? 'push' : 'stop',
      cost, costText: `Costs ${cost.toFixed(1)} s now${repair > 0 ? `, with ${repair.toFixed(1)} s to repair the car` : flag ? `, less than usual under the ${flag === 'SAFETY CAR' ? 'Safety Car' : 'Virtual Safety Car'}` : ''}. ${pit.key === 'weather-pit' ? `If the weather stays like this, the right tyres win back about ${Math.round(winBack)} s.` : winBack >= 1 ? `Fresh tyres win back about ${Math.round(winBack)} s in ${left} lap${left === 1 ? '' : 's'}.` : 'These tyres are still fresh, so new ones win back very little.'}`,
      tyre, tyres: names.map(name => ({ name, letter: this.tyreLetter(name), ring: TYRE_RING[name], note: note(name), used: name === used, chosen: name === tyre })),
      stay: `He keeps P${entry.position} for now. ${car.grip ? `${car.grip.replace('Loses', 'He loses')}.` : entry.tyreAge >= 8 ? 'The old tyres get slower every lap.' : 'The tyres still have life in them.'}`,
      push: `He goes flat out on these tyres and stops later. ${entry.tyreAge >= 9 ? 'Risky: they are already well worn.' : 'Best with clear air in front of him.'}`,
    } as PitPopup);
  }
  /** Pit pop-up: he comes in this lap for the tyres that are chosen. */
  boxFromPopup(this: AppComponent): void {
    const pit = this.pitPopupView(), option = this.strategyPlannerOptions.find(item => item.key === 'pit');
    if (pit && option) this.applyStrategyPlan(option, pit.tyre);
  }
  /** Pit pop-up: he stays out, at his own pace or flat out. */
  stayOutFromPopup(this: AppComponent, key: 'stay' | 'overcut'): void {
    const option = this.strategyPlannerOptions.find(item => item.key === key);
    if (this.selectedStrategyEntry) this.dropPlannedCall(this.selectedStrategyEntry);
    if (option) this.applyStrategyPlan(option);
  }

  /** Live race: the closest fight one of your cars is in, from the battle card of the concept. */
  liveBattle(this: AppComponent): { title: string; detail: string; mode: 'attack' | 'defend'; driver: string } | null {
    const rows = this.liveGaps();
    let best: { title: string; detail: string; mode: 'attack' | 'defend'; gap: number; driver: string } | null = null;
    rows.forEach((row, i) => {
      if (!row.entry.fantasy || row.gap >= 999) return;
      const ahead = rows[i - 1], behind = rows[i + 1];
      if (ahead && !ahead.entry.fantasy && row.gap - ahead.gap < 1.5 && (!best || row.gap - ahead.gap < best.gap)) {
        const d = row.gap - ahead.gap;
        best = { gap: d, mode: 'attack', driver: row.entry.name, title: `${surname(row.entry.name)} is ${d.toFixed(1)} s behind ${surname(ahead.entry.name)}`, detail: `${d < 1 ? 'Close enough for DRS.' : 'Closing in.'} Attack mode makes a pass more likely, but costs tyre life.` };
      }
      if (behind && !behind.entry.fantasy && behind.gap < 999 && behind.gap - row.gap < 1.0 && (!best || behind.gap - row.gap < best.gap)) {
        const d = behind.gap - row.gap;
        best = { gap: d, mode: 'defend', driver: row.entry.name, title: `${surname(behind.entry.name)} is ${d.toFixed(1)} s behind ${surname(row.entry.name)}`, detail: 'Defend mode protects the place first, at the cost of some pace.' };
      }
    });
    const b = best as { title: string; detail: string; mode: 'attack' | 'defend'; gap: number; driver: string } | null;
    return stable(this, 'pw-battle', b ? { title: b.title, detail: b.detail, mode: b.mode, driver: b.driver } : null);
  }

  /** Live race: your cars with tyre health for the ring, fuel and the gap to the car ahead. */
  liveCars(this: AppComponent): PwLiveCar[] {
    const rows = this.liveGaps();
    return stable(this, 'pw-live-cars', rows.map((row, i) => ({ row, i })).filter(({ row }) => row.entry.fantasy).map(({ row, i }) => {
      const e = row.entry, ahead = rows[i - 1];
      return {
        name: e.name, position: e.position, tyre: e.tyre, letter: this.tyreLetter(e.tyre),
        health: Math.round(e.tyreConditionPercent ?? 100), ring: TYRE_RING[e.tyre] ?? '#d9dee7', age: e.tyreAge,
        fuel: e.fuelPercent != null ? Math.round(e.fuelPercent) : null, pits: e.pitStops,
        ahead: ahead ? (row.gap >= 999 ? 'lapped' : `${(row.gap - ahead.gap).toFixed(1)} s to ${surname(ahead.entry.name)}`) : 'Leading',
        grip: this.tyreGripText(e), stop: this.plannedStopText(e),
      } as PwLiveCar;
    }));
  }

  /** Live race: every car for the moving track map, with its full gap so lapped cars sit in the right place. */
  liveMapCars(this: AppComponent): TrackMapCar[] {
    const entries = [...(this.liveRaceLapSnapshot?.entries ?? [])].filter(e => !/dnf|retired|out/i.test(e.status || '')).sort((a, b) => a.position - b.position);
    const lead = entries[0];
    const rows = this.liveGaps();
    return stable(this, 'pw-map-cars', entries.map((entry, i) => {
      const raw = this.liveRaceLap >= 1 && lead && entry.elapsedSeconds != null && lead.elapsedSeconds != null ? entry.elapsedSeconds - lead.elapsedSeconds : rows[i]?.gap ?? 0;
      return { name: entry.name, label: `P${entry.position} ${surname(entry.name)}`, color: entry.fantasy ? '#f53b45' : this.teamColor(entry.team), own: entry.fantasy, leader: entry.position === 1, gap: Math.max(0, raw >= 999 ? 0 : raw) };
    }));
  }

  /** Live race: the leader's lap time, for turning gaps into distance on the map. */
  liveMapLapSeconds(this: AppComponent): number {
    const lead = this.liveRaceLapSnapshot?.entries?.[0];
    return Math.round(lead?.lapSeconds ?? lead?.baseLapSeconds ?? this.circuitLapSeconds(this.nextRace.name));
  }

  /** Live race: a flag to paint on the map: a yellow zone round the car it is for, or the whole lap under a Safety Car or red flag. */
  liveTrackFlag(this: AppComponent): { kind: 'yellow' | 'sc' | 'red'; car: string } | null {
    const events = this.liveRaceLapSnapshot?.events ?? [];
    // Snapshots repeat recent events; a red or yellow flag only waves on the lap it is new.
    const before = new Set(this.pendingRace?.liveSnapshots?.[this.liveRaceLap - 2]?.events ?? []);
    if (events.some(e => e.startsWith('RED FLAG: ') && !before.has(e))) return stable(this, 'pw-flag', { kind: 'red' as const, car: '' });
    // Snapshots repeat recent events, so the Safety Car shows only from its deployment lap until the track is clear.
    const log = [...events, ...(this.pendingRace?.raceEvents ?? [])];
    const deployedLap = Math.min(...log.map(e => Number(e.match(/(?:SAFETY CAR|VIRTUAL SAFETY CAR) deployed on lap (\d+)/i)?.[1] ?? 0)).filter(n => n > 0), Number.POSITIVE_INFINITY);
    const clearLaps = log.map(e => Number(e.match(/Track clear on lap (\d+)/i)?.[1] ?? 0)).filter(n => n >= deployedLap);
    const clearLap = clearLaps.length ? Math.min(...clearLaps) : Number.POSITIVE_INFINITY;
    if (this.liveRaceLap >= deployedLap && this.liveRaceLap < clearLap) return stable(this, 'pw-flag', { kind: 'sc' as const, car: '' });
    const yellow = events.find(e => this.raceEventClass(e) === 'event-yellow-flag' && !before.has(e));
    if (!yellow) return null;
    const car = (this.liveRaceLapSnapshot?.entries ?? []).find(entry => yellow.includes(entry.name))?.name ?? '';
    return stable(this, 'pw-flag', { kind: 'yellow' as const, car });
  }

  /** Live race: the leader is on his last lap, or already home. */
  onLastLap(this: AppComponent): boolean { return this.liveRaceLap > 0 && this.liveRaceLap >= (this.pendingRace?.totalLaps ?? Infinity); }

  /** Live race: how long one lap takes on screen, so the map keeps pace with playback. */
  liveMapLapMs(this: AppComponent): number { return this.autoRaceHandleActive || this.onLastLap() ? Math.round(RACE_LAP_MS / this.racePlaybackSpeed) : 900; }


  /** Race header, right side: the timing screen during the race. */
  raceTiming(this: AppComponent): PwTiming[] {
    const entries = [...(this.liveRaceLapSnapshot?.entries ?? [])].sort((a, b) => a.position - b.position);
    const shown = entries.filter(entry => entry.position <= this.pwTimingRows || entry.fantasy).slice(0, this.pwTimingRows + 2);
    return stable(this, 'pw-timing', shown.map(entry => ({ position: entry.position, name: surname(entry.name), color: entry.fantasy ? '#ff3b47' : this.teamColor(entry.team), gap: entry.position === 1 ? 'Leader' : (entry.gap || '').replace(/^\+?([\d.]+)\s*s$/, (_m, n) => '+' + Number(n).toFixed(1)), tyre: (entry.tyre || '').slice(0, 1).toUpperCase(), own: entry.fantasy, health: Math.round(entry.tyreConditionPercent ?? 100), ring: TYRE_RING[entry.tyre] ?? '#d9dee7' })));
  }

  /** Market page: the best four drivers you could talk to. */
  pwMarketTop(this: AppComponent): AppComponent['careerDriverMarket'] {
    return stable(this, 'pw-market-top', [...this.careerDriverMarket].filter(d => d.currentTeam !== 'Retired').sort((a, b) => b.rating - a.rating).slice(0, 4));
  }

  /** Contracts page: every person you pay. */
  contractRows(this: AppComponent): { drivers: PwContractRow[]; staff: PwContractRow[] } {
    const drivers = this.fantasyDriverAssets.filter(d => !this.driverReleased(d)).map(d => {
      const name = this.driverName(d), c = this.contractState(d);
      const ends = c.contractEndYear || this.seasonYear;
      const soon = c.racesRemaining <= this.seasonRaceCount;
      const role = c.role === 'number-one' ? 'Lead driver' : c.role === 'number-two' ? 'Second driver' : 'Driver';
      return { name, role, ends: `ends ${ends}`, salary: this.shortMoney(c.annualSalary), status: this.departureAccepted(d) ? 'Leaving' : soon ? 'Expiring' : 'Secure', tone: (this.departureAccepted(d) ? 'accent' : soon ? 'warn' : 'good') as PwTone };
    });
    const staff = this.staffRoleCards.filter(role => this.staffRoster[role.key]).map(role => {
      const person = this.staffRoster[role.key]!;
      const soon = person.racesRemaining > 0 && person.racesRemaining <= this.seasonRaceCount;
      const approached = this.staffCareerMoves.some(move => move.staffName === person.name);
      return { staffId: person.id, name: person.name, role: role.title, ends: person.racesRemaining > 0 ? `${person.racesRemaining} races left` : 'rolling contract', salary: this.shortMoney(person.annualSalary), status: approached ? 'Approached' : soon ? 'Expiring' : 'Secure', tone: (approached ? 'accent' : soon ? 'warn' : 'good') as PwTone };
    });
    return stable(this, 'pw-contract-rows', { drivers, staff });
  }

  pwWageTotal(this: AppComponent): number {
    const drivers = this.fantasyDriverAssets.filter(d => !this.driverReleased(d)).reduce((sum, d) => sum + this.contractState(d).annualSalary, 0);
    return drivers + this.staffAnnualPayroll;
  }

  /** Contracts page: what the wage bill is made of. */
  wageBill(this: AppComponent): PwWage[] {
    const drivers = this.fantasyDriverAssets.filter(d => !this.driverReleased(d)).reduce((sum, d) => sum + this.contractState(d).annualSalary, 0);
    const staff = this.staffAnnualPayroll;
    const total = Math.max(1, drivers + staff);
    return stable(this, 'pw-wages', [
      { label: 'Drivers', value: drivers, color: '#ff3b47', width: Math.round(drivers / total * 100) },
      { label: 'Key staff', value: staff, color: '#f2b340', width: Math.round(staff / total * 100) },
    ]);
  }

  /** Staff page: how well people work together, as bars. Your drivers first, then the pairs that need you most. */
  staffBonds(this: AppComponent): { label: string; value: number; tone: PwTone; words: string; story: string }[] {
    const bond = (label: string, value: number, tone: PwTone, story: string) => ({ label, value: Math.round(value), tone, story, words: tone === 'good' ? 'Work well together' : tone === 'accent' ? 'Friction' : 'Getting along' });
    const drivers = this.fantasyDriverAssets.flatMap(driver => {
      const link = this.driverStaffRelationship(this.driverName(driver), 'raceEngineer');
      return link ? [bond(`${surname(this.driverName(driver))} and ${surname(link.staffName)}`, link.trust, toneOf(link.trust, 70, 50), link.latestStory)] : [];
    });
    const pairs = this.staffPairChemistrySummary().sort((a, b) => a.cooperation - b.cooperation).slice(0, 4)
      .map(pair => bond(`${surname(this.staffNameById(pair.staffAId))} and ${surname(this.staffNameById(pair.staffBId))}`, pair.cooperation, toneOf(pair.cooperation, 70, 45), pair.latestStory));
    const list = [...drivers, ...pairs];
    return stable(this, 'pw-staff-bonds', list);
  }

  /** Inbox header: open decisions with the time left to answer, most urgent first. */
  inboxDesk(this: AppComponent): PwDeskItem[] {
    const open = this.inboxMail.filter(mail => !!mail.action && !mail.action.resolved);
    const rank = (mail: CareerMail) => mail.respondByRound ?? 999;
    return stable(this, 'pw-inbox-desk', open.sort((a, b) => rank(a) - rank(b)).slice(0, 3).map(mail => ({
      id: mail.id, subject: mail.subject, sender: mail.sender, initials: this.mailInitials(mail), tone: this.mailTone(mail),
      when: this.mailWhen(mail), urgent: (mail.respondByRound ?? 999) <= this.nextRound,
    })));
  }

  /** How long a decision stays open, in a few words. */
  mailWhen(this: AppComponent, mail: CareerMail): string {
    if (!mail.respondByRound) return 'Open';
    const races = mail.respondByRound - this.nextRound + 1;
    return races <= 1 ? 'This race' : `${races} races`;
  }

  /** Two letters for the round badge in front of a message. */
  mailInitials(this: AppComponent, mail: CareerMail): string {
    const words = (mail.sender || 'Team').replace(/[^A-Za-z ]/g, ' ').split(/\s+/).filter(word => word.length > 1 && !/^(of|the|and|to)$/i.test(word));
    return ((words[0]?.[0] ?? 'T') + (words[1]?.[0] ?? words[0]?.[1] ?? '')).toUpperCase();
  }

  /** Colour of a message badge, by what kind of message it is. */
  mailTone(this: AppComponent, mail: CareerMail): string {
    if (mail.action && !mail.action.resolved) return 'accent';
    const tones: Record<string, string> = { board: 'warn', medical: 'good', race: 'blue', drivers: 'good', paddock: 'purple', commercial: 'warn', technical: 'blue', staff: 'soft' };
    return tones[mail.category] ?? 'soft';
  }

  /** Small labels on a message row and at the top of an open message. */
  mailTags(this: AppComponent, mail: CareerMail): PwChip[] {
    const tags: PwChip[] = [];
    if (mail.action && !mail.action.resolved) tags.push({ label: '', value: `Answer: ${this.mailWhen(mail).toLowerCase()}`, tone: 'accent' });
    else if (mail.category === 'medical') tags.push({ label: '', value: 'Medical', tone: 'good' });
    else if (mail.category === 'race' && mail.reportText) tags.push({ label: '', value: 'Race report', tone: 'blue' as PwTone });
    else if (mail.category === 'paddock') tags.push({ label: '', value: 'Paddock', tone: 'purple' as PwTone });
    return tags;
  }

  /** After the race: the header of the results screen. */
  raceResultsHero(this: AppComponent): { kicker: string; title: string; sub: string; green: boolean; chips: PwChip[]; podium: PwPodiumStep[] } | null {
    const race = this.lastRaceSummary;
    if (!race) return null;
    const pts = race.fantasyPoints;
    const own = [...(race.fantasyResults ?? [])].sort((a, b) => (a.position || 99) - (b.position || 99));
    const met = this.seasonObjectiveMet(race);
    const standing = this.finalFantasyStanding;
    const top = this.raceSummaryTopThree;
    const step = (result: typeof top[number] | undefined, position: number): PwPodiumStep | null => result ? ({ position, name: result.name, team: result.team, color: this.teamColor(result.team), own: result.fantasy, note: result.fantasy ? 'Your driver' : result.team }) : null;
    const podium = [step(top[1], 2), step(top[0], 1), step(top[2], 3)].filter((item): item is PwPodiumStep => !!item);
    return stable(this, 'pw-results-hero', {
      kicker: `Chequered flag · Round ${race.round} · ${this.lowerLeague ? race.name.replace('Grand Prix', 'feature race') : race.name}`,
      title: `${pts} point${pts === 1 ? '' : 's'}`,
      sub: [...own.map(r => `${surname(r.name)} ${r.position > 0 && !/retired|dnf|disqualified/i.test(r.status ?? '') ? 'P' + r.position : 'out'}`), ...(this.lowerLeague ? [] : [met ? 'goal met' : 'goal missed'])].join(' · '),
      green: pts > 0,
      chips: [
        { label: 'Season', value: `${this.fantasyTotal} pts` },
        ...(standing ? [{ label: 'Championship', value: `P${standing.position}` }] : []),
        { label: 'Weather', value: race.weather || 'Dry' },
        ...(race.sprint ? [{ label: 'From the sprint', value: `${(race.fantasyResults ?? []).reduce((sum, row) => sum + (row.sprintPoints ?? 0), 0)} pts` }] : []),
        ...(race.overtakes ? [{ label: 'Overtakes', value: String(race.overtakes) }] : []),
      ],
      podium,
    });
  }

  /** After the race: the top ten, plus your cars if they finished lower. */
  raceClassification(this: AppComponent): PwClassRow[] {
    const race = this.lastRaceSummary;
    if (!race) return [];
    const all = [...(race.results ?? []), ...(race.fantasyResults ?? [])];
    const out = (r: typeof all[number]) => r.position <= 0 || /retired|dnf|disqualified/i.test(r.status ?? '');
    const sorted = all.sort((a, b) => (out(a) ? 999 : a.position) - (out(b) ? 999 : b.position));
    const rows = sorted.filter((r, i) => i < 10 || r.fantasy);
    return stable(this, 'pw-results-class', rows.map(r => ({ position: r.position, name: r.name, team: r.team, color: this.teamColor(r.team), gap: out(r) ? (r.status || 'Out') : r.position === 1 ? 'Winner' : r.gap, points: r.points - (r.sprintPoints ?? 0), own: r.fantasy, out: out(r) })));
  }
}
