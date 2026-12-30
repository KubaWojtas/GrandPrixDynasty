/**
 * The rain during a race: what falls on each lap, how wet that makes the track, which tyre suits it and what the
 * engineer thinks will happen next. Pure functions; both race engines and the race screens read the weather from here.
 */
import type { Random } from './race-environment';
import { compoundPace } from './lap-pace';

/** What falls from the sky: 0 dry, 1 drizzle, 2 rain, 3 heavy rain. */
export type SkyKind = 0 | 1 | 2 | 3;
export const SKY_NAMES = ['Dry', 'Drizzle', 'Rain', 'Heavy rain'] as const;
/** Track wetness (0 to 1) each kind of rain leads to when it keeps falling. */
const WETNESS = [0, 0.35, 0.7, 1];
/** Below this wetness slicks are the quicker tyre. */
export const SLICKS_WORK = 0.18;
/** Nobody trusts the weather further ahead than this many laps when choosing a tyre. */
const HORIZON_LAPS = 18;

export type RainTyre = 'Intermediate' | 'Wet';
export type TyreCall = RainTyre | 'slicks';
/** The engineer's expectation, given on `lap`: from about lap `at` the sky turns to `sky`. He is `sure` for 0 to 1. */
export type WeatherCall = { lap: number; at: number; sky: SkyKind; sure: number };

export const skyOn = (sky: string, lap: number): SkyKind => (Number(sky[Math.max(1, Math.min(sky.length, lap)) - 1] ?? 0) as SkyKind);

/** Where the sky can go after a spell, with the chance of each step. */
const NEXT: Record<SkyKind, [SkyKind, number][]> = {
  0: [[1, 0.12], [2, 0.12], [0, 0.76]],
  1: [[0, 0.5], [2, 0.3], [1, 0.2]],
  2: [[1, 0.35], [0, 0.35], [2, 0.3]],
  3: [[2, 0.55], [1, 0.3], [0, 0.15]],
};

/** The sky on every lap, one digit per lap. The first rain comes as rolled for the race; from there it builds, eases off or stops. */
export function raceSky(random: Random, laps: number, start: { startsWet: boolean; rainLap: number; heavyRain: boolean }): string {
  const first = start.startsWet ? 1 : start.rainLap;
  if (first < 1) return '0'.repeat(laps);
  const sky: SkyKind[] = Array(first - 1).fill(0);
  const add = (kind: SkyKind, length: number) => { for (let i = 0; i < length && sky.length < laps; i++) sky.push(kind); };
  const spell = () => Math.max(4, Math.round(laps * (0.12 + random() * 0.24)));
  let kind: SkyKind = random() < 0.4 ? 1 : 2;
  if (start.heavyRain) {
    // Half of the heavy rain builds up from normal rain.
    if (random() < 0.5) add(2, 2 + Math.floor(random() * 4));
    kind = 3;
  }
  while (sky.length < laps) {
    add(kind, spell());
    let roll = random();
    kind = (NEXT[kind].find(([, chance]) => (roll -= chance) < 0) ?? NEXT[kind][0])[0];
  }
  return sky.join('');
}

/** One more lap under this sky: rain soaks the track in a few laps, a drying line needs longer. */
function nextWetness(wet: number, kind: SkyKind): number {
  const target = WETNESS[kind];
  return target > wet ? wet + (target - wet) * 0.5 : Math.max(target, wet - 0.09);
}

/** How wet the track is on each lap, from 0 (dry) to 1 (standing water). */
export function trackWetness(sky: string): number[] {
  let wet = WETNESS[skyOn(sky, 1)];
  return [...sky].map((digit, index) => (wet = index ? nextWetness(wet, Number(digit) as SkyKind) : wet));
}
export const wetnessOn = (sky: string, lap: number): number => (lap < 1 ? trackWetness(sky.slice(0, 1)) : trackWetness(sky.slice(0, lap))).pop() ?? 0;

/** Seconds a lap a tyre loses because it does not suit the track. */
export function tyreLoss(tyre: string, wet: number): number {
  if (tyre === 'Intermediate') return Math.max(0, 0.45 - wet) * 3 + Math.max(0, wet - 0.7) * 6;
  if (tyre === 'Wet') return Math.max(0, 0.85 - wet) * 3;
  return wet * (5 + 3 * wet);
}
/** The same loss for one driver: a good hand in the wet limits it, and so does a car set up for the rain (`setup` below 1). */
export function wetGripLoss(tyre: string, wet: number, wetWeatherSkill: number, setup = 1): number {
  const loss = tyreLoss(tyre, wet);
  return wet > SLICKS_WORK ? loss * Math.max(0.78, Math.min(1.18, 1 - (wetWeatherSkill - 70) * 0.004)) * setup : loss;
}
/** How much likelier spins and crashes are: more water means more mistakes, most of all on slicks. */
export const wetMistakes = (tyre: string, wet: number): number => 1 + 3 * wet * wet + (tyre === 'Intermediate' || tyre === 'Wet' ? 0 : 2 * wet);
/** The same loss with the tyre's own pace in it, so tyres can be compared. */
export const tyreLapCost = (tyre: string, wet: number): number => compoundPace(tyre) + tyreLoss(tyre, wet);

/** Seconds a lap a kind of tyre is slower than the best kind for this track. The three dry compounds count as one kind. */
export function tyreDeficit(tyre: string, wet: number): number {
  const kind = tyre === 'Intermediate' || tyre === 'Wet' ? tyre : 'Medium';
  return tyreLapCost(kind, wet) - Math.min(...['Medium', 'Intermediate', 'Wet'].map(other => tyreLapCost(other, wet)));
}

/** Wetness of the coming laps if the sky stays as it is now: nobody knows better than that. */
function expectedWetness(sky: string, lap: number, laps: number): number[] {
  const kind = skyOn(sky, lap);
  const wetness = [wetnessOn(sky, lap)];
  while (wetness.length < Math.min(HORIZON_LAPS, laps - lap + 1)) wetness.push(nextWetness(wetness[wetness.length - 1], kind));
  return wetness;
}
/** Races saved before the sky was stored only have it in the race log: rain that starts once and stays. */
export function skyFromLog(log: string, laps: number, heavy: boolean): string {
  const from = /Wet conditions at lights out/i.test(log) ? 1 : Number(log.match(/Rain (?:arrives|starts) on lap (\d+)/i)?.[1] ?? 0);
  return Array.from({ length: laps }, (_, index) => (from && index + 1 >= from ? (heavy ? 3 : 2) : 0)).join('');
}
const costOver = (tyre: string, wetness: number[]): number => wetness.reduce((sum, wet) => sum + tyreLapCost(tyre, wet), 0);
const compound = (call: TyreCall): string => (call === 'slicks' ? 'Medium' : call);

/** The kind of tyre to fit at a stop on this lap. */
export function tyreForStop(sky: string, lap: number, laps: number): TyreCall {
  const wetness = expectedWetness(sky, lap, laps);
  return (['slicks', 'Intermediate', 'Wet'] as TyreCall[]).reduce((best, call) => (costOver(compound(call), wetness) < costOver(compound(best), wetness) ? call : best));
}

/**
 * Is a stop for other tyres worth it now? The new tyre has to be clearly quicker already, and win back the stop
 * within the laps that can be judged. `nerve` is how much a team asks of a gamble: 1 is even, higher waits longer.
 */
export function tyreChange(i: { sky: string; lap: number; laps: number; tyre: string; pitLoss: number; nerve?: number }): TyreCall | null {
  const call = tyreForStop(i.sky, i.lap, i.laps);
  const next = compound(call), rain = i.tyre === 'Intermediate' || i.tyre === 'Wet';
  if (call === 'slicks' ? !rain : call === i.tyre) return null;
  const wetness = expectedWetness(i.sky, i.lap, i.laps);
  if (tyreLapCost(i.tyre, wetness[0]) - tyreLapCost(next, wetness[0]) < 0.3) return null;
  return costOver(i.tyre, wetness) - costOver(next, wetness) > i.pitLoss * (i.nerve ?? 1) ? call : null;
}
/** Seconds the other tyre wins back over the laps that can be judged. */
export function tyreChangeGain(i: { sky: string; lap: number; laps: number; tyre: string }, call: TyreCall): number {
  const wetness = expectedWetness(i.sky, i.lap, i.laps);
  return costOver(i.tyre, wetness) - costOver(compound(call), wetness);
}
/** The same choice by a team that needs `reaction` laps to be sure of what it sees. */
export function tyreChangeAfter(reaction: number, i: Parameters<typeof tyreChange>[0]): TyreCall | null {
  const now = tyreChange(i);
  return now && tyreChange({ ...i, lap: Math.max(1, i.lap - reaction) }) === now ? now : null;
}

/** Laps until slicks work if the sky stays as it is; null when the track will not dry. */
export function lapsUntilSlicks(sky: string, lap: number): number | null {
  if (WETNESS[skyOn(sky, lap)] > SLICKS_WORK) return null;
  let wet = wetnessOn(sky, lap), laps = 0;
  while (wet > SLICKS_WORK) { wet = nextWetness(wet, 0); laps++; }
  return laps;
}

/** Tyre life (in percent) a rain tyre has lost on a dry track in its current stint of `tyreAge` laps. */
export function dryTrackWear(tyre: string, wetness: readonly number[], lap: number, tyreAge: number): number {
  if (tyre !== 'Intermediate' && tyre !== 'Wet') return 0;
  return wetness.slice(Math.max(0, lap - tyreAge), lap).reduce((sum, wet) => sum + Math.max(0, 1 - wet / 0.25) * 2, 0);
}

/** What the engineer calls before each change. He misses some, is often a lap or two off, and sometimes the rain never comes. `skill` runs from -1 to 1; 0 is average. */
export function weatherCalls(random: Random, sky: string, rainChance: number, skill = 0): WeatherCall[] {
  const calls: WeatherCall[] = [];
  const call = (change: number, kind: SkyKind) => {
    const lap = Math.max(1, change - 3 - Math.floor(random() * 4));
    const miss = random() < 0.45 + skill * 0.35 ? 0 : (random() < 0.5 ? -1 : 1) * (random() < 0.7 ? 1 : 2);
    calls.push({ lap, at: Math.max(lap + 1, change + miss), sky: kind, sure: Math.round((0.55 + random() * 0.35) * 100) / 100 });
  };
  for (let lap = 2; lap <= sky.length; lap++) {
    const kind = skyOn(sky, lap);
    if (kind !== skyOn(sky, lap - 1) && random() < 0.9 + skill * 0.1) call(lap, kind);
  }
  if (random() < rainChance / 100 * 0.35 * (1 - skill * 0.6)) {
    const change = Math.round(sky.length * (0.2 + random() * 0.6));
    if (change > 1 && /^0*$/.test(sky.slice(Math.max(0, change - 8), change + 6))) call(change, random() < 0.6 ? 1 : 2);
  }
  return calls.sort((a, b) => a.lap - b.lap);
}

/** The call that still counts on this lap: given already, not yet come true, and not long overdue. */
export function currentCall(calls: readonly WeatherCall[], sky: string, lap: number): WeatherCall | null {
  const now = skyOn(sky, lap);
  return calls.filter(call => call.lap <= lap && lap <= call.at + 2 && call.sky !== now
    // Once it has come true it is over, also when the sky has moved on since.
    && ![...sky.slice(call.lap, lap)].some(kind => Number(kind) === call.sky)).pop() ?? null;
}
export const surenessText = (sure: number): string => (sure >= 0.78 ? 'very sure' : sure >= 0.65 ? 'fairly sure' : 'not sure');

/** A line for the race log on every lap the weather changes. */
export function weatherEvents(sky: string): { lap: number; text: string }[] {
  const events: { lap: number; text: string }[] = [];
  for (let lap = 2; lap <= sky.length; lap++) {
    const kind = skyOn(sky, lap), before = skyOn(sky, lap - 1);
    if (kind === before) continue;
    events.push({ lap, text: kind === 0 ? `The rain stops on lap ${lap}; the track starts to dry.`
      : kind < before ? `The rain eases on lap ${lap}; ${kind === 1 ? 'only drizzle is left' : 'the standing water starts to clear'}.`
      : kind === 1 ? `Drizzle starts on lap ${lap}; slicks still work, but they are slower.`
      : kind === 2 ? `Rain starts on lap ${lap}; pit crews prepare intermediate tyres.`
      : `Heavy rain starts on lap ${lap}; pit crews prepare full wet tyres.` });
  }
  return events;
}

/** The weather of the whole race in a few words, for results and history. */
export function weatherSummary(sky: string): string {
  const lap = sky.search(/[123]/) + 1;
  if (!lap) return 'Dry';
  const kind = skyOn(sky, lap), later = kind < 3 && sky.includes('3') ? ', heavy rain later' : '';
  if (lap === 1) return `Wet start${kind === 2 ? '' : ` · ${SKY_NAMES[kind].toLowerCase()}`}${later}`;
  return `Changeable · ${SKY_NAMES[kind].toLowerCase()} on lap ${lap}${later}`;
}

/** The likeliest kind of rain for a chance of rain, or dry. */
export const likelySky = (chance: number): SkyKind => (chance >= 65 ? 3 : chance >= 40 ? 2 : chance >= 20 ? 1 : 0);

export type ForecastPart = { from: number; to: number; chance: number; sky: SkyKind };
/** The forecast before the race: the chance of rain in each quarter. It only knows the chance of rain, not what will happen. */
export function raceForecast(random: Random, laps: number, rainChance: number): ForecastPart[] {
  return [0.4, 0.7, 0.9, 0.8].map((share, index) => {
    const chance = Math.round(rainChance * Math.min(1, share * (0.85 + random() * 0.3)));
    return { from: Math.round(laps * index / 4) + 1, to: Math.round(laps * (index + 1) / 4), chance, sky: likelySky(chance) };
  });
}
