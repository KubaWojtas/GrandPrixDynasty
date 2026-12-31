import * as carDamage from '../domain/car-damage';
import * as moments from '../domain/circuit-moments';
import * as raceWeather from '../domain/race-weather';
import { startingGridSnapshot } from '../domain/starting-grid';
import type { Race, RaceLapSnapshot } from '../app.models';
import type { AppComponent } from '../app.component';
import { stable } from './dock.feature';
import { eventLabel, eventOn } from '../domain/event-camera';
import type { EventCloseUp } from '../pit-wall/event-camera.component';
import { closeFight, closeUpOf, type CloseUp, type CloseUpCar } from '../domain/battle-camera';

type Car = RaceLapSnapshot['entries'][number];
export type StartReport = { title: string; cars: { name: string; grid: number; now: number; places: number; text: string }[]; others: { name: string; text: string }[] };
export type FightCard = { lap: number; laps: string; title: string; text: string; place: string; state: string; own: boolean; over: boolean };
const surname = (name: string) => name.split(' ').slice(-1)[0];
const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const places = (count: number) => `${NUMBERS[count] ?? count} place${count === 1 ? '' : 's'}`;
const list = (names: string[]) => names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

/**
 * What happens around your cars: the start, lapped cars, fights and what the circuit does.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class AroundYouFeature {
  /** The kinds of moments that belong to the circuit of this race. */
  circuitMoments(this: AppComponent, race: { name: string; circuit?: string }): moments.CircuitMoment[] { return moments.momentsOf(this.circuitProfileForRace(race).key); }
  /** Race plan: what this circuit does. */
  circuitMomentCards(this: AppComponent): { kind: moments.CircuitMoment; title: string; text: string }[] {
    return stable(this, 'circuit-moments', this.circuitMoments(this.nextRace).map(kind => ({ kind, title: moments.MOMENT_WORDS[kind][0], text: moments.MOMENT_WORDS[kind][1] })));
  }
  /** Is there sand on the track on this lap? The first of those laps also gets a line in the race log. */
  sandOnLap(this: AppComponent, race: Race, lap: number): 'starts' | 'on' | '' {
    if (!this.circuitMoments(race).includes('sand') || raceWeather.trackWetness(this.skyOf(race)).some(wet => wet > 0)) return '';
    const from = moments.sandLap({ wind: this.windOf(race), laps: race.totalLaps ?? 57, random: this.hashRandom(`sand-${race.simulationSeed}`) });
    return !from || lap < from || lap >= from + moments.SAND_LAPS ? '' : lap === from ? 'starts' : 'on';
  }

  /** Lap 1: cars that stall or get away slowly, and contact in the first corners. */
  rollTheStart(this: AppComponent, race: Race, snapshot: RaceLapSnapshot): void {
    const cars = snapshot.entries.filter(car => car.status !== 'DNF' && car.elapsedSeconds != null);
    for (const car of cars) {
      const random = this.hashRandom(`start-${race.simulationSeed}-${car.name}`), starts = this.driverAttributeValue(car.name, 'starts', car.driverRating ?? 80) + this.traitEdge(car.name, 'starts'), roll = random();
      if (roll < moments.stallChance(starts)) this.stallOnGrid(snapshot, race, car, 11 + random() * 6);
      else if (roll < moments.stallChance(starts) + moments.slowStartChance(starts)) {
        const lost = 1.2 + random() * 1.8;
        car.elapsedSeconds! += lost;
        this.logLiveRaceEvent(snapshot, race, `START: ${car.name} gets away slowly on lap 1 and loses ${lost.toFixed(1)} s.`);
      }
    }
    this.reorderLiveLap(snapshot);
    for (const car of cars) if (car.fantasy && (car.startingGridPosition ?? car.position) - car.position >= 2) this.showTrait(snapshot, race, car.name, 'first-lap-hero');
    const random = this.hashRandom(`first-lap-${race.simulationSeed}`), wet = raceWeather.wetnessOn(this.skyOf(race), 1) > raceWeather.SLICKS_WORK;
    if (random() >= moments.firstLapContactChance(wet)) return;
    const order = snapshot.entries.filter(car => car.status !== 'DNF'), pairs = order.slice(1).map((car, at) => [order[at], car] as const).filter(([ahead, behind]) => (behind.elapsedSeconds ?? 0) - (ahead.elapsedSeconds ?? 0) < 1 && !(ahead.team === behind.team && ahead.fantasy === behind.fantasy));
    const pair = pairs[Math.floor(random() * pairs.length)];
    if (!pair) return;
    const [ahead, behind] = pair;
    if (this.applyContact(snapshot, race, ahead, behind, carDamage.rollContact(random, 1))) this.answerStoppedCar(race, snapshot, 'crash');
    this.reorderLiveLap(snapshot);
  }
  stallOnGrid(this: AppComponent, snapshot: RaceLapSnapshot, race: Race, car: Car, seconds: number): void {
    // The others are already gone: he joins behind the last car.
    const last = Math.max(...snapshot.entries.filter(entry => entry.status !== 'DNF').map(entry => entry.elapsedSeconds ?? 0));
    const lost = Math.max(seconds, last + 1 - (car.elapsedSeconds ?? 0));
    car.elapsedSeconds = (car.elapsedSeconds ?? 0) + lost;
    this.logLiveRaceEvent(snapshot, race, `START: ${car.name} stalls on the grid on lap 1 and loses ${lost.toFixed(1)} s.`);
    this.reorderLiveLap(snapshot);
  }
  /** After lap 1, for one lap: how your cars started and what happened to the others. */
  startReport(this: AppComponent): StartReport | null {
    const race = this.pendingRace, first = race?.liveSnapshots?.[0];
    if (!race || !first || this.pendingRaceDecision || !(this.liveRaceLap === 1 || (this.liveRaceLap === 2 && this.questionCovered(1)))) return null;
    const grid = new Map(startingGridSnapshot(first).entries.map(entry => [entry.name, entry.position])), running = first.entries.filter(car => car.status !== 'DNF');
    const gained = (car: Car) => (grid.get(car.name) ?? car.position) - car.position;
    const said = (name: string): string => {
      const event = first.events.find(text => text.startsWith(`START: ${name} `)) ?? '', lost = /loses ([\d.]+) s/.exec(event)?.[1];
      const hit = first.events.map(text => /CONTACT: (.+?) and (.+?) touch on lap 1 /.exec(text)).find(match => match && (match[1] === name || match[2] === name));
      if (event.includes('stalls')) return `Stalled on the grid and lost ${Math.round(Number(lost))} seconds.`;
      if (hit) return hit[1] === name ? `Hit ${surname(hit[2])} in the first corners.` : `Was hit by ${surname(hit[1])} in the first corners.`;
      return event ? `Slow getaway: he lost ${lost} s.` : '';
    };
    const cars = running.filter(car => car.fantasy).map(car => {
      const now = car.position, places = gained(car), passed = running.filter(other => (grid.get(other.name) ?? 0) < (grid.get(car.name) ?? 0) && other.position > now).map(other => surname(other.name));
      const more = passed.length > 3 ? [...passed.slice(0, 2), `${NUMBERS[passed.length - 2] ?? passed.length - 2} others`] : passed;
      return { name: surname(car.name), grid: now + places, now, places, text: said(car.name) || (passed.length ? `He passed ${list(more)}.` : places < 0 ? 'He lost out in the first corners.' : 'A clean start.') };
    });
    if (!cars.length) return null;
    const others = running.filter(car => !car.fantasy), best = [...others].sort((a, b) => gained(b) - gained(a))[0], main = [...cars].sort((a, b) => Math.abs(b.places) - Math.abs(a.places))[0];
    const stories = others.filter(car => said(car.name)).map(car => ({ name: surname(car.name), text: said(car.name) }));
    if (best && gained(best) >= 2 && !said(best.name)) stories.push({ name: surname(best.name), text: `Made the best start: from P${grid.get(best.name)} to P${best.position}.` });
    for (const car of first.entries) if (car.status === 'DNF') stories.unshift({ name: surname(car.name), text: 'Is out of the race.' });
    return stable(this, 'start-report', { title: main.places ? `${main.name} ${main.places > 0 ? 'gains' : 'loses'} ${places(Math.abs(main.places))}` : `${main.name} keeps his place`, cars, others: stories.slice(0, 4) });
  }

  /** The time of a normal lap in this part of the race. */
  lapSecondsOf(this: AppComponent, snapshot: RaceLapSnapshot): number { return snapshot.entries.find(entry => entry.baseLapSeconds)?.baseLapSeconds ?? this.circuitLapSeconds(this.nextRace.name); }
  /** A car that laps another one loses time, but never a place: it stays in front of the car behind. */
  rollLappedCars(this: AppComponent, race: Race, previous: RaceLapSnapshot, snapshot: RaceLapSnapshot): void {
    const lap = snapshot.lap, lapSeconds = this.lapSecondsOf(snapshot), overtaking = this.circuitProfileForRace(race).overtaking;
    if (this.neutralisationOnLap(race, lap) || this.neutralisationOnLap(race, lap - 1)) return;
    const running = snapshot.entries.filter(car => car.status !== 'DNF'), before = new Map(previous.entries.map(car => [car.name, car]));
    running.forEach((car, at) => {
      const was = before.get(car.name)?.elapsedSeconds;
      if (was == null || car.elapsedSeconds == null) return;
      const lapped = running.slice(at + 1).find(other => {
        const then = before.get(other.name);
        return then?.elapsedSeconds != null && then.pitStops === other.pitStops && moments.laps({ before: then.elapsedSeconds - was, now: (other.elapsedSeconds ?? 0) - car.elapsedSeconds!, lapSeconds });
      });
      if (!lapped) return;
      const lost = Math.min(moments.trafficSeconds(overtaking, this.hashRandom(`traffic-${race.simulationSeed}-${lap}-${car.name}`)), (running[at + 1].elapsedSeconds ?? 0) - car.elapsedSeconds - 0.1);
      if (lost < 0.1) return;
      car.elapsedSeconds += lost;
      // Only the moments that matter; a leader laps many cars.
      if (lost > 1 && (car.fantasy || at === 0)) this.logLiveRaceEvent(snapshot, race, `TRAFFIC: ${car.name} laps ${lapped.name} on lap ${lap} and loses ${lost.toFixed(1)} s.`);
    });
    this.reorderLiveLap(snapshot);
  }

  /** The fights of your cars and at the front, for the race wire: at most two, the latest first. */
  fightCards(this: AppComponent): FightCard[] {
    const snapshots = (this.pendingRace?.liveSnapshots ?? []).slice(0, Math.max(0, this.liveRaceLap)), own = new Set(this.liveOwnCars.map(car => car.name));
    return moments.fights(snapshots).filter(fight => own.has(fight.behind) || own.has(fight.ahead) || fight.position <= 2).sort((a, b) => b.to - a.to || b.from - a.from).slice(0, 2).map(fight => {
      const count = fight.to - fight.from + (fight.passed ? 0 : 1), behind = surname(fight.behind), ahead = surname(fight.ahead), length = `${NUMBERS[count] ?? count} laps`;
      return { lap: fight.to, laps: `Laps ${fight.from} to ${fight.to}`, title: fight.passed ? `${behind} passes ${ahead}` : `${behind} against ${ahead}`,
        text: fight.passed ? `${length.charAt(0).toUpperCase()}${length.slice(1)} of pressure, then the move on lap ${fight.to}.` : `${length.charAt(0).toUpperCase()}${length.slice(1)} about a second apart.${fight.over ? ` ${ahead} kept the place.` : ''}`,
        place: `P${fight.position} and P${fight.position + 1}`, state: fight.over ? 'Over' : `${fight.gap.toFixed(1)} s apart`, own: own.has(fight.behind) || own.has(fight.ahead), over: fight.over };
    });
  }

  /** You answered a question on that lap. It covered the page, and your answer starts the next lap, so what was new then shows a lap later. */
  questionCovered(this: AppComponent, lap: number): boolean { return this.handledRaceDecisionKeys.some(key => key.endsWith(`:${lap}`)); }
  /** A crash, contact or other event of this lap to show close up, or null. It goes before a fight. */
  eventCloseUp(this: AppComponent): EventCloseUp | null {
    const race = this.pendingRace, laps = (race?.liveSnapshots ?? []).slice(0, Math.max(0, this.liveRaceLap)), now = laps.at(-1);
    if (!race || !this.liveRaceActive || !now) return null;
    const own = new Set(this.liveOwnCars.map(car => car.name)), log = [...now.events, ...(race.raceEvents ?? [])];
    const event = eventOn(laps, log, own) ?? (this.questionCovered(now.lap - 1) ? eventOn(laps.slice(0, -1), log, own) : null);
    return event && stable(this, 'event-close-up', { ...event, lap: now.lap, label: eventLabel(event), cars: event.cars.map(({ name, position }) => ({ name: surname(name), position, own: own.has(name), color: own.has(name) ? '#f53b45' : this.teamColor(now.entries.find(entry => entry.name === name)!.team) })) });
  }
  /** The fight to show close up under the live map, or null. It only follows the race and changes nothing in it. */
  closeUp(this: AppComponent): CloseUp | null {
    const race = this.pendingRace, flag = this.liveTrackFlag()?.kind;
    if (!race || !this.liveRaceActive || flag === 'sc' || flag === 'red') return null;
    const own = new Set(this.liveOwnCars.map(car => car.name)), laps = (race.liveSnapshots ?? []).slice(0, Math.max(0, this.liveRaceLap));
    const fight = closeFight(laps, own, lap => !!this.neutralisationOnLap(race, lap));
    if (!fight) return null;
    const car = (name: string): CloseUpCar => ({ name: surname(name), own: own.has(name), color: own.has(name) ? '#f53b45' : this.teamColor(laps.at(-1)!.entries.find(entry => entry.name === name)!.team) });
    return stable(this, 'close-up', closeUpOf(fight, car(fight.chaser), car(fight.target)));
  }
}
