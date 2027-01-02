import * as carDamage from '../domain/car-damage';
import * as lapPace from '../domain/lap-pace';
import * as livePitPlan from '../domain/live-pit-plan';
import * as raceControl from '../domain/race-control';
import { SAND_LAPS, TOW_SECONDS } from '../domain/circuit-moments';
import { describeDamage } from '../domain/car-damage';
import * as raceTrouble from '../domain/race-trouble';
import * as tyreLife from '../domain/tyre-life';
import { announcedTimePenalties } from '../domain/classification';
import type { Race, RaceLapSnapshot } from '../app.models';
import type { AppComponent } from '../app.component';
import { stable } from './dock.feature';

type Car = RaceLapSnapshot['entries'][number];
type Tone = 'good' | 'warn' | 'bad' | '';
export type RaceNotice = { kicker: string; title: string; text: string; value: string; label: string; tone: Tone };
export type RaceControlBoard = {
  flags: { title: string; text: string; when: string; tone: Tone }[];
  investigations: { name: string; text: string; when: string; own: boolean }[];
  penalties: { name: string; text: string; seconds: string; tone: Tone; own: boolean }[];
};
const surname = (name: string) => name.split(' ').slice(-1)[0];
const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
/** A tyre below this condition has to come off. */
const WORN_OUT = 30;
/** Dry tyres, from the quickest to the one that lasts longest. */
const DRY: lapPace.DryCompound[] = ['Soft', 'Medium', 'Hard'];

/**
 * Race control for every car on the grid: red flags, investigations, penalties and what you see of them.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class RaceControlFeature {
  /** After a lap: penalties served, verdicts and new offences. Tells what has to be asked: a crash that stops the race, or your pass off the track. */
  raceControlAfterLap(this: AppComponent, race: Race, previous: RaceLapSnapshot | undefined, snapshot: RaceLapSnapshot): { crash?: string; pass?: [Car, Car] } {
    const lap = snapshot.lap, total = race.totalLaps ?? lap, running = snapshot.entries.filter(car => car.status !== 'DNF');
    const roll = (kind: string, name: string) => this.hashRandom(`${kind}-${race.simulationSeed}-${lap}-${name}`)();
    const log = (event: string) => this.logLiveRaceEvent(snapshot, race, event);
    if (raceControl.redFlagLap(snapshot.events) === lap - 1 && lap > 1) log(raceControl.restartEvent(lap));
    if (lap === 1) for (const car of running) if (roll('jump-start', car.name) < raceControl.jumpStartChance(this.composureOf(car))) log(raceControl.penaltyEvent(car.name, 'jump-start', lap));
    for (const item of raceControl.openInvestigations(snapshot.events, lap)) {
      if (item.verdictLap > lap || !running.some(car => car.name === item.name)) continue;
      log(roll('verdict', item.name) < raceControl.guiltyChance(item.offence) ? raceControl.penaltyEvent(item.name, item.offence, item.verdictLap) : raceControl.noActionEvent(item.name, item.offence, item.verdictLap));
    }
    const before = new Map(previous?.entries.map(car => [car.name, car]) ?? []);
    const stopped = running.filter(car => before.has(car.name) && car.pitStops > before.get(car.name)!.pitStops);
    for (const car of stopped) {
      this.watchPitStop(snapshot, race, car, stopped.filter(other => other !== car));
      this.showStop(snapshot, race, car, this.pitStopSeconds(before.get(car.name)!, this.neutralisationOnLap(race, lap)));
    }
    if (stopped.length) this.reorderLiveLap(snapshot);

    let pass: [Car, Car] | undefined;
    const old = new Set(previous?.events ?? []);
    for (const event of snapshot.events) {
      const names = old.has(event) ? null : /^(.+?) overtakes (.+?) on lap \d+ after gaining/.exec(event);
      const car = running.find(entry => entry.name === names?.[1]), passed = running.find(entry => entry.name === names?.[2]);
      if (!car || !passed || passed.position !== car.position + 1 || lap > total - 3 || roll('off-track', car.name) >= raceControl.offTrackPassChance(this.composureOf(car))) continue;
      if (car.fantasy) { if (this.quietForQuestion(lap)) pass = [car, passed]; }
      else if (roll('place-back', car.name) < 0.5) this.giveThePlaceBack(snapshot, race, car, passed);
      else this.investigate(snapshot, race, car, 'off-track', `against ${passed.name}`);
    }

    const crashed = snapshot.entries.find(car => car.status === 'DNF' && before.get(car.name)?.status !== 'DNF' && snapshot.events.some(event => event.startsWith(`${car.name} retires on lap ${lap} `) && /driver incident|broken suspension/.test(event)));
    const stops = crashed && lap >= 3 && lap <= total - 6 && !raceControl.redFlagLap(snapshot.events) && !this.neutralisationOnLap(race, lap - 1)
      && roll('red-flag', '') < raceControl.redFlagChance(this.circuitProfileForRace(race).safetyCar);
    return { crash: stops ? crashed.name : undefined, pass };
  }
  composureOf(this: AppComponent, car: Car): number { return this.driverAttributeValue(car.name, 'composure', car.driverRating ?? 80); }
  /** The stewards look at an incident and decide three to five laps later, or on the last lap. */
  investigate(this: AppComponent, snapshot: RaceLapSnapshot, race: Race, car: Car, offence: raceControl.Offence, detail: string): void {
    const wait = 3 + Math.floor(this.hashRandom(`stewards-${race.simulationSeed}-${snapshot.lap}-${car.name}`)() * 3);
    this.logLiveRaceEvent(snapshot, race, raceControl.investigationEvent(car.name, offence, snapshot.lap, Math.min(race.totalLaps ?? Infinity, snapshot.lap + wait), detail));
  }
  /** One stop: an open penalty is served first, then race control watches the pit lane. */
  watchPitStop(this: AppComponent, snapshot: RaceLapSnapshot, race: Race, car: Car, others: Car[]): void {
    this.servePenalties(snapshot, race, car);
    const random = this.hashRandom(`pit-lane-${race.simulationSeed}-${snapshot.lap}-${car.name}`), speeding = random() < raceControl.pitSpeedChance(this.composureOf(car));
    if (speeding) this.logLiveRaceEvent(snapshot, race, raceControl.penaltyEvent(car.name, 'pit-speed', snapshot.lap));
    const near = [...others].sort((a, b) => Math.abs((a.elapsedSeconds ?? 0) - (car.elapsedSeconds ?? 0)) - Math.abs((b.elapsedSeconds ?? 0) - (car.elapsedSeconds ?? 0)))[0];
    if (!speeding && near && random() < raceControl.unsafeReleaseChance(this.pitCrewLevel(car))) this.investigate(snapshot, race, car, 'unsafe-release', `in front of ${near.name}`);
  }
  /** Waits out the open penalties of a car that stops. Returns the seconds. */
  servePenalties(this: AppComponent, snapshot: RaceLapSnapshot, race: Race, car: Car): number {
    const seconds = announcedTimePenalties(snapshot.events).get(car.name) ?? 0;
    if (!seconds) return 0;
    car.elapsedSeconds = (car.elapsedSeconds ?? 0) + seconds;
    this.logLiveRaceEvent(snapshot, race, raceControl.servedEvent(car.name, seconds, snapshot.lap));
    return seconds;
  }
  /** Swaps two cars after a pass off the track. */
  giveThePlaceBack(this: AppComponent, snapshot: RaceLapSnapshot, race: Race, car: Car, passed: Car): void {
    const front = car.elapsedSeconds ?? 0;
    car.elapsedSeconds = front + this.placeBackSeconds(car, passed);
    passed.elapsedSeconds = front;
    this.logLiveRaceEvent(snapshot, race, raceControl.placeBackEvent(car.name, passed.name, snapshot.lap));
    this.reorderLiveLap(snapshot);
  }
  placeBackSeconds(this: AppComponent, car: Car, passed: Car): number { return Math.min(1.5, Math.max(0.6, (passed.elapsedSeconds ?? 0) - (car.elapsedSeconds ?? 0))); }

  /** Stops the race: the gaps are gone, every team fits new tyres, and you choose yours. */
  startRedFlag(this: AppComponent, snapshot: RaceLapSnapshot, crashed: string): void {
    const race = this.pendingRace;
    if (!race) return;
    const lap = snapshot.lap;
    // The Safety Car this crash would have brought out is not needed any more.
    const cancelled = new Set((race.raceEvents ?? []).filter(event => Number(/SAFETY CAR deployed on lap (\d+)/.exec(event)?.[1] ?? 0) >= lap || Number(/^Track clear on lap (\d+)/.exec(event)?.[1] ?? 0) > lap));
    race.raceEvents = (race.raceEvents ?? []).filter(event => !cancelled.has(event));
    for (const planned of race.liveSnapshots ?? []) if (planned.lap >= lap) planned.events = planned.events.filter(event => !cancelled.has(event));
    this.logLiveRaceEvent(snapshot, race, raceControl.redFlagEvent(lap, crashed));
    const cars = snapshot.entries.filter(car => car.status !== 'DNF').sort((a, b) => a.position - b.position), lead = cars[0]?.elapsedSeconds ?? 0;
    cars.forEach((car, at) => { car.elapsedSeconds = lead + at * raceControl.GRID_GAP; });
    for (const car of cars) if (!car.fantasy) this.fitFreeTyres(race, car, lap, this.engineerTyre(race, car, lap));
    this.reorderLiveLap(snapshot);
    if (!cars.some(car => car.fantasy)) return;
    this.holdRaceForCall();
    this.pendingRaceDecision = { kind: 'red-flag', event: raceControl.redFlagEvent(lap, crashed), lap, title: 'Red flag: pick your tyres', description: `${surname(crashed)} crashed and the track must be cleared. The gaps are gone at the restart.` };
  }
  /** Laps a new set of these tyres does before it is worn out. */
  tyreLapsFor(this: AppComponent, race: Race, car: Car, tyre: string): number {
    if (tyreLife.isRainTyre(tyre)) return tyreLife.RAIN_TYRE_STINT_LAPS;
    const wear = this.raceTyreWear(race, car) * lapPace.tyreWearFactor(this.driverAttributeValue(car.name, 'tyreManagement', car.driverRating ?? 80) + this.traitEdge(car.name, 'tyreManagement'));
    let laps = 1;
    while (laps < 80 && tyreLife.tyreCondition(tyre, laps + 1, wear) >= WORN_OUT) laps++;
    return Math.min(laps, this.circuitProfileForRace(race).maxStint ?? laps);
  }
  /** Does a car on these new tyres have to stop again before the flag? Because they wear out, or because a dry race needs two kinds. */
  stopsAgainOn(this: AppComponent, race: Race, car: Car, lap: number, tyre: string): boolean {
    return !tyreLife.isRainTyre(tyre) && (tyre === this.usedDryTyre(race, car, lap) || this.tyreLapsFor(race, car, tyre) < (race.totalLaps ?? lap) - lap);
  }
  /** New tyres while the race is stopped. They cost no time; the rest of the pit plan follows from how long they last. */
  fitFreeTyres(this: AppComponent, race: Race, car: Car, lap: number, tyre: string): void {
    const laps = race.liveSnapshots ?? [], left = (race.totalLaps ?? lap) - lap, again = this.stopsAgainOn(race, car, lap, tyre), used = this.usedDryTyre(race, car, lap), life = this.tyreLapsFor(race, car, tyre);
    this.stopOutsidePlan(race, car, lap, tyre);
    car.tyre = tyre; car.tyreAge = 0; car.tyreConditionPercent = 100; car.damage = carDamage.afterStop(car.damage); car.trouble = raceTrouble.afterStop(car.trouble);
    const next = livePitPlan.nextPlannedStop(laps, car, lap + 1, car.pitStops, tyre);
    if (tyreLife.isRainTyre(tyre) || next.weatherChange || (again && next.lap <= lap + life)) return;
    // The old stops no longer fit these tyres: take them out, and put in one that does when it is needed.
    const old = (event: string) => event.startsWith(`${car.name} pits on lap`) || (event.includes(car.name) && /^PIT EXIT:|^PIT WALL:/.test(event));
    const done = new Set(laps.find(planned => planned.lap === lap)?.events ?? []);
    const cancelled = new Set(laps.flatMap(planned => planned.lap > lap ? planned.events.filter(event => !done.has(event) && old(event)) : []));
    race.raceEvents = (race.raceEvents ?? []).filter(event => !cancelled.has(event));
    for (const planned of laps) if (planned.lap > lap) planned.events = planned.events.filter(event => !cancelled.has(event));
    livePitPlan.cancelPlannedStops(laps, car, lap, car.pitStops, tyre);
    if (!again) return;
    const stop = Math.max(lap + 1, lap + Math.min(life, life >= left ? Math.round(left / 2) : left - 3));
    const fresh = lapPace.bestCompoundForStint((race.totalLaps ?? stop) - stop, tyre === used ? [tyre as lapPace.DryCompound] : [], this.raceTyreWear(race, car));
    livePitPlan.planStop(laps, car, lap, stop, car.pitStops, tyre, fresh);
    const event = `${car.name} pits on lap ${stop} for fresh tyres (${fresh}).`;
    for (const planned of laps) if (planned.lap >= stop) planned.events.push(event);
    race.raceEvents = [...(race.raceEvents ?? []), event];
  }
  /** What each of your cars gets for an answer to the red flag question. `other` is the alternative to the engineer's tyre. */
  redFlagTyres(this: AppComponent, race: Race, cars: Car[], lap: number, choice: string): { car: Car; tyre: string }[] {
    const engineer = cars.map(car => this.engineerTyre(race, car, lap)), other = this.redFlagAlternatives(engineer)[0];
    return cars.map((car, at) => ({ car, tyre: choice === 'engineer' ? engineer[at] : choice === 'split' ? (at === 0 ? other : engineer[at]) : choice }));
  }
  /** Tyres to offer next to the engineer's choice, the quickest first. */
  redFlagAlternatives(this: AppComponent, engineer: string[]): string[] {
    if (engineer.some(tyre => tyreLife.isRainTyre(tyre))) return ['Intermediate', 'Wet'].filter(tyre => engineer.some(own => own !== tyre));
    return DRY.filter(tyre => engineer.some(own => own !== tyre));
  }
  applyRedFlagAnswer(this: AppComponent, snapshot: RaceLapSnapshot, race: Race, choice: string): void {
    const cars = snapshot.entries.filter(car => car.fantasy && car.status !== 'DNF').sort((a, b) => a.position - b.position);
    for (const { car, tyre } of this.redFlagTyres(race, cars, snapshot.lap, choice)) {
      this.fitFreeTyres(race, car, snapshot.lap, tyre);
      this.logLiveRaceEvent(snapshot, race, `${car.name} gets new ${tyre.toLowerCase()} tyres on lap ${snapshot.lap} while the race is stopped.`);
    }
  }

  /** Your driver passed a car with his wheels off the track. */
  openPlaceCall(this: AppComponent, car: Car, passed: Car): void {
    this.holdRaceForCall();
    this.pendingRaceDecision = { kind: 'place', event: passed.name, lap: this.liveRaceLap, title: `${surname(car.name)} passed off the track`, description: '', driverName: car.name };
  }
  applyPlaceAnswer(this: AppComponent, snapshot: RaceLapSnapshot, race: Race, car: Car, choice: string): void {
    const passed = snapshot.entries.find(entry => entry.name === this.pendingRaceDecision?.event);
    if (choice === 'give' && passed) return this.giveThePlaceBack(snapshot, race, car, passed);
    if (choice === 'gap') this.racePaceByDriver = { ...this.racePaceByDriver, [car.name]: 'push' };
    this.investigate(snapshot, race, car, 'off-track', passed ? `against ${passed.name}` : '');
  }

  /** What happened to your cars on this lap or the last one that needs no answer: a restart, the stewards, a slow stop. */
  raceNotice(this: AppComponent): RaceNotice | null {
    const race = this.pendingRace, snapshot = this.liveRaceLapSnapshot, now = this.liveRaceLap;
    if (!race || !snapshot || this.pendingRaceDecision || this.startReport()) return null;
    for (const event of [...snapshot.events].reverse()) {
      const lap = Number(/^INVESTIGATION: .+? on lap (\d+) for/.exec(event)?.[1] ?? /on lap (\d+)/.exec(event)?.[1] ?? 0);
      if (!lap || now - lap > 1 || !/^(RESTART|INVESTIGATION|PENALTY|NO ACTION|SLOW STOP|START|CONTACT|TRAFFIC|SAND|TOW|BLUFF|FAKE STOP|COVERED): /.test(event)) continue;
      const show = (kind: string, title: string, text: string, value: string, label: string, tone: Tone) => stable(this, 'race-notice', { kicker: `Lap ${lap} · ${kind}`, title, text, value, label, tone });
      if (event.startsWith('RESTART')) { const left = (race.totalLaps ?? now) - lap + 1; return show('Red flag', 'Standing start again', 'The cars line up in the order they had when the race was stopped.', `${left} lap${left === 1 ? '' : 's'}`, 'To the flag', ''); }
      if (event.startsWith('SAND')) return show('Weather', 'Sand on the track', 'The wind blows sand on the track. Everybody has less grip, and a higher wing helps.', `${SAND_LAPS} laps`, 'Less grip', 'warn');
      const game = /^(?:BLUFF|FAKE STOP|COVERED): (.+?) (?:keep (.+) out|fall for it|do not react|answer your stop)/.exec(event), called = surname(/ and call (.+) in\.$/.exec(event)?.[1] ?? '');
      if (game && event.startsWith('BLUFF')) return show('Rival pit wall', `${game[1]} were bluffing`, `Their crew is back in the garage, and ${surname(game[2])} stays out.`, 'Bluff', 'No stop', 'warn');
      if (game && event.startsWith('COVERED')) return show('Rival pit wall', `${game[1]} answer your stop`, `They call ${called} in on the next lap.`, 'Covered', called, 'warn');
      if (game) return called ? show('Rival pit wall', `${game[1]} fall for it`, `They saw your crew and call ${called} in earlier than planned.`, 'It worked', 'Fake stop', 'good') : show('Rival pit wall', `${game[1]} do not react`, 'They keep to their own plan.', '+0.5 s', 'Fake stop', '');
      const touch = /^CONTACT: (.+?) and (.+?) touch on lap/.exec(event), car = snapshot.entries.find(entry => entry.fantasy && entry.status !== 'DNF' && (event.includes(`: ${entry.name} `) || touch?.[2] === entry.name));
      if (!car) continue;
      const name = surname(car.name), slow = /^SLOW STOP: .+ loses ([\d.]+) s in the pits on lap \d+ because of (.+)\.$/.exec(event);
      if (slow) return show('Pit stop', `Slow stop for ${name}`, `It was ${slow[2]}. He is now P${car.position}. A better pit crew has fewer bad stops.`, `+${slow[1]} s`, 'Longer than normal', 'warn');
      if (touch) {
        const hurt = car.damage?.find(item => item.lap === lap), rammed = touch[2] === car.name;
        return show('Contact', rammed ? `${name} is hit from behind` : `${name} hits ${surname(touch[2])}`, `${rammed ? `${surname(touch[1])} ran into him. ` : ''}${hurt ? `The car has ${describeDamage(hurt)}.` : 'The car looks fine.'} He is now P${car.position}.`, hurt ? `+${hurt.secondsPerLap.toFixed(1)} s` : '0 s', hurt ? 'A lap' : 'Damage', hurt ? 'bad' : 'warn');
      }
      const lost = /loses ([\d.]+) s\.$/.exec(event)?.[1] ?? '';
      if (event.startsWith('START')) return show('The start', event.includes('stalls') ? `${name} stalled on the grid` : `Slow start for ${name}`, event.includes('stalls') ? 'He joined behind the last car. He keeps his tyres and his plan.' : `Too much wheelspin off the line. He is now P${car.position}.`, `+${lost} s`, 'Lost', 'bad');
      if (event.startsWith('TRAFFIC')) {
        const slow = surname(/ laps (.+?) on lap/.exec(event)?.[1] ?? '');
        if (Number(lost) > 1) return show('Traffic', `${name} is stuck behind a lapped car`, `${slow} is a lap down and lets him by late.`, `+${lost} s`, 'Lost', 'warn');
        continue;
      }
      if (event.startsWith('TOW')) return show('Long straights', `${name} has a tow`, `He follows ${surname(/ follows (.+?) on the/.exec(event)?.[1] ?? '')} closely on the long straights.`, `${TOW_SECONDS} s`, 'Gained a lap', 'good');
      if (event.startsWith('INVESTIGATION')) {
        const item = raceControl.openInvestigations([event], lap)[0];
        if (item) return show('Race control', `${name} is under investigation`, `${this.offenceText(item)} The stewards decide on lap ${item.verdictLap}.`, `${raceControl.PENALTY_SECONDS} s`, 'Possible penalty', 'warn');
      } else if (event.startsWith('NO ACTION')) return show('Race control', `No penalty for ${name}`, 'The stewards looked at it and take no action.', '0 s', 'Penalty', 'good');
      else {
        const item = raceControl.timePenalties(snapshot.events).find(penalty => penalty.name === car.name && penalty.lap === lap);
        const stopIn = this.troubleSituation(race, car, now).stopIn;
        if (item) return show('Race control', `${item.seconds} seconds for ${name}`, `It is for ${item.reason}. ${item.servedLap ? `He served it at his stop on lap ${item.servedLap}.` : Number.isFinite(stopIn) ? `He serves it at his next stop, planned for lap ${now + stopIn}.` : 'He has no stop left, so it is added after the race.'}`, `+${item.seconds} s`, 'Penalty', 'bad');
      }
    }
    return null;
  }
  offenceText(this: AppComponent, item: raceControl.Investigation): string {
    const other = surname(item.detail);
    return item.offence === 'unsafe-release' ? `Unsafe release${other ? ` in front of ${other}` : ''}.` : `Passed ${other || 'a car'} off the track.`;
  }
  /** The race control tab: flags, open investigations and penalties, up to the lap on screen. */
  raceControlBoard(this: AppComponent): RaceControlBoard {
    const snapshot = this.liveRaceLapSnapshot, events = [...new Set(snapshot?.events ?? [])], now = this.liveRaceLap;
    const car = (name: string) => snapshot?.entries.find(entry => entry.name === name);
    const clear = Number(events.map(event => /^Track clear on lap (\d+)/.exec(event)?.[1]).find(lap => !!lap) ?? 0);
    const flags = events.flatMap((event): (RaceControlBoard['flags'][number] & { lap: number })[] => {
      const red = /^RED FLAG: the race is stopped on lap (\d+) after a crash by (.+)\.$/.exec(event), yellow = /^YELLOW FLAG: local caution on lap (\d+) after (.+?) ran wide/.exec(event), safety = /^(VIRTUAL SAFETY CAR|SAFETY CAR) deployed on lap (\d+)/.exec(event);
      const lap = Number(red?.[1] ?? yellow?.[1] ?? safety?.[2] ?? 0);
      if (!lap || lap > now) return [];
      const live = safety ? !clear || now < clear : lap === now;
      return [{ lap, when: live ? 'Now' : `Lap ${lap}`, tone: !live ? '' : red ? 'bad' : 'warn', title: red ? 'Red flag' : yellow ? 'Yellow flag' : safety![1] === 'SAFETY CAR' ? 'Safety Car' : 'Virtual Safety Car',
        text: red ? `${surname(red[2])} crashed. New tyres for everybody and a standing start.` : yellow ? `${surname(yellow[2])} ran wide.${live ? ' No overtaking near him this lap.' : ''}` : live ? `Out since lap ${lap}.` : `Laps ${lap} to ${clear - 1}.` }];
    });
    const penalties = raceControl.timePenalties(events).reverse().map(item => {
      const him = car(item.name), out = him?.status === 'DNF';
      return { name: surname(item.name), own: !!him?.fantasy, seconds: `+${item.seconds} s`, tone: (item.servedLap || out ? '' : 'bad') as Tone,
        text: `${sentence(item.reason.replace(/^an? /, ''))}. ${item.servedLap ? `Served at his stop on lap ${item.servedLap}.` : out ? 'He is out of the race.' : 'At his next stop, or after the race.'}` };
    });
    return stable(this, 'race-control', {
      flags: flags.sort((a, b) => b.lap - a.lap).slice(0, 3).map(({ lap: _lap, ...flag }) => flag),
      investigations: raceControl.openInvestigations(events, now).filter(item => car(item.name)?.status !== 'DNF').map(item => ({ name: surname(item.name), text: this.offenceText(item), when: `Lap ${item.verdictLap}`, own: !!car(item.name)?.fantasy })),
      penalties,
    });
  }
}
