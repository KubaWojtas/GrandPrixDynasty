import { CAR_POINT_SECONDS } from './lap-pace';

/**
 * The ten parts a team can develop during a season. Every team follows these rules. A part has a gain in seconds a lap
 * on an average track; the circuit decides how much of it you get at a race.
 */
export type PartKey = 'floor' | 'frontWing' | 'rearWing' | 'sidepods' | 'suspension' | 'weight' | 'brakes' | 'combustion' | 'battery' | 'gearbox';
export type PartRisk = 'safe' | 'normal' | 'bold';
export type PartCategory = 'engine' | 'aero' | 'chassis' | 'reliability';
/** Where a part helps most. */
export type PartPlace = 'corners' | 'straights' | 'everywhere';
export type CarPart = {
  key: PartKey; name: string; area: 'engine' | 'aero' | 'chassis'; seconds: number; cost: number; weeks: number; place: PartPlace;
  /** Can be made for reliability instead of lap time. */
  canBeReliable?: true;
  /** After "Ferrari brings". */
  news: string;
  about: string;
};
/** What a team decides before the work starts. */
export type PartChoice = { part: PartKey; risk: PartRisk; forReliability: boolean };
export type PartPromise = { seconds: number; reliability: number; kg: number };
/** A part on the car. `checked` means the FIA already made the team change it. */
export type FittedPart = PartPromise & { part: PartKey; checked?: true };
/** What this season's parts add to a car: rating points per area, and reliability points. */
export type CarWork = { engine: number; aero: number; chassis: number; reliability: number };
/** One step of a rival's season plan. 'rebuild' answers a major rule change. */
export type DevelopmentStep = PartChoice | 'rebuild';

export const CAR_PARTS: readonly CarPart[] = [
  { key: 'floor', name: 'Floor and diffuser', area: 'aero', seconds: 0.12, cost: 7_400_000, weeks: 8, place: 'corners', news: 'a new floor', about: 'Most of the grip in fast corners.' },
  { key: 'frontWing', name: 'Front wing', area: 'aero', seconds: 0.07, cost: 4_400_000, weeks: 6, place: 'corners', news: 'a new front wing', about: 'Helps the car turn in.' },
  { key: 'rearWing', name: 'Rear wing and active aero', area: 'aero', seconds: 0.07, cost: 4_400_000, weeks: 6, place: 'straights', news: 'a new rear wing', about: 'Less drag on the straights.' },
  { key: 'sidepods', name: 'Sidepods and cooling', area: 'aero', seconds: 0.05, cost: 3_600_000, weeks: 6, place: 'everywhere', canBeReliable: true, news: 'new sidepods', about: 'Cleaner air, or a cooler engine.' },
  { key: 'suspension', name: 'Suspension', area: 'chassis', seconds: 0.06, cost: 3_800_000, weeks: 7, place: 'everywhere', news: 'a new suspension', about: 'More grip, and 3% less tyre wear.' },
  { key: 'weight', name: 'Weight saving', area: 'chassis', seconds: 0.06, cost: 3_600_000, weeks: 5, place: 'everywhere', news: 'a lighter car', about: 'Two kilos a step, down to the minimum weight.' },
  { key: 'brakes', name: 'Brakes', area: 'chassis', seconds: 0.03, cost: 2_000_000, weeks: 5, place: 'everywhere', news: 'new brakes', about: 'Later braking.' },
  { key: 'combustion', name: 'Combustion engine', area: 'engine', seconds: 0.10, cost: 6_600_000, weeks: 9, place: 'straights', canBeReliable: true, news: 'a new combustion engine', about: 'More power, or a stronger engine.' },
  { key: 'battery', name: 'Battery and software', area: 'engine', seconds: 0.06, cost: 3_900_000, weeks: 6, place: 'straights', canBeReliable: true, news: 'a new battery', about: 'Electric power for longer.' },
  { key: 'gearbox', name: 'Gearbox', area: 'engine', seconds: 0.03, cost: 2_000_000, weeks: 7, place: 'everywhere', canBeReliable: true, news: 'a new gearbox', about: 'Faster shifts, or fewer failures.' },
];
export const partInfo = (key: PartKey): CarPart => CAR_PARTS.find(part => part.key === key)!;
export const isPart = (key: unknown): key is PartKey => CAR_PARTS.some(part => part.key === key);

/** `fail` multiplies the chance to fail the test. */
export const PART_RISKS: Record<PartRisk, { label: string; gain: number; fail: number; cost: number; about: string }> = {
  safe: { label: 'Safe', gain: 0.75, fail: 0.5, cost: 1, about: 'Small steps the team knows well.' },
  normal: { label: 'Normal', gain: 1, fail: 1, cost: 1, about: 'A good new idea with normal tests.' },
  bold: { label: 'Bold', gain: 1.4, fail: 1.6, cost: 1.25, about: 'A big idea. It often needs another try.' },
};

/** Each further part of the same kind in a season gives this share of the one before. */
const REPEAT = 0.85;
const RELIABILITY_POINTS = 3;
const KG_PER_STEP = 2;
const MOST_OVERWEIGHT = 8;
const SUSPENSION_WEAR = 0.97;
/** How strongly the character of a circuit counts, for each point away from the average. */
const TRACK_SHARE = 0.008;
const TRACK_AVERAGE = 60;
/** Lap time a rival thinks one point of reliability is worth when it plans its season. */
const RELIABILITY_WORTH = 0.012;

const round = (value: number, digits: number) => Math.round(value * 10 ** digits) / 10 ** digits;

export const noWork = (): CarWork => ({ engine: 0, aero: 0, chassis: 0, reliability: 0 });

/** The area a choice belongs to. Only some parts can be made for reliability. */
export function partCategory(choice: Pick<PartChoice, 'part' | 'forReliability'>): PartCategory {
  const part = partInfo(choice.part);
  return choice.forReliability && part.canBeReliable ? 'reliability' : part.area;
}

export const partPrice = (choice: Pick<PartChoice, 'part' | 'risk'>): number => Math.round(partInfo(choice.part).cost * PART_RISKS[choice.risk].cost);

/** What a part promises when it is ordered, with the parts of this season that are already on the car. */
export function partPromise(choice: PartChoice, fitted: readonly Pick<FittedPart, 'part'>[], kgToSave: number): PartPromise {
  const size = PART_RISKS[choice.risk].gain * REPEAT ** fitted.filter(item => item.part === choice.part).length;
  if (partCategory(choice) === 'reliability') return { seconds: 0, reliability: round(RELIABILITY_POINTS * size, 2), kg: 0 };
  const kg = choice.part === 'weight' ? Math.max(0, Math.min(KG_PER_STEP, kgToSave)) : 0;
  return { seconds: round(partInfo(choice.part).seconds * size * (choice.part === 'weight' ? kg / KG_PER_STEP : 1), 4), reliability: 0, kg };
}

/** Kilos above the minimum weight at the start of a season, from a random value in [0, 1). */
export const startingOverweight = (random: number): number => Math.min(MOST_OVERWEIGHT, Math.floor(random * (MOST_OVERWEIGHT + 1)));
export const kgLeft = (overweight: number, fitted: readonly FittedPart[]): number => Math.max(0, overweight - fitted.reduce((sum, item) => sum + item.kg, 0));

/** The share of its average gain a part gives at a circuit. */
export function trackFactor(place: PartPlace, circuit: { power: number; downforce: number }): number {
  return place === 'everywhere' ? 1 : 1 + ((place === 'corners' ? circuit.downforce : circuit.power) - TRACK_AVERAGE) * TRACK_SHARE;
}

/** Seconds a lap the fitted parts give more (minus) or less (plus) at this circuit than on an average track. */
export function partsTrackSeconds(fitted: readonly FittedPart[], circuit: { power: number; downforce: number }): number {
  return fitted.reduce((sum, item) => sum - item.seconds * (trackFactor(partInfo(item.part).place, circuit) - 1), 0);
}

export function partsTyreWear(fitted: readonly FittedPart[]): number {
  return SUSPENSION_WEAR ** fitted.filter(item => item.part === 'suspension').length;
}

export function workOf(fitted: readonly FittedPart[]): CarWork {
  const work = noWork();
  for (const item of fitted) {
    work[partInfo(item.part).area] += item.seconds / CAR_POINT_SECONDS;
    work.reliability += item.reliability;
  }
  return work;
}

/** The parts of an area, in the order a team picks them when somebody asks for "a part" there. */
const AREA_ORDER: Record<PartCategory, readonly PartKey[]> = {
  aero: ['frontWing', 'sidepods', 'rearWing', 'floor'], chassis: ['suspension', 'weight', 'brakes'],
  engine: ['battery', 'gearbox', 'combustion'], reliability: ['gearbox', 'sidepods', 'battery', 'combustion'],
};
export const choicesFor = (category: PartCategory): PartChoice[] => AREA_ORDER[category].map(part => ({ part, risk: 'normal', forReliability: category === 'reliability' }));

/**
 * Plans a rival's season: it keeps buying the best value for money, weighed by what the team believes in, until its
 * budget or the cost cap runs out. A rebuild comes first unless the team chooses to delay it.
 */
export function planParts(i: {
  budget: number;
  costCap: number;
  /** How keen the team is on each area; 1 is neutral. */
  appetite: Record<PartCategory, number>;
  /** Kilos the car can still lose. */
  overweight: number;
  risk: () => PartRisk;
  rebuildCost?: number;
  delayRebuild?: boolean;
}): { steps: DevelopmentStep[]; cost: number } {
  const available = Math.min(i.costCap, Math.max(0, i.budget));
  const rebuild = i.rebuildCost !== undefined && i.rebuildCost <= available;
  let cost = rebuild ? i.rebuildCost! : 0, kg = i.overweight;
  const steps: DevelopmentStep[] = [], bought: PartChoice[] = [];
  for (;;) {
    const risk = i.risk();
    let best: { choice: PartChoice; price: number; value: number; kg: number } | null = null;
    for (const part of CAR_PARTS) for (const forReliability of part.canBeReliable ? [false, true] : [false]) {
      const choice: PartChoice = { part: part.key, risk, forReliability }, price = partPrice(choice);
      if (cost + price > available) continue;
      const promise = partPromise(choice, bought, kg);
      const value = (promise.seconds + promise.reliability * RELIABILITY_WORTH) / price * i.appetite[partCategory(choice)];
      if (value > 0 && (!best || value > best.value)) best = { choice, price, value, kg: promise.kg };
    }
    if (!best) break;
    steps.push(best.choice); bought.push(best.choice);
    cost += best.price; kg -= best.kg;
  }
  if (rebuild) steps.splice(i.delayRebuild ? Math.ceil(steps.length / 2) : 0, 0, 'rebuild');
  return { steps, cost };
}
