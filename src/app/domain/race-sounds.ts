/** Which sounds belong to what just happened in the live race. How they sound is up to the player. */
export type RaceCue = 'light' | 'start' | 'pass' | 'stop' | 'slow-stop' | 'radio' | 'yellow' | 'safety-car' | 'red' | 'contact' | 'crowd' | 'crowd-points' | 'crowd-win' | 'crowd-home' | 'rain';

/** What the live race shows at one moment, as far as sound is concerned. */
export type RaceMoment = {
  race: string; lap: number; lights: number; over: boolean; speed: number;
  /** The open question, or ''. Radio messages come almost every lap, so they make no sound. */
  decision: string;
  flag: '' | 'yellow' | 'sc' | 'red';
  /** It rains on this lap, a drizzle too. */
  rain: boolean;
  /** Your own cars together: stops made, cars retired, best position, and whether a car scores. */
  stops: number; out: number; best: number; points: boolean;
  /** A driver who still races is at home here: one of yours, or only a rival. */
  home: '' | 'own' | 'rival';
  /** This lap: a slow stop or contact for one of your cars. */
  slowStop: boolean; contact: boolean;
};

/** At most this many short sounds at once during the race, not counting the cars afterwards. */
const MOST_CUES = 2;
/** After these the cars are heard once, as the race goes on. */
const EVENTS: readonly RaceCue[] = ['contact', 'red', 'safety-car', 'yellow'];
/** From this playback speed only the sounds that matter most play. */
const FAST = 4;

/** The short sounds for what changed between two moments, the most important first. */
export function raceCues(before: RaceMoment | null, now: RaceMoment): RaceCue[] {
  // A reloaded race starts quietly, and laps played in one go make no sound.
  if (!before || before.race !== now.race || now.lap < before.lap) return [];
  const asked = now.decision !== '' && now.decision !== before.decision;
  if (now.lap - before.lap > 1) return asked ? ['radio'] : [];
  if (now.lights > before.lights) return ['light'];
  const newLap = now.lap > before.lap;
  if (newLap && now.lap === 1) return ['start', ...(now.home ? ['crowd-home' as const] : []), ...(now.rain ? ['rain' as const] : [])];
  if (now.over && !before.over) return [now.best === 1 ? 'crowd-win' : now.points ? 'crowd-points' : 'crowd', ...(now.home === 'own' ? ['crowd-home' as const] : [])];
  const flag = now.flag !== before.flag, fast = now.speed >= FAST, cues: RaceCue[] = [];
  if (now.out > before.out || (newLap && now.contact)) cues.push('contact');
  if (flag && now.flag === 'red') cues.push('red');
  if (flag && now.flag === 'sc') cues.push('safety-car');
  if (asked) cues.push('radio');
  // Once, when it starts to rain.
  if (!fast && now.rain && !before.rain) cues.push('rain');
  if (!fast && now.stops > before.stops) cues.push(now.slowStop ? 'slow-stop' : 'stop');
  if (!fast && flag && now.flag === 'yellow') cues.push('yellow');
  const heard = cues.slice(0, fast ? 1 : MOST_CUES);
  return !fast && heard.some(cue => EVENTS.includes(cue)) ? [...heard, 'pass'] : heard;
}

export type SoundSettings = { on: boolean; volume: number };
/** Sound is on at a low volume until the player chooses something else. */
export const DEFAULT_SOUND: SoundSettings = { on: true, volume: 30 };

/** Reads the stored choice; anything unreadable gives the default. */
export function readSoundSettings(text: string | null): SoundSettings {
  try {
    const saved = JSON.parse(text ?? '') as Partial<SoundSettings> | null;
    return {
      on: typeof saved?.on === 'boolean' ? saved.on : DEFAULT_SOUND.on,
      volume: typeof saved?.volume === 'number' && saved.volume >= 0 && saved.volume <= 100 ? saved.volume : DEFAULT_SOUND.volume,
    };
  } catch { return { ...DEFAULT_SOUND }; }
}
