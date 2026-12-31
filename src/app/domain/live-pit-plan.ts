/**
 * Changing a car's pit plan while the race is being played lap by lap.
 * The plan is stored in the lap snapshots: each one holds how many stops the car has made and which tyre it is on.
 */
import { isRainTyre, shouldChangeWornTyres, stopPaysOff } from './tyre-life';
import { extraSafetyCarStop, neutralisedStopChance, type NeutralisationKind } from './pit-wall';

type PlannedCar = { name: string; fantasy: boolean; pitStops: number; tyre: string };
type PlannedLap = { lap: number; entries: PlannedCar[]; events: string[] };
type CarKey = { name: string; fantasy: boolean };

const carOn = (lap: PlannedLap | undefined, car: CarKey): PlannedCar | undefined =>
  lap?.entries.find(entry => entry.name === car.name && entry.fantasy === car.fantasy);

export type NextStop = {
  /** Lap of the next planned stop, or Infinity when none is left. */
  lap: number;
  /** True when that stop is only there to change between dry and rain tyres. */
  weatherChange: boolean;
};

/**
 * The next stop the car still has in its plan after `stopsMade` stops, counting from `fromLap`.
 * `currentTyre` is the tyre the car is on, or the one about to be fitted.
 */
export function nextPlannedStop(laps: readonly PlannedLap[], car: CarKey, fromLap: number, stopsMade: number, currentTyre: string): NextStop {
  for (const lap of laps) {
    if (lap.lap < fromLap) continue;
    const planned = carOn(lap, car);
    if (planned && planned.pitStops > stopsMade) return { lap: lap.lap, weatherChange: isRainTyre(planned.tyre) !== isRainTyre(currentTyre) };
  }
  return { lap: Number.POSITIVE_INFINITY, weatherChange: false };
}

/** Laps the new tyres have to last if the car stops on `lap`. */
export function newStintLength(laps: readonly PlannedLap[], car: CarKey, lap: number, stopsMade: number, next: NextStop, totalLaps: number): number {
  const until = next.weatherChange ? next.lap : nextPlannedStop(laps, car, lap, stopsMade + 1, '').lap;
  return Math.max(1, Math.min(totalLaps, until) - lap);
}

/**
 * Makes the car stop on `lap`. The next planned stop is used up, so the car does not stop twice for the same reason;
 * a stop that was planned for a change of weather stays, because that one is still needed.
 * Returns the race-log lines of a cancelled stop, already removed from the coming laps.
 */
export function stopNow(laps: readonly PlannedLap[], car: CarKey, lap: number, stopsMade: number, tyre: string, next: NextStop): string[] {
  const usesPlannedStop = Number.isFinite(next.lap) && !next.weatherChange;
  for (const planned of laps) {
    if (planned.lap < lap) continue;
    const entry = carOn(planned, car);
    if (!entry) continue;
    if (entry.pitStops <= stopsMade || (usesPlannedStop && entry.pitStops === stopsMade + 1)) { entry.pitStops = stopsMade + 1; entry.tyre = tyre; }
    else if (!usesPlannedStop) entry.pitStops += 1;
  }
  if (!usesPlannedStop || next.lap <= lap) return [];
  const before = new Set(laps.find(planned => planned.lap === next.lap - 1)?.events ?? []);
  const cancelled = (laps.find(planned => planned.lap === next.lap)?.events ?? []).filter(event =>
    !before.has(event) && event.includes(car.name) && /pits on lap|^PIT EXIT:|^PIT WALL:|^STRATEGY:/.test(event));
  for (const planned of laps) if (planned.lap >= next.lap) planned.events = planned.events.filter(event => !cancelled.includes(event));
  return cancelled;
}

/**
 * The car is out of the race on `lap`. Everything the plan still had in store for it is dropped, except a Safety Car
 * that other laps depend on. Returns the race-log lines that no longer happen, already removed from the coming laps.
 */
export function withdrawCar(laps: readonly PlannedLap[], car: CarKey, lap: number): string[] {
  const before = new Set(laps.find(planned => planned.lap === lap)?.events ?? []);
  const cancelled = new Set<string>();
  for (const planned of laps) {
    if (planned.lap <= lap) continue;
    for (const event of planned.events) if (!before.has(event) && event.includes(car.name) && !/SAFETY CAR deployed/.test(event)) cancelled.add(event);
  }
  for (const planned of laps) if (planned.lap > lap) planned.events = planned.events.filter(event => !cancelled.has(event));
  return [...cancelled];
}

/** Keeps the car out on its current tyres: every stop still in the plan is dropped. */
export function cancelPlannedStops(laps: readonly PlannedLap[], car: CarKey, lap: number, stopsMade: number, tyre: string): void {
  for (const planned of laps) {
    const entry = planned.lap > lap ? carOn(planned, car) : undefined;
    if (entry) { entry.pitStops = stopsMade; entry.tyre = tyre; }
  }
}

/** Fits another tyre at the stop on `lap`; the car keeps it until its next stop. */
export function changePlannedTyre(laps: readonly PlannedLap[], car: CarKey, lap: number, tyre: string): void {
  const stops = carOn(laps.find(planned => planned.lap === lap), car)?.pitStops;
  for (const planned of laps) {
    const entry = planned.lap >= lap ? carOn(planned, car) : undefined;
    if (entry && entry.pitStops === stops) entry.tyre = tyre;
  }
}

/** Puts one stop in the plan, on a later lap. Until then the car keeps its tyres; other stops in the plan are dropped. */
export function planStop(laps: readonly PlannedLap[], car: CarKey, lap: number, stopLap: number, stopsMade: number, tyre: string, newTyre: string): void {
  cancelPlannedStops(laps, car, lap, stopsMade, tyre);
  cancelPlannedStops(laps, car, stopLap - 1, stopsMade + 1, newTyre);
}

/** The tyres a car really used, in order, for example "M → H". */
export function tyresUsed(laps: readonly PlannedLap[], car: CarKey): string {
  const used: string[] = [];
  let stops = -1;
  for (const lap of laps) {
    const entry = carOn(lap, car);
    if (entry && entry.pitStops > stops) { used.push(entry.tyre[0]); stops = entry.pitStops; }
  }
  return used.join(' → ');
}

/**
 * You call the car in on `lap` for `newTyre`. Later stops that only wait for other weather are dropped: the plan knows the
 * weather of the whole race, you do not, and you are asked when it really changes. A second set of rain tyres stays only
 * when it wins back the stop. Everything after a dropped stop goes too. Returns the race-log lines that no longer happen.
 */
export function dropWeatherStops(laps: readonly PlannedLap[], car: CarKey & { pitStops: number; tyre: string }, lap: number, newTyre: string, i: { totalLaps: number; wear: number; pitLoss: number }): string[] {
  const wet = isRainTyre(newTyre);
  let stops = car.pitStops, tyre = car.tyre;
  for (const planned of laps) {
    const entry = planned.lap > lap ? carOn(planned, car) : undefined;
    if (!entry || entry.pitStops <= stops) continue;
    // The first stop of the same kind is the one that is brought forward to this lap.
    const spare = wet && stops > car.pitStops && !stopPaysOff({ tyre: newTyre, tyreAge: planned.lap - lap, wear: i.wear, laps: i.totalLaps - planned.lap, pitLoss: i.pitLoss });
    if (isRainTyre(entry.tyre) === wet && !spare) { stops = entry.pitStops; tyre = entry.tyre; continue; }
    const cancelled = laps.flatMap(later => (later.lap >= planned.lap ? later.events.filter(event => event.includes(car.name) && Number(/ pits on lap (\d+)/.exec(event)?.[1] ?? 0) >= planned.lap) : []));
    for (const later of laps) if (later.lap >= planned.lap) later.events = later.events.filter(event => !cancelled.includes(event));
    cancelPlannedStops(laps, car, planned.lap - 1, stops, tyre);
    return [...new Set(cancelled)];
  }
  return [];
}

export type LiveStopReason = 'neutralisation' | 'worn-tyres';

/** Should a rival car stop on this lap, given what is really happening in the race? Null means: follow the plan. */
export function liveStopReason(i: {
  lap: number;
  totalLaps: number;
  tyre: string;
  tyreAge: number;
  /** How fast this car wears its tyres; 1 is average. */
  wear: number;
  /** Seconds a normal stop costs. */
  pitLoss: number;
  next: NextStop;
  neutralisation: NeutralisationKind;
  decisionRoll: number;
  /** Laps since the Safety Car or VSC came out. Teams judge it by their situation on that first lap, so they all stop together. */
  lapsSinceDeployed?: number;
}): LiveStopReason | null {
  const lapsRemaining = i.totalLaps - i.lap, since = i.lapsSinceDeployed ?? 0;
  if (i.neutralisation && lapsRemaining > 2) {
    // A stop for rain that has not arrived yet is unknown to the team, so it does not count as a stop that is due.
    const stopDue = Number.isFinite(i.next.lap) && !i.next.weatherChange;
    if (stopDue && i.decisionRoll < neutralisedStopChance({ neutralisationType: i.neutralisation, tyre: i.tyre, tyreAge: i.tyreAge - since, lapsToPlannedStop: i.next.lap - i.lap + since })) return 'neutralisation';
    if (!stopDue && extraSafetyCarStop({ neutralisationType: i.neutralisation, tyreAge: i.tyreAge - since, lapsRemaining: lapsRemaining + since, decisionRoll: i.decisionRoll })) return 'neutralisation';
  }
  // Worn tyres alone justify a stop only when stopping now beats both waiting longer and staying out until the next stop or the flag.
  const lapsOnOldTyres = Math.min(i.next.lap, i.totalLaps) - i.lap;
  return shouldChangeWornTyres({ tyre: i.tyre, tyreAge: i.tyreAge, wear: i.wear, laps: lapsOnOldTyres, pitLoss: i.pitLoss }) ? 'worn-tyres' : null;
}

/**
 * Moves the stop planned for lap `from` to lap `to`; any later stop stays where it is. `tyre` is what the car is on now.
 * Returns the race-log lines of the old stop, already removed from the coming laps.
 */
export function moveStop(laps: readonly PlannedLap[], car: CarKey, from: number, to: number, stopsMade: number, tyre: string): string[] {
  const newTyre = carOn(laps.find(planned => planned.lap === from), car)?.tyre ?? tyre;
  const before = new Set(laps.find(planned => planned.lap === from - 1)?.events ?? []);
  const cancelled = (laps.find(planned => planned.lap === from)?.events ?? []).filter(event => !before.has(event) && event.includes(car.name) && /pits on lap|^PIT EXIT:|^PIT WALL:|^STRATEGY:/.test(event));
  for (const planned of laps) {
    const entry = planned.lap >= Math.min(from, to) && planned.lap < Math.max(from, to) ? carOn(planned, car) : undefined;
    if (entry) { entry.pitStops = stopsMade + (to < from ? 1 : 0); entry.tyre = to < from ? newTyre : tyre; }
    if (planned.lap >= from) planned.events = planned.events.filter(event => !cancelled.includes(event));
  }
  return cancelled;
}
