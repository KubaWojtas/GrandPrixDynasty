import * as livePitPlan from '../domain/live-pit-plan';
import * as raceWeather from '../domain/race-weather';
import * as raceWind from '../domain/race-wind';
import type { WingLevel } from '../domain/circuit-profiles';
import { isRainTyre } from '../domain/tyre-life';
import * as lapPace from '../domain/lap-pace';
import type { AppComponent } from '../app.component';
import type { Race, RaceLapSnapshot } from '../app.models';
import { stable } from './dock.feature';

type Car = RaceLapSnapshot['entries'][number];
export type RainChoice = 'intermediate' | 'wet' | 'slicks' | 'split' | 'stay-slicks';
/** A stretch of laps under the same sky, for the lap strip. Laps still to come are what the engineer expects, not the truth. */
export type SkyStretch = { sky: raceWeather.SkyKind; laps: number; past: boolean };
export type LiveWeather = { now: string; detail: string; next: string; sure: string; change: boolean; strip: SkyStretch[]; place: number; wind: string; windDetail: string };
export type PlanWeather = {
  parts: (raceWeather.ForecastPart & { name: string })[];
  days: { day: string; icon: string; name: string; sky: raceWeather.SkyKind; chance: number; temperature: number; wind: string }[];
  tyres: { name: string; tyre: string; fits: { text: string; good: boolean }[] }[];
  advice: string;
};

const ALL_TYRES = ['Soft', 'Medium', 'Hard', 'Intermediate', 'Wet'];
/** How each kind of tyre does in dry, drizzle, rain and heavy rain. */
const WHICH_TYRES: PlanWeather['tyres'] = [
  { name: 'Slicks', tyre: 'Medium', fits: ['Best', 'Slower', 'Very slow', 'Far too slow'] },
  { name: 'Intermediates', tyre: 'Intermediate', fits: ['Wear fast', 'Best', 'Best', 'Slower'] },
  { name: 'Full wets', tyre: 'Wet', fits: ['Wear fast', 'Slower', 'Slower', 'Best'] },
].map(row => ({ ...row, fits: row.fits.map(text => ({ text, good: text === 'Best' })) }));
const laps = (count: number) => `${count} lap${count === 1 ? '' : 's'}`;
const surname = (name: string) => name.split(' ').slice(-1)[0];
const tyreWords = (call: string) => (call === 'slicks' ? 'slicks' : call === 'Wet' ? 'full wets' : call === 'Intermediate' ? 'intermediates' : `${call.toLowerCase()}s`);
const trackWord = (wet: number) => (wet <= 0 ? 'dry' : wet <= raceWeather.SLICKS_WORK ? 'nearly dry' : wet < 0.5 ? 'damp' : wet < 0.85 ? 'wet' : 'very wet');

/**
 * The weather on the race screens: the weather box, the rain call, the pit pop-up on a wet track and the race plan.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class RaceWeatherFeature {
  /** What falls on each lap of this race, one digit per lap. */
  skyOf(this: AppComponent, race: Race): string {
    return race.sky ?? raceWeather.skyFromLog((race.raceEvents ?? []).join(' '), race.totalLaps ?? 99, /heavy/i.test(race.weather ?? ''));
  }
  /** The wind in this race. */
  windOf(this: AppComponent, race: Race): raceWind.WindKind { return race.forecastUsed?.[2]?.wind ?? 0; }
  /** Seconds a lap the wind costs a driver in this race. */
  windLossOf(this: AppComponent, race: Race, name: string, rating: number, wing: WingLevel): number {
    return raceWind.windLoss(this.windOf(race), this.driverAttributeValue(name, 'consistency', rating), wing);
  }
  /** Is the track too wet for slicks on this lap? */
  rainOnLap(this: AppComponent, race: Race, lap: number): boolean {
    return raceWeather.wetnessOn(this.skyOf(race), lap) > raceWeather.SLICKS_WORK;
  }
  /** The tyres one of your cars should change to because of the weather, or null when it is fine as it is. */
  weatherTyreCall(this: AppComponent, race: Race, car: { tyre: string }, lap: number): raceWeather.TyreCall | null {
    return raceWeather.tyreChange({ sky: this.skyOf(race), lap, laps: race.totalLaps ?? lap, tyre: car.tyre, pitLoss: this.neutralisationOnLap(race, lap) ? 15 : 22.8 });
  }
  /** Your cars for which the weather call changed on this lap. A car with a stop you planned yourself is left alone until then. */
  newWeatherCalls(this: AppComponent, snapshot: RaceLapSnapshot): Car[] {
    const race = this.pendingRace;
    if (!race) return [];
    return snapshot.entries.filter(car => {
      if (!car.fantasy || car.status === 'DNF' || (race.plannedCalls?.[car.name] ?? 0) > snapshot.lap) return false;
      const call = this.weatherTyreCall(race, car, snapshot.lap);
      return !!call && (snapshot.lap === 1 || this.weatherTyreCall(race, car, snapshot.lap - 1) !== call);
    });
  }
  /** The engineer's expectation that counts on this lap, or null when he expects no change. */
  weatherExpected(this: AppComponent, race: Race, lap: number): raceWeather.WeatherCall | null {
    return raceWeather.currentCall(race.weatherCalls ?? [], this.skyOf(race), Math.max(1, lap));
  }
  /** Laps until rain that asks for rain tyres, when your engineer is at least fairly sure of it; otherwise Infinity. */
  rainExpectedIn(this: AppComponent, race: Race | null, lap: number): number {
    const call = race && !this.rainOnLap(race, lap) ? this.weatherExpected(race, lap) : null;
    return call && call.sky >= 2 && call.sure >= 0.65 && call.at > lap ? call.at - lap : Infinity;
  }
  /** Before a stop you order: takes the stops out of the plan that wait for weather nobody has told you about. */
  dropHiddenStops(this: AppComponent, race: Race, car: Car, lap: number, chosenTyre?: string): void {
    const totalLaps = race.totalLaps ?? lap, call = raceWeather.tyreForStop(this.skyOf(race), lap, totalLaps);
    const dropped = livePitPlan.dropWeatherStops(race.liveSnapshots ?? [], car, lap, chosenTyre ?? (call === 'slicks' ? 'Medium' : call), { totalLaps, wear: this.raceTyreWear(race, car), pitLoss: this.pitStopSeconds({ ...car, damage: undefined }, '') });
    if (dropped.length) race.raceEvents = (race.raceEvents ?? []).filter(event => !dropped.includes(event));
  }
  /** For a stop you may make now: other weather that your engineer expects soon, or an empty text. */
  weatherWarning(this: AppComponent, race: Race, lap: number): string {
    const call = this.weatherExpected(race, lap);
    if (!call || call.at <= lap || (!call.sky && !this.rainOnLap(race, lap))) return '';
    return ` Your engineer expects ${call.sky ? raceWeather.SKY_NAMES[call.sky].toLowerCase() : 'the rain to stop'} in about ${laps(call.at - lap)} (${raceWeather.surenessText(call.sure)}), so you may need another stop then.`;
  }
  /** Puts what the engineer expects in the race log, on the lap he says it. */
  announceWeatherCall(this: AppComponent, snapshot: RaceLapSnapshot): void {
    const race = this.pendingRace, call = race && this.weatherExpected(race, snapshot.lap);
    if (!race || call?.lap !== snapshot.lap) return;
    const what = call.sky ? raceWeather.SKY_NAMES[call.sky].toLowerCase() : 'the rain to stop';
    this.logLiveRaceEvent(snapshot, race, `WEATHER: The engineer expects ${what} in about ${laps(call.at - snapshot.lap)} (${raceWeather.surenessText(call.sure)}).`);
  }

  /** The weather box of the live race. */
  liveWeather(this: AppComponent): LiveWeather | null {
    const race = this.pendingRace;
    if (!race) return null;
    const lap = Math.max(1, this.liveRaceLap), total = race.totalLaps ?? lap, sky = this.skyOf(race);
    const now = raceWeather.skyOn(sky, lap), wet = raceWeather.wetnessOn(sky, lap), call = this.weatherExpected(race, lap), dry = raceWeather.lapsUntilSlicks(sky, lap);
    const lost = raceWeather.tyreDeficit('Medium', wet);
    const strip: SkyStretch[] = [];
    for (let i = 1; i <= total; i++) {
      const part = { sky: i <= lap ? raceWeather.skyOn(sky, i) : call && i >= call.at ? call.sky : now, past: i <= lap }, last = strip[strip.length - 1];
      if (last && last.sky === part.sky && last.past === part.past) last.laps++; else strip.push({ ...part, laps: 1 });
    }
    const when = call ? (call.at > lap ? `in about ${laps(call.at - lap)}` : 'any lap now') : '';
    const wind = this.windOf(race), wing = this.effectiveWingLevel;
    return stable(this, 'live-weather', {
      wind: raceWind.WIND_NAMES[wind],
      windDetail: wind ? `${wind === 2 ? 'Mistakes are likelier' : 'A few more mistakes'}, least for consistent drivers.${wing === 'low' ? ` Your low wing costs about ${(raceWind.windLoss(wind, 80, 'low') - raceWind.windLoss(wind, 80, 'medium')).toFixed(2)} s a lap extra.` : ''}` : 'No effect on the cars.',
      now: now || !wet ? raceWeather.SKY_NAMES[now] : 'The rain has stopped',
      detail: `The track is ${trackWord(wet)}. ${lost >= 0.3 ? `Slicks lose about ${lost.toFixed(1)} s a lap.` : 'Slicks are the right tyres.'}`,
      next: call ? (call.sky ? `${raceWeather.SKY_NAMES[call.sky]} ${when}` : `The rain stops ${when}`) : dry ? `Dry enough for slicks in about ${laps(dry)}` : 'No change expected soon',
      sure: call ? `Engineer: ${raceWeather.surenessText(call.sure)}` : dry ? 'If it stays dry' : 'The sky can still surprise you',
      change: !!call || !!dry, strip, place: lap / total * 100,
    });
  }
  /** What one of your cars loses on the tyres it has, or an empty text when they suit the track. */
  tyreGripText(this: AppComponent, car: { tyre: string }): string {
    const race = this.pendingRace;
    if (!race || this.liveRaceLap < 1) return '';
    const wet = raceWeather.wetnessOn(this.skyOf(race), this.liveRaceLap), lost = raceWeather.tyreDeficit(car.tyre, wet);
    return lost >= 0.7 ? `Loses about ${lost.toFixed(1)} s a lap on the ${trackWord(wet)} track` : '';
  }
  /** The stop you planned for one of your cars, or an empty text. */
  plannedStopText(this: AppComponent, car: Car): string {
    const race = this.pendingRace, lap = race?.plannedCalls?.[car.name] ?? 0;
    if (!race || lap <= this.liveRaceLap) return '';
    const tyre = race.liveSnapshots?.[lap - 1]?.entries.find(entry => entry.fantasy && entry.name === car.name)?.tyre ?? '';
    return `Stops on lap ${lap} for ${tyreWords(tyre)}`;
  }

  /** The rain call: what it is about, for the title and the text above the buttons. */
  rainDecisionText(this: AppComponent): { title: string; description: string } {
    const race = this.pendingRace!, lap = this.liveRaceLap, call = raceWeather.tyreForStop(this.skyOf(race), lap, race.totalLaps ?? lap);
    const weather = this.liveWeather()!;
    return { title: call === 'slicks' ? 'Back to slicks?' : `Box for ${tyreWords(call)}?`, description: `${weather.now}. ${weather.detail} ${weather.next}.` };
  }
  /** Your answers to the rain call. The first one is what the engineer would do. */
  rainDecisionOptions(this: AppComponent): { choice: RainChoice; title: string; text: string }[] {
    const race = this.pendingRace, lap = this.liveRaceLap;
    if (!race) return [];
    const sky = this.skyOf(race), total = race.totalLaps ?? lap, call = raceWeather.tyreForStop(sky, lap, total), cars = this.carsForRainCall();
    const loss = cars.length ? this.pitStopSeconds(cars[0], this.neutralisationOnLap(race, lap)) : 22.8;
    const gain = cars.length ? raceWeather.tyreChangeGain({ sky, lap, laps: total, tyre: cars[0].tyre }, call) : 0;
    const both = cars.length > 1, names = cars.map(car => surname(car.name));
    return stable(this, 'rain-options', [
      { choice: call === 'slicks' ? 'slicks' : call === 'Wet' ? 'wet' : 'intermediate', title: `Box ${both ? 'both cars' : names[0] ?? 'now'} for ${tyreWords(call)}`, text: `A stop costs about ${loss.toFixed(0)} s. If the weather stays like this, the tyres win back about ${Math.max(0, gain).toFixed(0)} s.` },
      ...(both ? [{ choice: 'split' as const, title: 'Split the cars', text: `${names[1]} comes in, ${names[0]} stays out. One of them is right, whatever the weather does.` }] : []),
      { choice: 'stay-slicks', title: 'Stay out', text: call === 'slicks' ? 'Keep the places for now. Rain tyres wear fast on a drying track.' : 'Keep the places and gamble that the rain eases off or stops.' },
    ] as { choice: RainChoice; title: string; text: string }[]);
  }
  /** Your running cars that are on the wrong tyres for the coming laps, in race order. */
  carsForRainCall(this: AppComponent): Car[] {
    const race = this.pendingRace, lap = this.liveRaceLap;
    if (!race) return [];
    const call = raceWeather.tyreForStop(this.skyOf(race), lap, race.totalLaps ?? lap);
    return (this.liveRaceLapSnapshot?.entries ?? []).filter(car => car.fantasy && car.status !== 'DNF' && (call === 'slicks' ? isRainTyre(car.tyre) : car.tyre !== call)).sort((a, b) => a.position - b.position);
  }
  /** Carries out your answer to the rain call. */
  applyRainChoice(this: AppComponent, choice: RainChoice, lap: number): void {
    const race = this.pendingRace, cars = this.carsForRainCall();
    if (!race) return;
    const boxed = choice === 'stay-slicks' ? [] : choice === 'split' ? cars.slice(-1) : cars;
    for (const car of cars) {
      if (boxed.includes(car)) this.boxOwnCar(car, lap, choice === 'intermediate' ? 'Intermediate' : choice === 'wet' ? 'Wet' : undefined, this.neutralisationOnLap(race, lap));
      // Staying out means staying out: the change of tyres that was in the plan is cancelled.
      else livePitPlan.cancelPlannedStops(race.liveSnapshots ?? [], car, lap, car.pitStops, car.tyre);
    }
  }

  /**
   * A stop that is planned for this lap, but for other weather. A car that is already on the right tyres stays out;
   * any other car gets the tyres that suit the track. A stop you planned from the pit pop-up is carried out as you asked.
   */
  correctPlannedTyre(this: AppComponent, race: Race, car: Car, plannedTyre: string, lap: number): void {
    const call = raceWeather.tyreForStop(this.skyOf(race), lap, race.totalLaps ?? lap), suits = (tyre: string) => (call === 'slicks' ? !isRainTyre(tyre) : tyre === call);
    if (suits(plannedTyre) || race.plannedCalls?.[car.name] === lap) return;
    const snapshots = race.liveSnapshots ?? [];
    if (suits(car.tyre)) livePitPlan.cancelPlannedStops(snapshots, car, lap - 1, car.pitStops, car.tyre);
    else livePitPlan.changePlannedTyre(snapshots, car, lap, this.engineerTyre(race, car, lap));
  }

  /** Pit pop-up: a stop a few laps from now that suits the weather better than one on this lap, or null. */
  waitForWeather(this: AppComponent, race: Race, car: Car, lap: number): { laps: number; tyre: string; text: string } | null {
    if (this.neutralisationOnLap(race, lap)) return null;
    const total = race.totalLaps ?? lap, sky = this.skyOf(race), dry = raceWeather.lapsUntilSlicks(sky, lap), call = this.weatherExpected(race, lap);
    if (isRainTyre(car.tyre) && dry && dry <= 8 && lap + dry < total - 1) {
      const tyre = lapPace.bestCompoundForStint(Math.min(total - lap - dry, this.circuitProfileForRace(race).maxStint ?? total), [], this.raceTyreWear(race, car));
      return { laps: dry, tyre, text: `The track should be dry enough for slicks in about ${laps(dry)}. He then comes in for ${tyreWords(tyre)}.` };
    }
    const rainTyre = call && call.sky > 1 ? (call.sky === 3 ? 'Wet' : 'Intermediate') : '';
    if (!call || !rainTyre || rainTyre === car.tyre || call.at <= lap || call.at > lap + 8 || call.at >= total - 3) return null;
    return { laps: call.at - lap, tyre: rainTyre, text: `${raceWeather.SKY_NAMES[call.sky]} is expected in about ${laps(call.at - lap)}. He then comes in for ${tyreWords(rainTyre)}, also when the rain is late.` };
  }
  /** Pit pop-up: the weather row and what each tyre does on this track. Null on a dry day without rain in sight. */
  pitWeather(this: AppComponent, race: Race, lap: number): { title: string; text: string; sure: string; dry: number; notes: Record<string, string> } | null {
    const weather = this.liveWeather(), wet = raceWeather.wetnessOn(this.skyOf(race), lap);
    if (!weather || (!wet && !weather.change)) return null;
    const notes = Object.fromEntries(ALL_TYRES.map(tyre => { const lost = raceWeather.tyreDeficit(tyre, wet); return [tyre, lost < 0.15 ? 'Best on this track' : `${lost.toFixed(1)} s a lap slower now`]; }));
    return { title: weather.now, text: weather.next, sure: weather.sure, dry: (1 - wet) * 100, notes };
  }
  /** Pit pop-up: he comes in on a later lap, when the weather is expected to suit the new tyres. */
  planStopFromPopup(this: AppComponent): void {
    const race = this.pendingRace, car = this.selectedStrategyEntry, wait = this.pitPopupView()?.wait, lap = this.liveRaceLap;
    if (!race || !car || !wait) return;
    const stop = lap + wait.laps;
    livePitPlan.planStop(race.liveSnapshots ?? [], car, lap, stop, car.pitStops, car.tyre, wait.tyre);
    race.plannedCalls = { ...race.plannedCalls, [car.name]: stop };
    this.logLiveRaceEvent(this.liveRaceLapSnapshot!, race, `STRATEGY: ${car.name} is told to come in on lap ${stop} for ${tyreWords(wait.tyre)}.`);
    this.toggleStrategyPlanner();
  }
  /** Drops a stop you planned earlier for this car. */
  dropPlannedCall(this: AppComponent, car: Car): void {
    const race = this.pendingRace;
    if (!race || (race.plannedCalls?.[car.name] ?? 0) <= this.liveRaceLap) return;
    livePitPlan.cancelPlannedStops(race.liveSnapshots ?? [], car, this.liveRaceLap, car.pitStops, car.tyre);
    delete race.plannedCalls![car.name];
  }

  /** The race plan: when it could rain, the weekend and which tyres work. Only what the forecast knows. */
  planWeather(this: AppComponent): PlanWeather {
    const days = this.weekendForecast, sunday = days[days.length - 1]?.rainChance ?? 0;
    const parts = raceWeather.raceForecast(this.hashRandom(`race-forecast-${this.nextRound}-${this.nextRace.name}${this.raceSeasonSeedSuffix}`), this.nextCircuitProfile.laps, sunday).map(part => ({ ...part, name: raceWeather.SKY_NAMES[part.sky] }));
    const top = parts.reduce((best, part) => (part.chance > best.chance ? part : best));
    return stable(this, 'plan-weather', {
      parts, tyres: WHICH_TYRES,
      days: days.map(day => { const sky = raceWeather.likelySky(day.rainChance); return { day: day.day, icon: ['', '🌦️', '🌧️', '⛈️'][sky] || day.icon, name: raceWeather.SKY_NAMES[sky], sky, chance: day.rainChance, temperature: day.temperature, wind: raceWind.WIND_NAMES[day.wind ?? 0] }; }),
      advice: sunday < 20 ? 'Rain is unlikely. Plan for a dry race.' : `${top.sky ? raceWeather.SKY_NAMES[top.sky] : 'A little rain'} is most likely between laps ${top.from} and ${top.to}. ${sunday < 40 ? 'Plan for a dry race, and be ready for a short shower.' : 'A stop just before the rain is a stop wasted, so be ready to wait.'}`,
    });
  }
}
