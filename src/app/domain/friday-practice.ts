/**
 * Friday practice: one programme per car for the whole day, and what it brings on Saturday and Sunday.
 * Gains are in seconds a lap (positive is quicker). The engineer tells the player in words, never in numbers.
 */
import { AVERAGE_SKILL } from './lap-pace';
import type { Random } from './race-environment';

export type PracticeProgramme = 'setup' | 'longRuns' | 'qualifying' | 'wet';

export const PRACTICE_PROGRAMMES: readonly { id: PracticeProgramme; label: string; short: string; note: string }[] = [
  { id: 'setup', label: 'Setup work', short: 'Saturday and Sunday', note: 'A little quicker on Saturday and Sunday. Works best with a driver who gives good feedback.' },
  { id: 'longRuns', label: 'Long runs', short: 'Learns the tyres', note: 'Learn how the tyres really wear here, so the pit windows on the race plan are right.' },
  { id: 'qualifying', label: 'Qualifying runs', short: 'Saturday only', note: 'Low fuel and new tyres: quicker on Saturday only.' },
  { id: 'wet', label: 'Wet running', short: 'Ready for rain', note: 'Rain is forecast. A better car in the wet, on Saturday and Sunday.' },
];

/** Rain chance (in %) from which wet running is offered. */
export const WET_RUNNING_RAIN_CHANCE = 35;

/** Laps a car runs on Friday for each programme. */
export const PRACTICE_LAPS: Record<PracticeProgramme, number> = { setup: 26, longRuns: 34, qualifying: 18, wet: 22 };

/** Engine wear in percent for each practice lap. A race costs roughly 0.2 a lap. */
export const PRACTICE_ENGINE_WEAR_PER_LAP = 0.1;

/** Chance a car's Friday is cut short by a spin or a failure. Long programmes are a little riskier. */
export function incidentChance(programme: PracticeProgramme): number {
  return programme === 'longRuns' ? 0.07 : programme === 'qualifying' ? 0.06 : 0.05;
}

export type PracticeIncident = 'spin' | 'failure' | null;

export type PracticeOutcome = {
  programme: PracticeProgramme;
  laps: number;
  qualifyingGain: number;
  raceGain: number;
  /** Multiplies the time lost on a wet track: below 1 is a better wet car. */
  wetSetup: number;
  /** The team knows how the tyres wear here. */
  tyreRead: boolean;
  engineWearPercent: number;
  incident: PracticeIncident;
};

/** What a day of running brings, before any incident. `feedback` is the driver's feedback skill. */
export function programmeGains(programme: PracticeProgramme, feedback: number): { qualifyingGain: number; raceGain: number; wetSetup: number; tyreRead: boolean } {
  const touch = Math.max(-0.03, Math.min(0.05, (feedback - AVERAGE_SKILL) * 0.003));
  if (programme === 'setup') return { qualifyingGain: 0.06 + touch, raceGain: 0.06 + touch, wetSetup: 1, tyreRead: false };
  if (programme === 'qualifying') return { qualifyingGain: 0.11 + touch / 2, raceGain: 0, wetSetup: 1, tyreRead: false };
  if (programme === 'longRuns') return { qualifyingGain: 0, raceGain: 0.02, wetSetup: 1, tyreRead: true };
  return { qualifyingGain: 0.02, raceGain: 0.02, wetSetup: 0.9, tyreRead: false };
}

/** Run one car's Friday. A spin or a failure cuts the session short: half the gain, and a failure adds wear. */
export function runProgramme(programme: PracticeProgramme, feedback: number, random: Random): PracticeOutcome {
  const gains = programmeGains(programme, feedback);
  const roll = random();
  const chance = incidentChance(programme);
  const incident: PracticeIncident = roll < chance ? (roll < chance / 3 ? 'failure' : 'spin') : null;
  const share = incident ? 0.5 : 1;
  const laps = Math.round(PRACTICE_LAPS[programme] * share);
  return {
    programme, laps,
    qualifyingGain: gains.qualifyingGain * share,
    raceGain: gains.raceGain * share,
    wetSetup: 1 - (1 - gains.wetSetup) * share,
    // Half a day of long runs is still enough to see how the tyres behave.
    tyreRead: gains.tyreRead,
    engineWearPercent: laps * PRACTICE_ENGINE_WEAR_PER_LAP + (incident === 'failure' ? 3 : 0),
    incident,
  };
}

/** What the engineer runs when the player leaves it to them: one car learns the tyres, the other works on setup. */
export function engineerProgramme(rainChance: number, tyreWear: number, seat: number): PracticeProgramme {
  if (rainChance >= 55) return 'wet';
  if (tyreWear >= 1.08) return seat === 0 ? 'longRuns' : 'setup';
  return seat === 0 ? 'setup' : 'longRuns';
}

/** The programme a rival team runs. Wet running only when rain is likely. */
export function rivalProgramme(rainChance: number, random: Random): PracticeProgramme {
  if (rainChance >= 55 && random() < 0.6) return 'wet';
  const roll = random();
  return roll < 0.45 ? 'setup' : roll < 0.75 ? 'longRuns' : 'qualifying';
}

/** How the car feels after the programme, in the engineer's words. */
export function engineerReport(outcome: PracticeOutcome): string {
  const cut = outcome.incident === 'failure' ? ' A failure stopped him early, so we only did half the plan.'
    : outcome.incident === 'spin' ? ' He spun and we lost half the session.' : '';
  const feel = outcome.programme === 'setup' ? (outcome.raceGain >= 0.07 ? 'The car feels good in the fast corners now; he is happy with the balance.' : 'We found a better balance, though not everything we wanted.')
    : outcome.programme === 'qualifying' ? (outcome.qualifyingGain >= 0.09 ? 'On low fuel the car comes alive. He is confident for qualifying.' : 'Some useful laps on new tyres for Saturday.')
    : outcome.programme === 'longRuns' ? 'We now know how the tyres wear here, and the race plan is set from real laps.'
    : outcome.wetSetup <= 0.92 ? 'The car is much better on a wet track now.' : 'The car is a bit better on a wet track now.';
  return `${feel}${cut}`;
}

/**
 * What the pit wall makes of a rival's Friday. The read can be wrong: a team on qualifying runs looks
 * quicker than it will be on Sunday, and a team on long runs can look slow.
 */
export function rivalRead(team: string, programme: PracticeProgramme, random: Random): string {
  const seesThrough = random() < 0.6;
  if (programme === 'qualifying') return seesThrough ? `${team} looked very quick, but they were on low fuel.` : `${team} looked very quick. They could be the team to beat this weekend.`;
  if (programme === 'longRuns') return seesThrough ? `${team} ran long stints on heavy fuel. Their race pace looked strong.` : `${team} looked slow all day. They seem to be struggling.`;
  if (programme === 'wet') return `${team} spent the day getting the car ready for rain.`;
  return seesThrough ? `${team} worked through setup changes all day.` : `${team} were quiet: nothing special.`;
}

/** One car's Friday, as the engineer reports it. */
export type PracticeCar = { driver: string; outcome: PracticeOutcome; report: string };

/** One car's best Friday lap. Programmes show in it: heavy fuel on long runs, light on qualifying runs. */
export type PracticeTime = { name: string; team: string; own: boolean; lap: number };

/** The current weekend's Friday: the plan per seat, then what happened once it has run. */
export type FridayPracticeState = {
  year: number;
  round: number;
  plan: (PracticeProgramme | '')[];
  ran: boolean;
  engineerChose: boolean;
  cars: PracticeCar[];
  reads: string[];
  /** Setup per driver: front wing, ride height, suspension and brake bias, each 0 to 100. */
  setups: Record<string, number[]>;
  /** Drivers whose setup the player set by hand: the engineer leaves those alone. */
  touched: string[];
  times: PracticeTime[];
};

export const emptyFridayPractice = (year = 0, round = 0): FridayPracticeState => ({ year, round, plan: [], ran: false, engineerChose: false, cars: [], reads: [], setups: {}, touched: [], times: [] });

const PROGRAMME_IDS: readonly PracticeProgramme[] = ['setup', 'longRuns', 'qualifying', 'wet'];
const isProgramme = (value: unknown): value is PracticeProgramme => PROGRAMME_IDS.includes(value as PracticeProgramme);
const num = (value: unknown, fallback = 0) => (typeof value === 'number' && Number.isFinite(value) ? value : fallback);

export function restoreFridayPractice(raw: unknown): FridayPracticeState {
  if (!raw || typeof raw !== 'object') return emptyFridayPractice();
  const data = raw as Record<string, unknown>;
  const state = emptyFridayPractice(num(data['year']), num(data['round']));
  state.plan = (Array.isArray(data['plan']) ? data['plan'] : []).slice(0, 4).map(item => (isProgramme(item) ? item : ''));
  state.ran = data['ran'] === true;
  state.engineerChose = data['engineerChose'] === true;
  for (const item of (Array.isArray(data['cars']) ? data['cars'] : []).slice(0, 4)) {
    const car = item as Record<string, any>;
    const outcome = car?.['outcome'];
    if (typeof car?.['driver'] !== 'string' || !outcome || !isProgramme(outcome.programme)) continue;
    state.cars.push({
      driver: car['driver'].slice(0, 80), report: typeof car['report'] === 'string' ? car['report'].slice(0, 400) : '',
      outcome: {
        programme: outcome.programme, laps: num(outcome.laps), qualifyingGain: Math.max(0, Math.min(0.2, num(outcome.qualifyingGain))),
        raceGain: Math.max(0, Math.min(0.2, num(outcome.raceGain))), wetSetup: Math.max(0.8, Math.min(1, num(outcome.wetSetup, 1))),
        tyreRead: outcome.tyreRead === true, engineWearPercent: num(outcome.engineWearPercent),
        incident: outcome.incident === 'spin' || outcome.incident === 'failure' ? outcome.incident : null,
      },
    });
  }
  const setups = data['setups'] && typeof data['setups'] === 'object' && !Array.isArray(data['setups']) ? data['setups'] as Record<string, unknown> : {};
  for (const [driver, values] of Object.entries(setups).slice(0, 4)) {
    if (Array.isArray(values) && values.length === 4 && values.every(value => typeof value === 'number' && Number.isFinite(value))) {
      state.setups[driver.slice(0, 80)] = values.map(value => Math.max(0, Math.min(100, Math.round(value))));
    }
  }
  state.touched = (Array.isArray(data['touched']) ? data['touched'] : []).filter((item): item is string => typeof item === 'string').slice(0, 4);
  for (const item of (Array.isArray(data['times']) ? data['times'] : []).slice(0, 30)) {
    const row = item as Record<string, unknown>;
    if (typeof row?.['name'] !== 'string' || typeof row['team'] !== 'string' || !Number.isFinite(row['lap'])) continue;
    state.times.push({ name: row['name'].slice(0, 80), team: row['team'].slice(0, 80), own: row['own'] === true, lap: Number(row['lap']) });
  }
  state.reads = (Array.isArray(data['reads']) ? data['reads'] : []).filter((item): item is string => typeof item === 'string').slice(0, 6).map(item => item.slice(0, 200));
  return state;
}
