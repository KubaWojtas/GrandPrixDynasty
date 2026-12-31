import * as rivalWall from '../domain/rival-pit-wall';
import type { Race, RaceDecision, RaceLapSnapshot } from '../app.models';
import type { AppComponent } from '../app.component';
import type { RaceCall } from './race-call.feature';

type Car = RaceLapSnapshot['entries'][number];
const surname = (name: string) => name.split(' ').slice(-1)[0];
const laps = (count: number) => `${count} lap${count === 1 ? '' : 's'}`;

/**
 * Rival pit walls that react: they show their crew, bluff, and answer what you do.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class RivalPitWallFeature {
  /** After a lap: is a rival crew in the pit lane? Returns true when it opened the question. */
  askAboutRivalStop(this: AppComponent, snapshot: RaceLapSnapshot): boolean {
    const race = this.pendingRace, lap = snapshot.lap;
    if (!race) return false;
    this.revealBluff(race, snapshot);
    if (!this.quietForQuestion(lap) || rivalWall.crewsOut(snapshot.events) >= rivalWall.CALLS_A_RACE) return false;
    // In the rain and behind a Safety Car every pit wall has other things to do.
    if (this.weatherExpected(race, lap)?.sky || this.rainOnLap(race, lap) || this.neutralisationOnLap(race, lap)) return false;
    const call = rivalWall.rivalCall({ lap, laps: race.totalLaps ?? 0, cars: snapshot.entries, stopIn: car => this.troubleSituation(race, car as Car, lap).stopIn,
      nerve: team => rivalWall.bluffNerve(this.hashRandom(`pit-wall-${this.careerSaveId}-${team}`)()), roll: car => this.hashRandom(`crew-out-${race.simulationSeed}-${lap}-${car.name}`)() });
    if (!call) return false;
    // The same moment as the question about an undercut, so that one is not asked as well.
    this.strategyPromptMade = true;
    this.logLiveRaceEvent(snapshot, race, rivalWall.crewOut(call, lap));
    this.holdRaceForCall();
    this.pendingRaceDecision = { kind: 'rival', event: call.rival, lap, title: `${call.team} are preparing a stop`, description: '', driverName: call.own };
    return true;
  }
  /** A crew that went back into the garage: now everybody knows. */
  revealBluff(this: AppComponent, race: Race, snapshot: RaceLapSnapshot): void {
    const car = (lap: number, name: string) => race.liveSnapshots?.[lap - 1]?.entries.find(entry => entry.name === name && !entry.fantasy);
    const event = rivalWall.bluffEvent(snapshot.events, snapshot.lap, (rival, from) => {
      const then = car(from, rival), now = car(snapshot.lap, rival);
      // A Safety Car or a red flag in between changes every plan.
      return !!then && !!now && now.status !== 'DNF' && now.pitStops === then.pitStops && now.tyreAge > then.tyreAge && Array.from({ length: snapshot.lap - from }, (_, at) => from + 1 + at).every(lap => !this.neutralisationOnLap(race, lap));
    });
    if (event) this.logLiveRaceEvent(snapshot, race, event);
  }
  rivalStopCall(this: AppComponent, race: Race, car: Car, decision: RaceDecision): Pick<RaceCall, 'from' | 'headline' | 'detail' | 'options'> {
    const lap = decision.lap, entries = race.liveSnapshots?.[lap - 1]?.entries ?? [], rival = entries.find(entry => entry.name === decision.event && !entry.fantasy);
    const short = surname(car.name), other = surname(decision.event), age = rival?.tyreAge ?? 0, stopIn = this.troubleSituation(race, car, lap).stopIn, ahead = (rival?.position ?? 0) < car.position;
    const condition = rival?.tyreConditionPercent ?? 100, real = rivalWall.looksReal(condition), covers = rivalWall.engineerCovers(condition, stopIn), seconds = this.pitStopSeconds(car, '');
    const bluffs = rivalWall.bluffsOf(rival?.team ?? '', [...this.completedRaces.map(item => item.raceEvents ?? []), race.liveSnapshots?.[lap - 1]?.events ?? []]);
    const options: RaceCall['options'] = [
      { choice: 'cover', title: 'Stop now', text: ahead ? `Fresh tyres before ${other} gets them, to come out ahead of him.` : `Fresh tyres first, so ${other} cannot jump him.`, button: `Pit ${short}`, pick: covers,
        rows: [{ label: 'Costs', value: `${seconds.toFixed(0)} s, back in P${this.placeAfterStop(race, car, lap, seconds)}`, tone: '' }, { label: 'If they bluff', value: `He stopped ${laps(stopIn)} early`, tone: 'warn' }] },
      { choice: 'stay', title: 'Stay out', text: `He keeps to his plan and stops in ${laps(stopIn)}.`, button: 'Stay out', pick: !covers,
        rows: [{ label: 'Costs', value: 'Nothing now', tone: '' }, { label: 'If they stop', value: ahead ? 'He moves up for now' : `${other} may jump him`, tone: ahead ? 'good' : 'warn' }] },
      { choice: 'fake', title: 'Fake a stop yourself', text: `Your crew steps out too, and ${short} stays on the track.`, button: 'Send the crew out', pick: false,
        rows: [{ label: 'Costs', value: `${rivalWall.FAKE_SECONDS} s`, tone: '' }, { label: 'If it works', value: `${other} stops too early`, tone: 'good' }] },
    ];
    return { from: 'Your engineer', options,
      headline: covers ? `It looks real, and ${short} has to stop soon anyway. Cover it.` : real ? `It looks real, but it is early for ${short}. Keep to the plan.` : 'It could be a bluff: their tyres are still good. Keep to the plan.',
      detail: `Their crew is in the pit lane for ${other}. He is ${(Math.abs((car.elapsedSeconds ?? 0) - (rival?.elapsedSeconds ?? 0))).toFixed(1)} s ${ahead ? 'ahead of' : 'behind'} ${short}, on tyres of ${laps(age)}. ${bluffs ? `${rival?.team} bluffed ${bluffs === 1 ? 'once' : `${bluffs} times`} this season.` : `You have not seen ${rival?.team} bluff this season.`}` };
  }
  applyRivalAnswer(this: AppComponent, snapshot: RaceLapSnapshot, race: Race, car: Car, rivalName: string, answer: rivalWall.RivalAnswer): void {
    const lap = snapshot.lap, rival = snapshot.entries.find(entry => entry.name === rivalName && !entry.fantasy);
    if (!rival) return;
    const reacts = rivalWall.rivalReacts(answer, { stopIn: this.troubleSituation(race, rival, lap).stopIn, ahead: rival.position < car.position }, this.hashRandom(`pit-game-${race.simulationSeed}-${lap}-${rival.name}`)());
    if (answer === 'cover') {
      const tyre = this.boxOwnCar(car, lap);
      this.logLiveRaceEvent(snapshot, race, `${car.name} pits on lap ${lap} for fresh tyres (${tyre}).`);
    }
    if (answer === 'fake') car.elapsedSeconds = (car.elapsedSeconds ?? 0) + rivalWall.FAKE_SECONDS;
    if (reacts) this.movePlannedStop(race, rival, lap, 1);
    const event = rivalWall.answerEvent(answer, reacts, { team: rival.team, rival: rival.name }, lap);
    if (event) this.logLiveRaceEvent(snapshot, race, event);
  }
}
