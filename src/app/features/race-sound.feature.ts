import { pointsForPosition } from '../domain/classification';
import { raceCues, readSoundSettings, type RaceCue, type RaceMoment, type SoundSettings } from '../domain/race-sounds';
import * as raceWeather from '../domain/race-weather';
import { racePlayer } from '../pit-wall/race-sound-player';
import type { AppComponent } from '../app.component';

/** Kept apart from the career: the choice belongs to this browser. */
const SOUND_KEY = 'grand-prix-dynasty-sound';
/** A second sound waits this long, so the two do not blur into one. */
const NEXT_CUE_SECONDS = 0.8;

export function savedSound(): SoundSettings {
  try { return readSoundSettings(localStorage.getItem(SOUND_KEY)); } catch { return readSoundSettings(null); }
}

/**
 * The sounds of the live race. They only follow what the race shows and change nothing in it.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class RaceSoundFeature {
  setRaceSound(this: AppComponent, change: Partial<SoundSettings>): void {
    this.raceSound = { ...this.raceSound, ...change };
    try { localStorage.setItem(SOUND_KEY, JSON.stringify(this.raceSound)); } catch { /* The choice still applies until you close the game. */ }
    racePlayer.setVolume(this.raceSound.volume);
    if (!this.raceSound.on) racePlayer.quiet();
  }
  /** Plays one sound from Settings. */
  tryRaceSound(this: AppComponent, cue: RaceCue): void {
    racePlayer.quiet();
    racePlayer.setVolume(this.raceSound.volume);
    racePlayer.play(cue);
  }
  stopRaceSound(this: AppComponent): void { this.soundMoment = null; racePlayer.quiet(); }

  raceSoundMoment(this: AppComponent): RaceMoment | null {
    const race = this.pendingRace, snapshot = this.liveRaceLapSnapshot;
    if (!race || !this.liveRaceActive || !snapshot) return null;
    const own = snapshot.entries.filter(entry => entry.fantasy), running = own.filter(entry => entry.status !== 'DNF');
    const before = new Set(race.liveSnapshots?.[this.liveRaceLap - 2]?.events ?? []);
    const news = snapshot.events.filter(event => !before.has(event) && own.some(car => event.includes(car.name)));
    const decision = this.pendingRaceDecision;
    return {
      race: `${this.seasonYear}-${race.round}-${race.name}`, lap: this.liveRaceLap, lights: this.startLights, over: this.liveRaceOver, speed: this.racePlaybackSpeed,
      radio: this.teamRadioMessages[0]?.id ?? '', decision: decision ? `${decision.kind}-${decision.lap}-${decision.driverName ?? ''}` : '',
      flag: this.liveRaceLap > 0 ? this.liveTrackFlag()?.kind ?? '' : '',
      stops: own.reduce((sum, car) => sum + car.pitStops, 0), out: own.length - running.length,
      best: Math.min(99, ...running.map(car => car.position)), points: running.some(car => pointsForPosition(car.position) > 0),
      slowStop: news.some(event => event.startsWith('SLOW STOP: ')),
      contact: news.some(event => /^(DAMAGE|BURST TYRE): |contact|collision/i.test(event) && !/penalty|investigation|no action|place given/i.test(event)),
    };
  }
  /** Runs after every change on the live race page and plays what is new. */
  followRaceSound(this: AppComponent): void {
    const before = this.soundMoment, now = this.raceSoundMoment();
    this.soundMoment = now;
    if (!now || !this.raceSound.on) return;
    const running = this.autoRaceHandleActive && !this.racePlaybackHold && !now.over;
    racePlayer.setVolume(this.raceSound.volume);
    racePlayer.setAmbience({ running: running && now.lap > 0, slow: now.flag === 'sc' || now.flag === 'red', rain: raceWeather.skyOn(this.skyOf(this.pendingRace!), Math.max(1, now.lap)) });
    if (typeof document !== 'undefined' && document.hidden) return;
    const cues = raceCues(before, now);
    cues.forEach((cue, index) => racePlayer.play(cue, index * NEXT_CUE_SECONDS));
    // On a quiet lap you hear the leader pass, unless the laps fly by.
    if (running && !cues.length && before && now.lap === before.lap + 1 && now.speed <= 2 && !now.flag) racePlayer.play('pass');
  }
}
