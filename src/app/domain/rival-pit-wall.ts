/**
 * The game between two pit walls: a rival crew steps into the pit lane, for a real stop or as a bluff. The race log is the
 * only memory, so nothing extra is saved. Pure functions.
 */
type Car = { name: string; team: string; fantasy: boolean; position: number; status: string; tyreAge: number; tyreConditionPercent?: number; elapsedSeconds?: number; damage?: readonly unknown[] };
export type RivalCall = { own: string; rival: string; team: string; bluff: boolean };

/** Seconds and places: closer than this, a stop of the one matters to the other. */
const NEAR = 4, PLACES = 3;
/** A real call comes this many laps before the stop; a bluff only when the stop is further away than the second value. */
const REAL_LAPS = 3, BLUFF_FROM = 5;
/** Nobody stops, or believes a crew that steps out, for tyres younger than this. */
const WORTH_A_STOP = 8;
/** Your own stop has to be this close, or your answer would not matter. */
const OWN_TO = 20;
const FIRST_LAP = 6, LAST_LAPS = 8;
/** How often a crew bluffs, on each lap for each car near you. Measured over 1071 races: a question in four of ten races, and six of ten are real. */
const BLUFFS = 0.015;
export const CALLS_A_RACE = 2;
/** Seconds your driver loses when he plays along with a fake stop. */
export const FAKE_SECONDS = 0.5;
/** Under this tyre condition your engineer thinks that a stop is real. He sees seven of ten real stops, and takes one of ten bluffs for real. */
const WORN = 78;

/** How much a pit wall likes to bluff, from 0.5 to 1.5. `roll` belongs to the team, so it stays the same all career. */
export const bluffNerve = (roll: number): number => 0.5 + roll;

/** The crew that steps out after this lap, or null. `stopIn` gives the laps to the next planned stop of a car, Infinity without one. */
export function rivalCall(i: { lap: number; laps: number; cars: readonly Car[]; stopIn: (car: Car) => number; nerve: (team: string) => number; roll: (car: Car) => number }): RivalCall | null {
  if (i.lap < FIRST_LAP || i.laps - i.lap < LAST_LAPS) return null;
  const running = i.cars.filter(car => car.status !== 'DNF' && car.elapsedSeconds != null);
  for (const own of running) {
    if (!own.fantasy || own.damage?.length || own.tyreAge < WORTH_A_STOP || i.stopIn(own) > OWN_TO) continue;
    const gap = (car: Car) => Math.abs(own.elapsedSeconds! - car.elapsedSeconds!);
    const near = running.filter(car => !car.fantasy && car.tyreAge >= WORTH_A_STOP && gap(car) <= NEAR && Math.abs(car.position - own.position) <= PLACES).sort((a, b) => gap(a) - gap(b));
    for (const rival of near) {
      const stop = i.stopIn(rival), bluff = stop > REAL_LAPS;
      if (bluff && (stop < BLUFF_FROM || i.roll(rival) >= BLUFFS * i.nerve(rival.team))) continue;
      return { own: own.name, rival: rival.name, team: rival.team, bluff };
    }
  }
  return null;
}

/** What your engineer makes of it. He only sees the tyres, not their plan. */
export const looksReal = (tyreCondition: number): boolean => tyreCondition <= WORN;
/** He covers a stop that looks real when your own stop is close anyway. */
export const engineerCovers = (tyreCondition: number, stopIn: number): boolean => looksReal(tyreCondition) && stopIn <= 3;

export type RivalAnswer = 'cover' | 'stay' | 'fake';
/** Does the rival bring his car in at once because of what you did? A pit wall that comes in anyway keeps its plan. */
export function rivalReacts(answer: RivalAnswer, call: { stopIn: number; ahead: boolean }, roll: number): boolean {
  if (call.stopIn <= REAL_LAPS || call.stopIn > 12) return false;
  return answer === 'fake' ? roll < 0.4 : answer === 'cover' && call.ahead && roll < 0.4;
}

export const crewOut = (call: { team: string; rival: string }, lap: number): string => `RIVAL PIT WALL: ${call.team} prepare a stop for ${call.rival} on lap ${lap}.`;
export function answerEvent(answer: RivalAnswer, reacts: boolean, call: { team: string; rival: string }, lap: number): string {
  if (answer === 'fake') return reacts ? `FAKE STOP: ${call.team} fall for it on lap ${lap} and call ${call.rival} in.` : `FAKE STOP: ${call.team} do not react on lap ${lap}.`;
  return reacts ? `COVERED: ${call.team} answer your stop on lap ${lap} and call ${call.rival} in.` : '';
}

/** A few laps after a crew stepped out: the line that says it was a bluff, or ''. */
export function bluffEvent(events: readonly string[], lap: number, stayedOut: (rival: string, from: number) => boolean): string {
  for (const event of events) {
    const found = /^RIVAL PIT WALL: (.+) prepare a stop for (.+) on lap (\d+)\.$/.exec(event);
    if (found && Number(found[3]) + REAL_LAPS === lap && stayedOut(found[2], Number(found[3]))) return `BLUFF: ${found[1]} keep ${found[2]} out on lap ${lap}.`;
  }
  return '';
}
/** How often this team bluffed in these race logs. */
export const bluffsOf = (team: string, logs: readonly (readonly string[])[]): number => logs.reduce((sum, log) => sum + new Set(log.filter(event => event.startsWith(`BLUFF: ${team} keep `))).size, 0);
export const crewsOut = (events: readonly string[]): number => new Set(events.filter(event => event.startsWith('RIVAL PIT WALL: '))).size;
