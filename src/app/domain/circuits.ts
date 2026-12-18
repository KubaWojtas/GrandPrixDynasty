/**
 * Circuit data and race-time formatting. Pure functions: no Angular, no component state.
 *
 * Lap counts and reference lap times come from the circuit profiles in circuit-profiles.ts.
 */
import { circuitProfile } from './circuit-profiles';

/** Race distance in laps, from the circuit profile. Default 57. */
export function circuitRaceLaps(name: string): number {
  return circuitProfile(name).laps;
}

/** Reference lap time in seconds, from the circuit profile. Default 88.0. */
export function circuitLapSeconds(name: string): number {
  return circuitProfile(name).lapSeconds;
}

/** "1:23.456" or "83.456s" or "83.456" to seconds. Unparseable text gives 0. */
export function lapTimeSeconds(value: string): number { const parts=value.split(':'); return parts.length===2 ? Number(parts[0])*60+Number(parts[1]) : Number(value.replace(/s$/,'')) || 0; }

/** Seconds to "m:ss.mmm". */
export function formatLapTime(seconds: number): string { const mins=Math.floor(seconds/60); const secs=seconds-mins*60; return `${mins}:${secs.toFixed(3).padStart(6,'0')}`; }

/** Seconds to "h:mm:ss.mmm". */
export function formatRaceTime(seconds: number): string { const h=Math.floor(seconds/3600); const m=Math.floor((seconds%3600)/60); const s=seconds%60; return `${h}:${String(m).padStart(2,'0')}:${s.toFixed(3).padStart(6,'0')}`; }
