/**
 * Practice: three sessions (FP1 and FP2 on Friday, FP3 on Saturday morning), a programme per car in each, and
 * what they bring on Saturday and Sunday. Each session brings a third of a programme's gain.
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

/** The three practice sessions of a weekend. */
export const PRACTICE_SESSIONS: readonly { label: string; short: string; day: string }[] = [
  { label: 'Practice 1', short: 'FP1', day: 'Friday' },
  { label: 'Practice 2', short: 'FP2', day: 'Friday' },
  { label: 'Practice 3', short: 'FP3', day: 'Saturday' },
];

/** The one session of a sprint weekend. */
export const ONLY_PRACTICE = { label: 'Practice', short: 'practice', day: 'Friday' };

/** Each session brings this share of a programme's full gain. */
export const SESSION_SHARE = 1 / 3;

/** Laps a car runs in one session for each programme. */
export const PRACTICE_LAPS: Record<PracticeProgramme, number> = { setup: 22, longRuns: 28, qualifying: 14, wet: 18 };

/** Engine wear in percent for each practice lap. A race costs roughly 0.2 a lap. */
export const PRACTICE_ENGINE_WEAR_PER_LAP = 0.04;

/** Chance a car's session is cut short by a spin or a failure. Long programmes are a little riskier. */
export function incidentChance(programme: PracticeProgramme): number {
  return programme === 'longRuns' ? 0.035 : programme === 'qualifying' ? 0.03 : 0.025;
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

/**
 * What the engineer runs when the player leaves it to them: setup work and long runs split over the cars in FP1 and
 * FP2, swapped between the sessions, and qualifying runs for both in FP3. Wet running in FP2 when rain is likely.
 */
export function engineerProgramme(rainChance: number, seat: number, session = 0, wetSession = false): PracticeProgramme {
  if (wetSession) return 'wet';
  if (session >= 2) return 'qualifying';
  if (session === 1 && rainChance >= 55) return 'wet';
  return (seat + session) % 2 === 0 ? 'setup' : 'longRuns';
}

/** Adds one session's outcome to the weekend so far. */
export function addOutcome(total: PracticeOutcome | null, session: PracticeOutcome): PracticeOutcome {
  if (!total) return { ...session };
  return {
    programme: session.programme, laps: total.laps + session.laps,
    qualifyingGain: total.qualifyingGain + session.qualifyingGain, raceGain: total.raceGain + session.raceGain,
    wetSetup: Math.min(total.wetSetup, session.wetSetup), tyreRead: total.tyreRead || session.tyreRead,
    engineWearPercent: total.engineWearPercent + session.engineWearPercent, incident: session.incident ?? total.incident,
  };
}

/** A session's share of an outcome: a third of the gain; laps and wear as run. `help` is what your simulator adds. */
export function sessionShare(outcome: PracticeOutcome, help = 1): PracticeOutcome {
  return { ...outcome, qualifyingGain: outcome.qualifyingGain * SESSION_SHARE * help, raceGain: outcome.raceGain * SESSION_SHARE * help, wetSetup: 1 - (1 - outcome.wetSetup) * SESSION_SHARE * 2 };
}

/** The programme a rival team runs. Wet running only when rain is likely. */
export function rivalProgramme(rainChance: number, random: Random, wetSession = false): PracticeProgramme {
  if (wetSession) return 'wet';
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
/** One car in one session: what it ran, with which setup, and what the driver said about each setting. */
export type SessionCar = { driver: string; programme: PracticeProgramme; laps: number; setup: number[]; feedback: string[]; report: string; incident: PracticeIncident };
export type PracticeSessionLog = { session: number; cars: SessionCar[]; times: PracticeTime[]; reads: string[]; wet?: boolean };

export type FridayPracticeState = {
  year: number;
  round: number;
  /** Sessions run so far: 0 to 3. */
  session: number;
  log: PracticeSessionLog[];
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

export const emptyFridayPractice = (year = 0, round = 0): FridayPracticeState => ({ year, round, session: 0, log: [], plan: [], ran: false, engineerChose: false, cars: [], reads: [], setups: {}, touched: [], times: [] });

const PROGRAMME_IDS: readonly PracticeProgramme[] = ['setup', 'longRuns', 'qualifying', 'wet'];
const isProgramme = (value: unknown): value is PracticeProgramme => PROGRAMME_IDS.includes(value as PracticeProgramme);
const num = (value: unknown, fallback = 0) => (typeof value === 'number' && Number.isFinite(value) ? value : fallback);

export function restoreFridayPractice(raw: unknown): FridayPracticeState {
  if (!raw || typeof raw !== 'object') return emptyFridayPractice();
  const data = raw as Record<string, unknown>;
  const state = emptyFridayPractice(num(data['year']), num(data['round']));
  state.plan = (Array.isArray(data['plan']) ? data['plan'] : []).slice(0, 4).map(item => (isProgramme(item) ? item : ''));
  state.session = Math.max(0, Math.min(3, Math.round(num(data['session']))));
  state.ran = data['ran'] === true;
  for (const item of (Array.isArray(data['log']) ? data['log'] : []).slice(0, 3)) {
    const entry = item as Record<string, any>;
    const cars: SessionCar[] = [];
    for (const raw of (Array.isArray(entry?.['cars']) ? entry['cars'] : []).slice(0, 4)) {
      if (typeof raw?.driver !== 'string' || !isProgramme(raw.programme)) continue;
      cars.push({
        driver: raw.driver.slice(0, 80), programme: raw.programme, laps: num(raw.laps),
        setup: Array.isArray(raw.setup) ? raw.setup.slice(0, 4).map((value: unknown) => Math.max(0, Math.min(100, num(value, 50)))) : [],
        feedback: Array.isArray(raw.feedback) ? raw.feedback.filter((text: unknown): text is string => typeof text === 'string').slice(0, 4).map((text: string) => text.slice(0, 160)) : [],
        report: typeof raw.report === 'string' ? raw.report.slice(0, 400) : '',
        incident: raw.incident === 'spin' || raw.incident === 'failure' ? raw.incident : null,
      });
    }
    const times: PracticeTime[] = [];
    for (const raw of (Array.isArray(entry?.['times']) ? entry['times'] : []).slice(0, 30)) {
      if (typeof raw?.name === 'string' && typeof raw.team === 'string' && Number.isFinite(raw.lap)) times.push({ name: raw.name.slice(0, 80), team: raw.team.slice(0, 80), own: raw.own === true, lap: Number(raw.lap) });
    }
    const reads = (Array.isArray(entry?.['reads']) ? entry['reads'] : []).filter((text: unknown): text is string => typeof text === 'string').slice(0, 6).map((text: string) => text.slice(0, 200));
    state.log.push({ session: Math.max(1, Math.min(3, Math.round(num(entry?.['session'], 1)))), cars, times, reads, ...(entry?.['wet'] === true ? { wet: true } : {}) });
  }
  // A save from before practice had sessions counts a finished Friday as all three.
  if (state.ran && !state.session) state.session = 3;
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
