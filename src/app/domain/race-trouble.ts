/**
 * Problems with a car during a race that need an answer from the pit wall, and stops that go wrong. The same odds count
 * for every car on the grid. Pure functions; the caller supplies the seeded rolls.
 */
export type TroubleKind = 'puncture' | 'engine' | 'brakes' | 'gearbox' | 'battery' | 'wall';
export type TroubleAnswer = 'easy' | 'pit' | 'nurse' | 'cool' | 'gap' | 'gentle' | 'stop' | 'push';
export type RaceTrouble = {
  kind: TroubleKind;
  lap: number;
  /** Until the pit wall answers, the problem has no effect. */
  answer?: TroubleAnswer;
  /** The last lap on which the answer costs time or carries a risk. */
  until?: number;
  /** The total chance that the car gives up before `until`. */
  risk?: number;
  /** Your engineer has asked you about it. */
  asked?: boolean;
  /** Solved. It stays on the car, because a car gets at most one problem a race. */
  done?: boolean;
};
export const TROUBLE_KINDS: readonly TroubleKind[] = ['puncture', 'engine', 'brakes', 'gearbox', 'battery', 'wall'];

type Terms = { /** Seconds a lap. */ perLap: number; /** Seconds at once. */ once: number; risk: number; /** Laps it lasts; missing means to the flag or the planned stop. */ laps?: number };
const HOT: Partial<Record<TroubleAnswer, Terms>> = { cool: { perLap: 0.9, once: 0, risk: 0, laps: 5 }, gap: { perLap: 0, once: 2, risk: 1 / 12, laps: 10 }, push: { perLap: 0, once: 0, risk: 0.25, laps: 10 } };
const FRAGILE: Partial<Record<TroubleAnswer, Terms>> = { gentle: { perLap: 0.6, once: 0, risk: 0.05 }, push: { perLap: 0.2, once: 0, risk: 0.25 }, stop: { perLap: 0, once: 0, risk: 0 } };
const TERMS: Record<TroubleKind, Partial<Record<TroubleAnswer, Terms>>> = {
  puncture: { pit: { perLap: 0, once: 0, risk: 0 }, nurse: { perLap: 1.2, once: 0, risk: 1 / 3 }, push: { perLap: 0.4, once: 0, risk: 2 / 3 } },
  engine: HOT, brakes: HOT, gearbox: FRAGILE, battery: FRAGILE,
  wall: { easy: { perLap: 0.6, once: 0, risk: 0.1, laps: 5 }, push: { perLap: 0, once: 0, risk: 0.25, laps: 10 }, pit: { perLap: 0, once: 0, risk: 0 } },
};
export function answersFor(kind: TroubleKind): TroubleAnswer[] { return Object.keys(TERMS[kind]) as TroubleAnswer[]; }
export function termsOf(kind: TroubleKind, answer: TroubleAnswer): Terms { return TERMS[kind][answer] ?? TERMS[kind].push!; }

const FIXED_AT_A_STOP: readonly TroubleKind[] = ['puncture', 'wall'];
/** Seconds lost on the lap on which a damaged tyre gives way, on top of the stop. */
export const BURST_SECONDS = 15;
/** What losing the car is worth in seconds, when the engineer weighs a risk against time. */
const RETIREMENT_COST = 70;

export type TroubleSituation = { lapsLeft: number; /** Laps to the planned stop; Infinity when there is none. */ stopIn: number; stopCost: number };

/** The answer that is expected to cost the least time. Parking the car is never the engineer's idea. */
export function engineerAnswer(kind: TroubleKind, i: TroubleSituation): TroubleAnswer {
  const stopPlanned = Number.isFinite(i.stopIn), cost = (answer: TroubleAnswer): number => {
    if (answer === 'stop') return Number.POSITIVE_INFINITY;
    // With a stop still to come, pitting now only means stopping earlier than planned.
    if (answer === 'pit') return stopPlanned ? i.stopIn * 0.25 : i.stopCost;
    const terms = termsOf(kind, answer), laps = Math.min(terms.laps ?? Infinity, i.lapsLeft, FIXED_AT_A_STOP.includes(kind) ? i.stopIn : Infinity);
    return terms.once + terms.perLap * laps + terms.risk * (kind === 'puncture' ? BURST_SECONDS + (stopPlanned ? 0 : i.stopCost) : RETIREMENT_COST);
  };
  return answersFor(kind).reduce((best, answer) => (cost(answer) < cost(best) ? answer : best));
}
/** A rival pit wall mostly does what its engineer says, and now and then takes a gamble. */
export function rivalAnswer(kind: TroubleKind, i: TroubleSituation, roll: number): TroubleAnswer {
  const best = engineerAnswer(kind, i);
  return roll < 0.8 ? best : answersFor(kind).find(answer => answer !== best && answer !== 'stop')!;
}

/** The problem with its answer filled in. */
export function answered(trouble: RaceTrouble, answer: TroubleAnswer, lap: number, i: TroubleSituation): RaceTrouble {
  const terms = termsOf(trouble.kind, answer), laps = Math.max(1, Math.min(terms.laps ?? Infinity, i.lapsLeft, FIXED_AT_A_STOP.includes(trouble.kind) ? i.stopIn : Infinity));
  return { ...trouble, answer, until: lap + laps, risk: terms.risk };
}
/** A risk over several laps, as the chance on each of them. */
export function riskPerLap(risk: number, laps: number): number { return 1 - (1 - Math.min(1, risk)) ** (1 / Math.max(1, laps)); }

/** What a problem does on this lap. */
export function troubleOnLap(trouble: RaceTrouble | undefined, lap: number): { seconds: number; failChance: number } {
  if (!trouble?.answer || trouble.done || lap > (trouble.until ?? lap)) return { seconds: 0, failChance: 0 };
  return { seconds: termsOf(trouble.kind, trouble.answer).perLap, failChance: riskPerLap(trouble.risk ?? 0, (trouble.until ?? lap) - trouble.lap) };
}
/** A stop solves a puncture, and the crew repairs what the wall bent. Nothing else can be fixed there. */
export function afterStop(trouble: RaceTrouble | undefined): RaceTrouble | undefined { return trouble && FIXED_AT_A_STOP.includes(trouble.kind) ? { ...trouble, done: true } : trouble; }

/** The chance of each problem on one lap, from the state of the car and what it is going through. */
export function troubleChances(i: { tyreCondition: number; circuitWear: number; reliability: number; engineWear: number; gearboxWear: number; hotDay: boolean; close: boolean; stopIn: number;
  /** At a circuit with walls: how easily this driver makes a mistake, 1 for an average one. */ walls?: number; thinAir?: boolean }): Record<TroubleKind, number> {
  const weak = Math.max(0.4, 1 + (88 - i.reliability) * 0.04), close = i.close ? 1.6 : 1, thin = i.thinAir ? 1.6 : 1;
  return {
    puncture: i.stopIn < 4 ? 0 : 0.0038 * (0.6 + (100 - i.tyreCondition) / 60) * i.circuitWear,
    engine: 0.0024 * weak * close * thin * (i.hotDay ? 1.8 : 1) * (1 + i.engineWear / 100),
    brakes: 0.002 * weak * close * thin * (i.hotDay ? 1.3 : 1),
    gearbox: 0.0018 * weak * (1 + i.gearboxWear / 60),
    battery: 0.0017 * weak,
    wall: 0.0016 * (i.walls ?? 0) * (0.7 + (100 - i.tyreCondition) / 100),
  };
}
/** Which problem a car gets on this lap, if any. */
export function rollTrouble(chances: Record<TroubleKind, number>, roll: number): TroubleKind | null {
  for (const kind of TROUBLE_KINDS) if ((roll -= chances[kind]) < 0) return kind;
  return null;
}

/** What is wrong, after the driver's name. */
export const TROUBLE_TEXT: Record<TroubleKind, string> = {
  puncture: 'has a slow puncture', engine: 'has an engine that is too hot', brakes: 'has brakes that are too hot', gearbox: 'is losing gears', battery: 'has battery trouble', wall: 'has touched the wall' };
/** The same as a headline. */
export function troubleTitle(kind: TroubleKind, driver: string): string { return kind === 'engine' ? `${driver}’s engine is too hot` : kind === 'brakes' ? `${driver}’s brakes are too hot` : kind === 'wall' ? `${driver} touched the wall` : `${driver} ${TROUBLE_TEXT[kind]}`; }
/** The failure in the race log when the car gives up. A failed power unit also has to be replaced. */
export const TROUBLE_FAILURE: Record<Exclude<TroubleKind, 'puncture'>, string> = { engine: 'power unit', brakes: 'brake', gearbox: 'gearbox', battery: 'power unit', wall: 'suspension' };

/** How often a stop goes wrong. `crew` runs from 0 to 3, the level of the pit crew centre. */
export function badStopChance(crew: number): number { return 0.075 - 0.017 * Math.max(0, Math.min(3, crew)); }
const STOP_CAUSES = ['a stuck wheel', 'a wheel gun that fails', 'a jack that slips'];
export function rollBadStop(random: () => number, crew: number): { seconds: number; cause: string } | null {
  if (random() >= badStopChance(crew)) return null;
  const size = random();
  return { seconds: Math.round((3 + 7 * size * size) * 10) / 10, cause: STOP_CAUSES[Math.floor(random() * STOP_CAUSES.length)] };
}

/** What a driver asks for on the radio: an earlier stop, a later one, or to be let past his teammate. */
export type RadioWish = 'early' | 'longer' | 'swap';
export type RadioAnswer = 'agree' | 'refuse' | 'halfway';
/** What the answer does to his mood. */
export const RADIO_MOOD: Record<RadioAnswer, number> = { agree: 2, halfway: 0, refuse: -3 };
/** What a driver wants on this lap, if anything. A restless driver speaks up sooner. */
export function rollRadioWish(i: { tyreCondition: number; stopIn: number; composure: number }, roll: number): Exclude<RadioWish, 'swap'> | null {
  const restless = Math.max(0.6, Math.min(1.6, 1 + (82 - i.composure) * 0.03));
  if (i.stopIn >= 8 && i.stopIn <= 16 && i.tyreCondition < 80) return roll < 0.32 * restless ? 'early' : null;
  if (i.stopIn >= 2 && i.stopIn <= 7 && i.tyreCondition > 33) return roll < 0.55 * restless ? 'longer' : null;
  return null;
}
