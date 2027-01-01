/** The key moments of a finished race, with only the laps around them, so the track map can replay each one. */
import { closeFight, passOn, type CloseFight } from './battle-camera';
import { eventOn, type RaceCloseUp } from './event-camera';
import { retirementOf } from './retirement';
import { surname } from './storylines';

type Car = { name: string; team: string; position: number; startingGridPosition?: number; tyre: string; pitStops: number; status: string; fantasy: boolean; elapsedSeconds?: number; lapSeconds?: number };
type Lap = { lap: number; entries: readonly Car[] };
export type ReplayLap = Lap;
type Finisher = { name: string; position: number; status?: string };

/** `change` is his place before and after, or what a stop won or lost; `won` counts the places, below zero when lost. */
export type HighlightMoment = { label: string; from: number; to: number; text: string; change?: string; won: number; fights?: HighlightFight[]; events?: HighlightEvent[] };
/** An event on a lap of this moment, with car numbers and places. */
export type HighlightEvent = Omit<RaceCloseUp, 'cars'> & { cars: [car: number, position: number][] };
/** A lap of a close fight in this moment: two car numbers, the gap before and after, and the place they fight for. See CloseFight. */
export type HighlightFight = [lap: number, chaser: number, target: number, from: number, to: number, position: number];
/** `cars` holds a car number (its place in the car list) and its gap to the leader, in race order. Lap 0 is the grid. */
export type HighlightLap = { lap: number; seconds: number; cars: [car: number, gap: number][]; flag?: 'sc' | 'red' };
export type HighlightDriver = { name: string; grid: number; finish: number; out?: string; best?: string; worst?: string };
export type RaceHighlights = { circuit: string; totalLaps: number; cars: { name: string; team: string; own: boolean }[]; laps: HighlightLap[]; moments: HighlightMoment[]; drivers: HighlightDriver[] };

export const MOST_MOMENTS = 8;
/** Rivals who stop within this many laps of you made the same stop. */
const STOP_WINDOW = 10;
/** A slide or a charge longer than this is told in two parts. */
const LONGEST_RUN = 6;
/** Seconds between two places on the grid, only to draw the cars behind each other. */
const GRID_GAP = 0.2;

type Candidate = HighlightMoment & { weight: number; driver?: string; source?: string };
type Incident = { lap: number; driver: string; text: string; weight: number };

const isOut = (car: { status?: string } | undefined) => !car || /dnf|retired/i.test(car.status ?? '');
const places = (count: number) => `${count} place${count === 1 ? '' : 's'}`;
const list = (names: string[]) => names.length > 2 ? `${names.length} cars` : names.map(surname).join(' and ');
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function raceHighlights(race: { circuit: string; snapshots: readonly Lap[]; events: readonly string[]; results: readonly Finisher[] }): RaceHighlights | null {
  const { snapshots, events } = race, total = snapshots.length;
  const first = snapshots[0]?.entries ?? [], own = first.filter(car => car.fantasy).map(car => car.name);
  if (total < 3 || !own.length) return null;
  const byLap = snapshots.map(({ entries }) => new Map(entries.map(car => [car.name, car])));
  const at = (name: string, lap: number) => byLap[lap - 1]?.get(name);
  const runs = (name: string, lap: number) => !isOut(at(name, lap));
  const grid = (name: string) => gridOf(at(name, 1));
  const stoppedOn = (name: string, lap: number) => lap > 1 && (at(name, lap)?.pitStops ?? 0) > (at(name, lap - 1)?.pitStops ?? 0);
  const isAhead = (name: string, other: string, lap: number) => at(name, lap)!.position < at(other, lap)!.position;
  const rivals = (name: string) => first.map(car => car.name).filter(other => other !== name);
  const change = (name: string, from: number, to: number) => { const a = at(name, from)?.position, b = at(name, to)?.position; return !a || !b ? undefined : a === b ? `P${b}` : `P${a} to P${b}`; };

  const incidents = own.flatMap(name => incidentsOf(name, events));
  const found: Candidate[] = [], used = new Set<Incident>();

  for (const name of own) {
    const me = surname(name), passes: { from: number; to: number; won: string[]; lost: string[] }[] = [];
    for (let lap = 2; lap <= total && runs(name, lap); lap++) {
      if (stoppedOn(name, lap)) continue;
      const racing = rivals(name).filter(other => runs(other, lap) && !stoppedOn(other, lap));
      const won = racing.filter(other => isAhead(other, name, lap - 1) && isAhead(name, other, lap));
      // A teammate who gets past tells it from his own side.
      const lost = racing.filter(other => !own.includes(other) && isAhead(name, other, lap - 1) && isAhead(other, name, lap));
      const net = won.length - lost.length, last = passes[passes.length - 1];
      if (!net) continue;
      if (last && lap - last.to === 1 && lap - last.from < LONGEST_RUN && Math.sign(last.won.length - last.lost.length) === Math.sign(net)) { last.to = lap; last.won.push(...won); last.lost.push(...lost); }
      else passes.push({ from: lap, to: lap, won: [...won], lost: [...lost] });
    }
    for (const pass of passes) {
      const net = pass.won.length - pass.lost.length, during = incidents.filter(item => item.driver === name && item.lap >= pass.from && item.lap <= pass.to);
      // A small mistake does not explain a place won, but a touch on that lap belongs to it.
      const cause = net < 0 ? during[0] : during.find(item => item.weight);
      if (cause) used.add(cause);
      // Rivals who stopped meanwhile fell behind him again, so his place says better what it cost.
      const moved = at(name, pass.from - 1)!.position - at(name, pass.to)!.position;
      const lost = [...new Set(pass.lost)], story = net > 0 ? `${me} passes ${list([...new Set(pass.won)])}.` : `${list(lost)} ${lost.length === 1 ? 'gets' : 'get'} past ${cause && !cause.text.includes(' touch.') ? 'him' : me}.`;
      found.push({ label: pass.from === pass.to ? `Lap ${pass.from}` : `Laps ${pass.from} to ${pass.to}`, from: pass.from, to: pass.to, text: cause ? `${cause.text} ${story}` : story,
        change: change(name, pass.from - 1, pass.to), won: Math.sign(moved) === Math.sign(net) ? moved : net, driver: name, source: pass.from === pass.to ? `lap ${pass.from}` : `laps ${pass.from} to ${pass.to}`, weight: 20 + 10 * Math.abs(net) + (cause?.weight ?? 0) });
    }
    for (let lap = 2; lap <= total && runs(name, lap); lap++) {
      // New tyres while the race is stopped are no pit stop.
      if (!stoppedOn(name, lap) || events.some(event => event.startsWith('RED FLAG:') && event.includes(` on lap ${lap} `))) continue;
      const number = at(name, lap)!.pitStops, won: string[] = [], lost: string[] = [];
      for (const other of rivals(name)) {
        const theirs = snapshots.find(shot => stoppedOn(other, shot.lap) && at(other, shot.lap)!.pitStops === number)?.lap;
        if (!theirs || Math.abs(theirs - lap) > STOP_WINDOW) continue;
        const before = Math.max(1, Math.min(theirs, lap) - 1), after = Math.max(theirs, lap);
        // A pass on track between the two stops is a moment of its own.
        if (!runs(name, after) || !runs(other, after) || passes.some(pass => pass.from > before && pass.to <= after && [...pass.won, ...pass.lost].includes(other))) continue;
        if (isAhead(other, name, before) && isAhead(name, other, after)) won.push(other);
        if (isAhead(name, other, before) && isAhead(other, name, after)) lost.push(other);
      }
      const net = won.length - lost.length, slow = events.map(event => new RegExp(`^SLOW STOP: ${escape(name)} loses ([\\d.]+) s in the pits on lap ${lap} `).exec(event)).find(Boolean);
      found.push({ label: `Lap ${lap}`, from: lap, to: lap, won: net, driver: name, source: `the stop on lap ${lap}`, change: net ? `${places(Math.abs(net))} ${net > 0 ? 'won' : 'lost'}` : undefined, weight: 22 + 12 * Math.abs(net) + (slow ? 10 : 0),
        text: `${me} stops for ${at(name, lap)!.tyre.toLowerCase()} tyres${slow ? ` and loses ${slow[1]} seconds in the pits` : ''}.${won.length ? ` It gets him past ${list(won)}.` : ''}${lost.length ? ` It costs him ${lost.length === 1 ? 'a place' : 'places'} to ${list(lost)}.` : ''}` });
    }
    const out = retirementOf(name, events);
    if (out && out.lap > 1) found.push({ label: `Lap ${out.lap}`, from: out.lap, to: out.lap, text: `${me} is out of the race: ${out.cause.toLowerCase()}.`, change: `P${at(name, out.lap - 1)?.position ?? '-'} to out`, won: -1, weight: 100 });
  }
  for (const incident of incidents) {
    if (used.has(incident) || !incident.weight || incident.lap < 2 || incident.lap > total) continue;
    found.push({ label: `Lap ${incident.lap}`, from: incident.lap, to: incident.lap, driver: incident.driver, source: `lap ${incident.lap}`, text: incident.text, change: runs(incident.driver, incident.lap) ? change(incident.driver, incident.lap - 1, incident.lap) : undefined, won: 0, weight: incident.weight });
  }
  found.push(...raceMoments(snapshots, events, own));

  // The moment that won him most and the one that cost him most, the start included.
  const drivers = own.map((name): HighlightDriver => {
    const result = race.results.find(row => row.name === name), out = retirementOf(name, events);
    const start = { source: 'the start', won: grid(name) - (at(name, 1)?.position ?? grid(name)) } as Candidate;
    const mine = [start, ...found.filter(moment => moment.driver === name)];
    const best = mine.reduce((top, moment) => moment.won > top.won ? moment : top), worst = mine.reduce((low, moment) => moment.won < low.won ? moment : low);
    for (const moment of [best, worst]) if (moment.won) moment.weight += 15;
    return { name, grid: grid(name), finish: isOut(result) ? 0 : result!.position, ...(out ? { out: `lap ${out.lap}, ${out.cause.toLowerCase()}` } : {}),
      ...(best.won > 0 ? { best: `${best.source} (${places(best.won)})` } : {}), ...(worst.won < 0 ? { worst: `${worst.source} (${places(-worst.won)})` } : {}) };
  });

  const starts = own.map(name => {
    const cause = incidents.find(item => item.driver === name && item.lap === 1), now = at(name, 1)!, out = !runs(name, 1);
    return `${cause ? `${cause.text} ` : ''}${surname(name)} ${out ? 'is out on the first lap' : now.position === grid(name) ? `holds P${now.position}` : `goes from P${grid(name)} to P${now.position}`}.`;
  });
  const winner = [...race.results].filter(row => !isOut(row) && row.position > 0).sort((a, b) => a.position - b.position)[0];
  const finishers = drivers.filter(driver => driver.finish > 0 && driver.name !== winner?.name);
  const finish = [winner ? `${surname(winner.name)} wins.` : '', ...finishers.map(driver => `${surname(driver.name)} finishes P${driver.finish}.`)].filter(Boolean).join(' ') || 'The race is over.';

  const cars = first.map(car => ({ name: car.name, team: car.team, own: car.fantasy })), numbers = new Map(cars.map((car, number) => [car.name, number]));
  // The pass this moment is about, and on the laps around it the fight as the live race showed it.
  const fightsOf = (from: number, to: number, won: number, driver?: string): HighlightFight[] => replayLaps({ from, to }, total).flatMap((lap): HighlightFight[] => {
    if (!lap || flagOn(lap, events)) return [];
    const pass = driver && lap >= from && lap <= to ? passOn(snapshots[lap - 2], snapshots[lap - 1], driver, won) : null;
    const fight = pass ?? closeFight(snapshots.slice(0, lap), new Set(driver ? [driver] : own), past => !!flagOn(past, events));
    return fight ? [fightRow({ ...fight, lap }, numbers)] : [];
  });
  // Only the laps the moment is about: what happened a lap later belongs to another one.
  const eventsOf = (from: number, to: number, driver?: string): HighlightEvent[] => snapshots.slice(from - 1, to).flatMap((_, index): HighlightEvent[] => {
    const event = eventOn(snapshots.slice(0, from + index), events, new Set(driver ? [driver] : own));
    return event ? [{ ...event, cars: event.cars.map(({ name, position }) => [numbers.get(name)!, position]) }] : [];
  });
  const picked = found.sort((a, b) => b.weight - a.weight || a.from - b.from).slice(0, MOST_MOMENTS - 2).sort((a, b) => a.from - b.from || a.to - b.to);
  const moments: HighlightMoment[] = [
    { label: 'Start', from: 1, to: 1, text: starts.join(' '), won: own.reduce((sum, name) => sum + grid(name) - at(name, 1)!.position, 0) },
    ...picked.map(({ label, from, to, text, change: shown, won, driver }) => { const fights = fightsOf(from, to, won, driver), shots = eventsOf(from, to, driver); return { label, from, to, text, ...(shown ? { change: shown } : {}), won, ...(fights.length ? { fights } : {}), ...(shots.length ? { events: shots } : {}) }; }),
    { label: 'Finish', from: total, to: total, text: finish, won: 0 },
  ];
  const needed = new Set(moments.flatMap(moment => replayLaps(moment, total)));
  return { circuit: race.circuit, totalLaps: total, cars, laps: lapsFor(snapshots, events, numbers, [...needed].sort((a, b) => a - b)), moments, drivers };
}

const gridOf = (car: Car | undefined) => car?.startingGridPosition || car?.position || 0;

/** The cars on these laps, by number. Lap 0 is the grid. */
function lapsFor(snapshots: readonly Lap[], events: readonly string[], numbers: ReadonlyMap<string, number>, laps: readonly number[]): HighlightLap[] {
  return laps.map((lap): HighlightLap => {
    if (!lap) return { lap, seconds: Math.round(snapshots[0].entries.find(car => car.position === 1)?.lapSeconds ?? 90), cars: [...snapshots[0].entries].sort((a, b) => gridOf(a) - gridOf(b)).map((car, place) => [numbers.get(car.name)!, tenth(place * GRID_GAP)]) };
    const order = snapshots[lap - 1].entries.filter(car => !isOut(car)).sort((a, b) => a.position - b.position), lead = order[0], flag = flagOn(lap, events);
    return { lap, seconds: Math.round(lead?.lapSeconds ?? 90), cars: order.filter(car => numbers.has(car.name)).map(car => [numbers.get(car.name)!, tenth(Math.max(0, (car.elapsedSeconds ?? 0) - (lead.elapsedSeconds ?? 0)))]), ...(flag ? { flag } : {}) };
  });
}

/** One pass as a replay of its own, to keep after the other highlights of the race are gone. */
export function passReplay(race: { circuit: string; laps: readonly Lap[]; events: readonly string[] }, pass: CloseFight, won: number): RaceHighlights {
  const { laps: snapshots, events } = race, { lap, position } = pass, total = snapshots.length;
  const cars = snapshots[0].entries.map(car => ({ name: car.name, team: car.team, own: car.fantasy })), numbers = new Map(cars.map((car, number) => [car.name, number]));
  const moment: HighlightMoment = { label: `Lap ${lap}`, from: lap, to: lap, won, change: `P${position + won} to P${position}`, text: `${surname(pass.chaser)} passes ${surname(pass.target)}.`, fights: [fightRow(pass, numbers)] };
  return { circuit: race.circuit, totalLaps: total, cars, laps: lapsFor(snapshots, events, numbers, replayLaps(moment, total)), moments: [moment], drivers: [] };
}

/** A pass by a hair still counts as past. */
const fightRow = (fight: CloseFight, numbers: ReadonlyMap<string, number>): HighlightFight =>
  [fight.lap, numbers.get(fight.chaser)!, numbers.get(fight.target)!, tenth(fight.from), fight.to < 0 ? Math.min(-0.1, tenth(fight.to)) : tenth(fight.to), fight.position];

const tenth = (seconds: number) => Math.round(seconds * 10) / 10;

/** The laps a replay needs: where the cars were before it, the lap before, the moment itself and the lap after. */
export function replayLaps(moment: { from: number; to: number }, totalLaps: number): number[] {
  const start = Math.max(0, moment.from - 2), end = Math.min(totalLaps, moment.to + 1);
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

/** What happened to one of your cars. A mistake without a weight only explains the places it cost. */
function incidentsOf(name: string, events: readonly string[]): Incident[] {
  const who = escape(name), me = surname(name), found = new Map<number, Incident>();
  const kinds: [RegExp, number, (match: RegExpExecArray) => string][] = [
    [new RegExp(`^(?:TEAMMATE )?CONTACT: (?:${who} and (?<a>.+?)|(?<b>.+?) and ${who}) touch on lap (?<lap>\\d+)`), 45, match => `${me} and ${surname(match.groups!['a'] ?? match.groups!['b'])} touch.`],
    [new RegExp(`^DAMAGE: ${who} has (?<what>.+?) on lap (?<lap>\\d+)`), 45, match => `${me} has ${match.groups!['what']}.`],
    [new RegExp(`^PROBLEM: ${who} (?<what>.+?) on lap (?<lap>\\d+)`), 40, match => `${me} ${match.groups!['what']}.`],
    [new RegExp(`^PENALTY: ${who} receives an? (?<seconds>\\d+)-second time penalty for (?<what>.+?) on lap (?<lap>\\d+)`), 40, match => `${me} gets a ${match.groups!['seconds']}-second penalty for ${match.groups!['what']}.`],
    [new RegExp(`^START: ${who} (?<what>gets away slowly|stalls on the grid) on lap (?<lap>\\d+)`), 0, match => `${me} ${match.groups!['what']}.`],
    [new RegExp(`^${who} has a moment and runs wide on lap (?<lap>\\d+)`), 0, () => `${me} runs wide.`],
    [new RegExp(`^${who} locks up on lap (?<lap>\\d+)`), 0, () => `${me} locks up.`],
  ];
  for (const [pattern, weight, text] of kinds) for (const event of events) {
    const match = pattern.exec(event), lap = Number(match?.groups?.['lap']);
    if (match && !found.has(lap)) found.set(lap, { lap, driver: name, text: text(match), weight });
  }
  return [...found.values()];
}

/** Flags, rain and a new leader. */
function raceMoments(snapshots: readonly Lap[], events: readonly string[], own: string[]): Candidate[] {
  const found: Candidate[] = [], add = (lap: number, text: string, weight: number) => { if (lap > 1 && lap <= snapshots.length) found.push({ label: `Lap ${lap}`, from: lap, to: lap, text, won: 0, weight }); };
  const outOn = new Set(own.map(name => retirementOf(name, events)?.lap)), stopped = new Set<number>();
  for (const event of new Set(events)) {
    const red = /^RED FLAG: the race is stopped on lap (\d+) (.+?)\.?$/.exec(event);
    if (red) { stopped.add(Number(red[1])); add(Number(red[1]), `Red flag ${red[2]}.`, 50); }
  }
  for (const event of new Set(events)) {
    const car = /^(VIRTUAL )?SAFETY CAR deployed on lap (\d+) (.+?)\.?$/.exec(event), rain = /^(Drizzle|Rain|Heavy rain) starts on lap (\d+)/.exec(event);
    // Your own retirement on that lap already tells why.
    if (car && !stopped.has(Number(car[2])) && !outOn.has(Number(car[2]))) add(Number(car[2]), `${car[1] ? 'Virtual Safety Car' : 'Safety Car'} ${car[3].replace('a live mechanical retirement', 'a car breaks down')}.`, car[1] ? 25 : 35);
    if (rain) add(Number(rain[2]), `${rain[1]} starts.`, rain[1] === 'Drizzle' ? 20 : 30);
  }
  const leader = (index: number) => snapshots[index]?.entries.find(car => car.position === 1 && !isOut(car));
  for (let index = 1; index < snapshots.length; index++) {
    const before = leader(index - 1), now = leader(index);
    if (!before || !now || before.name === now.name || own.includes(before.name) || own.includes(now.name)) continue;
    const old = snapshots[index].entries.find(car => car.name === before.name);
    if (isOut(old)) add(snapshots[index].lap, `${surname(before.name)} is out, and ${surname(now.name)} takes the lead.`, 30);
    else if (old!.pitStops === before.pitStops && leader(Math.min(index + 2, snapshots.length - 1))?.name === now.name) add(snapshots[index].lap, `${surname(now.name)} passes ${surname(before.name)} for the lead.`, 28);
  }
  return found;
}

/** The flag that covers the whole track on a lap. */
function flagOn(lap: number, events: readonly string[]): 'sc' | 'red' | undefined {
  const lapsOf = (pattern: RegExp) => events.map(event => Number(pattern.exec(event)?.[1] ?? 0)).filter(Boolean);
  if (lapsOf(/^RED FLAG: the race is stopped on lap (\d+)/).includes(lap)) return 'red';
  const clear = lapsOf(/(?:Track clear on lap|^RESTART: standing start on lap) (\d+)/);
  return lapsOf(/SAFETY CAR deployed on lap (\d+)/).some(from => lap >= from && lap < Math.min(Infinity, ...clear.filter(end => end >= from))) ? 'sc' : undefined;
}
