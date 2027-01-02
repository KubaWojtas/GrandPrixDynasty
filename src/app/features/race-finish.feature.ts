import { grandPrixPoints } from '../domain/sprint-weekends';
import { announcedTimePenalties, penaltyOutcomes, refreshGaps } from '../domain/classification';
import * as carDamage from '../domain/car-damage';
import * as livePitPlan from '../domain/live-pit-plan';
import * as pitWall from '../domain/pit-wall';
import * as raceEngineer from '../domain/race-engineer';
import type { RainChoice } from './race-weather.feature';
import type {
  RaceDecision,
  Result,
  Race } from '../app.models';
import type { AppComponent, RacePlaybackSpeed } from '../app.component';

/** Playback speed is a preference of this browser, not part of a career. */
// The key changed when 1× slowed to six seconds a lap, so an old saved speed does not carry over.
const PLAYBACK_SPEED_KEY = 'grand-prix-dynasty-race-speed-v2';

/** Chance that teammates touch when allowed to race each other, and when one ignores team orders. */
const TEAMMATE_CONTACT_RACING = 0.1;
const TEAMMATE_CONTACT_DEFIANT = 0.25;

/**
 * Race decisions, auto race, finishing, settlement and living-world pulse.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
/** How long one lap takes on screen at 1× playback, in milliseconds: six seconds, slow enough to follow the cars. */
export const RACE_LAP_MS = 6000;
/** Time between two start lights, and from the fifth light to lights out. */
const START_LIGHT_MS = 700;

export class RaceFinishFeature {
  openRaceDecision(this: AppComponent, kind: 'safety-car' | 'vsc' | 'rain' | 'damage' | 'team-orders' | 'strategy', event: string): void {
    const key = `${kind}:${this.liveRaceLap}`;
    if (this.handledRaceDecisionKeys.includes(key) || !this.fantasyDriverAssets.length) return;
    // One call per neutralisation: a Safety Car or VSC reported again within three laps is the same period.
    if ((kind === 'safety-car' || kind === 'vsc') && this.handledRaceDecisionKeys.some(handled => { const [handledKind, handledLap] = handled.split(':'); return (handledKind === 'safety-car' || handledKind === 'vsc') && this.liveRaceLap - Number(handledLap) <= 3; })) return;
    if (this.autoRaceHandle) this.racePlaybackResumes = true;
    this.stopAutoRace();
    const damagedName = kind === 'damage' ? (event.match(/^DAMAGE: (.*?) has/)?.[1] ?? undefined) : undefined;
    const strategyDriver = kind === 'strategy' ? (event.match(/UNDERCUT WINDOW: (.*?) is /i)?.[1] ?? undefined) : undefined;
    if (strategyDriver) this.selectedStrategyDriver = strategyDriver;
    this.pendingRaceDecision = kind === 'safety-car'
      ? {kind, event, lap:this.liveRaceLap, title:'Safety Car: make the call', description:'Pit-stop losses are reduced while the field is neutralised. Do you trade track position for fresh tyres, or stay out?'}
      : kind === 'vsc'
        ? {kind, event, lap:this.liveRaceLap, title:'Virtual Safety Car: pit or stay out?', description:'The field is controlled at reduced speed, but it does not bunch up like a full Safety Car. A stop is cheaper than under green flags, but track position still matters.'}
      : kind === 'rain'
        ? {kind, event, lap:this.liveRaceLap, ...this.rainDecisionText()}
        : kind === 'damage'
          ? {kind, event, lap:this.liveRaceLap, title:'Front-wing damage reported', description:`${damagedName ?? 'One of your drivers'} has a damaged front wing and loses about ${this.wingRepairGain(damagedName).toFixed(1)}s a lap. Fit a new one in the pits, or stay out and live with it.`, driverName:damagedName}
          : kind === 'team-orders'
            ? {kind, event, lap:this.liveRaceLap, title:this.driverContractPolitics && ['conflict','transfer-demand'].includes(this.driverContractPolitics.phase) ? 'Garage politics reaches the track' : 'Your drivers are fighting', description:this.driverContractPolitics && ['conflict','transfer-demand'].includes(this.driverContractPolitics.phase) ? `${this.driverContractPolitics.affectedDriver} feels overlooked in favour of ${this.driverContractPolitics.favouredDriver}. A strict order may be ignored; letting them race risks contact, while backing the lead car may deepen the dispute.` : 'They are close on track. Keep the order, or let them fight for it?'}
            : {kind, event, lap:this.liveRaceLap, title:`${strategyDriver?.split(' ').slice(-1)[0] ?? 'Your driver'} can try an undercut`, description:'He is close to the car ahead and his tyres are getting old. A stop now could win the place.', driverName:strategyDriver};
  }
  /** The engineer's call for each of your running cars, in race order. The rules live in domain/pit-wall.ts. */
  neutralisedPitCallsForCars(this: AppComponent): pitWall.PitCall[] {
    const cars = (this.liveRaceLapSnapshot?.entries ?? []).filter(entry => entry.fantasy && entry.status !== 'DNF').sort((a,b) => a.position - b.position);
    return pitWall.neutralisedPitCalls(cars, Math.max(0, (this.pendingRace?.totalLaps ?? 0) - this.liveRaceLap), this.rainExpectedIn(this.pendingRace, this.liveRaceLap));
  }
  /** Whether a Safety Car or VSC button is the one the engineer advises, so the highlight never contradicts the advice. */
  isRecommendedPitChoice(this: AppComponent, kind: 'safety-car' | 'vsc', choice: pitWall.NeutralisedPitChoice): boolean {
    return pitWall.recommendedPitChoice(kind, this.neutralisedPitCallsForCars()) === choice;
  }
  /** The engineer's recommendation in words. */
  neutralisedPitCall(this: AppComponent, kind: 'safety-car' | 'vsc'): string {
    const calls = this.neutralisedPitCallsForCars();
    if (!calls.length) return 'No car of yours is still running.';
    const both = calls.every(call => call.box) ? 'Box both cars' : calls.every(call => !call.box) ? 'Stay out with both cars' : calls.map(call => `${call.box ? 'box' : 'stay out with'} ${call.name}`).join(', ');
    const label = kind === 'vsc' ? 'under the VSC' : 'under the Safety Car';
    return `${both.charAt(0).toUpperCase() + both.slice(1)} ${label}: ${calls.map(call => `${call.name}, ${call.reason}`).join('; ')}.`;
  }
  vscPitAdvice(this: AppComponent): string {
    const current = this.liveRaceLapSnapshot;
    const cars = (current?.entries ?? []).filter(entry => entry.fantasy && entry.status !== 'DNF').sort((a,b) => a.position - b.position);
    const gap = cars.length > 1 && cars[0].elapsedSeconds != null && cars[1].elapsedSeconds != null
      ? ` Your two cars are ${Math.abs(cars[1].elapsedSeconds - cars[0].elapsedSeconds).toFixed(1)}s apart.` : '';
    return `Estimated VSC pit-lane loss: about 16s, compared with roughly 22s under green flags. The pack does not bunch up, so rejoining traffic and gaps still matter.${gap}`;
  }

  safetyCarPitAdvice(this: AppComponent): string {
    const current = this.liveRaceLapSnapshot;
    const cars = (current?.entries ?? []).filter(entry => entry.fantasy && entry.status !== 'DNF').sort((a,b) => a.position - b.position);
    const pitLoss = 13.5;
    const greenFlagLoss = 22;
    const saved = greenFlagLoss - pitLoss;
    if (!cars.length) return `Estimated pit-lane loss under Safety Car: about ${pitLoss.toFixed(1)}s, roughly ${saved.toFixed(1)}s less than a green-flag stop. Actual position loss depends on the gaps to other cars.`;
    const positions = cars.map(car => `${car.name} P${car.position}`).join(' and ');
    const gapInfo = cars.length > 1 && cars[1].elapsedSeconds != null && cars[0].elapsedSeconds != null
      ? ` Your two cars are ${(cars[1].elapsedSeconds - cars[0].elapsedSeconds).toFixed(1)}s apart. ` : ' ';
    return `Engineer estimate: a Safety Car stop costs about ${pitLoss.toFixed(1)}s of pit-lane time versus about ${greenFlagLoss.toFixed(1)}s under green flags (saving ~${saved.toFixed(1)}s).${gapInfo}Current order: ${positions}. This is an estimate, not a guaranteed number of places lost; traffic and the pack gaps decide where each car rejoins.`;
  }

  applyRaceDecision(this: AppComponent, choice: 'pit' | 'pit-leader' | 'pit-trailer' | 'stay' | RainChoice | 'repair' | 'limp' | 'hold' | 'race' | 'help' | 'ignore'): void {
    if (!this.pendingRace || !this.pendingRaceDecision) return;
    const decision = this.pendingRaceDecision;
    const key = `${decision.kind}:${decision.lap}`;
    const snapshots = this.pendingRace.liveSnapshots ?? [];
    const current = snapshots[decision.lap - 1];
    if (!current) { this.pendingRaceDecision = null; return; }
    // Decisions change the lap that was just driven and the pit plan. The next laps are calculated from there.
    const ownCars = current.entries.filter(entry => entry.fantasy && entry.status !== 'DNF').sort((a,b) => a.position-b.position);
    const neutralisation = decision.kind === 'safety-car' ? 'SAFETY CAR' : decision.kind === 'vsc' ? 'VIRTUAL SAFETY CAR' : '';
    if (decision.kind === 'team-orders') {
      const [leading, trailing] = ownCars;
      if (leading && trailing) {
        this.pendingRace.holdTeammates = choice === 'hold' || choice === 'help';
        if (choice === 'help') {
          // The trailing car backs off and gives the car ahead a clear lap.
          trailing.elapsedSeconds = (trailing.elapsedSeconds ?? 0) + 1;
          leading.elapsedSeconds = (leading.elapsedSeconds ?? 0) - 0.4;
        } else if (choice === 'race' || choice === 'ignore') {
          // A seeded risk roll makes teammate contact possible but never guaranteed.
          const raceSeed = this.hashRandom(`team-contact-${this.pendingRace.round}-${decision.lap}-${leading.name}-${trailing.name}-${choice}`);
          const defiance = choice === 'ignore' && this.driverContractPolitics?.affectedDriver === trailing.name;
          // Teammates know each other's moves: contact is rare (1 in 10), more likely when a driver defies orders.
          if (raceSeed() < (defiance ? TEAMMATE_CONTACT_DEFIANT : TEAMMATE_CONTACT_RACING)) {
            trailing.elapsedSeconds = (trailing.elapsedSeconds ?? 0) + 3;
            trailing.damage = carDamage.addDamage(trailing.damage, carDamage.createDamage('front-wing', raceSeed() < 0.6 ? 'light' : 'medium', raceSeed(), decision.lap));
            const contactEvent = `TEAMMATE CONTACT: ${trailing.name} and ${leading.name} touch on lap ${decision.lap} while racing; ${trailing.name} damages the front wing and loses time.`;
            this.pendingRace.raceEvents = [...(this.pendingRace.raceEvents ?? []), contactEvent];
            for (const future of snapshots) if (future.lap >= decision.lap) future.events = [...future.events, contactEvent];
          } else if (defiance) {
            [leading.elapsedSeconds, trailing.elapsedSeconds] = [trailing.elapsedSeconds, leading.elapsedSeconds];
          }
        }
      }
    } else if (decision.kind === 'damage') {
      const car = ownCars.find(entry => entry.name === decision.driverName);
      if (car && choice === 'repair') this.boxOwnCar(car, decision.lap);
    } else if (decision.kind === 'rain') {
      this.applyRainChoice(choice as RainChoice, decision.lap);
    } else if (choice !== 'stay') {
      const boxed = choice === 'pit-leader' ? ownCars.slice(0, 1) : choice === 'pit-trailer' ? ownCars.slice(-1) : ownCars;
      for (const car of boxed) this.boxOwnCar(car, decision.lap, undefined, neutralisation);
    }
    this.reorderLiveLap(current);
    if (decision.kind === 'team-orders' && choice === 'ignore' && this.driverContractPolitics && ['conflict','transfer-demand'].includes(this.driverContractPolitics.phase)) {
      const affected = this.driverContractPolitics.affectedDriver;
      this.driverMorale[affected] = Math.max(0, this.driverMoraleValue(affected) - 2);
      this.driverRelation(affected).loyalty = Math.max(0, this.driverRelation(affected).loyalty - 2);
      const pair = this.teammateRelationship();
      if (pair) { pair.friction = Math.min(100, pair.friction + 4); pair.trust = Math.max(0, pair.trust - 3); pair.incidents++; }
      const note = `${affected} ignored the team's instruction during the race, openly challenging the garage hierarchy. The refusal increased teammate friction and damaged trust.`;
      this.driverRelationsNews = [note, ...this.driverRelationsNews].slice(0, 12);
      this.recordDriverMemory(affected, 'team-orders', note, 'negative');
      this.addCareerMail('management', 'Race operations', 'Team orders ignored on track', note, decision.lap);
      this.driverContractPolitics.lastOutcome = note;
    }
    const decisionEvent = `TEAM DECISION: ${decision.kind === 'vsc' ? (choice === 'pit' ? 'both drivers boxed during the Virtual Safety Car' : 'drivers stayed out during the Virtual Safety Car') : choice === 'pit' ? 'both drivers boxed under Safety Car' : choice === 'pit-leader' ? 'leading fantasy driver boxed under Safety Car while the other stayed out' : choice === 'pit-trailer' ? 'trailing fantasy driver boxed under Safety Car while the leader stayed out' : choice === 'stay' ? 'drivers stayed out under Safety Car' : choice === 'intermediate' ? 'drivers switched to intermediate tyres' : choice === 'wet' ? 'drivers switched to full wet tyres' : choice === 'slicks' ? 'drivers switched back to slick tyres' : choice === 'split' ? 'one car changed tyres for the weather while the other stayed out' : choice === 'stay-slicks' ? 'drivers kept their tyres in the changing weather' : choice === 'repair' ? `${decision.driverName} pitted for a replacement front wing` : choice === 'limp' ? `${decision.driverName} stayed out with front-wing damage` : choice === 'hold' ? 'drivers were ordered to hold position' : choice === 'help' ? 'the trailing driver was asked to support the leading teammate' : choice === 'ignore' ? 'the unhappy driver ignored the team instruction and raced their teammate' : 'drivers were allowed to race'}. Pit timing now affects elapsed time, including rejoin traffic and tyre warm-up.`;
    this.pendingRace.raceEvents = [...(this.pendingRace.raceEvents ?? []), decisionEvent];
    for (const snap of snapshots) if (snap.lap >= decision.lap) snap.events = [...snap.events, decisionEvent];
    this.handledRaceDecisionKeys = [...this.handledRaceDecisionKeys, key];
    this.pendingRaceDecision = null;
    this.save();
    this.resumeRacePlayback();
  }

  autoRace(this: AppComponent): void {
    if (this.autoRaceHandle) { this.stopAutoRace(); this.showFinish(); return; }
    if (!this.pendingRace || this.pendingRaceDecision) return;
    if (this.liveRaceLap === 0) { this.runStartLights(); return; }
    if (this.liveRaceOver) { this.showFinish(); return; }
    // The cars finished their lap while the race stood still, so the next lap starts at once.
    this.startRaceClock();
    if (!this.racePlaybackHold) this.nextRaceLap();
  }
  /** Drives a lap every time the last one is over. After the last lap it stops, and the race is over. */
  startRaceClock(this: AppComponent): void {
    this.autoRaceHandle = setInterval(() => {
      if (this.films.length) { this.lapWaitsForFilm = true; return; }
      // The finish waits until you are back on the page.
      if (this.onLastLap() && this.racePlaybackHold) return;
      // Never keep an auto-play timer running while a race-control
      // decision is waiting for the player; resume only after an explicit action.
      if (!this.liveRaceActive || !this.pendingRace || this.liveRaceLap >= (this.pendingRace.totalLaps ?? 0) || this.pendingRaceDecision) {
        this.stopAutoRace();
        this.showFinish();
        return;
      }
      if (!this.racePlaybackHold) this.nextRaceLap();
    }, RACE_LAP_MS / this.racePlaybackSpeed);
  }
  /** Your race is ready and the cars wait on the grid: the headline shows the start lights. */
  onStartLine(this: AppComponent): boolean { return this.activeTab === 'race' && this.liveRaceActive && this.liveRaceLap === 0; }
  /** Five red lights come on one by one and go out together. Then the cars leave the grid at once. */
  runStartLights(this: AppComponent): void {
    this.autoRaceHandle = setInterval(() => {
      if (!this.liveRaceActive || !this.pendingRace) { this.stopAutoRace(); return; }
      if (this.racePlaybackHold) return;
      if (this.startLights < 5) { this.startLights++; return; }
      this.nextRaceLap();
      // Lap 1 can bring a decision, and that already stopped the clock.
      if (this.autoRaceHandle) { this.stopAutoRace(); this.startRaceClock(); }
    }, START_LIGHT_MS);
  }
  /** Carries on after a decision, if the race was playing when it stopped. */
  resumeRacePlayback(this: AppComponent): void {
    this.showFinish();
    if (this.raceFastForwarding || this.autoRaceHandle || !this.racePlaybackResumes || !this.pendingRace || this.liveRaceLap >= (this.pendingRace.totalLaps ?? 0)) return;
    this.autoRace();
  }
  setRacePlaybackSpeed(this: AppComponent, speed: RacePlaybackSpeed): void {
    this.racePlaybackSpeed = speed;
    try { localStorage.setItem(PLAYBACK_SPEED_KEY, String(speed)); } catch { /* The speed still applies to this race. */ }
    // The start lights keep their own pace; the speed counts from lap 1.
    if (this.autoRaceHandle && this.liveRaceLap > 0) { this.stopAutoRace(); this.startRaceClock(); }
  }
  savedPlaybackSpeed(this: AppComponent): RacePlaybackSpeed {
    try { const speed = Number(localStorage.getItem(PLAYBACK_SPEED_KEY)); return ([0.5, 2, 4, 8] as number[]).includes(speed) ? speed as RacePlaybackSpeed : 1; } catch { return 1; }
  }
  /** Plays laps in one go until you have to decide something, or until the chequered flag. */
  skipToNextDecision(this: AppComponent): void {
    if (!this.pendingRace || this.pendingRaceDecision) return;
    const wasPlaying = this.autoRaceHandle !== null;
    this.stopAutoRace();
    this.fastForwardRace(() => !!this.pendingRaceDecision);
    this.racePlaybackResumes = wasPlaying;
    this.showFinish();
    this.save();
  }
  /** Plays the laps that are left, with your engineer making every decision. */
  playRestOfRace(this: AppComponent): void {
    this.fastForwardRace(() => { if (this.pendingRaceDecision) this.letEngineerDecide(); return false; });
  }
  fastForwardRace(this: AppComponent, stop: () => boolean): void {
    this.raceFastForwarding = true;
    try {
      while (this.pendingRace && this.liveRaceLap < (this.pendingRace.totalLaps ?? 0) && !stop()) {
        const lap = this.liveRaceLap;
        this.nextRaceLap();
        if (this.liveRaceLap === lap) break;
      }
      stop();
    } finally { this.raceFastForwarding = false; }
  }
  /** Your engineer answers the open decision. The rules live in domain/race-engineer.ts. */
  letEngineerDecide(this: AppComponent): void {
    const decision = this.pendingRaceDecision, race = this.pendingRace;
    if (!decision || !race) return;
    const { situation, subject } = this.engineerSituation(decision, race);
    switch (decision.kind) {
      case 'safety-car': case 'vsc': return this.applyRaceDecision(raceEngineer.neutralisationCall(situation));
      case 'damage': return this.applyRaceDecision(raceEngineer.damageCall({ ...situation, damage: subject?.damage }));
      case 'strategy': return this.resolveEngineerStrategy(raceEngineer.undercutCall(situation));
      case 'team-orders': return this.applyRaceDecision('hold');
      case 'trouble': case 'radio': case 'red-flag': case 'place': case 'rival': return this.answerRaceCall(this.raceCall()?.options.find(option => option.pick)?.choice ?? 'push');
      case 'rain': {
        if (raceEngineer.rainCall(situation) === 'box') return this.applyRaceDecision(this.rainDecisionOptions()[0].choice);
        this.handledRaceDecisionKeys = [...this.handledRaceDecisionKeys, `rain:${decision.lap}`];
        this.pendingRaceDecision = null;
      }
    }
  }
  /** What the engineer looks at before he answers a question, and the car it is about. */
  engineerSituation(this: AppComponent, decision: RaceDecision, race: Race) {
    const cars = (this.liveRaceLapSnapshot?.entries ?? []).filter(entry => entry.fantasy && entry.status !== 'DNF').sort((a,b) => a.position-b.position);
    const planned = (car: typeof cars[number] | undefined) => car ? livePitPlan.nextPlannedStop(race.liveSnapshots ?? [], car, decision.lap + 1, car.pitStops, car.tyre).lap - decision.lap : Number.POSITIVE_INFINITY;
    const subject = cars.find(car => car.name === decision.driverName);
    const situation: raceEngineer.EngineerSituation = { cars, lapsRemaining: (race.totalLaps ?? 0) - decision.lap, rainIn: this.rainExpectedIn(race, decision.lap),
      lapsToPlannedStop: decision.kind === 'rain' ? Math.max(...this.carsForRainCall().map(planned), 0) : planned(subject) };
    return { situation, subject };
  }
  stopAutoRace(this: AppComponent): void { this.startLights = 0; if (this.autoRaceHandle) { clearInterval(this.autoRaceHandle); this.autoRaceHandle = null; } }
  finishRace(this: AppComponent): void {
    if (!this.pendingRace || this.pendingRaceDecision) return;
    this.stopAutoRace();
    this.films = []; this.lapWaitsForFilm = false;
    // Laps that were not shown yet are still raced, from the positions on screen.
    this.playRestOfRace();
    const race = this.pendingRace; this.applyFinalSnapshotClassification(race); this.pendingRace = null; this.pendingRaceDecision = null; this.liveRaceActive = false;
    if (race.sprintRace) { this.finishSprint(race); this.toast = `${this.lowerLeague ? race.name.replace('Grand Prix', 'sprint race') : race.name} classified`; setTimeout(() => this.toast = '', 3600); return; }
    this.commitRace(race);
    this.restoreRaceDaySubstitution();
    this.lastRaceSummary = this.latestRace ?? null;
    this.raceSummaryView = 'results';
    // The podium opens over the results page, where the debrief stays available afterwards. Simulated races skip it.
    this.showRaceSummary = true;
    this.showTable();
    this.showSeasonSummary = false;
    if (this.latestRace) this.openRace(this.latestRace);
    this.save();
    this.toast = `${this.lowerLeague ? race.name.replace('Grand Prix', 'feature race') : race.name} classified`;
    setTimeout(() => this.toast = '', 3600);
  }
  applyFinalSnapshotClassification(this: AppComponent, race: Race): void {
    const finalSnapshot = race.liveSnapshots?.[race.liveSnapshots.length - 1];
    if (!finalSnapshot) return;
    const all = [...race.results, ...race.fantasyResults];
    const byKey = new Map(finalSnapshot.entries.map(entry => [`${entry.fantasy ? 'F' : 'R'}:${entry.name}`, entry]));
    // Classification is derived from the final live snapshot. Retirements are always
    // classified behind finishers, and elapsed time breaks ties in live position data.
    const snapshotFor = (result: Result) => byKey.get(`${result.fantasy ? 'F' : 'R'}:${result.name}`);
    all.forEach(result => {
      const snapshot = snapshotFor(result);
      if (snapshot?.status === 'DNF') result.status = 'DNF';
    });
    // The laps hold the time on the road; penalties from the stewards are added after the chequered flag.
    const penalties = announcedTimePenalties(finalSnapshot.events);
    const roadTime = (result: Result) => snapshotFor(result)?.elapsedSeconds;
    const officialTime = (result: Result) => { const time = roadTime(result); return time == null ? undefined : time + (penalties.get(result.name) ?? 0); };
    const orderBy = (timeOf: (result: Result) => number | undefined) => all.sort((a,b) => {
      const aSnap = snapshotFor(a), bSnap = snapshotFor(b);
      const aDnf = a.status === 'DNF' || aSnap?.status === 'DNF';
      const bDnf = b.status === 'DNF' || bSnap?.status === 'DNF';
      if (aDnf !== bDnf) return aDnf ? 1 : -1;
      const elapsedA = timeOf(a), elapsedB = timeOf(b);
      if (elapsedA != null && elapsedB != null && elapsedA !== elapsedB) return elapsedA - elapsedB;
      return (aSnap?.position ?? a.position ?? 999) - (bSnap?.position ?? b.position ?? 999);
    });
    const onTheRoad = orderBy(roadTime).map(result => result.name);
    orderBy(officialTime);
    all.forEach((result,index) => {
      const snapshot = snapshotFor(result);
      result.position = index + 1;
      result.pitStops = snapshot?.pitStops ?? result.pitStops;
      if (snapshot) result.strategy = livePitPlan.tyresUsed(race.liveSnapshots ?? [], snapshot);
      result.points = result.status === 'DNF' ? 0 : this.pointsForPlace(race, index + 1);
    });
    refreshGaps(all, officialTime, seconds => this.formatRaceTime(seconds));
    race.results = all.filter(result => !result.fantasy);
    race.fantasyResults = all.filter(result => result.fantasy);
    race.fantasyPoints = race.fantasyResults.reduce((sum,result) => sum + result.points, 0);
    const winner = all.find(result => result.status !== 'DNF');
    race.winner = winner ? `${winner.name}${winner.fantasy ? ' (Your Team)' : ''}` : '—';
    race.raceEvents = [...(race.raceEvents ?? []), ...penaltyOutcomes(onTheRoad, all, penalties), ...(this.handledRaceDecisionKeys.length ? ['Race strategy decisions were applied to the final classification.'] : [])];
  }

  raceSettlementKey(this: AppComponent, race: Race): string { return `${this.careerSaveId || this.selectedCareerConstructorName || 'career'}:${this.seasonYear}:${race.round}:${race.name}`; }

  settleCalendarConsequences(this: AppComponent, completed: Race): void {
    const windowKey=`${this.seasonYear}:${completed.round}`;
    const actionWasTaken=(action:string)=>!!this.calendarAgendaActions[`${windowKey}:${action}`];
    if(this.driverRivalry>=55&&!actionWasTaken('resolve-dispute')){
      this.driverRivalry=Math.min(100,this.driverRivalry+6);
      const names=this.fantasyDriverAssets.map(asset=>asset.displayName||asset.name).filter(Boolean);
      for(const name of names)this.driverMorale[name]=Math.max(0,this.driverMoraleValue(name)-2);
      const note=`The teammate dispute was left unresolved at ${completed.name}. It is getting worse, and both drivers lost 2 morale.`;
      this.driverMoraleNews=[note,...this.driverMoraleNews].slice(0,10);
      this.refreshCareerMail('management','Team operations','Unresolved teammate dispute',count=>count>1?`${note} Left unresolved ${count} race weekends running: talk to them in the calendar before the next race.`:note,completed.round);
    }
    const sponsorEventScheduled=this.sponsorContracts.length>0&&completed.round%3===0;
    if(sponsorEventScheduled&&!actionWasTaken('sponsor-event')){
      this.sponsorReputation=Math.max(0,this.sponsorReputation-5);
      this.sponsorContracts=this.sponsorContracts.map(deal=>({...deal,satisfaction:Math.max(0,(deal.satisfaction??75)-5)}));
      const note=`The team missed its scheduled sponsor appearance before ${completed.name}. Sponsor reputation and each active partner's satisfaction fell by 5.`;
      this.sponsorNews=[note,...this.sponsorNews].slice(0,10);
      this.addCareerMail('management','Commercial department','Sponsor appearance missed',note,completed.round);
    }
  }

  /** Deterministic off-screen paddock simulation: one consequential world pulse every two completed race weekends. */
  processLivingWorldPulse(this: AppComponent, race: Race): void {
    if (race.round % 2 !== 0) return;
    const pulseId = `${this.careerSaveId}|${this.seasonYear}|${race.round}|living-world-pulse`;
    if (this.careerWorldPulseKeys.includes(pulseId)) return;
    this.careerWorldPulseKeys = [...this.careerWorldPulseKeys, pulseId].slice(-240);
    const seed = this.hash(pulseId);
    const rivals = this.constructors.filter(team => team.name !== this.selectedCareerConstructorName);
    const activeSponsors = this.sponsorContracts;
    const eligible: Array<'rival-development'|'driver-ambition'|'driver-market'|'sponsor-confidence'|'board-pressure'> = [];
    if (rivals.length) eligible.push('rival-development');
    if (this.fantasyDriverAssets.length) eligible.push('driver-ambition');
    if (this.careerDriverMarket.length && rivals.length) eligible.push('driver-market');
    if (activeSponsors.length) eligible.push('sponsor-confidence');
    if (this.careerStarted) eligible.push('board-pressure');
    if (!eligible.length) return;
    const eventType = eligible[seed % eligible.length];
    if (eventType === 'rival-development') {
      const rival = rivals[(seed >>> 4) % rivals.length];
      const profile = this.rivalTeamProfiles[rival.name] ?? this.defaultRivalProfile(rival.name, this.seasonYear);
      const focus = profile.focus;
      // The team finishes planned work sooner; the event never gives it anything it has not paid for.
      const early = this.deliverRivalPlan(rival.name, this.completedRaces.length + 4).length;
      profile.lastDecision = early ? 'Brought its next upgrades forward.' : "Finished this season's upgrades; now working on next year's car.";
      this.rivalTeamProfiles[rival.name] = profile;
      const area = this.packageCategoryLabel(focus).toLowerCase();
      const note = early ? `${rival.name} worked through the break and brings its next upgrades forward. Most of its money goes to ${area} this season.` : `${rival.name} has finished this season's upgrades. The factory, which put most of its money into ${area}, now works on next year's car.`;
      this.rivalPaddockNews = [note, ...this.rivalPaddockNews].slice(0, 12);
      this.recordCareerWorldEvent('politics', race.round, `${rival.name} advances its ${focus} programme`, note);
    } else if (eventType === 'driver-ambition') {
      const candidates = this.fantasyDriverAssets.map(asset => ({ name: asset.displayName || asset.name, rating: asset.rating, contract: this.driverContracts[asset.displayName || asset.name] })).filter(item => item.name && item.rating >= 82 && (item.contract?.racesRemaining ?? 99) <= Math.max(3, this.seasonRaceCount / 3));
      const driver = candidates.length ? candidates[(seed >>> 5) % candidates.length] : null;
      if (!driver) { this.recordCareerWorldEvent('market', race.round, 'Driver market remains unsettled', 'Agents are monitoring the competitive order, but no driver with an expiring deal has made a formal demand yet.'); return; }
      const note = `${driver.name}'s representatives have begun assessing the next step in the driver's career. With the contract entering its final stretch, sporting role, car competitiveness and long-term ambition will matter alongside salary.`;
      this.driverMarketNews = [note, ...this.driverMarketNews].slice(0, 12);
      this.recordCareerWorldEvent('market', race.round, `${driver.name} considers their future`, note);
    } else if (eventType === 'driver-market') {
      // Rival teams and drivers can create market pressure mid-season; rumours are not transfers.
      const candidates = this.careerDriverMarket.filter(driver =>
        driver.currentTeam !== 'Free Agent' && driver.currentTeam !== this.selectedCareerConstructorName &&
        driver.currentTeam !== 'Retired' && !this.driverCareerProfile(driver.name).retired &&
        driver.racesRemaining > 0 && driver.racesRemaining <= this.seasonRaceCount * 2
      ).map(driver => {
        const relation = this.driverRelation(driver.name);
        const morale = this.driverMorale[driver.name] ?? 65;
        const team = this.constructors.find(item => item.name === driver.currentTeam);
        const weakest = team ? Math.min(...team.drivers.map(item => item.rating)) : driver.rating;
        const pressure = Math.max(0, Math.min(100, (55 - morale) + (relation.ambition === 'championship' ? 16 : relation.ambition === 'leadership' ? 8 : 0) + (driver.rating >= weakest + 8 ? 12 : 0) + (driver.racesRemaining <= this.seasonRaceCount ? 15 : 0) + this.driverAgentProfile(driver.name).rivalInterest * 0.2));
        return { driver, pressure };
      }).sort((a, b) => b.pressure - a.pressure || a.driver.name.localeCompare(b.driver.name));
      const target = candidates.find(item => item.pressure >= 24 && this.hash(`${pulseId}|market|${item.driver.name}`) % 100 < item.pressure);
      if (!target) {
        this.recordCareerWorldEvent('market', race.round, 'Driver market stays quiet', 'Several representatives are checking the competitive order, but no credible mid-season move has emerged. Rival teams continue monitoring contract situations.');
      } else {
        const driver = target.driver;
        const rivalsInterested = rivals.filter(team => team.name !== driver.currentTeam)
          .map(team => ({ team, need: Math.max(...team.drivers.map(item => item.rating)) - Math.min(...team.drivers.map(item => item.rating)) }))
          .sort((a, b) => b.need - a.need || a.team.name.localeCompare(b.team.name));
        const interested = rivalsInterested[0]?.team.name;
        const relation = this.driverRelation(driver.name);
        const note = `${driver.name} is attracting mid-season interest${interested ? ` from ${interested}` : ' from rival teams'}. ${relation.loyalty < 40 ? 'Relations with the current team have deteriorated' : relation.ambition === 'championship' ? 'The driver wants a clearer route to championship contention' : 'The representative is assessing the team’s sporting direction'}. This is exploratory contact only; the existing contract remains in force and no transfer has been agreed.`;
        this.driverMarketNews = [note, ...this.driverMarketNews].slice(0, 15);
        this.driverAgentNews = [`${driver.name}: rival interest reported during round ${race.round}; no formal offer confirmed.`, ...this.driverAgentNews].slice(0, 12);
        this.careerCalendarNews.unshift({ date: this.careerCalendarDateIso, title: `${driver.name}: rival interest`, detail: note, kind: 'market' });
        this.addCareerMail('management', 'Paddock intelligence', `${driver.name} attracts rival interest`, note, race.round);
        this.recordCareerWorldEvent('market', race.round, `${driver.name} attracts rival interest`, note);
      }
    } else if (eventType === 'sponsor-confidence') {
      const deal = [...activeSponsors].sort((a, b) => this.sponsorSatisfaction(a) - this.sponsorSatisfaction(b))[0];
      const satisfaction = this.sponsorSatisfaction(deal);
      const note = satisfaction < 45
        ? `${deal.name} has raised concerns about the team's recent visibility and sporting delivery. Its confidence is ${satisfaction}/100; another missed commitment could put renewal talks at risk.`
        : satisfaction >= 80
          ? `${deal.name} is pleased with the partnership's current direction (${satisfaction}/100 satisfaction). The commercial department reports stronger confidence ahead of renewal discussions.`
          : `${deal.name} has requested a routine partnership review. Current satisfaction is ${satisfaction}/100; continued delivery against agreed targets will shape its renewal position.`;
      this.sponsorNews = [note, ...this.sponsorNews].slice(0, 10);
      this.recordCareerWorldEvent('media', race.round, `${deal.name}: partner confidence update`, note);
    } else {
      const recent = (race.fantasyResults ?? []).filter(result => result.status !== 'DNF' && result.position > 0);
      const best = recent.length ? Math.min(...recent.map(result => result.position)) : 99;
      const delta = best <= 5 ? 1 : best >= 15 ? -2 : -1;
      this.boardConfidence = Math.max(0, Math.min(100, this.boardConfidence + delta));
      this.careerTeamIdentity.pressure = Math.max(0, Math.min(100, this.careerTeamIdentity.pressure + (delta < 0 ? 2 : -1)));
      const note = delta > 0
        ? `The board is encouraged by the result at ${race.name}. Confidence has edged up to ${this.boardConfidence}/100, although expectations remain tied to sustained performance.`
        : `The board has questioned the team's performance after ${race.name}. Confidence is now ${this.boardConfidence}/100 and scrutiny around the sporting plan has increased.`;
      this.recordCareerWorldEvent('politics', race.round, 'Board reviews sporting trajectory', note);
    }
  }

  /** Wear stays on the engines and gearboxes from one race to the next, for your cars and the rivals. */
  keepWearFromRace(this: AppComponent, completed: Race): void {
    // A lower league prepares every car afresh between two races.
    if (this.lowerLeague) { this.powerUnitStates = {}; this.aiPowerUnits = {}; return; }
    const finalSnapshot = completed.liveSnapshots?.[completed.liveSnapshots.length - 1];
    for (const entry of finalSnapshot?.entries ?? []) {
      if (!entry.fantasy) continue;
      const stateKey = entry.powerUnitKey ?? entry.name;
      const state = this.powerUnitStates[stateKey] ?? {driverName:entry.name, engineWearPercent:0, gearboxWearPercent:0, engineBroken:false, engineReplacements:0, gearboxReplacements:0, gridPenaltyNextRace:0};
      state.engineWearPercent = Math.min(100, entry.engineWearPercent ?? state.engineWearPercent);
      state.gearboxWearPercent = Math.min(100, entry.gearboxWearPercent ?? state.gearboxWearPercent);
      const mechanicalFailure = entry.status === 'DNF' && (completed.raceEvents ?? []).some(event => event.includes(entry.name) && /power unit failure/i.test(event));
      state.engineBroken = mechanicalFailure || state.engineWearPercent >= 100;
      state.driverName = entry.name;
      this.powerUnitStates[stateKey] = state;
      if (state.engineBroken) completed.raceEvents = [...(completed.raceEvents ?? []), `POWER UNIT: ${entry.name}'s engine is failed and must be replaced before the next race.`];
    }
    this.settleAiPowerUnits(completed);
  }
  clearQualifying(this: AppComponent): void {
    this.qualifyingResults = []; this.fantasyQualifyingResults = []; this.qualifyingRound = 0; this.qualifyingStage = 0;
    this.qualifyingPool = []; this.qualifyingSessionResults = []; this.q1Results=[]; this.q2Results=[]; this.q3Results=[];
  }

  commitRace(this: AppComponent, completed: Race): void {
    this.calendarAdvanceNotice = '';
    // A race is settled at most once per career, season and round, even after reloads.
    const settlementKey = this.raceSettlementKey(completed);
    if (this.completedRaces.some(race => race.round === completed.round)) return;
    if (this.careerSettledRaceKeys.includes(settlementKey)) return;
    this.careerSettledRaceKeys = [...this.careerSettledRaceKeys, settlementKey].slice(-240);
    const earlierMail = new Set(this.careerMail.map(mail => mail.id));
    this.learnTraitsFromRace(completed);
    this.keepRaceHighlights(completed);
    this.keepForAwards(completed);
    if (this.careerHqTab === 'homeRace' || this.careerHqTab === 'evening') this.careerHqTab = 'overview';
    if (this.lowerLeague) { this.commitLeagueRace(completed, earlierMail); return; }
    this.addSprintToRace(completed);
    this.keepWearFromRace(completed);
    this.updateDriverMoraleAfterRace(completed);
    this.liftFromMemories(completed);
    this.settleRivalGarages(completed);
    this.settleCalendarConsequences(completed);
    this.recordRaceNarrative(completed);
    this.progressDriverDevelopmentAfterRace(completed);
    this.settleRaceFinances(completed);
    this.settleWeekendGoal(completed);
    this.settleSponsorContracts(completed);
    this.processLivingWorldPulse(completed);
    this.settleDriverContracts(completed.round);
    this.settleStaffContracts(completed.round); this.expireStaffCareerMoves(completed.round);
    this.settleScoutPayroll(completed.round);
    this.advanceCareerDriverMarket(completed.round);
    // Keep lap snapshots only while the current race is being played; archive the compact classification.
    const {liveSnapshots: _snapshots, ...archivedRace} = completed;
    // Each weekend starts with the engineer's wing level; the player sets it again for the next circuit if they want.
    this.wingLevelChoice = 'auto';
    this.completedRaces = [...this.completedRaces, archivedRace];
    this.updateScoutingFromRace(completed);
    this.generateDynamicDriverDemands(completed.round);
    this.fansAfterRace(archivedRace);
    this.rivalCallAfterRace(archivedRace);
    if (this.careerStarted) this.deliverRivalUpgrades(this.completedRaces.length);
    this.reviewManagerMidseason();
    this.progressAcademyAfterRace(completed.round);
    this.processDriverHealthAfterRace(completed);
    this.processPendingTransferNegotiations(completed);
    this.expireOverdueCareerDecisions(completed.round);
    this.generateManagementInboxEvents();
    if (this.completedRaces.length >= this.seasonRaceCount) { this.settleSeasonFinances(); this.showSeasonSummary = true; }
    this.clearQualifying();
    this.updateStoriesAfterRace();
    this.spreadNewMail(earlierMail, completed.round);
    this.sendCarPartMail();
    this.save();
  }

  get raceSummaryTopThree(): Result[] {
    const self = this as unknown as AppComponent;
    if (!self.lastRaceSummary) return [];
    return [...(self.lastRaceSummary.results ?? []), ...(self.lastRaceSummary.fantasyResults ?? [])]
      .filter(result => result.position > 0 && !/retired|dnf|disqualified/i.test(result.status ?? ''))
      .sort((a, b) => a.position - b.position).slice(0, 3).map(grandPrixPoints);
  }
  get racePodiumPenalties(): string[] { const self = this as unknown as AppComponent; return (self.lastRaceSummary?.raceEvents ?? []).filter(event => event.startsWith('STEWARDS: ')).map(event => event.slice(10)); }
  get latestRace(): Race | undefined { const self = this as unknown as AppComponent; return self.completedRaces[self.completedRaces.length - 1]; }
  // Merge real and fantasy entries into one visible table and give every displayed row
  // a unique rank. The source positions/points remain independent for their respective
  // championships; the displayed rank is the row's order in this combined view.
  get latestRaceDisplayResults(): Result[] {
    const self = this as unknown as AppComponent;
    if (!self.latestRace) return [];
    return [...self.latestRace.results, ...(self.latestRace.fantasyResults ?? [])].sort((a, b) => a.position - b.position).map(grandPrixPoints);
  }
  /** Why a playing race is waiting, or '' when it is not. It never runs on while you are looking at something else. */
  get racePlaybackHold(): string {
    const self = this as unknown as AppComponent;
    if (self.activeTab !== 'race') return 'The race waits while you are on another page.';
    if (self.strategyPlannerOpen) return 'The race waits while you review your pit options.';
    if (self.settingsPanelOpen || self.profilePanelOpen || self.notificationCenterOpen || self.commandPaletteOpen) return 'The race waits while a panel is open.';
    return typeof document !== 'undefined' && document.hidden ? 'The race waits until you come back.' : '';
  }
  get racePlaybackStatus(): string {
    const self = this as unknown as AppComponent;
    if (self.pendingRaceDecision) return 'Your decision is needed.';
    if (self.liveRaceLap >= (self.pendingRace?.totalLaps ?? 0)) return self.autoRaceHandleActive ? 'The last lap.' : '';
    if (!self.autoRaceHandleActive) return self.liveRaceLap === 0 ? 'Ready for lights out.' : 'Paused.';
    if (self.liveRaceLap === 0 && !self.racePlaybackHold) return 'The start lights are coming on.';
    return self.racePlaybackHold || 'Racing. The race stops when you have a decision to make.';
  }
}
