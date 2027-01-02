/** The flight from one Grand Prix to the next: where the circuits are, how far apart, and the way between them. Pure functions. */
export type FlightPlace = { city: string; latitude: number; longitude: number };
export type Point = readonly [number, number, number];

/** By the key of the circuit profile, and the towns of the teams by their name in domain/team-history.ts. */
const PLACES: Record<string, FlightPlace> = Object.fromEntries(([
  ['monaco', 'Monaco', 43.73, 7.42], ['singapore', 'Singapore', 1.29, 103.86], ['hungary', 'Budapest', 47.58, 19.25], ['dutch', 'Zandvoort', 52.39, 4.54],
  ['barcelona', 'Barcelona', 41.57, 2.26], ['japan', 'Suzuka', 34.84, 136.54], ['silverstone', 'Silverstone', 52.07, -1.02], ['qatar', 'Lusail', 25.49, 51.45],
  ['imola', 'Imola', 44.34, 11.71], ['austin', 'Austin', 30.13, -97.64], ['madrid', 'Madrid', 40.47, -3.62], ['mexico', 'Mexico City', 19.4, -99.09],
  ['australia', 'Melbourne', -37.85, 144.97], ['china', 'Shanghai', 31.34, 121.22], ['miami', 'Miami', 25.96, -80.24], ['brazil', 'São Paulo', -23.7, -46.7],
  ['abu-dhabi', 'Abu Dhabi', 24.47, 54.6], ['sepang', 'Sepang', 2.76, 101.74], ['bahrain', 'Sakhir', 26.03, 50.51], ['austria', 'Spielberg', 47.22, 14.76],
  ['canada', 'Montréal', 45.5, -73.52], ['saudi', 'Jeddah', 21.63, 39.1], ['spa', 'Spa', 50.44, 5.97], ['baku', 'Baku', 40.37, 49.85],
  ['las-vegas', 'Las Vegas', 36.11, -115.17], ['portimao', 'Portimão', 37.23, -8.63], ['istanbul', 'Istanbul', 40.95, 29.41], ['misano', 'Misano', 43.96, 12.68],
  ['vallelunga', 'Vallelunga', 42.16, 12.37], ['mugello', 'Mugello', 44, 11.37], ['monza', 'Monza', 45.62, 9.29],
  ['Maranello', 'Maranello', 44.53, 10.86], ['Woking', 'Woking', 51.32, -.56], ['Brackley', 'Brackley', 52.03, -1.15], ['Milton Keynes', 'Milton Keynes', 52.04, -.76],
  ['Grove', 'Grove', 51.61, -1.44], ['Enstone', 'Enstone', 51.92, -1.42], ['Silverstone', 'Silverstone', 52.07, -1.02], ['Faenza', 'Faenza', 44.29, 11.88],
  ['Kannapolis', 'Kannapolis', 35.49, -80.62], ['Hinwil', 'Hinwil', 47.3, 8.84], ['Fishers', 'Fishers', 39.96, -86.01],
] as const).map(([key, city, latitude, longitude]) => [key, { city, latitude, longitude }]));

const EARTH_KM = 6371;
/** A shorter trip goes by road. */
const SHORTEST_FLIGHT_KM = 250;

/** A place on a globe with radius 1. */
export function onGlobe(latitude: number, longitude: number): Point {
  const la = latitude * Math.PI / 180, lo = longitude * Math.PI / 180;
  return [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)];
}
export const dot = (a: Point, b: Point): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** The angle between two places, seen from the middle of the earth. */
export const angleBetween = (a: Point, b: Point): number => Math.acos(Math.max(-1, Math.min(1, dot(a, b))));
/** The place after this part (0 to 1) of the shortest way from a to b. */
export function along(a: Point, b: Point, part: number): Point {
  const angle = angleBetween(a, b), p = Math.sin((1 - part) * angle) / Math.sin(angle), q = Math.sin(part * angle) / Math.sin(angle);
  return [a[0] * p + b[0] * q, a[1] * p + b[1] * q, a[2] * p + b[2] * q];
}

/** Null when a place is unknown, when both are the same, and when they are close enough to drive. */
export function flightBetween(start: string, end: string): { from: FlightPlace; to: FlightPlace; km: number } | null {
  const from = PLACES[start], to = PLACES[end];
  if (!from || !to) return null;
  const km = angleBetween(onGlobe(from.latitude, from.longitude), onGlobe(to.latitude, to.longitude)) * EARTH_KM;
  return km < SHORTEST_FLIGHT_KM ? null : { from, to, km };
}
