/**
 * What your drivers say on the radio during a race: only about things that really happen, each in his own voice.
 * The messages are worked out again from the laps driven so far, so nothing is kept in the save. Pure functions.
 */
import { PRESSURE_GAP } from './driver-traits';
import { commentaryHash, type DriverPersona } from './race-commentary';

type Car = { name: string; position: number; status: string; tyreAge: number; elapsedSeconds?: number; /** The lap of his last question to you. */ radioLap?: number };
type Lap = { lap: number; entries: readonly Car[] };
export type RadioTopic = 'podium' | 'rain' | 'rival' | 'pressure' | 'teammate' | 'out-here';
export type RadioMessage = { lap: number; driver: string; topic: RadioTopic; why: string; text: string };
/** What the game knows about one of your drivers before the race starts. */
export type RadioDriver = { name: string; voice: DriverPersona; /** His strongest rival in another team. */ rival?: string; readsRain: boolean; outHereLastYear: boolean; hadPodium: boolean };
export type RadioRace = { key: string; laps: number; drivers: readonly RadioDriver[]; /** There is trouble between your two drivers. */ tense: boolean; quiet: (lap: number) => boolean; rainStarts: (lap: number) => boolean };

/** A message stays for this many laps, and a driver is silent for so many laps after he spoke. */
const STAYS = 2, SILENT = 5;
/** The first laps, when everyone is close together. */
const START_LAPS = 2;
/** A car this many laps in his mirrors is worth a word. */
const PRESSURE_LAPS = 5;
/** Behind his teammate for this many laps, and closer than before. */
const STUCK_LAPS = 3;
/** The last laps in which he starts to think of the podium. In the last two he only drives. */
const PODIUM_FROM = 8, PODIUM_TO = 3;
/** From this lap he looks back at last year. */
const LOOK_BACK = 5;
/** Tyres this many laps older are worth a word. */
const OLDER = 3;

type Line = 'podium' | 'rain' | 'rain-liked' | 'rival-ahead' | 'rival-ahead-old-tyres' | 'rival-behind' | 'pressure' | 'teammate' | 'teammate-tense' | 'out-here';
/** {who} is the other driver, {gap} the gap in seconds, {older} how much older his tyres are, {place} and {left} his place and the laps to go. */
const LINES: Record<Line, Record<DriverPersona, readonly string[]>> = {
  podium: {
    fiery: ['P{place}, {left} laps! Nobody takes this away from me!'], calm: ['P{place} with {left} laps to go. I know what this would be. Just give me the gaps.'],
    analytical: ['P{place}, {left} laps left. Tell me the gap behind, every lap.'], upbeat: ['P{place}! {left} laps! Do not wake me up now!'],
  },
  rain: {
    fiery: ['It is raining! Keep me posted, quickly!'], calm: ['First drops on my visor. I will feel my way in.'],
    analytical: ['First drops on the visor. Tell me what the others do.'], upbeat: ['Here comes the rain. This will not be boring!'],
  },
  'rain-liked': {
    fiery: ['Rain! Yes! Now they will see something!'], calm: ['First drops. Good, I like it like this.'],
    analytical: ['First drops. I find grip in this sooner than they do.'], upbeat: ['Rain! My favourite! Let us go and play!'],
  },
  'rival-ahead': {
    fiery: ['{who}! Of course it is {who}. I am not staying behind him.', 'I see {who} in front of me. I want that place!'],
    calm: ['{who} again. No rush. I wait for his mistake.', '{who} ahead. I know how he drives. I can wait.'],
    analytical: ['{who}, {gap} ahead. Tell me where he is slow.', '{gap} to {who}. I am looking at his lines.'],
    upbeat: ['Look who it is, {who}! This is going to be fun!', 'Hello {who}! Mind if I come past?'],
  },
  'rival-ahead-old-tyres': {
    fiery: ['{who}, on old tyres! I am going to get him!'], calm: ['{who} ahead, and his tyres are older. It will come to me.'],
    analytical: ['{who}, {gap} ahead, and his tyres are {older} laps older. I can use that.'], upbeat: ['{who} on old tyres? That is almost a present!'],
  },
  'rival-behind': {
    fiery: ['{who} is behind me? He stays there!', 'Anyone may pass me, but not {who}!'],
    calm: ['I see {who} in my mirrors. That is where he belongs.', '{who} behind me. Fine. I drive my own race.'],
    analytical: ['{who}, {gap} behind. Tell me when he gets closer.', '{gap} to {who} behind. I will place the car well.'],
    upbeat: ['{who} is behind me. He can enjoy the view!', 'Look who came to visit. Hello {who}!'],
  },
  pressure: {
    fiery: ['{who} is all over me, five laps already! He is not getting past!', 'Five laps with {who} on my gearbox. Forget it, {who}!'],
    calm: ['{who} has been there for five laps. He can stay there.', 'Five laps with {who} behind me. All under control.'],
    analytical: ['{who} within {gap} for five laps. He is quick, but not in the right places.', 'Five laps of {who}. I know now where he tries.'],
    upbeat: ['{who} has been following me for five laps. I must be interesting!', 'Five laps and {who} is still here. Good company!'],
  },
  teammate: {
    fiery: ['I am faster than {who}! Do something!'], calm: ['I am faster than {who}. Tell me if I may pass him.'],
    analytical: ['I am catching {who}, {gap} now. We both lose time like this.'], upbeat: ['Tell {who} I am here, and I am in a hurry!'],
  },
  'teammate-tense': {
    fiery: ['{who} is holding me up, again! Move him, or I will!'], calm: ['I am faster than {who}. You know it, and he knows it.'],
    analytical: ['{gap} behind {who} and closing. The numbers are clear. Are you?'], upbeat: ['{who} will not like this, but I am coming past!'],
  },
  'out-here': {
    fiery: ['Last year I did not even finish here. I owe this track something!'], calm: ['Last year I did not finish here. Today I bring it home.'],
    analytical: ['Last year I did not finish here. I looked at that race for a long time.'], upbeat: ['Last year I did not finish here. So this is better already!'],
  },
};

const surname = (name: string) => name.split(' ').slice(-1)[0];
const running = (lap: Lap): Car[] => lap.entries.filter(car => car.status !== 'DNF' && car.elapsedSeconds != null).sort((a, b) => a.position - b.position);
const between = (ahead: Car, behind: Car): number => behind.elapsedSeconds! - ahead.elapsedSeconds!;

/** What this driver has to say at the end of the last of these laps, the most special first. */
function topicsOf(laps: readonly Lap[], race: RadioRace, driver: RadioDriver): { topic: RadioTopic; line: Line; why: string; who?: string; gap?: number; older?: number }[] {
  const now = laps[laps.length - 1], order = running(now), at = order.findIndex(car => car.name === driver.name), me = order[at], left = race.laps - now.lap;
  const found: ReturnType<typeof topicsOf> = [];
  if (!me) return found;
  if (!driver.hadPodium && me.position <= 3 && left <= PODIUM_FROM && left >= PODIUM_TO) found.push({ topic: 'podium', line: 'podium', why: 'close to his first podium for you' });
  if (race.rainStarts(now.lap)) found.push({ topic: 'rain', line: driver.readsRain ? 'rain-liked' : 'rain', why: 'it starts to rain' });
  const ahead = order[at - 1], behind = order[at + 1];
  if (ahead && ahead.name === driver.rival && between(ahead, me) <= PRESSURE_GAP) {
    const older = ahead.tyreAge - me.tyreAge;
    found.push({ topic: 'rival', line: older >= OLDER ? 'rival-ahead-old-tyres' : 'rival-ahead', why: 'his rival is ahead', who: surname(ahead.name), gap: between(ahead, me), older });
  }
  if (behind && behind.name === driver.rival && between(me, behind) <= PRESSURE_GAP) found.push({ topic: 'rival', line: 'rival-behind', why: 'his rival is behind', who: surname(behind.name), gap: between(me, behind) });
  /** The gap between two cars on each of the last laps, or null when they were not next to each other, or not racing. */
  const gaps = (front: string, back: string, count: number) => laps.slice(-count).map(lap => {
    const cars = running(lap), index = cars.findIndex(car => car.name === back);
    return index > 0 && lap.lap > START_LAPS && !race.quiet(lap.lap) && cars[index - 1].name === front ? between(cars[index - 1], cars[index]) : null;
  });
  const close = (list: (number | null)[], count: number): list is number[] => list.length === count && list.every(gap => gap !== null && gap <= PRESSURE_GAP);
  const isMate = (car: Car) => race.drivers.some(own => own.name === car.name);
  if (behind && !isMate(behind)) {
    const list = gaps(me.name, behind.name, PRESSURE_LAPS);
    if (close(list, PRESSURE_LAPS)) found.push({ topic: 'pressure', line: 'pressure', why: `${surname(behind.name)} behind him for five laps`, who: surname(behind.name), gap: Math.max(...list) });
  }
  if (ahead && isMate(ahead)) {
    const list = gaps(ahead.name, me.name, STUCK_LAPS);
    if (close(list, STUCK_LAPS) && list[STUCK_LAPS - 1] < list[0]) found.push({ topic: 'teammate', line: race.tense ? 'teammate-tense' : 'teammate', why: 'behind his teammate', who: ahead.name.split(' ')[0], gap: list[STUCK_LAPS - 1] });
  }
  if (driver.outHereLastYear && now.lap >= LOOK_BACK) found.push({ topic: 'out-here', line: 'out-here', why: 'he did not finish here last year' });
  return found;
}

const RANK: readonly RadioTopic[] = ['podium', 'rain', 'rival', 'pressure', 'teammate', 'out-here'];

/** Every message up to the last of these laps: one at a time, and each driver at most once about the same topic. */
export function radioMessages(laps: readonly Lap[], race: RadioRace): RadioMessage[] {
  const said: RadioMessage[] = [];
  laps.forEach((now, index) => {
    const { lap } = now;
    if (lap <= START_LAPS || lap >= race.laps || race.quiet(lap) || (said.length && lap - said[said.length - 1].lap < STAYS)) return;
    const next = race.drivers.flatMap(driver => {
      const car = now.entries.find(entry => entry.name === driver.name), asked = car?.radioLap;
      if (!car || (asked != null && asked <= lap && lap - asked < SILENT) || said.some(message => message.driver === driver.name && lap - message.lap < SILENT)) return [];
      return topicsOf(laps.slice(0, index + 1), race, driver).filter(({ topic }) => !said.some(message => message.driver === driver.name && message.topic === topic)).map(found => ({ ...found, driver, car }));
    }).sort((a, b) => RANK.indexOf(a.topic) - RANK.indexOf(b.topic) || (a.topic === 'rain' ? Number(b.driver.readsRain) - Number(a.driver.readsRain) : 0) || a.car.position - b.car.position)[0];
    if (!next) return;
    const options = LINES[next.line][next.driver.voice], words: Record<string, string> = { who: next.who ?? '', gap: (next.gap ?? 0).toFixed(1), older: `${next.older ?? 0}`, place: `${next.car.position}`, left: `${race.laps - lap}` };
    const text = options[commentaryHash(`${race.key}-${next.driver.name}-${next.topic}`) % options.length].replace(/\{(\w+)\}/g, (_, word) => words[word]);
    said.push({ lap, driver: next.driver.name, topic: next.topic, why: next.why, text });
  });
  return said;
}

/** The message to show after the last of these laps, or null. */
export function radioNow(laps: readonly Lap[], race: RadioRace): RadioMessage | null {
  const last = radioMessages(laps, race).pop(), lap = laps[laps.length - 1]?.lap ?? 0;
  return last && lap < race.laps && lap - last.lap < STAYS ? last : null;
}
