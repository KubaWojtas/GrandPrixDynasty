/** Crashes and other events of your cars that the live race shows close up. The race log says what happened; how it looks is always the same picture. */
import { retirementOf } from './retirement';
import { surname } from './storylines';

type Car = { name: string; position: number; status: string };
type Lap = { lap: number; entries: readonly Car[] };
export type EventKind = 'contact' | 'wide' | 'crash' | 'breakdown' | 'puncture' | 'safety-car';
/** The cars in the picture with their places: after a contact the car behind and the car in front, behind the Safety Car the first four. */
export type RaceCloseUp = { lap: number; kind: EventKind; text: string; cars: { name: string; position: number }[] };

/** What failed, in one short word. */
const FAILED: Record<string, string> = { 'power unit': 'Engine', gearbox: 'Gearbox', hydraulics: 'Hydraulics', brake: 'Brakes', electrical: 'Electrics', cooling: 'Cooling' };
const QUEUE = 4;
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The event to show on the last of these laps, the worst first, or null. */
export function eventOn(laps: readonly Lap[], events: readonly string[], own: ReadonlySet<string>): RaceCloseUp | null {
  const now = laps[laps.length - 1], before = laps[laps.length - 2];
  if (!now) return null;
  const lap = now.lap, place = (name: string) => {
    const car = now.entries.find(entry => entry.name === name);
    // A car that is out is listed last, so its place is the one it had.
    return (car?.status === 'DNF' && before?.entries.find(entry => entry.name === name)?.position) || car?.position || 0;
  };
  const show = (kind: EventKind, text: string, ...names: string[]): RaceCloseUp => ({ lap, kind, text, cars: names.map(name => ({ name, position: place(name) })) });
  const names = [...own].filter(name => now.entries.some(car => car.name === name)), found: [weight: number, event: RaceCloseUp][] = [];
  for (const name of names) {
    const who = escape(name), log = (pattern: string) => events.map(event => new RegExp(pattern).exec(event)).find(Boolean);
    const out = retirementOf(name, events.filter(event => event.includes(` on lap ${lap} `))), failure = out && FAILED[out.cause.replace(/ failure$/, '').toLowerCase()];
    if (out && /^(Crash|Broken suspension)$/.test(out.cause)) found.push([5, show('crash', 'Out', name)]);
    else if (failure) found.push([4, show('breakdown', failure, name)]);
    const touch = log(`^(?:TEAMMATE )?CONTACT: (?:${who} and (.+?)|(.+?) and ${who}) touch on lap ${lap}\\b`) ?? log(`^DAMAGE: ${who} has .+? on lap ${lap} after contact with (.+?)[;.]`);
    const other = touch && now.entries.find(car => car.name === (touch[1] ?? touch[2]))?.name;
    if (other) found.push([3, show('contact', 'Contact', ...[name, other].sort((a, b) => place(b) - place(a)))]);
    if (log(`^(?:${who} suffers a puncture|PROBLEM: ${who} has a slow puncture|DAMAGE: ${who} has a puncture|BURST TYRE: ${who}'s .+?) on lap ${lap}\\b`)) found.push([2, show('puncture', 'Puncture', name)]);
    const wide = log(`^${who} has a moment and runs wide on lap ${lap}, losing ([\\d.]+)s`);
    if (wide) found.push([1, show('wide', `−${Number(wide[1]).toFixed(1)} s`, name)]);
  }
  if (events.some(event => event.startsWith(`SAFETY CAR deployed on lap ${lap} `))) {
    const queue = now.entries.filter(car => car.status !== 'DNF').sort((a, b) => a.position - b.position).slice(0, QUEUE).map(car => car.name);
    if (queue.length) found.push([0, show('safety-car', 'Safety Car', ...queue)]);
  }
  return found.sort((a, b) => b[0] - a[0] || a[1].cars[0].position - b[1].cars[0].position)[0]?.[1] ?? null;
}

const LABELS: Record<EventKind, (names: string[]) => string> = {
  contact: ([behind, ahead]) => `${behind} and ${ahead} touch`, wide: ([name]) => `${name} runs wide`, crash: ([name]) => `${name} crashes and is out`,
  breakdown: ([name]) => `${name} stops with a broken car`, puncture: ([name]) => `${name} has a puncture`, 'safety-car': ([name]) => `The Safety Car is out, and ${name} leads behind it`,
};
export const eventLabel = (event: RaceCloseUp): string => LABELS[event.kind](event.cars.map(car => surname(car.name)));

export type Pose = { x: number; y: number; turn: number; scale: number };
/** One moment of the picture: the cars, how much road has gone by (1 is a whole lap at speed), and how strong the flash and the smoke are. */
export type EventPose = { cars: Pose[]; road: number; flash: number; smoke: number };

/** With reduced motion the picture stands still at this part of the lap. */
export const STILL: Record<EventKind, number> = { contact: 0.4, wide: 0.45, crash: 1, breakdown: 1, puncture: 1, 'safety-car': 1 };
/** From when to when a sliding car leaves marks. */
export const SLIDE: Partial<Record<EventKind, [from: number, to: number]>> = { wide: [0.12, 0.45], crash: [0.1, 0.6] };

/** 0 before `from`, 1 after `to`, and smooth in between. */
const ease = (t: number, from: number, to: number) => { const part = Math.max(0, Math.min(1, (t - from) / (to - from))); return part * part * (3 - 2 * part); };
/** The road that has gone by when a car slows from full speed to `end` between two moments. */
const slowing = (t: number, from: number, to: number, end: number) => {
  const braking = Math.max(0, Math.min(1, (t - from) / (to - from)));
  return Math.min(t, from) + (to - from) * (braking - (1 - end) * braking * braking / 2) + Math.max(0, t - to) * end;
};

export function eventPose(kind: EventKind, t: number): EventPose {
  const still = { flash: 0, smoke: 0 };
  if (kind === 'contact') {
    const meet = ease(t, 0, 0.4), part = ease(t, 0.45, 0.9);
    return { cars: [{ x: 150 + 64 * meet - 40 * part, y: 24 + 10 * meet, turn: -9 * ease(t, 0.3, 0.4) * (1 - part), scale: 0.41 }, { x: 246, y: 24 - 10 * meet, turn: 5 * ease(t, 0.35, 0.42) * (1 - part), scale: 0.41 }],
      road: t, flash: ease(t, 0.36, 0.4) * (1 - ease(t, 0.48, 0.58)), smoke: 0 };
  }
  if (kind === 'wide') {
    const off = ease(t, 0.12, 0.42) - ease(t, 0.55, 0.85);
    return { ...still, cars: [{ x: 210, y: 16 + 22 * off, turn: 10 * (ease(t, 0.12, 0.27) - ease(t, 0.27, 0.42)) - 10 * (ease(t, 0.55, 0.7) - ease(t, 0.7, 0.85)), scale: 0.44 }], road: t };
  }
  if (kind === 'crash') return { ...still, cars: [{ x: 196 + 34 * ease(t, 0.1, 0.6), y: 16 + 13 * ease(t, 0.1, 0.5), turn: 128 * ease(t, 0.18, 0.6), scale: 0.4 }], road: slowing(t, 0.1, 0.6, 0) };
  if (kind === 'breakdown') return { flash: 0, smoke: ease(t, 0.1, 0.4), cars: [{ x: 200, y: 24 + 9 * ease(t, 0.2, 0.7), turn: 0, scale: 0.41 }], road: slowing(t, 0.15, 0.8, 0) };
  if (kind === 'puncture') return { ...still, cars: [{ x: 190, y: 24 + 9 * ease(t, 0.15, 0.5), turn: 3 * Math.sin(t * 40) * (1 - ease(t, 0.6, 1)), scale: 0.41 }], road: slowing(t, 0.1, 0.5, 0.35) };
  const late = 1 - ease(t, 0, 0.6);
  return { ...still, cars: Array.from({ length: QUEUE }, (_, index) => ({ x: 222 - 62 * index - 45 * (index + 1) * late, y: 24, turn: 0, scale: 0.44 })), road: t / 2 };
}
