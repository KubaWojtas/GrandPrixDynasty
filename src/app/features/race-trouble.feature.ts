import * as livePitPlan from '../domain/live-pit-plan';
import * as raceTrouble from '../domain/race-trouble';
import * as raceControl from '../domain/race-control';
import type { Race, RaceLapSnapshot } from '../app.models';
import type { AppComponent } from '../app.component';

type Car = RaceLapSnapshot['entries'][number];
/** Laps between two questions, so the race does not keep stopping. */
const QUIET_LAPS = 5;

const RIVAL_ANSWER: Record<raceTrouble.TroubleAnswer, string> = {
  easy: 'He takes it easy for a few laps', pit: 'The team calls him in', nurse: 'He nurses the car to his stop', cool: 'He slows down to cool the car', gap: 'He leaves a gap to get cool air',
  gentle: 'He drives gently to bring the car home', stop: 'The team stops the car', push: 'He keeps pushing' };
const WISH: Record<raceTrouble.RadioWish, string> = { early: 'asks for an early stop', longer: 'wants to stay out longer', swap: 'asks to be let past a teammate' };
const WISH_ANSWER: Record<raceTrouble.RadioAnswer, string> = { agree: 'The team agrees', refuse: 'The team says no', halfway: 'They meet halfway' };

/**
 * Problems with a car, wishes on the team radio and pit stops that go wrong, for every car on the grid. Your cars ask you
 * for an answer; the other teams decide for themselves.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class RaceTroubleFeature {
  /** What the pit wall has to know to weigh a problem. */
  troubleSituation(this: AppComponent, race: Race, car: Car, lap: number): raceTrouble.TroubleSituation {
    const next = livePitPlan.nextPlannedStop(race.liveSnapshots ?? [], car, lap + 1, car.pitStops, car.tyre).lap;
    return { lapsLeft: (race.totalLaps ?? lap) - lap, stopIn: next - lap, stopCost: this.pitStopSeconds(car, this.neutralisationOnLap(race, lap)) };
  }
  /** Has it been quiet long enough for another question? */
  quietForQuestion(this: AppComponent, lap: number): boolean {
    return !this.handledRaceDecisionKeys.some(key => lap - Number(key.split(':')[1]) < QUIET_LAPS);
  }
  /** After a lap: new problems and radio wishes. `entries` hold the new times but are not in order yet. */
  rollRaceTroubles(this: AppComponent, planned: RaceLapSnapshot, race: Race, entries: Car[], i: { seed: string; hotDay: boolean; dry: boolean }): void {
    const lap = planned.lap, lapsLeft = (race.totalLaps ?? lap) - lap;
    if (lap < 4 || lapsLeft < 8) return;
    const order = entries.filter(car => car.status !== 'DNF').sort((a, b) => (a.elapsedSeconds ?? 0) - (b.elapsedSeconds ?? 0));
    const profile = this.circuitProfileForRace(race), here = this.circuitMoments(race);
    order.forEach((car, at) => {
      if (car.tyreAge < 1) return;
      const random = this.hashRandom(`trouble-${i.seed}-${lap}-${car.name}`), situation = this.troubleSituation(race, car, lap), ahead = order[at - 1];
      const gap = ahead ? (car.elapsedSeconds ?? 0) - (ahead.elapsedSeconds ?? 0) : Number.POSITIVE_INFINITY;
      const kind = car.trouble ? null : raceTrouble.rollTrouble(raceTrouble.troubleChances({ tyreCondition: car.tyreConditionPercent ?? 100, circuitWear: profile.tyreWear, reliability: car.reliability ?? 85,
        engineWear: car.engineWearPercent ?? 0, gearboxWear: car.gearboxWearPercent ?? 0, hotDay: i.hotDay, close: gap < 1.5, stopIn: situation.stopIn,
        walls: here.includes('walls') ? raceControl.careless(this.composureOf(car)) : 0, thinAir: here.includes('thin-air') }), random());
      if (kind) {
        car.trouble = { kind, lap };
        const what = `PROBLEM: ${car.name} ${raceTrouble.TROUBLE_TEXT[kind]} on lap ${lap}.`;
        if (car.fantasy) { this.logLiveRaceEvent(planned, race, what); return; }
        const answer = raceTrouble.rivalAnswer(kind, situation, random());
        car.trouble = raceTrouble.answered(car.trouble, answer, lap, situation);
        car.elapsedSeconds = (car.elapsedSeconds ?? 0) + raceTrouble.termsOf(kind, answer).once;
        this.logLiveRaceEvent(planned, race, `${what} ${RIVAL_ANSWER[answer]}.`);
        return;
      }
      // One wish per set of tyres.
      if ((car.radioLap ?? 0) > lap - car.tyreAge || !i.dry || lapsLeft < 10 || (car.trouble && !car.trouble.done) || (race.plannedCalls?.[car.name] ?? 0) > lap) return;
      if (car.fantasy && !this.quietForQuestion(lap)) return;
      // Your driver is stuck behind his teammate on clearly better tyres. The other teams settle that on track.
      const fresher = (car.tyreConditionPercent ?? 100) - (ahead?.tyreConditionPercent ?? 100);
      const swap = car.fantasy && ahead?.fantasy && gap < 2 && fresher > 8 && lap >= 8 && !this.teamOrderDecisionMade && random() < 0.6;
      const wish = swap ? 'swap' : raceTrouble.rollRadioWish({ tyreCondition: car.tyreConditionPercent ?? 100, stopIn: situation.stopIn, composure: this.driverAttributeValue(car.name, 'composure', car.driverRating ?? 80) }, random());
      if (!wish) return;
      car.radioLap = lap;
      if (car.fantasy) { car.radioWish = wish; return; }
      const answer: raceTrouble.RadioAnswer = random() < 0.4 ? 'agree' : 'refuse';
      if (answer === 'agree') this.movePlannedStop(race, car, lap, wish === 'early' ? 1 : situation.stopIn + 4);
      this.answerRadioWish(planned, race, car, wish as raceTrouble.RadioWish, answer);
    });
  }
  /** Moves the next planned stop of a car to `laps` laps from now. */
  movePlannedStop(this: AppComponent, race: Race, car: Car, lap: number, laps: number): void {
    const snapshots = race.liveSnapshots ?? [], from = livePitPlan.nextPlannedStop(snapshots, car, lap + 1, car.pitStops, car.tyre).lap;
    const to = Math.min(lap + laps, (race.totalLaps ?? lap) - 2);
    if (!Number.isFinite(from) || to <= lap || to === from) return;
    const cancelled = livePitPlan.moveStop(snapshots, car, from, to, car.pitStops, car.tyre);
    const tyre = snapshots.find(planned => planned.lap === to)?.entries.find(entry => entry.name === car.name && entry.fantasy === car.fantasy)?.tyre ?? car.tyre;
    const event = `${car.name} pits on lap ${to} for fresh tyres (${tyre}).`;
    for (const planned of snapshots) if (planned.lap >= to) planned.events.push(event);
    race.raceEvents = [...(race.raceEvents ?? []).filter(old => !cancelled.includes(old)), event];
  }
  /** Writes a radio talk in the race log. What the driver thinks of the answer counts for the rest of the race and after it. */
  answerRadioWish(this: AppComponent, planned: RaceLapSnapshot, race: Race, car: Car, wish: raceTrouble.RadioWish, answer: raceTrouble.RadioAnswer): void {
    this.changeRaceMood(race, car.name, raceTrouble.RADIO_MOOD[answer]);
    // A rival who is told no changes nothing you can see.
    if (car.fantasy || answer !== 'refuse') this.logLiveRaceEvent(planned, race, `RADIO: ${car.name} ${WISH[wish]} on lap ${planned.lap}. ${WISH_ANSWER[answer]}.`);
  }
  changeRaceMood(this: AppComponent, race: Race, name: string, change: number): void {
    if (!change) return;
    const morale = Math.max(0, Math.min(100, this.driverMoraleValue(name) + change)), mind = race.driverMinds?.[name];
    this.driverMorale[name] = morale;
    if (mind) mind.morale = morale;
  }
  /** How good a crew is, from 0 to 3: your pit crew centre, or what a rival team of this strength can pay for. */
  pitCrewLevel(this: AppComponent, car: { team: string; fantasy: boolean }): number {
    if (car.fantasy && this.careerStarted) return this.facilities.pitCrew * (this.facilityCondition.pitCrew ?? 100) / 100;
    return Math.max(0, Math.min(3, Math.floor(((this.constructors.find(team => team.name === car.team)?.rating ?? 80) - 68) / 10)));
  }
  /** Seconds lost with a stop that goes wrong; 0 for a normal one. */
  badStopSeconds(this: AppComponent, planned: RaceLapSnapshot, race: Race, car: Car): number {
    const bad = raceTrouble.rollBadStop(this.hashRandom(`bad-stop-${race.simulationSeed}-${planned.lap}-${car.name}`), this.pitCrewLevel(car));
    if (bad) this.logLiveRaceEvent(planned, race, `SLOW STOP: ${car.name} loses ${bad.seconds.toFixed(1)} s in the pits on lap ${planned.lap} because of ${bad.cause}.`);
    return bad?.seconds ?? 0;
  }

  /** Asks you about a problem, or a wish on the radio, that came up with one of your cars. Returns true when it asked. */
  askAboutTrouble(this: AppComponent, snapshot: RaceLapSnapshot): boolean {
    if (!this.quietForQuestion(snapshot.lap)) return false;
    const own = snapshot.entries.filter(car => car.fantasy && car.status !== 'DNF');
    const troubled = own.find(car => car.trouble && !car.trouble.asked && !car.trouble.done), caller = own.find(car => car.radioWish && car.radioLap === snapshot.lap);
    if (troubled) this.openTroubleCall(troubled);
    else if (caller) this.openRadioCall(caller, caller.radioWish!);
    return !!(troubled || caller);
  }
  openTroubleCall(this: AppComponent, car: Car): void {
    // Without an answer he simply drives on.
    car.trouble = { ...raceTrouble.answered({ ...car.trouble!, lap: this.liveRaceLap }, 'push', this.liveRaceLap, this.troubleSituation(this.pendingRace!, car, this.liveRaceLap)), asked: true };
    this.holdRaceForCall();
    this.pendingRaceDecision = { kind: 'trouble', event: `${car.name} ${raceTrouble.TROUBLE_TEXT[car.trouble.kind]}`, lap: this.liveRaceLap, title: raceTrouble.troubleTitle(car.trouble.kind, car.name.split(' ').slice(-1)[0]), description: '', driverName: car.name };
  }
  openRadioCall(this: AppComponent, car: Car, wish: raceTrouble.RadioWish): void {
    car.radioWish = wish;
    car.radioLap = this.liveRaceLap;
    if (wish === 'swap') this.teamOrderDecisionMade = true;
    this.holdRaceForCall();
    this.pendingRaceDecision = { kind: 'radio', event: `${car.name} ${WISH[wish]}`, lap: this.liveRaceLap, title: `${car.name.split(' ').slice(-1)[0]} ${wish === 'early' ? 'wants to pit now' : wish === 'longer' ? 'wants to stay out' : 'wants to be let past'}`, description: '', driverName: car.name };
  }
  holdRaceForCall(this: AppComponent): void {
    if (this.autoRaceHandle) this.racePlaybackResumes = true;
    this.stopAutoRace();
  }

  /** Carries out your answer to a problem. */
  applyTroubleAnswer(this: AppComponent, snapshot: RaceLapSnapshot, race: Race, car: Car, answer: raceTrouble.TroubleAnswer): void {
    const lap = snapshot.lap;
    if (!car.trouble) return;
    if (answer === 'pit') {
      const tyre = this.boxOwnCar(car, lap, undefined, this.neutralisationOnLap(race, lap));
      this.logLiveRaceEvent(snapshot, race, `${car.name} pits on lap ${lap} for fresh tyres (${tyre}).`);
      return;
    }
    if (answer === 'stop') {
      this.logLiveRaceEvent(snapshot, race, `${car.name} retires on lap ${lap} to save the ${car.trouble.kind === 'battery' ? 'power unit' : 'gearbox'}.`);
      this.withdrawFromPlan(race, car, lap);
      car.status = 'DNF';
      return;
    }
    car.trouble = raceTrouble.answered(car.trouble, answer, lap, this.troubleSituation(race, car, lap));
    car.elapsedSeconds = (car.elapsedSeconds ?? 0) + raceTrouble.termsOf(car.trouble.kind, answer).once;
  }
  /** Carries out your answer to a wish on the radio. */
  applyRadioAnswer(this: AppComponent, snapshot: RaceLapSnapshot, race: Race, car: Car, answer: raceTrouble.RadioAnswer): void {
    const lap = snapshot.lap, wish = car.radioWish ?? 'early';
    if (wish === 'swap') {
      const mate = snapshot.entries.find(other => other.fantasy && other !== car && other.status !== 'DNF');
      race.holdTeammates = answer === 'refuse';
      if (mate && answer === 'agree') { [mate.elapsedSeconds, car.elapsedSeconds] = [car.elapsedSeconds, mate.elapsedSeconds]; this.changeRaceMood(race, mate.name, -2); }
    } else if (wish === 'early' && answer === 'agree') {
      const tyre = this.boxOwnCar(car, lap, undefined, this.neutralisationOnLap(race, lap));
      this.logLiveRaceEvent(snapshot, race, `${car.name} pits on lap ${lap} for fresh tyres (${tyre}).`);
    } else if (wish === 'early' && answer === 'halfway') this.movePlannedStop(race, car, lap, 3);
    else if (answer !== 'refuse') this.movePlannedStop(race, car, lap, this.troubleSituation(race, car, lap).stopIn + (answer === 'agree' ? 4 : 2));
    this.answerRadioWish(snapshot, race, car, wish, answer);
  }
}
