import type { RaceCue } from '../domain/race-sounds';

/** The sound that keeps going while the race runs. `rain` is 0 for dry up to 3 for heavy rain. */
export type RaceAmbience = { running: boolean; slow: boolean; rain: number };
type Scene = { bus: GainNode; engine: GainNode; hum: OscillatorNode[]; rain: GainNode };

const RAIN_LEVEL = [0, 0.05, 0.1, 0.2];
const HUM = [82, 83.5, 164];

/**
 * Makes every race sound in the browser itself, so there is nothing to download.
 * Without Web Audio, as in the tests, it stays silent.
 */
export class RaceSoundPlayer {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private scene: Scene | null = null;
  private ambience = '';
  private volume = 0;

  /** From 0 to 100. Curved, so the lower half of the slider makes a difference you can hear. */
  setVolume(volume: number): void {
    const next = (volume / 100) ** 1.5;
    if (next === this.volume) return;
    this.volume = next;
    if (this.context && this.master) this.master.gain.setTargetAtTime(next, this.context.currentTime, 0.03);
  }

  setAmbience(next: RaceAmbience): void {
    const key = JSON.stringify(next);
    if (key === this.ambience || (!next.running && !this.scene)) return;
    const scene = this.open();
    if (!scene || !this.context) return;
    this.ambience = key;
    const now = this.context.currentTime;
    scene.engine.gain.setTargetAtTime(next.running ? (next.slow ? 0.04 : 0.09) : 0, now, 0.25);
    scene.hum.forEach((tone, index) => tone.frequency.setTargetAtTime(HUM[index] * (next.slow ? 0.6 : 1), now, 0.6));
    scene.rain.gain.setTargetAtTime(next.running ? RAIN_LEVEL[next.rain] ?? 0 : 0, now, 0.6);
  }

  play(cue: RaceCue, delay = 0): void {
    const scene = this.open();
    if (!scene || !this.context) return;
    const at = this.context.currentTime + 0.02 + delay;
    switch (cue) {
      case 'light': this.tone(at, 0.16, 'sine', 620, 620, 0.35); break;
      case 'start': this.launch(at, 2.6, 0.3); this.hiss(at, 2.6, 'bandpass', 500, 1400, 0.25); break;
      case 'pass': this.pass(at); break;
      case 'stop': this.wheelGuns(at, 2); break;
      case 'slow-stop': this.wheelGuns(at, 4); break;
      case 'radio': this.tone(at, 0.07, 'square', 1250, 1250, 0.2); this.tone(at + 0.1, 0.09, 'square', 1650, 1650, 0.2); break;
      case 'yellow': this.tone(at, 0.18, 'triangle', 740, 740, 0.3); this.tone(at + 0.24, 0.18, 'triangle', 740, 740, 0.3); break;
      case 'safety-car': for (const [index, pitch] of [660, 520, 660].entries()) this.tone(at + index * 0.26, 0.22, 'triangle', pitch, pitch, 0.32); break;
      case 'red': for (const index of [0, 1, 2]) this.tone(at + index * 0.42, 0.34, 'sawtooth', 300, 230, 0.2); break;
      case 'contact': this.tone(at, 0.4, 'sine', 130, 38, 0.8); this.hiss(at, 0.3, 'lowpass', 1400, 200, 0.5); break;
      case 'crowd': this.crowd(at, 3, 0.16); break;
      case 'crowd-points': this.crowd(at, 4, 0.32); break;
      case 'crowd-win': this.crowd(at, 6, 0.55); break;
      case 'rain': this.hiss(at, 3, 'highpass', 2400, 2400, RAIN_LEVEL[3]); break;
    }
  }

  /** Fades everything out, also sounds that are still playing. */
  quiet(): void {
    const { context, scene } = this;
    this.scene = null;
    this.ambience = '';
    if (!context || !scene) return;
    scene.bus.gain.setTargetAtTime(0, context.currentTime, 0.05);
    setTimeout(() => { scene.hum.forEach(tone => tone.stop()); scene.bus.disconnect(); }, 400);
  }

  private open(): Scene | null {
    if (typeof AudioContext === 'undefined') return null;
    if (!this.context) {
      const context = this.context = new AudioContext();
      this.master = context.createGain();
      this.master.gain.value = this.volume;
      // Several sounds together never get louder than one loud sound.
      this.master.connect(context.createDynamicsCompressor()).connect(context.destination);
      this.noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
      const samples = this.noise.getChannelData(0);
      for (let index = 0; index < samples.length; index++) samples[index] = Math.random() * 2 - 1;
      document.addEventListener('visibilitychange', () => void (document.hidden ? context.suspend() : context.resume()));
    }
    // A browser may hold sound back until the first click.
    if (this.context.state === 'suspended' && !document.hidden) void this.context.resume();
    return this.scene ??= this.build(this.context, this.master!);
  }

  private build(context: AudioContext, master: GainNode): Scene {
    const bus = context.createGain(), engine = context.createGain(), rain = context.createGain();
    bus.connect(master);
    engine.gain.value = rain.gain.value = 0;
    engine.connect(this.filter('lowpass', 420)).connect(bus);
    rain.connect(this.filter('highpass', 2400)).connect(bus);
    const hum = HUM.map(pitch => {
      const tone = context.createOscillator();
      tone.type = 'sawtooth';
      tone.frequency.value = pitch;
      tone.connect(engine);
      tone.start();
      return tone;
    });
    const drops = context.createBufferSource();
    drops.buffer = this.noise;
    drops.loop = true;
    drops.connect(rain);
    drops.start();
    return { bus, engine, hum, rain };
  }

  private filter(type: BiquadFilterType, frequency: number): BiquadFilterNode {
    const filter = this.context!.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    return filter;
  }
  /** A gain that rises to `level`, falls back to silence at the end, and plays through `through` when given. */
  private envelope(at: number, seconds: number, level: number, rise: number, through?: AudioNode): GainNode {
    const gain = this.context!.createGain();
    // Silent until its moment comes: a new gain is fully open.
    gain.gain.value = 0;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(level, at + rise);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    if (through) { gain.connect(through); through.connect(this.scene!.bus); } else gain.connect(this.scene!.bus);
    return gain;
  }
  private tone(at: number, seconds: number, type: OscillatorType, from: number, to: number, level: number, rise = 0.008, through?: AudioNode): void {
    const tone = this.context!.createOscillator();
    tone.type = type;
    tone.frequency.setValueAtTime(from, at);
    tone.frequency.exponentialRampToValueAtTime(to, at + seconds);
    tone.connect(this.envelope(at, seconds, level, rise, through));
    tone.start(at);
    tone.stop(at + seconds + 0.05);
  }
  private hiss(at: number, seconds: number, type: BiquadFilterType, from: number, to: number, level: number, rise = 0.02): void {
    const source = this.context!.createBufferSource(), filter = this.filter(type, from);
    source.buffer = this.noise;
    source.loop = true;
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + seconds);
    source.connect(this.envelope(at, seconds, level, rise, filter));
    source.start(at);
    source.stop(at + seconds + 0.05);
  }
  /** Cars pulling away: the pitch climbs. */
  private launch(at: number, seconds: number, level: number): void {
    for (const pitch of [70, 74, 105]) this.tone(at, seconds, 'sawtooth', pitch, pitch * 4, level / 3, 0.15, this.filter('lowpass', 1100));
  }
  /** The leader passes: louder and then away, with the pitch dropping. */
  private pass(at: number): void {
    for (const pitch of [330, 334]) this.tone(at, 1.7, 'sawtooth', pitch, pitch * 0.55, 0.08, 0.6, this.filter('lowpass', 1300));
    this.hiss(at, 1.6, 'bandpass', 1500, 600, 0.12, 0.6);
  }
  private wheelGuns(at: number, bursts: number): void {
    for (let gun = 0; gun < bursts; gun++) {
      const start = at + gun * 0.6;
      this.tone(start, 0.32, 'sawtooth', 480, 900, 0.1, 0.02, this.filter('bandpass', 1500));
      this.hiss(start, 0.32, 'bandpass', 2600, 3400, 0.22);
    }
    this.launch(at + bursts * 0.6 + 0.1, 1.3, 0.24);
  }
  private crowd(at: number, seconds: number, level: number): void {
    this.hiss(at, seconds, 'bandpass', 700, 1000, level, 0.6);
    this.hiss(at + 0.2, seconds * 0.8, 'bandpass', 1800, 1500, level * 0.5, 0.9);
  }
}

/** One player for the whole game: a browser gives a page only a few audio contexts. */
export const racePlayer = new RaceSoundPlayer();
