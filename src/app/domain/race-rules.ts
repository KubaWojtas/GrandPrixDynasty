/**
 * Race rules that differ by season or circuit, from the FIA sporting regulations. Pure functions, no random numbers.
 */
import type { CircuitProfile } from './circuit-profiles';

/** From this season a race is the fewest laps that go over 290 km. Before it was 305 km, which the profiles hold. */
const SHORTER_RACES_FROM = 2027;
const SHORTER_RACE_KM = 290;

/** Lap length in km. Monaco is left out: it has its own distance of 260 km, which did not change. */
const LAP_KM: Record<string, number> = {
  singapore: 4.927, hungary: 4.381, dutch: 4.259, barcelona: 4.657, japan: 5.807, silverstone: 5.891, qatar: 5.419, imola: 4.909,
  austin: 5.513, madrid: 5.416, mexico: 4.304, australia: 5.278, china: 5.451, miami: 5.412, brazil: 4.309, 'abu-dhabi': 5.281,
  sepang: 5.543, bahrain: 5.412, austria: 4.326, canada: 4.361, saudi: 6.174, spa: 7.004, baku: 6.003, 'las-vegas': 6.201,
  portimao: 4.653, istanbul: 5.338, monza: 5.793, misano: 4.226, vallelunga: 4.085, mugello: 5.245,
};

/**
 * The most laps one set of dry tyres may do. Qatar had 27 in 2026. No figure is known for 2027 yet: with the shorter race
 * 27 would allow one stop again, so the game uses 25, which was the limit in 2025.
 */
const maxStint = (key: string, year: number): number | undefined => key !== 'qatar' ? undefined : year >= SHORTER_RACES_FROM ? 25 : 27;

/** A circuit as it is raced in the given season: its laps and its tyre limit. */
export function seasonCircuit(profile: CircuitProfile, year: number): CircuitProfile {
  const km = LAP_KM[profile.key];
  return { ...profile, laps: year >= SHORTER_RACES_FROM && km ? Math.ceil(SHORTER_RACE_KM / km) : profile.laps, maxStint: maxStint(profile.key, year) };
}

/** A sprint is the fewest laps that go over 100 km. Without a known lap length it is a third of the race. */
export function sprintLapsFor(circuit: CircuitProfile): number {
  const km = LAP_KM[circuit.key];
  return km ? Math.ceil(100 / km) : Math.round(circuit.laps / 3);
}

/** Laps of a race of this many km. Monaco is short in every league, about 60% of the distance elsewhere. */
export function lapsForDistance(circuit: CircuitProfile, distance: number): number {
  const km = LAP_KM[circuit.key];
  return km ? Math.ceil(distance / km) : Math.ceil(distance * 0.82 / 3.337);
}

/** The fewest stops that keep every set of tyres within the limit. */
export function minimumStops(laps: number, limit = Number.POSITIVE_INFINITY): number {
  return Math.max(0, Math.ceil(laps / limit) - 1);
}

/** Moves planned stops as little as needed, so that no set of tyres goes over the limit. Needs at least `minimumStops` stops. */
export function stopsWithinLimit(stops: readonly number[], laps: number, limit = Number.POSITIVE_INFINITY): number[] {
  let previous = 0;
  return stops.map((stop, index) => previous = Math.max(laps - limit * (stops.length - index), Math.min(previous + limit, stop)));
}

/** From this temperature on race day the FIA declares a heat hazard. */
export const HEAT_HAZARD_TEMPERATURE = 31;
/** Seconds a lap the cooling system costs. Every car carries it, with or without the vest, so it favours nobody. */
export const HEAT_HAZARD_LAP_COST = 0.15;
export const heatHazard = (temperature: number): boolean => temperature >= HEAT_HAZARD_TEMPERATURE;
