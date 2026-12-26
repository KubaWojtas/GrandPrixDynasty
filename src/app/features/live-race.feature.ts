import { startingGridSnapshot } from '../domain/starting-grid';
import * as circuitProfiles from '../domain/circuit-profiles';
import * as carDamage from '../domain/car-damage';
import * as mindset from '../domain/driver-mindset';
import * as lapPace from '../domain/lap-pace';
import * as livePitPlan from '../domain/live-pit-plan';
import * as pitWall from '../domain/pit-wall';
import * as tyreLife from '../domain/tyre-life';
import * as raceEnvironment from '../domain/race-environment';
import * as raceRisk from '../domain/race-risk';
import type {
  RaceLapSnapshot,
  TeamRadioMessage,
  StrategyPlanOption,
  Race,
} from '../app.models';
import type { AppComponent } from '../app.component';
import { stable } from './dock.feature';
import { retirementOf, type Retirement } from '../domain/retirement';

/** From this temperature on, engines wear faster. */
const HOT_DAY = 30;
/** Chance that a car that runs wide is damaged, and the chance per lap to pick up debris or hit a kerb too hard. */
const OFF_TRACK_DAMAGE = 0.12;
const DEBRIS_DAMAGE = 0.00015;

/**
 * Live race strategy planner, circuit map, pit wall, radio and lap-by-lap updates.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class LiveRaceFeature {
  toggleStrategyPlanner(this: AppComponent): void {
    this.strategyPlannerOpen = !this.strategyPlannerOpen;
    // Closing the pit pop-up carries the race on if opening it paused playback.
    if (!this.strategyPlannerOpen && this.pwPitPaused) { this.pwPitPaused = false; setTimeout(() => this.resumeAfterPitPopup(), 0); }
    if (this.strategyPlannerOpen && this.liveRaceActive) this.liveRaceView = 'pitwall';
    if (this.strategyPlannerOpen && !this.selectedStrategyDriver) this.selectedStrategyDriver = this.strategyPlannerDrivers[0]?.name ?? '';
    this.save();
  }
  resumeAfterPitPopup(this: AppComponent): void {
    if (!this.autoRaceHandle && this.liveRaceActive && !this.pendingRaceDecision && this.pendingRace && this.liveRaceLap < (this.pendingRace.totalLaps ?? 0)) this.autoRace();
  }
  projectRemainingRaceSeconds(this: AppComponent, key: StrategyPlanOption['key']): number {
    const car = this.selectedStrategyEntry;
    if (!car || !this.pendingRace) return 0;
    const laps = Math.max(0, this.strategyLapsRemaining);
    const snapshot = this.liveRaceLapSnapshot;
    const neutralised = !!this.neutralisationOnLap(this.pendingRace, this.liveRaceLap);
    const wet = this.rainOnLap(this.pendingRace, this.liveRaceLap);
    const pitLoss = neutralised ? 15 : 22;
    const baseLap = Math.max(70, car.baseLapSeconds ?? car.lapSeconds ?? 90);
    const currentAge = Math.max(0, car.tyreAge);
    const currentCondition = Math.max(0, Math.min(100, car.tyreConditionPercent ?? (100 - currentAge * 5)));
    // Deterministic lap-by-lap projection: the same snapshot and choice always yield the same result.
    // Nearby rivals can react with a simplified pit-window response, which affects traffic and position outlook.
    let total = 0;
    let age = currentAge;
    let condition = currentCondition;
    let stopped = false;
    for (let offset = 1; offset <= laps; offset++) {
      const shouldStop = !stopped && (key === 'pit' || key === 'undercut' || key === 'weather-pit' || (key === 'overcut' && offset >= 2));
      if (shouldStop) {
        total += pitLoss;
        stopped = true;
        age = 0;
        condition = 100;
      }
      const wearRate = wet ? 3.8 : 2.8;
      const adjustedWearRate = wearRate * (car.fantasy && this.careerStarted ? this.developmentPackageWearMultiplier : 1);
      const degradation = Math.max(0, 100 - condition) * 0.025 + age * 0.045;
      const compoundAdjustment = key === 'pit' || key === 'undercut' || key === 'weather-pit' ? (offset <= 2 ? -0.25 : 0) : 0;
      const rivalResponsePenalty = this.estimatedRivalPitResponse(offset, key, snapshot?.entries ?? [], currentAge);
      const trafficPenalty = this.estimatedTrafficPenalty(offset, key, snapshot?.entries ?? []) + rivalResponsePenalty;
      total += baseLap + degradation + compoundAdjustment + trafficPenalty;
      age += 1;
      condition = Math.max(0, condition - adjustedWearRate);
    }
    return total;
  }
  estimatedRivalPitResponse(this: AppComponent, offset: number, key: StrategyPlanOption['key'], entries: RaceLapSnapshot['entries'], currentTyreAge: number): number {
    const car = this.selectedStrategyEntry;
    if (!car || !entries.length) return 0;
    const nearby = entries.filter(entry => entry.name !== car.name && entry.status !== 'DNF' && Math.abs(entry.position - car.position) <= 2);
    if (!nearby.length) return 0;
    // Evolve a simple rival pit-window scenario lap by lap instead of applying one fixed response.
    // The simplified rival pit-response model remains a heuristic, not a literal simulated rival pit stop; this is not a guaranteed finishing-position forecast.
    // Rivals with old tyres and enough race distance remaining are modelled as stopping in their likely window.
    const olderTyreRival = nearby.some(entry => (entry.tyreAge ?? 0) + offset >= 8 && this.strategyLapsRemaining - offset >= 3);
    const undercut = key === 'pit' || key === 'undercut' || key === 'weather-pit';
    const rivalPitWindow = nearby.some(entry => (entry.tyreAge ?? 0) + offset >= 8 && (entry.pitStops ?? 0) < 2);
    if (undercut && rivalPitWindow && offset <= 2) {
      // A rival covering the stop costs time through the rejoin battle; later laps taper the effect.
      return offset === 1 ? 0.45 : 0.2;
    }
    if (key === 'overcut' && olderTyreRival && offset === 1) return -0.3;
    // A rival projected to stop this lap can briefly create clean air, but only if we stay out.
    if (key === 'stay' && rivalPitWindow && offset === 1) return -0.15;
    return 0;
  }

  estimatedTrafficPenalty(this: AppComponent, offset: number, key: StrategyPlanOption['key'], entries: RaceLapSnapshot['entries']): number {
    const car = this.selectedStrategyEntry;
    if (!car || !entries.length) return 0;
    const nearest = entries.filter(entry => entry.name !== car.name && entry.status !== 'DNF')
      .reduce((best, entry) => Math.min(best, Math.abs(entry.position - car.position)), Number.POSITIVE_INFINITY);
    if (!Number.isFinite(nearest) || nearest > 2) return 0;
    // A stop can drop us into traffic; an overcut can benefit from clean air for one lap.
    if ((key === 'pit' || key === 'undercut' || key === 'weather-pit') && offset <= 2) return 0.65;
    if (key === 'overcut' && offset === 1) return -0.25;
    return 0.15;
  }
  applyStrategyPlan(this: AppComponent, option: StrategyPlanOption): void {
    const car = this.selectedStrategyEntry;
    if (!car || !this.pendingRace || !this.liveRaceActive) return;
    if (option.key === 'stay') {
      const event = `STRATEGY: ${car.name} stays out after comparing pit options.`;
      const message: TeamRadioMessage = { id:`planner-${this.liveRaceLap}-${car.name}-stay`, lap:this.liveRaceLap, category:'strategy', driver:'RACE ENGINEER', message:`Copy. ${car.name} stays out. The estimated pit loss is avoided for now; we'll reassess tyre degradation next lap.` };
      this.teamRadioMessages = [message, ...this.teamRadioMessages].slice(0, 20);
      this.pendingRace.raceEvents = [...(this.pendingRace.raceEvents ?? []), event];
      for (const future of this.pendingRace.liveSnapshots ?? []) if (future.lap >= this.liveRaceLap && !future.events.includes(event)) future.events.push(event);
      this.toggleStrategyPlanner(); return;
    }
    const action: NonNullable<TeamRadioMessage['action']> = option.key === 'weather-pit' ? 'weather-pit' : option.key;
    const radio: TeamRadioMessage = { id:`planner-${this.liveRaceLap}-${car.name}-${action}`, lap:this.liveRaceLap, category:'strategy', driver:car.name, message:`Strategy planner selected: ${option.title}. Estimated net time effect ${option.netSeconds > 0 ? '+' : ''}${option.netSeconds.toFixed(1)} seconds.`, action };
    this.handleRadioAction(radio);
    // Close it the way the close button does, so a race paused by the pop-up plays on.
    if (this.strategyPlannerOpen) this.toggleStrategyPlanner();
  }
  gapSeconds(this: AppComponent, referenceGap: string, targetGap: string): number {
    const parse = (value: string): number => { const match = value.match(/([0-9]+(?:\.[0-9]+)?)/); return match ? Number(match[1]) : 0; };
    return Math.abs(parse(referenceGap) - parse(targetGap));
  }
  raceEventClass(this: AppComponent, event: string): string {
    const text = event.toLowerCase();
    if (/red flag/.test(text)) return 'event-red-flag';
    if (/safety car|virtual safety car|\bvsc\b/.test(text)) return 'event-safety-car';
    if (/yellow flag|yellow flags|caution/.test(text)) return 'event-yellow-flag';
    if (/rain|wet conditions|intermediate|weather|slick tyres/.test(text)) return 'event-weather';
    if (/retires|retirement|mechanical failure|driver incident|dnf/.test(text)) return 'event-incident';
    if (/completes an aggressive overtake|completes an overtake|overtake/.test(text)) return 'event-overtake';
    if (/strategy:|undercut|overcut|engineer recommends|engineer suggests|pit window/.test(text)) return 'event-strategy';
    if (/^damage:|contact:|collision/.test(text)) return 'event-incident';
    if (/teammates running close|team decision/.test(text)) return 'event-fantasy';
    if (/pits on lap|pit stop|pit lane|boxes this lap/.test(text)) return 'event-pit-stop';
    if (this.fantasyDriverAssets.some(asset => {
      const name = (asset.displayName || asset.name || '').toLowerCase();
      return name.length > 2 && text.includes(name);
    })) return 'event-fantasy';
    if (/overtakes|overtake|passes|passing/.test(text)) return 'event-overtake';
    if (/track clear|racing resumes|green flag|chequered flag|checkered flag/.test(text)) return 'event-session';
    return 'event-general';
  }
  raceEventLabel(this: AppComponent, event: string): string {
    const kind = this.raceEventClass(event);
    const labels: Record<string,string> = {
      'event-red-flag':'RED FLAG','event-safety-car':'SAFETY CAR / VSC','event-yellow-flag':'YELLOW FLAG',
      'event-weather':'WEATHER UPDATE','event-incident':'INCIDENT / RETIREMENT','event-pit-stop':'PIT STOP',
      'event-fantasy':'YOUR TEAM','event-overtake':'OVERTAKE','event-session':'SESSION UPDATE','event-general':'RACE COMMENTARY'
    };
    return labels[kind] ?? 'RACE COMMENTARY';
  }
  tyreClass(this: AppComponent, tyre: string): string { return tyre.toLowerCase().replace(/[^a-z]/g, ''); }
  tyreLetter(this: AppComponent, tyre: string): string { return ({Soft:'S',Medium:'M',Hard:'H',Intermediate:'I',Wet:'W'} as Record<string,string>)[tyre] ?? tyre.slice(0,1); }
  nextRaceLap(this: AppComponent): void {
    if (!this.pendingRace || !this.liveRaceActive || this.pendingRaceDecision) return;
    const race = this.pendingRace;
    const nextLap = this.liveRaceLap + 1;
    if (nextLap > (race.totalLaps ?? 0)) return;
    // A lap is a transaction. If a saved state or duplicate UI action
    // attempts to process it twice, do not apply wear, incidents or radio twice.
    race.processedLaps = Array.isArray(race.processedLaps) ? race.processedLaps : [];
    if (race.processedLaps.includes(nextLap)) {
      this.liveRaceLap = nextLap;
      this.save();
      return;
    }
    const previousEvents = new Set(race.liveSnapshots?.[Math.max(0, this.liveRaceLap - 1)]?.events ?? []);
    this.liveRaceLap = nextLap;
    const plannedSnapshot = race.liveSnapshots?.[this.liveRaceLap - 1];
    const previousSnapshot = this.liveRaceLap > 1 ? this.pendingRace.liveSnapshots?.[this.liveRaceLap - 2] : undefined;
    if (plannedSnapshot && previousSnapshot) this.recalculateLiveLap(previousSnapshot, plannedSnapshot);
    const snapshot = this.liveRaceLapSnapshot;
    if (snapshot) {
      this.applyLivePaceMode(snapshot);
      this.generateTeamRadio(snapshot);
      const newEvents = snapshot.events.filter(event => !previousEvents.has(event));
      const scEvent = newEvents.find(event => /SAFETY CAR|VIRTUAL SAFETY CAR|\bVSC\b/i.test(event));
      const rainEvent = newEvents.find(event => /rain starts on lap|rain arrives on lap/i.test(event));
      // One question per damaged car, also when both of your cars are hit on the same lap.
      const damagedCar = snapshot.entries.find(entry => entry.fantasy && entry.status !== 'DNF' && entry.damage?.some(item => item.part === 'front-wing' && !item.reported));
      const teamEvent = newEvents.find(event => /TEAMMATES RUNNING CLOSE:/i.test(event));
      const strategyOpportunity = !this.strategyPromptMade ? this.findUndercutOpportunity(snapshot) : null;
      if (scEvent && /VIRTUAL SAFETY CAR|\bVSC\b/i.test(scEvent)) this.openRaceDecision('vsc', scEvent);
      else if (scEvent) this.openRaceDecision('safety-car', scEvent);
      else if (rainEvent) this.openRaceDecision('rain', rainEvent);
      else if (damagedCar) {
        damagedCar.damage = damagedCar.damage!.map(item => ({ ...item, reported: true }));
        this.openRaceDecision('damage', `DAMAGE: ${damagedCar.name} has ${carDamage.describeDamage(damagedCar.damage.find(item => item.part === 'front-wing')!)}.`);
      }
      else if (teamEvent) this.openRaceDecision('team-orders', teamEvent);
      else if (strategyOpportunity) { this.strategyPromptMade = true; if (!snapshot.events.includes(strategyOpportunity)) snapshot.events.push(strategyOpportunity); this.pendingRace.raceEvents = [...(this.pendingRace.raceEvents ?? []), strategyOpportunity]; this.openRaceDecision('strategy', strategyOpportunity); }
    }
    race.processedLaps = [...new Set([...(race.processedLaps ?? []), this.liveRaceLap])].sort((a,b) => a-b);
    if (this.liveRaceLap >= (race.totalLaps ?? 0)) this.stopAutoRace();
    this.save();
  }
  findUndercutOpportunity(this: AppComponent, snapshot: RaceLapSnapshot): string | null {
    const lapsRemaining = (this.pendingRace?.totalLaps ?? 0) - snapshot.lap;
    const race = this.pendingRace;
    if (!race) return null;
    // Avoid a routine strategy interruption in wet conditions or during neutralisation;
    // those situations have their own dedicated decision prompts.
    if (lapsRemaining < 4 || this.rainOnLap(race, snapshot.lap) || this.neutralisationOnLap(race, snapshot.lap)) return null;
    const entries = snapshot.entries.filter(entry => entry.fantasy && entry.status !== 'DNF').sort((a,b) => a.position-b.position);
    for (const car of entries) {
      if (car.tyreAge < 5 || car.position <= 1 || car.elapsedSeconds == null || car.damage?.length) continue;
      // Only worth asking when the stop is due soon anyway.
      if (livePitPlan.nextPlannedStop(race.liveSnapshots ?? [], car, snapshot.lap + 1, car.pitStops, car.tyre).lap > snapshot.lap + 6) continue;
      const ahead = snapshot.entries.find(entry => entry.status !== 'DNF' && entry.position === car.position - 1);
      if (!ahead || ahead.elapsedSeconds == null) continue;
      const gap = car.elapsedSeconds - ahead.elapsedSeconds;
      if (gap < 0 || gap > 2.5) continue;
      // An undercut is most plausible when the rival's tyres are no fresher than ours.
      // A very fresh rival is likely to be protected by its own recent stop, so avoid a false alarm.
      if (ahead.tyreAge < car.tyreAge - 3) continue;
      const pitWindow = car.tyreAge >= 8 ? 'degradation is likely increasing' : 'the tyre stint is entering its pit window';
      const rivalState = ahead.tyreAge <= 2 ? 'the car ahead is on fresh tyres' : `the car ahead has ${ahead.tyreAge}-lap-old tyres`;
      return `UNDERCUT WINDOW: ${car.name} is ${gap.toFixed(3)}s behind ${ahead.name} on ${car.tyreAge}-lap-old tyres; ${rivalState}. There are ${lapsRemaining} laps remaining and ${pitWindow}. Compare the pit loss with the potential fresh-tyre gain before committing.`;
    }
    return null;
  }
  resolveEngineerStrategy(this: AppComponent, key: 'undercut' | 'stay' | 'overcut'): void {
    const decision = this.pendingRaceDecision;
    if (!decision || decision.kind !== 'strategy') return;
    const driverName = decision.driverName ?? decision.event.match(/UNDERCUT WINDOW: (.*?) is /i)?.[1];
    if (driverName) this.selectedStrategyDriver = driverName;
    const option = this.strategyPlannerOptions.find(candidate => candidate.key === key);
    if (key === 'stay') {
      const car = this.selectedStrategyEntry;
      if (car && this.pendingRace) {
        const event = `STRATEGY: ${car.name} stays out after engineer review of an undercut window.`;
        this.pendingRace.raceEvents = [...(this.pendingRace.raceEvents ?? []), event];
        this.teamRadioMessages = [{id:`engineer-${decision.lap}-${car.name}-stay`,lap:decision.lap,category:'strategy' as const,driver:'RACE ENGINEER',message:`Copy. ${car.name} stays out. We'll monitor the gap and tyre life for another lap.`}, ...this.teamRadioMessages].slice(0,20);
      }
      this.handledRaceDecisionKeys = [...this.handledRaceDecisionKeys, `strategy:${decision.lap}`];
      this.pendingRaceDecision = null;
      this.save();
      this.resumeRacePlayback();
      return;
    }
    if (option) this.applyStrategyPlan(option);
    this.handledRaceDecisionKeys = [...this.handledRaceDecisionKeys, `strategy:${decision.lap}`];
    this.pendingRaceDecision = null;
    this.save();
    this.resumeRacePlayback();
  }
  /** The pace one of your drivers runs: their own choice, or the team-wide mode. */
  paceModeFor(this: AppComponent, name: string): 'push' | 'balanced' | 'conserve' { return this.racePaceByDriver[name] ?? this.racePaceMode; }
  /** How one of your drivers fights: their own choice, or the team-wide mode. */
  battleModeFor(this: AppComponent, name: string): 'attack' | 'balanced' | 'defend' { return this.raceBattleByDriver[name] ?? this.raceBattleMode; }
  setDriverPace(this: AppComponent, name: string, mode: 'push' | 'balanced' | 'conserve'): void { this.racePaceByDriver = { ...this.racePaceByDriver, [name]: mode }; this.save(); }
  setDriverBattle(this: AppComponent, name: string, mode: 'attack' | 'balanced' | 'defend'): void { this.raceBattleByDriver = { ...this.raceBattleByDriver, [name]: mode }; this.save(); }
  /** Keeps only known mode values from a saved per-driver map. */
  cleanModeMap(this: AppComponent, value: unknown, allowed: string[]): Record<string, string> {
    if (!value || typeof value !== 'object') return {};
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).filter(([, v]) => typeof v === 'string' && allowed.includes(v))) as Record<string, string>;
  }
  setRadioPace(this: AppComponent, mode: 'push' | 'balanced' | 'conserve'): void {
    this.racePaceMode = mode;
    this.racePaceByDriver = {};
    const lap = Math.max(1, this.liveRaceLap);
    const message: TeamRadioMessage = { id: `manual-${lap}-${mode}-${this.teamRadioMessages.length}`, lap, category: 'strategy', driver: 'RACE ENGINEER', message: mode === 'push' ? 'Understood. Both cars will push for the next lap; watch tyre temperatures and incident risk.' : mode === 'conserve' ? 'Copy. Manage the tyres and protect them through the next stint.' : 'Copy. Back to balanced pace; keep the tyres in the working window.', action: undefined };
    this.teamRadioMessages = [message, ...this.teamRadioMessages].slice(0, 20);
    this.save();
  }
  handleRadioAction(this: AppComponent, radio: TeamRadioMessage): void {
    if (!radio.action) return;
    if (radio.action === 'push' || radio.action === 'balanced' || radio.action === 'conserve') {
      this.setRadioPace(radio.action);
      return;
    }
    if (!this.pendingRace || !this.liveRaceActive) return;
    const snapshot = this.liveRaceLapSnapshot;
    if (!snapshot) return;
    const runningFantasy = snapshot.entries.filter(e => e.fantasy && e.status !== 'DNF').sort((a,b) => a.position-b.position);
    const target = runningFantasy.find(e => e.name === radio.driver) ?? runningFantasy[0];
    if (!target) return;
    const action = radio.action;
    const lap = this.liveRaceLap;
    const isPit = ['pit','undercut','weather-pit','sc-pit'].includes(action);
    // The stop suits the conditions of this lap: rain tyres in the wet, the best dry compound otherwise.
    const compound = isPit ? this.boxOwnCar(target, lap, action === 'weather-pit' ? (/heavy/i.test(this.pendingRace.weather ?? '') ? 'Wet' : 'Intermediate') : undefined, this.neutralisationOnLap(this.pendingRace, lap)) : target.tyre;
    if (isPit) this.reorderLiveLap(snapshot);
    const eventName = action === 'pit' ? `${target.name} pits on lap ${lap} after the race engineer's tyre-window call.`
      : action === 'undercut' ? `${target.name} attempts an undercut on lap ${lap}, fitting fresh ${compound.toLowerCase()} tyres.`
      : action === 'overcut' ? `${target.name} attempts an overcut on lap ${lap}, staying out and pushing on the current tyres.`
      : action === 'weather-pit' ? `${target.name} pits for intermediate tyres on lap ${lap} after the weather call.`
      : `${target.name} pits under the Safety Car on lap ${lap} for fresh ${compound.toLowerCase()} tyres.`;
    // Staying out to push is a real choice: more pace now, more tyre wear.
    if (action === 'overcut') this.racePaceByDriver = { ...this.racePaceByDriver, [target.name]: 'push' };
    for (const future of this.pendingRace.liveSnapshots ?? []) if (future.lap >= lap && !future.events.includes(eventName)) future.events.push(eventName);
    this.pendingRace.raceEvents = [...(this.pendingRace.raceEvents ?? []), eventName];
    this.teamRadioMessages = [{ id:`response-${lap}-${action}-${target.name}`, lap, category:'strategy', driver:'RACE ENGINEER', message: action === 'overcut' ? `Copy. ${target.name} stays out and will push to make the overcut work.` : `Copy. ${target.name} strategy updated: ${action === 'weather-pit' ? 'intermediate tyres' : `pit stop on lap ${lap}`}.`, } as TeamRadioMessage, ...this.teamRadioMessages].slice(0,20);
    this.save();
  }

  /** Stable row identity lets Angular retain each driver's row between lap updates. */
  trackTimingEntry(this: AppComponent, _index: number, entry: RaceLapSnapshot['entries'][number]): string { return entry.name; }

  /** Positive means the driver gained places since the previous lap snapshot. */
  positionDelta(this: AppComponent, entry: RaceLapSnapshot['entries'][number]): number {
    const previous = this.pendingRace?.liveSnapshots?.[this.liveRaceLap - 2]?.entries.find(e => e.name === entry.name);
    return previous ? previous.position - entry.position : 0;
  }

  /** Interval to the next classified car, separate from the gap to the leader. */
  gapToNext(this: AppComponent, entry: RaceLapSnapshot['entries'][number], entries: RaceLapSnapshot['entries']): string {
    if (entry.status === 'DNF') return 'DNF';
    const ahead = entries.find(other => other.status !== 'DNF' && other.position === entry.position - 1);
    if (!ahead) return '—';
    if (entry.elapsedSeconds == null || ahead.elapsedSeconds == null) return '—';
    return `${Math.max(0, entry.elapsedSeconds - ahead.elapsedSeconds).toFixed(3)}s`;
  }

  generateTeamRadio(this: AppComponent, snapshot: RaceLapSnapshot): void {
    if (!this.pendingRace) return;
    const previous = this.pendingRace.liveSnapshots?.[snapshot.lap - 2];
    const fantasy = snapshot.entries.filter(e => e.fantasy && e.status !== 'DNF');
    const messages: TeamRadioMessage[] = [];
    const add = (category: TeamRadioMessage['category'], driver: string, message: string, action?: TeamRadioMessage['action']) => {
      const id = `${snapshot.lap}-${category}-${driver}-${message}`;
      if (!this.teamRadioMessages.some(m => m.id === id)) messages.push({ id, lap: snapshot.lap, category, driver, message, action });
    };
    for (const car of fantasy) {
      for (const item of car.damage ?? []) if (item.lap >= snapshot.lap - 1) add('damage', car.name, `We see ${carDamage.describeDamage(item)}: ${carDamage.damageConsequence(item)}.`, item.part === 'sidepod' || item.part === 'suspension' ? 'conserve' : 'balanced');
      const lapsRemaining = (this.pendingRace.totalLaps ?? snapshot.lap) - snapshot.lap;
      const wetNow = this.rainOnLap(this.pendingRace, snapshot.lap);
      if (car.tyreAge >= 9 && lapsRemaining > 2 && car.pitStops < 2) add('tyres', car.name, `Tyres are ${car.tyreAge} laps old with ${lapsRemaining} laps remaining. The pit window is open; a stop could protect your pace.`, 'pit');
      if ((car.engineWearPercent ?? 0) >= 60) add('damage', car.name, `Engine health is down to ${(100 - (car.engineWearPercent ?? 0)).toFixed(0)}%. Reliability risk is rising; consider a more conservative pace.`, 'conserve');
      if ((car.gearboxWearPercent ?? 0) >= 65) add('damage', car.name, `Gearbox health is down to ${(100 - (car.gearboxWearPercent ?? 0)).toFixed(0)}%. Shift performance is beginning to cost lap time.`, 'conserve');
      if ((car.fuelPercent ?? 100) <= 12 && lapsRemaining > 0) add('strategy', car.name, `Fuel reserve is low at ${(car.fuelPercent ?? 0).toFixed(0)}%. Conserve pace to protect the finish.`, 'conserve');
      else if (car.tyreAge >= 6 && car.tyre !== 'Intermediate' && car.tyre !== 'Wet') add('tyres', car.name, `Tyres have reached lap ${car.tyreAge} of the stint. Manage the degradation and consider conserving pace.`, 'conserve');
      if (wetNow && car.tyre !== 'Intermediate' && car.tyre !== 'Wet' && lapsRemaining > 1) add('weather', car.name, 'Grip is changing. Slicks may become a liability if the rain persists; box for intermediates if the track is wet enough.', 'weather-pit');
      const ahead = snapshot.entries.find(e => e.position === car.position - 1 && e.status !== 'DNF');
      const behind = snapshot.entries.find(e => e.position === car.position + 1 && e.status !== 'DNF');
      const parseGap = (gap: string): number | null => { const m = gap.match(/([0-9]+(?:\.[0-9]+)?)/); return m ? Number(m[1]) : null; };
      const carGap = parseGap(car.gap) ?? 0;
      const behindGap = behind ? parseGap(behind.gap) : null;
      const aheadGap = ahead ? parseGap(ahead.gap) : null;
      if (behind && behindGap !== null && Math.max(0, behindGap - carGap) < 1.0) add('traffic', car.name, `${behind.name} is within a second behind. Defend into the next braking zone, but avoid compromising the tyres.`, 'push');
      if (ahead && aheadGap !== null && Math.max(0, carGap - aheadGap) < 1.0) add('strategy', car.name, `${ahead.name} is less than a second ahead. You may have an overtaking opportunity if you push.`, 'push');
      const rivalAhead = ahead;
      if (rivalAhead && car.tyreAge >= 5 && car.pitStops <= rivalAhead.pitStops && lapsRemaining > 4 && Math.abs(car.position - rivalAhead.position) === 1) {
        add('strategy', car.name, `${rivalAhead.name} is directly ahead. A fresh-tyre undercut may be worth trying if you can rejoin in clear air.`, 'undercut');
      } else if (rivalAhead && car.tyreAge >= 8 && car.pitStops > rivalAhead.pitStops && lapsRemaining > 3) {
        add('strategy', car.name, `You have already stopped more recently than ${rivalAhead.name}. Consider staying out and stretching the stint for an overcut opportunity.`, 'overcut');
      }
      if (previous) {
        const old = previous.entries.find(e => e.name === car.name && e.fantasy);
        if (old && car.position > old.position) add('strategy', car.name, `We lost ${car.position - old.position} position${car.position-old.position === 1 ? '' : 's'} this lap. Stabilise the pace and protect the stint.`, 'balanced');
        else if (old && car.position < old.position) add('strategy', car.name, `Good work — gained ${old.position - car.position} position${old.position-car.position === 1 ? '' : 's'}. Manage the tyres after the move.`, 'conserve');
      }
    }
    const event = snapshot.events.find(e => /rain starts|rain arrives|wet conditions|safety car|virtual safety car|\bVSC\b|^damage:|penalty:/i.test(e));
    if (event) {
      const category: TeamRadioMessage['category'] = /rain|wet conditions/i.test(event) ? 'weather' : /^damage:/i.test(event) ? 'damage' : 'race-control';
      const action: TeamRadioMessage['action'] = /rain|wet conditions/i.test(event) ? 'weather-pit' : /safety car|virtual safety car|\bVSC\b/i.test(event) ? 'sc-pit' : undefined;
      add(category, 'RACE ENGINEER', event, action);
    }
    const politics = this.driverContractPolitics;
    if (politics && (politics.phase === 'conflict' || politics.phase === 'transfer-demand') && snapshot.lap % 3 === 0) {
      const affected = fantasy.find(car => car.name === politics.affectedDriver);
      const favoured = fantasy.find(car => car.name === politics.favouredDriver);
      if (affected && favoured && Math.abs(affected.position - favoured.position) <= 4) {
        add('traffic', politics.affectedDriver, politics.phase === 'transfer-demand'
          ? `I heard the team orders. I'm not sacrificing my race again. Let me race ${politics.favouredDriver}.`
          : `Understood, but I want a fair chance. Why am I always being asked to move aside for ${politics.favouredDriver}?`);
        add('strategy', 'RACE ENGINEER', `${politics.affectedDriver} is questioning the team hierarchy over the radio. Garage tension is affecting cooperation.`);
      }
    }
    if (snapshot.lap === 1) add('strategy', 'RACE ENGINEER', 'Race start complete. Watch the gaps and tyre temperatures; we will call you if a strategic opportunity appears.');
    if (this.raceBattleMode === 'attack') add('traffic', 'RACE ENGINEER', 'Attack mode selected. When a rival is within 1.35 seconds, your drivers will take more passing opportunities and use slightly more tyre life.');
    if (this.raceBattleMode === 'defend') add('traffic', 'RACE ENGINEER', 'Defend mode selected. Your drivers will prioritise protecting position when a rival is close behind.');
    if (snapshot.lap === (this.pendingRace.totalLaps ?? 0) - 3) add('strategy', 'RACE ENGINEER', 'Three laps to go. This is the window to push if you need to recover positions.', 'push');
    this.teamRadioMessages = [...messages, ...this.teamRadioMessages].slice(0, 20);
  }

  currentPositionForPit(this: AppComponent, entry: any, running: any[], previousOrder: Map<any, number>): number {
    return previousOrder.get(entry) ?? (running.indexOf(entry) + 1);
  }

  applyLivePaceMode(this: AppComponent, snapshot: RaceLapSnapshot): void {
    if (!this.pendingRace || snapshot.lap < 1) return;
    const targets = snapshot.entries.filter(entry => entry.fantasy && entry.status !== 'DNF' && this.paceModeFor(entry.name) !== 'balanced');
    for (const target of targets) {
      const event = this.paceModeFor(target.name) === 'push'
        ? `${target.name} is pushing on lap ${snapshot.lap}; the live engine will trade tyre life and risk for pace on the next lap.`
        : `${target.name} is conserving on lap ${snapshot.lap}; the live engine will protect tyre life at the cost of some pace.`;
      if (!snapshot.events.includes(event)) snapshot.events.push(event);
      if (!(this.pendingRace.raceEvents ?? []).includes(event)) this.pendingRace.raceEvents = [...(this.pendingRace.raceEvents ?? []), event];
    }
  }
  /** Is it raining on this lap? Read from the announced start or arrival of rain, never from a forecast in the race log. */
  rainOnLap(this: AppComponent, race: Race, lap: number): boolean {
    const log = (race.raceEvents ?? []).join(' ');
    const from = /Wet conditions at lights out/i.test(log) ? 1 : Number(log.match(/Rain (?:arrives|starts) on lap (\d+)/i)?.[1] ?? 0);
    return from > 0 && lap >= from;
  }
  /** How much faster tyres wear on race day because of the temperature; 1 is an ordinary day. */
  trackHeatWear(this: AppComponent, race: Race): number { return lapPace.trackTemperatureFactor(race.forecastUsed?.[2]?.temperature ?? 25); }
  /** The Safety Car or VSC that is out on this lap, or '' when the race is green. */
  neutralisationOnLap(this: AppComponent, race: Race, lap: number): '' | 'SAFETY CAR' | 'VIRTUAL SAFETY CAR' {
    const log = race.raceEvents ?? [];
    const deployed = log.map(event => event.match(/^(VIRTUAL SAFETY CAR|SAFETY CAR) deployed on lap (\d+)/)).find(match => !!match);
    const clear = Number(log.map(event => event.match(/^Track clear on lap (\d+)/)?.[1]).find(value => !!value) ?? Number.POSITIVE_INFINITY);
    return deployed && lap >= Number(deployed[2]) && lap < clear ? deployed[1] as 'SAFETY CAR' | 'VIRTUAL SAFETY CAR' : '';
  }
  /**
   * Puts a stop that was not planned into the car's plan on `lap` and returns the tyre it gets. The rest of the plan is
   * rewritten, so the car neither stops twice for the same reason nor gets new tyres without stopping.
   */
  stopOutsidePlan(this: AppComponent, race: Race, car: RaceLapSnapshot['entries'][number], lap: number, chosenTyre?: string): string {
    const laps = race.liveSnapshots ?? [];
    const rainTyre = chosenTyre ? tyreLife.isRainTyre(chosenTyre) : this.rainOnLap(race, lap);
    const next = livePitPlan.nextPlannedStop(laps, car, lap, car.pitStops, rainTyre ? 'Intermediate' : 'Medium');
    const stint = livePitPlan.newStintLength(laps, car, lap, car.pitStops, next, race.totalLaps ?? lap);
    // A dry race needs two compounds, so the first stop always fits a different one.
    const tyre = chosenTyre ?? (rainTyre ? (/heavy/i.test(race.weather ?? '') ? 'Wet' : 'Intermediate')
      : lapPace.bestCompoundForStint(Math.min(stint, this.circuitProfileForRace(race).maxStint ?? stint), car.pitStops === 0 ? [car.tyre as lapPace.DryCompound] : [], this.circuitProfileForRace(race).tyreWear * this.trackHeatWear(race)));
    const cancelled = livePitPlan.stopNow(laps, car, lap, car.pitStops, tyre, next);
    if (cancelled.length) race.raceEvents = (race.raceEvents ?? []).filter(event => !cancelled.includes(event));
    return tyre;
  }
  /** One of your cars comes in at the end of the lap that was just driven. It costs the same as any stop in the race. */
  boxOwnCar(this: AppComponent, car: RaceLapSnapshot['entries'][number], lap: number, chosenTyre?: string, neutralisation = ''): string {
    const race = this.pendingRace;
    if (!race) return car.tyre;
    const repair = carDamage.repairSeconds(car.damage);
    const tyre = this.stopOutsidePlan(race, car, lap, chosenTyre);
    const crew = this.careerStarted ? pitWall.pitCrewFactor(this.facilities.pitCrew, this.facilityCondition.pitCrew ?? 100) : 1;
    const stop = (neutralisation === 'SAFETY CAR' ? 13.5 : neutralisation ? 16 : 22.8) * crew;
    const rejoin = (car.elapsedSeconds ?? 0) + stop;
    const others = (race.liveSnapshots?.[lap - 1]?.entries ?? []).filter(other => other.name !== car.name && other.status !== 'DNF' && other.elapsedSeconds != null);
    const traffic = neutralisation ? 0 : Math.max(0, 4.5 - Math.min(4.5, ...others.map(other => Math.abs((other.elapsedSeconds ?? 0) - rejoin)))) * 0.22;
    car.elapsedSeconds = rejoin + traffic + repair;
    car.tyre = tyre; car.tyreAge = 0; car.tyreConditionPercent = 100; car.damage = carDamage.afterStop(car.damage);
    return tyre;
  }
  /** Puts the cars of a lap back in order after a decision changed their times. */
  reorderLiveLap(this: AppComponent, lap: RaceLapSnapshot): void {
    lap.entries.sort((a,b) => (a.status === 'DNF' ? 1 : 0) - (b.status === 'DNF' ? 1 : 0) || (a.elapsedSeconds ?? Number.MAX_SAFE_INTEGER) - (b.elapsedSeconds ?? Number.MAX_SAFE_INTEGER) || a.position-b.position);
    const leader = lap.entries[0]?.elapsedSeconds ?? 0;
    lap.entries.forEach((entry,index) => { entry.position = index + 1; entry.gap = entry.status === 'DNF' ? 'DNF' : index === 0 ? 'LEADER' : `+${Math.max(0, (entry.elapsedSeconds ?? leader) - leader).toFixed(3)}s`; });
  }
  /** Recalculate this lap from the state that was actually reached on the previous lap.
   * The pre-generated snapshot supplies the scheduled neutralisation/incident envelope, while
   * pace, tyre degradation, elapsed time, traffic and order are recalculated from live state. */
  /** Adds a live race event to the lap snapshot and the race log once; repeats are ignored. */
  /** Why one of the cars is out of the live race, as far as the race has been shown. */
  liveRetirement(this: AppComponent, name: string): Retirement | null { return retirementOf(name, this.pendingRace?.raceEvents ?? [], this.liveRaceLap); }
  /** Your drivers who are out of the live race, with the cause, for the banner above your cars. */
  get liveOwnRetirements(): (Retirement & { name: string })[] { const self = this as unknown as AppComponent; return self.liveOwnCars.filter(car => car.status === 'DNF').map(car => { const out = self.liveRetirement(car.name); return out ? { name: car.name, ...out } : { name: car.name, lap: self.liveRaceLap, cause: 'Retired', explanation: '' }; }); }
  logLiveRaceEvent(this: AppComponent, planned: RaceLapSnapshot, race: Race, event: string): void {
    if (!planned.events.includes(event)) planned.events.push(event);
    if (!(race.raceEvents ?? []).includes(event)) race.raceEvents = [...(race.raceEvents ?? []), event];
  }
  /** A team's constructor positions in its last two archived seasons before `year`; seasons it did not appear in are skipped. */
  recentConstructorPositions(this: AppComponent, teamName:string, year:number): number[] {
    return this.careerSeasonHistory.filter(record=>record.year<year).sort((a,b)=>b.year-a.year).slice(0,2).map(record=>{
      const rows=(record.constructorStandings??[]).slice().sort((a,b)=>b.points-a.points);
      return rows.findIndex(row=>row.name===teamName)+1;
    }).filter(position=>position>0);
  }
  recalculateLiveLap(this: AppComponent, previous: RaceLapSnapshot, planned: RaceLapSnapshot): void {
    const race = this.pendingRace;
    if (!race) return;
    const lap = planned.lap;
    const totalLaps = race.totalLaps ?? lap;
    const priorByKey = new Map(previous.entries.map(entry => [`${entry.fantasy ? 'F' : 'R'}:${entry.name}`, entry]));
    const scheduledByKey = new Map(planned.entries.map(entry => [`${entry.fantasy ? 'F' : 'R'}:${entry.name}`, entry]));
    const plannedEvents = planned.events.filter(event => !previous.events.includes(event));
    const deployment = planned.events.find(event => /(?:SAFETY CAR|VIRTUAL SAFETY CAR) deployed on lap/i.test(event));
    const deploymentLap = deployment ? Number(deployment.match(/lap (\d+)/i)?.[1] ?? 0) : 0;
    const clearLaps = planned.events.map(event => Number(event.match(/Track clear on lap (\d+)/i)?.[1] ?? 0)).filter(value => value > 0);
    const clearLap = clearLaps.length ? Math.min(...clearLaps) : Number.POSITIVE_INFINITY;
    const neutralised = deploymentLap > 0 && lap >= deploymentLap && lap < clearLap;
    const liveCircuit = this.circuitProfileForRace(race);
    const heatWear = this.trackHeatWear(race);
    const hotDay = (race.forecastUsed?.[2]?.temperature ?? 25) >= HOT_DAY;
    const virtualSafetyCar = !!deployment && /VIRTUAL SAFETY CAR|\bVSC\b/i.test(deployment);
    // Rain only counts from the lap it actually arrives (or from the start in a wet race). Matching the word
    // "rain" anywhere also caught "dry race despite a 16% forecast rain chance" and slowed every dry race.
    const raceLog = `${planned.events.join(' ')} ${(race.raceEvents ?? []).join(' ')}`;
    const rainFromLap = /Wet conditions at lights out/i.test(raceLog) ? 1 : Number(raceLog.match(/Rain (?:arrives|starts) on lap (\d+)/i)?.[1] ?? 0);
    const rainActive = rainFromLap > 0 && lap >= rainFromLap;
    const baseLap = planned.entries.find(entry => entry.baseLapSeconds)?.baseLapSeconds ?? this.circuitLapSeconds(this.nextRace.name);
    const seed = race.simulationSeed ?? `f1draft-${race.round}-${race.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    const randomFor = (name: string) => this.hashRandom(`stage22-live-${seed}-${lap}-${name}`);
    const laps = race.liveSnapshots ?? [];
    // The planned race already holds the rivals' answer to a planned Safety Car. One caused by a live incident, or tyres
    // that wore out faster than planned, is new to them: let each rival pit wall decide now.
    const liveNeutralisation = neutralised && /after a live/i.test(deployment ?? '') ? (virtualSafetyCar ? 'VIRTUAL SAFETY CAR' : 'SAFETY CAR') : '';
    for (const car of previous.entries) {
      const scheduled = scheduledByKey.get(`${car.fantasy ? 'F' : 'R'}:${car.name}`);
      if (car.status === 'DNF' || !scheduled || scheduled.status === 'DNF' || scheduled.pitStops > car.pitStops) continue;
      const next = livePitPlan.nextPlannedStop(laps, car, lap, car.pitStops, rainActive ? 'Intermediate' : car.tyre);
      // Laps this set may still do, this lap included.
      const allowed = tyreLife.isRainTyre(car.tyre) ? Number.POSITIVE_INFINITY : (liveCircuit.maxStint ?? Number.POSITIVE_INFINITY) - car.tyreAge;
      if (allowed <= 1 && lap < totalLaps) {
        const tyre = this.stopOutsidePlan(race, car, lap);
        this.logLiveRaceEvent(planned, race, `PIT WALL: ${car.name} has to stop on lap ${lap}: this set of tyres has done the ${liveCircuit.maxStint} laps it may do.`);
        this.logLiveRaceEvent(planned, race, `${car.name} pits on lap ${lap} for fresh tyres (${tyre}).`);
        continue;
      }
      if (car.fantasy) {
        if (allowed === 4 && next.lap >= lap + 3 && lap + 3 < totalLaps) this.logLiveRaceEvent(planned, race, `TYRE LIMIT: ${car.name} has to stop by lap ${lap + 3}. A set may do ${liveCircuit.maxStint} laps here.`);
        continue;
      }
      const pitCost = 22.8 + pitWall.trackPositionCost(raceRisk.passingEase(liveCircuit.overtaking));
      const newNose = !neutralised && carDamage.repairWorthIt({ secondsPerLap: carDamage.repairablePace(car.damage), repairSeconds: carDamage.repairSeconds(car.damage), lapsToPlannedStop: next.lap - lap, lapsRemaining: totalLaps - lap, stopCost: pitCost });
      const reason = newNose ? 'damage' : livePitPlan.liveStopReason({lap, totalLaps, tyre:car.tyre, tyreAge:car.tyreAge, wear:lapPace.tyreWearFactor(this.driverAttributeValue(car.name,'tyreManagement',car.driverRating ?? 80)) * liveCircuit.tyreWear * heatWear * carDamage.damageEffects(car.damage).tyreWear * circuitProfiles.WING_SETUPS[this.wingLevelFor(car.team, false)].tyreWear, pitLoss:pitCost, next, neutralisation:liveNeutralisation, lapsSinceDeployed:liveNeutralisation ? lap - deploymentLap : 0, decisionRoll:this.hashRandom(`live-pitwall-${seed}-${liveNeutralisation ? deploymentLap : lap}-${car.name}`)()});
      if (!reason) continue;
      const tyre = this.stopOutsidePlan(race, car, lap);
      if (reason === 'damage') this.logLiveRaceEvent(planned, race, `${car.name} is called in early to replace the damaged front wing.`);
      else this.logLiveRaceEvent(planned, race, pitWall.pitWallEvent(reason === 'neutralisation' ? 'neutralisation' : 'tyre-limit', car.name, liveNeutralisation));
      this.logLiveRaceEvent(planned, race, `${car.name} pits on lap ${lap} for fresh tyres (${tyre}).`);
    }
    let stoppedCar: '' | 'breakdown' | 'crash' = '';
    const elapsedByKey = new Map<string, number>();
    const updated = planned.entries.map(entry => {
      const key = `${entry.fantasy ? 'F' : 'R'}:${entry.name}`;
      const prior = priorByKey.get(key);
      const scheduled = scheduledByKey.get(key) ?? entry;
      if (!prior) return {...entry};
      const random = randomFor(entry.name);
      const alreadyDnf = scheduled.status === 'DNF' || prior.status === 'DNF';
      const reliability = prior.reliability ?? entry.reliability ?? 85;
      const priorEngineWear = prior.engineWearPercent ?? 0;
      const hurt = carDamage.damageEffects(prior.damage, hotDay);
      const failureChance = raceRisk.wornEngineFailureChance(reliability, priorEngineWear);
      const failureRoll = !alreadyDnf && lap < totalLaps ? random() : 1;
      const dynamicFailure = failureRoll < failureChance + hurt.overheating;
      const isDnf = alreadyDnf || dynamicFailure;
      // Aggressive tyre-risk curve: above 80% tyre wear (20% condition), failure risk becomes severe.
      // Staying out on a near-dead tyre is intentionally a gamble, not a viable default strategy.
      const priorTyreCondition = prior.tyreConditionPercent ?? Math.max(5, 100 - Math.max(0, (prior.tyreAge ?? 0) - 1) * (prior.tyre === 'Soft' ? 5.8 : prior.tyre === 'Hard' ? 2.6 : 3.8));
      // A planned stint ends near 30% condition, so the risk starts only beyond it: below 25% it builds,
      // below 15% it is severe. The same for every car, since all stints come from the same tyre model.
      const punctureRisk = alreadyDnf || scheduled.pitStops > prior.pitStops ? 0 : tyreLife.punctureRisk(priorTyreCondition);
      // A tyre that was cut in a collision has to come off now; one that is worn out may fail.
      const cutTyre = !alreadyDnf && !!prior.damage?.some(item => item.part === 'tyre');
      const puncture = !alreadyDnf && scheduled.pitStops <= prior.pitStops && (random() < punctureRisk || cutTyre);
      const scheduledStops = scheduled.pitStops;
      const plannedPit = scheduledStops > prior.pitStops;
      const pitScheduled = plannedPit || puncture;
      const tyreChanged = scheduled.tyre !== prior.tyre;
      const punctureReplacementTyre = puncture ? this.stopOutsidePlan(race, prior, lap) : prior.tyre;
      const tyre = puncture ? punctureReplacementTyre : pitScheduled || tyreChanged ? scheduled.tyre : prior.tyre;
      const tyreAge = pitScheduled || tyreChanged ? 0 : Math.max(0, prior.tyreAge) + 1;
      // Physical state is carried forward lap-by-lap. These values are deterministic
      // for a given race seed and are consumed by pace and reliability calculations below.
      const fuelPercent = Math.max(0, (prior.fuelPercent ?? Math.max(0, 100 - ((lap - 1) / Math.max(1, totalLaps)) * 100)) - 100 / Math.max(1, totalLaps));
      const nameStress = this.hash(entry.powerUnitKey ?? entry.name) % 9;
      const driverStress = Math.max(0, 90 - (prior.driverRating ?? entry.driverRating ?? 80)) * 0.003;
      const engineWearPercent = Math.min(100, (prior.engineWearPercent ?? 0) + 0.2 + nameStress * 0.008 + driverStress + (entry.fantasy && this.paceModeFor(entry.name) === 'push' ? 0.22 : 0) + (hotDay ? 0.12 : 0));
      const gearboxWearPercent = Math.min(100, (prior.gearboxWearPercent ?? 0) + 0.22 + (nameStress % 5) * 0.014 + driverStress * 0.7 + (entry.fantasy && this.paceModeFor(entry.name) === 'push' ? 0.12 : 0));
      const wetTyre = tyre === 'Intermediate' || tyre === 'Wet';
      // The car's weekend wing level and the circuit change how fast its tyres age and how it copes in the wet.
      const liveWing = circuitProfiles.WING_SETUPS[this.wingLevelFor(entry.fantasy ? this.playerEntryTeamName(entry.name) : entry.team, entry.fantasy)];
      const circuitWear = liveCircuit.tyreWear * liveWing.tyreWear * heatWear * hurt.tyreWear;
      const compound = lapPace.compoundPace(tyre);
      // A visible tyre-life model. Softs are quick but fade earlier;
      // hards last longer. Push mode accelerates wear, while conserve mode protects it.
      const battleWearFactor = entry.fantasy && this.battleModeFor(entry.name) === 'attack' ? 1.08 : entry.fantasy && this.battleModeFor(entry.name) === 'defend' ? 0.96 : 1;
      const paceWearFactor = (entry.fantasy && this.paceModeFor(entry.name) === 'push' ? 1.32 : entry.fantasy && this.paceModeFor(entry.name) === 'conserve' ? 0.68 : 1) * battleWearFactor;
      const tyreManagementSkill=this.driverAttributeValue(entry.name,'tyreManagement',prior.driverRating ?? entry.driverRating ?? 80);
      const tyreWearFactor=lapPace.tyreWearFactor(tyreManagementSkill);
      // Same compound wear as the race engine, so watching a race live and simulating it agree.
      const degradation = lapPace.compoundWear(tyreAge * paceWearFactor * tyreWearFactor * circuitWear, tyre);
      const tyreConditionPercent = tyreLife.tyreCondition(tyre, tyreAge, tyreWearFactor * circuitWear);
      // A car that is out rolls the same dice, so nobody else's race changes, but it no longer makes the news.
      if (entry.fantasy && !isDnf && tyreConditionPercent < 40 && (prior.tyreConditionPercent ?? 100) >= 40) {
        const event = `TYRE WARNING: ${entry.name}'s ${tyre.toLowerCase()} tyres are below 40% condition on lap ${lap}; staying out risks lock-ups, punctures and a large pace loss.`;
        this.logLiveRaceEvent(planned, race, event);
      }
      if (entry.fantasy && tyreConditionPercent < 22 && random() < 0.62 && !isDnf) {
        const event = `TYRE CRITICAL: ${entry.name} has only ${tyreConditionPercent.toFixed(0)}% tyre condition on lap ${lap}; lock-ups, punctures and major time loss are now highly likely.`;
        this.logLiveRaceEvent(planned, race, event);
      }
      // Fresh tyres need a lap to reach their working window; the effect is modest, not a full stop penalty.
      const tyreWarmupPenalty = tyreAge === 0 && pitScheduled ? 0.28 : 0;
      const paceRating = prior.paceRating ?? entry.paceRating ?? 80;
      const driverRating = prior.driverRating ?? entry.driverRating ?? 80;
      const racePaceSkill=this.driverAttributeValue(entry.name,'racePace',driverRating);
      const consistencySkill=this.driverAttributeValue(entry.name,'consistency',driverRating);
      const racecraftSkill=this.driverAttributeValue(entry.name,'racecraft',driverRating);
      const wetWeatherSkill=this.driverAttributeValue(entry.name,'wetWeather',driverRating);
      const startsSkill=this.driverAttributeValue(entry.name,'starts',driverRating);
      const defendingSkill=this.driverAttributeValue(entry.name,'defending',driverRating);
      const composureSkill=this.driverAttributeValue(entry.name,'composure',driverRating);
      const trafficAhead = previous.entries.find(other => other.position === prior.position - 1 && other.status !== 'DNF');
      const trafficBehind = previous.entries.find(other => other.position === prior.position + 1 && other.status !== 'DNF');
      const gapAhead = trafficAhead ? Math.max(0, (prior.elapsedSeconds ?? 0) - (trafficAhead.elapsedSeconds ?? 0)) : Number.POSITIVE_INFINITY;
      const gapBehind = trafficBehind ? Math.max(0, (trafficBehind.elapsedSeconds ?? 0) - (prior.elapsedSeconds ?? 0)) : Number.POSITIVE_INFINITY;
      const inAttackRange = !!trafficAhead && gapAhead <= 1.35 && !neutralised && !isDnf;
      const inDefenceRange = !!trafficBehind && gapBehind <= 1.0 && !neutralised && !isDnf;
      const fantasyAttack = entry.fantasy && this.battleModeFor(entry.name) === 'attack' && inAttackRange;
      const fantasyDefend = entry.fantasy && this.battleModeFor(entry.name) === 'defend' && inDefenceRange;
      const tyreCondition = prior.tyreConditionPercent ?? 100;
      const rivalTyreCondition = trafficAhead?.tyreConditionPercent ?? 100;
      const tyreAdvantage = Math.max(-1, Math.min(1, (tyreCondition - rivalTyreCondition) / 25));
      const paceAdvantageScore = ((paceRating - (trafficAhead?.paceRating ?? paceRating)) * 0.025) + tyreAdvantage * 0.035 + ((driverRating - (trafficAhead?.driverRating ?? driverRating)) * 0.003);
      const racecraftFactor=raceRisk.racecraftFactor(racecraftSkill);
      const defenderSkill=trafficAhead?this.driverAttributeValue(trafficAhead.name,'defending',trafficAhead.driverRating??70):70;
      const defendingFactor=raceRisk.defendingFactor(defenderSkill);
      const attackChance = Math.max(0.08, Math.min(0.72, (0.28 + paceAdvantageScore + (this.battleModeFor(entry.name) === 'attack' && entry.fantasy ? 0.18 : 0))*racecraftFactor*defendingFactor));
      const attackRoll = random();
      const battlePaceEffect = fantasyAttack
        ? (attackRoll < attackChance ? -(0.22 + random() * 0.34) : 0.12 + random() * 0.18)
        : fantasyDefend ? -0.08 : 0;
      if (fantasyAttack && attackRoll < attackChance) {
        const event = `${entry.name} attacks ${trafficAhead!.name} on lap ${lap}; tyre and pace advantage create a passing opportunity.`;
        this.logLiveRaceEvent(planned, race, event);
      } else if (fantasyAttack) {
        const event = `${entry.name} tries to pass ${trafficAhead!.name} on lap ${lap}, but the defender holds position.`;
        this.logLiveRaceEvent(planned, race, event);
      } else if (fantasyDefend && random() < Math.max(0.08,Math.min(0.42,0.22+(defendingSkill-70)*0.006))) {
        const event = `${entry.name} defends against pressure from ${trafficBehind!.name} on lap ${lap}.`;
        this.logLiveRaceEvent(planned, race, event);
      }
      // Model dirty air as a small continuous cost, not only a random event.
      // The penalty is disabled under neutralisation and reduced for a successful attack.
      const dirtyAirPenalty = !neutralised && trafficAhead && gapAhead < 2.5
        ? (gapAhead < 1.0 ? 0.16 : gapAhead < 1.5 ? 0.10 : 0.045)
        : 0;
      const trafficPenalty = trafficAhead && gapAhead < 1.25 && !fantasyAttack && random() < 0.28 ? 0.12 + random() * 0.22 : 0;
      // Tyre condition now has a direct pace consequence in addition to age-based wear.
      // This creates a gradual late-stint fade and makes a timely stop valuable without a hard cliff.
      const tyreFadePenalty = tyreLife.fadePenalty(tyreConditionPercent);
      const pushPenalty = entry.fantasy && this.paceModeFor(entry.name) === 'push' ? -0.19 : entry.fantasy && this.paceModeFor(entry.name) === 'conserve' ? 0.22 : 0;
      // Incidents are rolled from the live state each lap, not copied from the pre-generated race.
      const pushRisk = entry.fantasy && this.paceModeFor(entry.name) === 'push' ? 0.035 : 0;
      // Worn tyres reduce braking grip: they increase lock-up likelihood in addition to lap-time loss.
      const wornTyreLockupRisk = Math.max(0, 65 - tyreConditionPercent) * 0.00065 + Math.max(0, 78 - tyreConditionPercent) * 0.00025 + Math.max(0, (tyreAge - (tyre === 'Soft' ? 14 : tyre === 'Medium' ? 22 : tyre === 'Hard' ? 34 : 12))) * 0.0012 + Math.max(0, 35 - tyreConditionPercent) * 0.0025 + Math.max(0, 20 - tyreConditionPercent) * 0.006;
      const mistakes = mindset.mistakeFactor(this.driverMind(entry.name)) * hurt.mistakes;
      const lockup = !neutralised && random() < (pushRisk + raceRisk.liveLockupChance(composureSkill) * mistakes + wornTyreLockupRisk);
      const spin = !lockup && !isDnf && random() < raceRisk.liveSpinChance(composureSkill, consistencySkill) * mistakes;
      const lockupPenalty = lockup ? 0.45 + random() * 0.85 : spin ? 1.8 + random() * 2.4 : 0;
      const puncturePenalty = puncture && !cutTyre ? 1.8 + random() * 1.4 : 0;
      if (puncture && !cutTyre) {
        const event = `${entry.name} suffers a puncture on lap ${lap} from critically worn tyres and makes an unscheduled stop.`;
        this.logLiveRaceEvent(planned, race, event);
      }
      // Slicks lose substantially more time in rain; full wets are safer in heavy rain,
      // while intermediates remain the compromise in light/moderate conditions.
      const heavyRain = /heavy/i.test(`${race.weather ?? ''} ${planned.events.join(' ')}`);
      const wetPenaltyBase = rainActive && !wetTyre
        ? (heavyRain ? 3.0 : 1.7) + random() * (heavyRain ? 1.2 : 0.9)
        : rainActive && tyre === 'Intermediate' && heavyRain ? 1.0
        : rainActive && tyre === 'Wet' && !heavyRain ? 0.55
        : 0;
      const wetPenalty = wetPenaltyBase*Math.max(0.78,Math.min(1.18,1-(wetWeatherSkill-70)*0.004))*liveWing.wetPenalty*(!wetPenaltyBase ? 1 : entry.fantasy ? this.practiceWetSetupFor(entry.name) : this.rivalPracticeWetSetup(entry.team)) + lapPace.wetPace(rainActive, wetWeatherSkill);
      const safetyCarPace = lapPace.neutralisationPace(baseLap, neutralised, virtualSafetyCar ? 'VIRTUAL SAFETY CAR' : 'SAFETY CAR');
      const damagePenalty = hurt.pace;
      const fuelEffect = (fuelPercent / 100) * 2.6;
      const engineWearPenalty = Math.max(0, engineWearPercent - 48) * 0.008;
      const gearboxWearPenalty = Math.max(0, gearboxWearPercent - 55) * 0.004;
      const noise = (random() - 0.5) * (0.1 + (100 - consistencySkill) * 0.006) + lapPace.consistencyCost(consistencySkill);
      const launchEffect=lapPace.launchEffect(lap, startsSkill);
      const lapTime = Math.max(baseLap * 0.94, baseLap + (88 - paceRating) * 0.035 + lapPace.racePaceEffect(racePaceSkill, driverRating) - (entry.fantasy && this.careerStarted ? this.managedCarLapTimeGain : 0) + fuelEffect + engineWearPenalty + gearboxWearPenalty + compound + degradation + tyreFadePenalty + tyreWarmupPenalty + wetPenalty + dirtyAirPenalty + trafficPenalty + battlePaceEffect + pushPenalty + launchEffect + lockupPenalty + puncturePenalty + safetyCarPace + damagePenalty + noise);
      // Pit strategy responds to the live field rather than using one fixed stop loss.
      // A stop under neutralisation is cheaper; on green-flag stops, estimate whether the car
      // rejoins into a close pack and add a modest traffic cost to represent lost clean air.
      const basePitLoss = !pitScheduled ? 0 : (neutralised ? (virtualSafetyCar ? 16.0 : 13.5) : 22.8) * (entry.fantasy && this.careerStarted ? 1 - this.facilities.pitCrew * 0.04 * ((this.facilityCondition.pitCrew??100)/100) : 1);
      const nearestRejoinGap = pitScheduled
        ? Math.min(...previous.entries
            .filter(other => other.name !== prior.name && other.status !== 'DNF' && other.elapsedSeconds != null)
            .map(other => Math.abs((other.elapsedSeconds ?? 0) - ((prior.elapsedSeconds ?? 0) + lapTime + basePitLoss))))
        : Number.POSITIVE_INFINITY;
      const rejoinTrafficPenalty = pitScheduled && !neutralised && nearestRejoinGap < 4.5
        ? (4.5 - nearestRejoinGap) * 0.22
        : 0;
      const pitLoss = basePitLoss + rejoinTrafficPenalty + (pitScheduled ? carDamage.repairSeconds(prior.damage) : 0);
      if (pitScheduled && rejoinTrafficPenalty > 0.15) {
        const trafficEvent = `${entry.name} rejoins in traffic after a pit stop; estimated lost time ${rejoinTrafficPenalty.toFixed(1)}s.`;
        this.logLiveRaceEvent(planned, race, trafficEvent);
      }
      const elapsed = (prior.elapsedSeconds ?? 0) + (isDnf ? 0 : lapTime + pitLoss);
      elapsedByKey.set(key, elapsed);
      if (!isDnf && (lockup || spin)) {
        const event = spin
          ? `${entry.name} has a moment and runs wide on lap ${lap}, losing ${lockupPenalty.toFixed(2)}s.`
          : `${entry.name} locks up on lap ${lap} and loses ${lockupPenalty.toFixed(2)}s.`;
        this.logLiveRaceEvent(planned, race, event);
        if (spin) {
          const yellow = `YELLOW FLAG: local caution on lap ${lap} after ${entry.name} ran wide; drivers must slow through the affected section.`;
          this.logLiveRaceEvent(planned, race, yellow);
        }
      }
      if (!isDnf && !neutralised && random() < (entry.fantasy ? 0.0035 : 0.0024)) {
        const event = `TRACK LIMITS: ${entry.name} receives a warning on lap ${lap} for exceeding track limits.`;
        this.logLiveRaceEvent(planned, race, event);
      }
      if (!isDnf && lap > totalLaps * 0.72 && random() < 0.004) {
        const event = `LATE-RACE PRESSURE: ${entry.name} reports fading grip on lap ${lap}; the team is monitoring tyre temperatures.`;
        this.logLiveRaceEvent(planned, race, event);
      }
      if (dynamicFailure) {
        const event = `${entry.name} retires on lap ${lap} with a ${failureRoll < hurt.overheating ? 'cooling' : raceRisk.mechanicalFailureCause(this.hash(`${seed}-${entry.name}-${lap}`))} failure.`;
        this.logLiveRaceEvent(planned, race, event);
        this.withdrawFromPlan(race, entry, lap);
        stoppedCar = 'breakdown';
      }
      const car: RaceLapSnapshot['entries'][number] = {...entry, elapsedSeconds:elapsed, tyre, tyreAge, tyreConditionPercent, fuelPercent, engineWearPercent, gearboxWearPercent, pitStops:Math.max(prior.pitStops, scheduledStops + (puncture && !plannedPit ? 1 : 0)), status:isDnf ? 'DNF' : 'Finished', damage:pitScheduled ? carDamage.afterStop(prior.damage) : prior.damage, paceRating, driverRating, reliability, baseLapSeconds:baseLap};
      if (!isDnf && !neutralised) {
        // Running wide can cost more than time, and now and then a car picks up debris or takes too much kerb.
        const offTrack = this.hashRandom(`damage-${seed}-${lap}-${entry.name}`);
        const hit = offTrack() < (spin ? OFF_TRACK_DAMAGE : DEBRIS_DAMAGE) ? carDamage.rollDamage(spin ? 'off-track' : 'debris', offTrack, lap) : undefined;
        if (hit && this.damageCar(planned, race, car, hit, spin ? 'after running wide' : 'from debris on the track')) stoppedCar = 'crash';
      }
      return car;
    });
    // Behind the Safety Car the field closes up; under a VSC gaps are kept.
    if (neutralised && !virtualSafetyCar) {
      lapPace.closeUpBehindSafetyCar(updated.filter(entry => entry.status !== 'DNF' && entry.elapsedSeconds != null), entry => entry.elapsedSeconds ?? 0, (entry, value) => { entry.elapsedSeconds = value; });
    }
    // Dirty air: a faster car directly behind only gets past when it is clearly quicker or finds an opening.
    // How often an opening appears depends on how easy the circuit is to overtake on, so Monaco stays processional.
    if (!neutralised && this.holdPositionsInDirtyAir(updated, previous.entries, liveCircuit.overtaking, `${seed}-${lap}`, { planned, race, wet: rainActive })) stoppedCar = 'crash';
    updated.sort((a,b) => {
      if ((a.status === 'DNF') !== (b.status === 'DNF')) return a.status === 'DNF' ? 1 : -1;
      return (a.elapsedSeconds ?? Number.MAX_SAFE_INTEGER) - (b.elapsedSeconds ?? Number.MAX_SAFE_INTEGER);
    });
    const leader = updated.find(entry => entry.status !== 'DNF');
    const leaderElapsed = leader?.elapsedSeconds ?? 0;
    updated.forEach((entry,index) => {
      entry.position = index + 1;
      entry.gap = entry.status === 'DNF' ? 'DNF' : index === 0 ? 'LEADER' : `+${Math.max(0, (entry.elapsedSeconds ?? leaderElapsed) - leaderElapsed).toFixed(3)}s`;
    });
    // A teammate battle requires both drafted drivers to be adjacent and within 1.2s.
    // This is evaluated against the freshly recalculated live order, never a stale snapshot.
    if (!this.teamOrderDecisionMade) {
      const drafted = updated.filter(entry => entry.fantasy && entry.status !== 'DNF').sort((a,b) => a.position - b.position);
      if (drafted.length >= 2) {
        const first = drafted[0];
        const second = drafted[1];
        const adjacent = Math.abs(first.position - second.position) === 1;
        const gap = Math.abs((first.elapsedSeconds ?? 0) - (second.elapsedSeconds ?? 0));
        // Not in the opening laps: the cars start side by side, so a battle only means something once the race has settled.
        // Nor in every race: after a team-orders call in either of the last two races, the drivers race on.
        const recentTeamOrders = this.completedRaces.slice(-2).some(done => (done.raceEvents ?? []).some(event => event.startsWith('TEAMMATES RUNNING CLOSE')));
        if (adjacent && gap <= 1.2 && !recentTeamOrders && lap >= Math.max(8, Math.round(totalLaps * 0.3))) {
          const event = `TEAMMATES RUNNING CLOSE: ${first.name} and ${second.name} are fighting for position (${gap.toFixed(3)}s apart) on lap ${lap}.`;
          this.logLiveRaceEvent(planned, race, event);
          this.teamOrderDecisionMade = true;
        }
      }
    }

    // Generate overtakes from the positions that actually changed after live lap-time calculation.
    // Ignore pit-lap position swings so a pit stop is not incorrectly narrated as an on-track pass.
    let liveOvertakes = 0;
    for (const entry of updated) {
      const prior = priorByKey.get(`${entry.fantasy ? 'F' : 'R'}:${entry.name}`);
      const scheduled = scheduledByKey.get(`${entry.fantasy ? 'F' : 'R'}:${entry.name}`);
      if (!prior || !scheduled || entry.status === 'DNF' || prior.status === 'DNF') continue;
      if (entry.position < prior.position && scheduled.pitStops === prior.pitStops) {
        const passed = previous.entries.find(other => other.position === entry.position && other.name !== entry.name && other.status !== 'DNF');
        if (!passed) continue;
        const passedNow = updated.find(other => other.name === passed.name && other.team === passed.team);
        // Passing a car on its pit out-lap, or gaining places on your own out-lap, is part of the pit cycle, not an on-track overtake.
        const pitCycle = (passedNow?.tyreAge ?? 9) <= 2 || (entry.tyreAge ?? 9) <= 2;
        if (passedNow && !pitCycle && passedNow.position > entry.position && passed.pitStops === (scheduledByKey.get(`${passed.fantasy ? 'F' : 'R'}:${passed.name}`)?.pitStops ?? passed.pitStops)) {
          const event = `${entry.name} overtakes ${passed.name} on lap ${lap} after gaining time through the sector.`;
          this.logLiveRaceEvent(planned, race, event);
          liveOvertakes++;
        }
      }
    }
    if (liveOvertakes) race.overtakes = (race.overtakes ?? 0) + liveOvertakes;
    // A breakdown that was not in the race plan gets the same answer from race control as a planned one. A spin only
    // brings out local yellow flags, because the car drives on. A race has at most one neutralisation.
    const hasNeutralisation = (race.raceEvents ?? []).some(event => /(?:SAFETY CAR|VIRTUAL SAFETY CAR) deployed on lap/i.test(event));
    const response = stoppedCar && !hasNeutralisation && lap <= totalLaps - 5
      ? raceEnvironment.neutralisationForRetirement(stoppedCar, liveCircuit.safetyCar, this.hashRandom(`live-neutralisation-${seed}-${lap}`)()) : '';
    if (response) {
      const deploymentEvent = `${response} deployed on lap ${lap} after a live ${stoppedCar === 'crash' ? 'collision' : 'mechanical retirement'}.`;
      const clearAt = lap + raceEnvironment.neutralisationDuration(response);
      const clearEvent = `Track clear on lap ${clearAt}; racing resumes.`;
      planned.events.push(deploymentEvent);
      race.raceEvents = [...(race.raceEvents ?? []), deploymentEvent, clearEvent];
      for (const future of race.liveSnapshots ?? []) {
        if (future.lap > lap && future.lap < clearAt) future.events.push(deploymentEvent);
        if (future.lap === clearAt) future.events.push(clearEvent);
      }
    }
    planned.entries = updated;
    // Only add events generated on this lap; prior event history is retained in order.
    planned.events = [...new Set([...previous.events, ...plannedEvents, ...planned.events.filter(event => !previous.events.includes(event))])];
    race.liveSnapshots = [...(race.liveSnapshots ?? []).slice(0, lap - 1), planned, ...(race.liveSnapshots ?? []).slice(lap)];
  }
  /**
   * Keeps cars in order when the following car is only marginally quicker, so live position swaps stay believable.
   * With `live` the fights are real: cars can touch, and teammates help or hinder each other. Returns true when a
   * collision puts a car out of the race.
   */
  holdPositionsInDirtyAir(this: AppComponent, updated: RaceLapSnapshot['entries'], previousEntries: { name: string; team: string; position: number; status: string; pitStops: number }[], overtaking: number, seedKey: string, live?: { planned: RaceLapSnapshot; race: Race; wet: boolean }): boolean {
    type Car = RaceLapSnapshot['entries'][number];
    const byName = new Map(updated.map(entry => [`${entry.team}|${entry.name}`, entry]));
    const order = [...previousEntries].filter(entry => entry.status !== 'DNF').sort((a, b) => a.position - b.position);
    const ease = raceRisk.passingEase(overtaking);
    // Cars that stopped this lap are in the pit lane and hold nobody up.
    const running = order.flatMap(entry => {
      const car = byName.get(`${entry.team}|${entry.name}`);
      return car && car.status !== 'DNF' && car.elapsedSeconds != null && car.pitStops === entry.pitStops ? [{ car, time: car.elapsedSeconds }] : [];
    });
    const skill = (driver: Car, key: 'racecraft'|'defending') => this.driverAttributeValue(driver.name, key, driver.driverRating ?? 80);
    const contacts: { ahead: Car; behind: Car; contact: carDamage.Contact }[] = [];
    const touched = new Set<Car>();
    // Teammates tell their story once per race, not on every lap.
    const tell = (kind: string, ahead: Car, event: string) => {
      if (live && !(live.race.raceEvents ?? []).some(old => old.startsWith(`${kind}: ${ahead.name} `))) this.logLiveRaceEvent(live.planned, live.race, `${kind}: ${ahead.name} ${event} on lap ${live.planned.lap}.`);
    };
    raceRisk.settleRunningOrder(running, 0.15 + (1 - ease) * 0.25, ({ car: behind }, { car: ahead }, margin) => {
      const teammates = behind.team === ahead.team && behind.fantasy === ahead.fantasy;
      if (this.pendingRace?.holdTeammates && teammates && behind.fantasy && margin < 3) return false;
      const answer = live && teammates ? mindset.answerTeammate({ ahead: this.driverMind(ahead.name).personality, behind: this.driverMind(behind.name).personality, friction: this.garageFriction(ahead.name, behind.name), margin, order: this.teammateOrder(ahead, behind) }) : 'races';
      if (answer === 'holds') return false;
      if (answer === 'lets-by') { tell('TEAMMATE HELP', ahead, `lets ${behind.name} through`); return true; }
      const fighting = answer === 'fights';
      if (fighting) tell('TEAMMATE TENSION', ahead, `refuses to give way to ${behind.name}`);
      const contact = live && !touched.has(ahead) && !touched.has(behind) ? this.rollFightContact(ahead, behind, { ease, lap: live.planned.lap, wet: live.wet, seedKey, teammates, fighting }) : null;
      if (contact) { contacts.push({ ahead, behind, contact }); touched.add(ahead).add(behind); return false; }
      return raceRisk.passesCarAhead({ margin, ease, racecraft: skill(behind, 'racecraft'), defending: skill(ahead, 'defending') + (fighting ? 8 : 0), attack: live ? mindset.styleOf(this.driverMind(behind.name)).attack : 1, roll: this.hashRandom(`dirty-air-${seedKey}-${behind.name}-${ahead.name}`)() });
    });
    for (const { car, time } of running) car.elapsedSeconds = time;
    return live ? contacts.filter(({ ahead, behind, contact }) => this.applyContact(live.planned, live.race, ahead, behind, contact)).length > 0 : false;
  }

  get strategyPlannerDrivers(): RaceLapSnapshot['entries'] {
    const self = this as unknown as AppComponent;
    return (self.liveRaceLapSnapshot?.entries ?? []).filter(entry => entry.fantasy && entry.status !== 'DNF').sort((a, b) => a.position - b.position);
  }
  get selectedStrategyEntry(): RaceLapSnapshot['entries'][number] | undefined {
    const self = this as unknown as AppComponent;
    const drivers = self.strategyPlannerDrivers;
    return drivers.find(entry => entry.name === self.selectedStrategyDriver) ?? drivers[0];
  }
  get strategyLapsRemaining(): number { const self = this as unknown as AppComponent; return Math.max(0, (self.pendingRace?.totalLaps ?? self.liveRaceLap) - self.liveRaceLap); }
  get strategyPlannerOptions(): StrategyPlanOption[] {
    const self = this as unknown as AppComponent;
    const car = self.selectedStrategyEntry;
    if (!car || !self.pendingRace) return [];
    const remaining = self.strategyLapsRemaining;
    const snapshot = self.liveRaceLapSnapshot;
    const events = snapshot?.events.join(' ') ?? '';
    const neutralisation = self.neutralisationOnLap(self.pendingRace, self.liveRaceLap);
    const neutralised = !!neutralisation;
    const wet = self.rainOnLap(self.pendingRace, self.liveRaceLap);
    const pitLoss = neutralised ? (neutralisation === 'SAFETY CAR' ? 13.5 : 16) : 22.8;
    const tyreGainPerLap = Math.max(0, Math.min(1.05, (car.tyreAge - 3) * 0.075 + Math.min(0.5, carDamage.repairablePace(car.damage))));
    const benefit = tyreGainPerLap * remaining;
    const rival = snapshot?.entries.find(entry => entry.position === car.position - 1 && entry.status !== 'DNF');
    const gap = rival ? self.gapSeconds(rival.gap, car.gap) : 0;
    const undercutChance = car.tyreAge >= 5 && remaining >= 4;
    const pitNet = pitLoss - benefit;
    const pitDelta = pitNet < -4 ? 1 : pitNet > 12 ? -1 : 0;
    const options: StrategyPlanOption[] = [
      { key:'pit', title:'Pit now', subtitle:`Estimated pit loss ${pitLoss.toFixed(1)}s`, netSeconds:pitNet, positionDelta:pitDelta, risk:neutralised ? 'Low' : pitNet < 0 ? 'Medium' : 'High', reason:carDamage.repairablePace(car.damage) ? 'A new front wing makes this stop worth more than fresh tyres alone.' : benefit > pitLoss ? 'Fresh tyres may repay the pit loss over the remaining laps.' : 'The remaining distance may be too short to recover the full pit-lane loss.', actionLabel:'BOX THIS LAP' },
      { key:'stay', title:'Stay out', subtitle:'Keep current track position', netSeconds:Math.max(0, tyreGainPerLap * Math.min(3, remaining)), positionDelta:0, risk:car.tyreAge >= 9 || car.damage?.length ? 'High' : 'Low', reason:car.tyreAge >= 8 ? 'Avoid the immediate stop, but degradation could grow if the stint is stretched.' : 'Preserves track position and delays the pit loss; reassess after another lap.', actionLabel:'STAY OUT' },
      { key:'undercut', title:'Try the undercut', subtitle:'Pit now and attack on fresh tyres', netSeconds:pitNet - (undercutChance ? Math.min(2.5, remaining * 0.45) : 0), positionDelta:undercutChance && gap < 3 ? 1 : pitDelta, risk:undercutChance && gap < 3 ? 'Medium' : 'High', reason:undercutChance ? 'Tyre age and the gap to the car ahead create a possible undercut window.' : 'The tyre-age or race-distance window is weak, so the undercut is speculative.', actionLabel:'ATTEMPT UNDERCUT' },
      { key:'overcut', title:'Try the overcut', subtitle:'Stay out and push before stopping', netSeconds:Math.max(-1.5, tyreGainPerLap * Math.min(2, remaining) - (car.tyreAge >= 9 ? 2.5 : 0)), positionDelta:car.tyreAge < 8 && remaining > 3 ? 1 : 0, risk:car.tyreAge >= 9 ? 'High' : 'Medium', reason:'Works best if the current tyres still have pace and you can run in clear air while the rival pits.', actionLabel:'ATTEMPT OVERCUT' }
    ];
    if (wet) options.push({ key:'weather-pit', title:'Switch to intermediates', subtitle:'Weather-driven stop', netSeconds:pitLoss - (remaining > 3 ? 5 : 1), positionDelta:remaining > 3 ? 0 : -1, risk:/heavy rain|storm/i.test(events) ? 'Low' : 'Medium', reason:'The conditions suggest slicks may lose grip. The benefit depends on how wet the circuit becomes.', actionLabel:'BOX FOR INTERS' });
    // The same objects while nothing changed, so the page keeps its buttons and a press on one is not lost.
    return stable(self, 'strategy-options', options);
  }
  get strategyImpactComparison(): { baselineTitle: string; bestTitle: string; bestNet: number; difference: number; explanation: string } | null {
    const self = this as unknown as AppComponent;
    const options = self.strategyPlannerOptions;
    const stay = options.find(option => option.key === 'stay');
    if (!stay || options.length < 2) return null;
    const baselineSeconds = self.projectRemainingRaceSeconds('stay');
    const projections = options.map(option => ({ option, seconds: self.projectRemainingRaceSeconds(option.key) }));
    const ranked = projections.sort((a, b) => a.seconds - b.seconds);
    const best = ranked[0];
    if (!best) return null;
    const difference = best.seconds - baselineSeconds;
    const explanation = best.option.key === 'stay'
      ? 'The lap-by-lap projection favours staying out under the current snapshot. This is not a full race replay and cannot guarantee finishing positions. Reassess after another lap or if weather or neutralisation changes.'
      : difference < 0
        ? `${best.option.title} projects ${Math.abs(difference).toFixed(1)} seconds faster than staying out over the remaining laps, while accounting for likely rival pit windows and rejoin traffic.`
        : `${best.option.title} is the fastest projected alternative after modelling tyre wear, pit loss, rival pit windows and rejoin traffic, but it does not beat staying out in this snapshot.`;
    return { baselineTitle: stay.title, bestTitle: best.option.title, bestNet: best.seconds - baselineSeconds, difference, explanation };
  }
  /** Compare every car on a common race-time baseline with per-car tyre wear and likely stops. */
  get projectedFinishingOrder(): { name: string; currentPosition: number; projectedPosition: number; change: number; projectedGap: number; isSelected: boolean }[] {
    const self = this as unknown as AppComponent;
    const snapshot = self.liveRaceLapSnapshot;
    const selected = self.selectedStrategyEntry;
    if (!snapshot?.entries?.length || !selected) return [];
    const laps = Math.max(0, self.strategyLapsRemaining);
    const neutralisation = self.pendingRace ? self.neutralisationOnLap(self.pendingRace, self.liveRaceLap) : '';
    const neutralised = !!neutralisation;
    const wet = !!self.pendingRace && self.rainOnLap(self.pendingRace, self.liveRaceLap);
    const selectedOption = self.strategyImpactComparison
      ? self.strategyPlannerOptions.find(option => option.title === self.strategyImpactComparison?.bestTitle)?.key ?? 'stay'
      : 'stay';
    const pitLoss = neutralised ? (neutralisation === 'SAFETY CAR' ? 13.5 : 16) : 22.8;
    const rows = snapshot.entries.filter(entry => entry.status !== 'DNF').map(entry => {
      const isSelected = entry.name === selected.name;
      const baseLap = Math.max(70, entry.baseLapSeconds ?? entry.lapSeconds ?? 90);
      let age = Math.max(0, entry.tyreAge ?? 0);
      let condition = Math.max(0, Math.min(100, entry.tyreConditionPercent ?? (100 - age * 5)));
      let total = Math.max(0, self.gapSeconds('0', entry.gap));
      let pitStops = Math.max(0, entry.pitStops ?? 0);
      const targetStops = laps >= 10 && pitStops === 0 ? 1 : pitStops;
      for (let lap = 1; lap <= laps; lap++) {
        const selectedPit = isSelected && ['pit', 'undercut', 'weather-pit'].includes(selectedOption) && lap === 1;
        const selectedOvercut = isSelected && selectedOption === 'overcut' && lap === Math.min(2, laps);
        // Rivals with old tyres and sufficient distance remaining are assigned a plausible single stop.
        const rivalLikelyPit = !isSelected && pitStops < targetStops && age + 1 >= 8 && laps - lap >= 3;
        const shouldPit = selectedPit || selectedOvercut || rivalLikelyPit;
        if (shouldPit) {
          total += pitLoss;
          pitStops += 1;
          age = 0;
          condition = 100;
        }
        const wearRate = wet ? 3.8 : 2.8;
        const adjustedWearRate = wearRate * (entry.fantasy && self.careerStarted ? self.developmentPackageWearMultiplier : 1);
        const degradation = Math.max(0, 100 - condition) * 0.025 + age * 0.045;
        const warmup = shouldPit ? 0.28 : 0;
        // Traffic is estimated from current proximity; it is deliberately bounded to avoid fake precision.
        const nearestPositionGap = Math.min(...snapshot.entries.filter(other => other.name !== entry.name && other.status !== 'DNF').map(other => Math.abs(other.position - entry.position)), 99);
        const traffic = nearestPositionGap <= 1 ? 0.18 : nearestPositionGap === 2 ? 0.07 : 0;
        const cleanAir = isSelected && selectedOption === 'overcut' && lap === 1 ? -0.2 : 0;
        total += baseLap + degradation + warmup + traffic + cleanAir;
        age += 1;
        condition = Math.max(0, condition - adjustedWearRate);
      }
      return { name: entry.name, currentPosition: entry.position, projectedTime: total, isSelected };
    }).sort((a, b) => a.projectedTime - b.projectedTime || a.currentPosition - b.currentPosition);
    const leaderTime = rows[0]?.projectedTime ?? 0;
    return rows.map((row, index) => ({
      name: row.name,
      currentPosition: row.currentPosition,
      projectedPosition: index + 1,
      change: row.currentPosition - (index + 1),
      projectedGap: Math.max(0, row.projectedTime - leaderTime),
      isSelected: row.isSelected
    }));
  }
  get recommendedStrategyKey(): StrategyPlanOption['key'] {
    const self = this as unknown as AppComponent;
    const options = self.strategyPlannerOptions;
    if (!options.length) return 'stay';
    return [...options].sort((a, b) => (a.netSeconds + (a.risk === 'High' ? 2 : a.risk === 'Medium' ? 0.5 : 0)) - (b.netSeconds + (b.risk === 'High' ? 2 : b.risk === 'Medium' ? 0.5 : 0)))[0]?.key ?? 'stay';
  }
  /** The lap being shown; before lights out, the starting grid. */
  get liveRaceLapSnapshot(): RaceLapSnapshot | undefined {
    const self = this as unknown as AppComponent;
    const firstLap = self.pendingRace?.liveSnapshots?.[0];
    if (self.liveRaceLap < 1) return firstLap && startingGridSnapshot(firstLap);
    return self.pendingRace?.liveSnapshots?.[self.liveRaceLap - 1];
  }
  get liveRaceProgress(): number { const self = this as unknown as AppComponent; return self.pendingRace?.totalLaps ? self.liveRaceLap / self.pendingRace.totalLaps * 100 : 0; }
  get livePitWallBrief(): { title: string; detail: string } {
    const self = this as unknown as AppComponent;
    const cars = self.strategyPlannerDrivers;
    const car = cars.find(entry => entry.name === self.selectedStrategyDriver) ?? cars[0];
    if (!car) return { title: 'No active fantasy cars', detail: 'Your engineer will provide a strategy read when a drafted driver is running.' };
    const remaining = self.strategyLapsRemaining;
    if (self.pendingRace && self.liveRaceLap > 0 && !remaining) return { title: 'Chequered flag', detail: 'The race is over. Confirm the results to continue.' };
    const options = self.strategyPlannerOptions;
    const best = [...options].sort((a,b) => (a.netSeconds + (a.risk === 'High' ? 2 : a.risk === 'Medium' ? 0.5 : 0)) - (b.netSeconds + (b.risk === 'High' ? 2 : b.risk === 'Medium' ? 0.5 : 0)))[0];
    const tyreState = car.tyreConditionPercent == null ? `${car.tyreAge}-lap-old ${car.tyre} tyres` : `${Math.round(car.tyreConditionPercent)}% estimated tyre condition on ${car.tyre}`;
    if (self.pendingRaceDecision) return { title: `${self.pendingRaceDecision.title} · decision required`, detail: `${tyreState}. Resolve the race-control prompt before advancing to the next lap.` };
    if (remaining <= 3 && best?.key !== 'weather-pit') return { title: `${car.name}: bring it home`, detail: `${tyreState}. ${remaining} lap${remaining === 1 ? '' : 's'} to go: a stop no longer pays off.` };
    if (best && best.key !== 'stay') return { title: `${car.name}: ${best.title}`, detail: `${tyreState}. Engineer estimate: ${best.netSeconds > 0 ? '+' : ''}${best.netSeconds.toFixed(1)}s net time impact, ${best.risk.toLowerCase()} risk. Open pit options to compare alternatives.` };
    return { title: `${car.name}: stay out for now`, detail: `${tyreState}. Current estimates favour preserving track position; reassess if tyre wear, weather or a Safety Car changes.` };
  }
  get liveEngineerRecommendation(): { level: 'urgent' | 'opportunity' | 'monitor'; title: string; detail: string; action: string } | null {
    const self = this as unknown as AppComponent;
    const snapshot = self.liveRaceLapSnapshot;
    if (!snapshot || self.liveRaceLap < 2) return null;
    const cars = snapshot.entries.filter(entry => entry.fantasy && entry.status !== 'DNF');
    if (self.pendingRace && self.neutralisationOnLap(self.pendingRace, snapshot.lap)) {
      return { level: 'opportunity', title: 'Safety Car: pit window open', detail: 'The pit-stop time loss is usually lower under neutralisation. Compare a stop now against staying out before committing.', action: 'COMPARE PIT OPTIONS' };
    }
    if (self.pendingRace && self.rainOnLap(self.pendingRace, snapshot.lap) && cars.some(car => car.tyre !== 'Intermediate' && car.tyre !== 'Wet')) {
      return { level: 'urgent', title: 'Weather watch: review tyre choice', detail: 'Conditions may be changing. Check the forecast and compare an immediate switch to intermediates or wets with staying on slicks.', action: 'REVIEW STRATEGY' };
    }
    const worn = cars.find(car => (car.tyreConditionPercent ?? 100) <= 42 && (self.pendingRace?.totalLaps ?? 0) - snapshot.lap >= 3);
    if (worn) {
      return { level: 'urgent', title: `${worn.name}: tyre degradation warning`, detail: `Tyre condition is down to ${Math.round(worn.tyreConditionPercent ?? 0)}% with ${Math.max(0, (self.pendingRace?.totalLaps ?? snapshot.lap) - snapshot.lap)} laps remaining. A stop may prevent further pace loss; check traffic and pit loss.`, action: 'COMPARE PIT OPTIONS' };
    }
    const undercut = snapshot.entries.filter(car => car.fantasy && car.status !== 'DNF' && car.position > 1 && car.tyreAge >= 5).find(car => {
      const ahead = snapshot.entries.find(entry => entry.status !== 'DNF' && entry.position === car.position - 1);
      return !!ahead && car.elapsedSeconds != null && ahead.elapsedSeconds != null && car.elapsedSeconds - ahead.elapsedSeconds >= 0 && car.elapsedSeconds - ahead.elapsedSeconds <= 2.5 && ahead.tyreAge >= car.tyreAge - 3;
    });
    if (undercut) {
      const ahead = snapshot.entries.find(entry => entry.status !== 'DNF' && entry.position === undercut.position - 1)!;
      const gap = (undercut.elapsedSeconds ?? 0) - (ahead.elapsedSeconds ?? 0);
      return { level: 'opportunity', title: `${undercut.name}: undercut opportunity`, detail: `${ahead.name} is only ${gap.toFixed(1)}s ahead and your tyres are ${undercut.tyreAge} laps old. Pitting now could gain time on fresh tyres, but traffic on rejoin is the key risk.`, action: 'COMPARE UNDERCUT' };
    }
    return { level: 'monitor', title: 'No clear strategic advantage yet', detail: 'The engineer is monitoring tyre life, gaps, weather and neutralisations. Reassess next lap as the picture changes.', action: 'REVIEW PIT OPTIONS' };
  }
  /** The last lap is done and the result waits to be saved. */
  get liveRaceOver(): boolean {
    const self = this as unknown as AppComponent;
    if (!self.liveRaceActive || !self.pendingRace) return false;
    // Older saved races have no lap count: fall back to the circuit, never to zero.
    const totalLaps = self.pendingRace.totalLaps || self.circuitRaceLaps(self.pendingRace.name);
    return totalLaps > 0 && self.liveRaceLap >= totalLaps;
  }
  get liveFantasyPositions(): string {
    const self = this as unknown as AppComponent;
    const entries = self.liveRaceLapSnapshot?.entries.filter(entry => entry.fantasy) ?? [];
    return entries.length ? entries.map(entry => `P${entry.position}`).join(' · ') : '—';
  }
  get autoRaceHandleActive(): boolean { const self = this as unknown as AppComponent; return self.autoRaceHandle !== null; }
  /** The weather right now. Rain that is still to come is only shown as the forecast chance, never as a lap. */
  get liveWeatherLabel(): string {
    const self = this as unknown as AppComponent;
    const race = self.pendingRace;
    if (!race) return 'Dry';
    if (self.rainOnLap(race, Math.max(1, self.liveRaceLap))) return /heavy/i.test(race.weather ?? '') ? 'Heavy rain' : 'Rain';
    return `Dry · ${race.forecastUsed?.[2]?.rainChance ?? 0}% chance of rain`;
  }
  /** Overtakes completed up to the lap being shown, so the live header never reveals the final count. */
  /** Your own cars in the current live lap, shown above the timing tower so they never scroll out of view. */
  get liveOwnCars() { const self = this as unknown as AppComponent; return (self.liveRaceLapSnapshot?.entries ?? []).filter(entry => entry.fantasy); }
  get liveOvertakesSoFar(): number { const self = this as unknown as AppComponent; return (self.liveRaceLapSnapshot?.events ?? []).filter(event => /completes an aggressive overtake|overtakes .+ on lap \d+ after gaining time/i.test(event)).length; }
  get liveRaceEvents(): string[] {
    const self = this as unknown as AppComponent;
    // The newest race event should be visible immediately without scrolling.
    return [...(self.liveRaceLapSnapshot?.events ?? [])].reverse();
  }
  get liveRaceControlEvent(): string | null {
    const self = this as unknown as AppComponent;
    const events = self.liveRaceLapSnapshot?.events ?? [];
    const important = events.filter(event => /red flag|safety car|virtual safety car|\bvsc\b|yellow flag|yellow flags|rain starts|rain arrives|track clear|weather|intermediate tyres|wet conditions/i.test(event));
    return important.length ? important[important.length - 1] : null;
  }
}
