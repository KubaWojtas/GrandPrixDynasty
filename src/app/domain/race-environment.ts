/**
 * The conditions of a race weekend: weather, neutralisations (Safety Car / VSC) and circuit character.
 * Pure functions. The two `roll…` functions consume the race's seeded random generator in a fixed
 * order (weather first, then the neutralisation), so a given race seed always produces the same race.
 */
import { circuitProfile } from './circuit-profiles';
export type Random = () => number;

export type Weather = {
  startsWet: boolean;
  /** Lap on which rain arrives, or -1 when it does not rain during the race. */
  rainLap: number;
  heavyRain: boolean;
  /** Display label, e.g. "Changeable · rain on lap 14". */
  weather: string;
};

/**
 * Sunday's forecast rain chance (0-100) sets the odds. A wet start needs the roll to fall in the lower 38% of the
 * rain probability; otherwise rain may arrive mid-race. Consumes 1 to 3 random numbers.
 */
export function rollWeather(random: Random, laps: number, sundayRainChance: number): Weather {
  const rainProbability = Math.max(0, Math.min(1, sundayRainChance / 100));
  const rainRoll = random();
  const startsWet = rainProbability > 0 && rainRoll < rainProbability * 0.38;
  const rainLap = !startsWet && rainRoll < rainProbability
    ? Math.max(3, Math.round(laps * (0.25 + random() * 0.45)))
    : -1;
  const heavyRain = (startsWet || rainLap > 0) && (sundayRainChance >= 60 ? random() < 0.32 : random() < 0.14);
  const weather = startsWet
    ? (heavyRain ? 'Wet start · heavy rain' : 'Wet start')
    : rainLap > 0
      ? (heavyRain ? 'Changeable · heavy rain on lap ' + rainLap : 'Changeable · rain on lap ' + rainLap)
      : 'Dry';
  return { startsWet, rainLap, heavyRain, weather };
}

/** The race-log line announcing the conditions at the start. */
export function weatherOpeningEvent(startsWet: boolean, rainLap: number, sundayRainChance: number): string {
  if (startsWet) return 'Wet conditions at lights out; intermediate tyres are required.';
  if (rainLap > 0) return `Dry at the start with a ${sundayRainChance}% forecast rain chance; teams are watching the sky.`;
  return `Dry race conditions throughout despite a ${sundayRainChance}% forecast rain chance.`;
}

export type NeutralisationType = 'SAFETY CAR' | 'VIRTUAL SAFETY CAR' | '';
export type Neutralisation = {
  type: NeutralisationType;
  /** First neutralised lap, or -1 when there is none. */
  lap: number;
  /** Number of laps the neutralisation lasts (3 for a Safety Car, 2 for a VSC, 0 for none). */
  duration: number;
};

/** Laps a neutralisation lasts. */
export function neutralisationDuration(type: NeutralisationType): number {
  return type === 'SAFETY CAR' ? 3 : type ? 2 : 0;
}

/**
 * Race control's answer to a car that stops on track. A crash usually needs the Safety Car; a broken-down car often gets
 * to a safe place, so yellow flags are enough. Street circuits (a higher `safetyCarFactor`) leave less room.
 * `roll` is a random number in [0, 1). A spin without a retirement never neutralises the race.
 */
export function neutralisationForRetirement(cause: 'crash' | 'breakdown', safetyCarFactor: number, roll: number): NeutralisationType {
  const safetyCar = Math.min(0.7, (cause === 'crash' ? 0.5 : 0.18) * safetyCarFactor);
  const vsc = Math.min(0.25, 0.2 * safetyCarFactor);
  return roll < safetyCar ? 'SAFETY CAR' : roll < safetyCar + vsc ? 'VIRTUAL SAFETY CAR' : '';
}

/**
 * A neutralisation without a retirement, such as debris on track: 8% Safety Car, 10% VSC on an average circuit.
 * Consumes 1 or 2 random numbers. A retirement can bring one out earlier; a race has at most one.
 */
export function rollNeutralisation(random: Random, laps: number, safetyCarFactor = 1): Neutralisation {
  // The circuit's factor scales both chances (street circuits are higher).
  const incidentRoll = random();
  const safetyCarChance = Math.min(0.45, 0.08 * safetyCarFactor);
  const vscChance = Math.min(0.4, 0.1 * safetyCarFactor);
  const type: NeutralisationType = incidentRoll < safetyCarChance ? 'SAFETY CAR' : incidentRoll < safetyCarChance + vscChance ? 'VIRTUAL SAFETY CAR' : '';
  const lap = type ? Math.max(4, Math.min(laps - 5, Math.round(laps * (0.22 + random() * 0.55)))) : -1;
  return { type, lap, duration: neutralisationDuration(type) };
}

/** How easy it is to pass, from the circuit profile: about 0.25 at Monaco to 1.35 at Monza; 1 is average. */
export function passingFactor(raceName: string): number {
  return circuitProfile(raceName).overtaking;
}

/** Time lost in the pits, in seconds, from the circuit profile. Long pit lanes cost more, short ones less. */
export function pitBaseLoss(raceName: string): number {
  return circuitProfile(raceName).pitLoss;
}
