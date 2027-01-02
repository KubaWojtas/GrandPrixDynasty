/**
 * Driver types: what kind of driver somebody is, apart from how good they are. A type moves skills around the
 * overall rating without changing that rating, so two drivers of the same level can still be very different.
 */
export const DRIVER_SKILLS = ['qualifying', 'racePace', 'consistency', 'racecraft', 'tyreManagement', 'wetWeather', 'starts', 'defending', 'feedback', 'composure'] as const;
export type DriverSkill = (typeof DRIVER_SKILLS)[number];
export type DriverSkills = Record<DriverSkill, number>;
/** How much every skill counts for the overall rating. */
export const DRIVER_SKILL_WEIGHTS: DriverSkills = { qualifying: 0.15, racePace: 0.20, consistency: 0.12, racecraft: 0.12, tyreManagement: 0.10, wetWeather: 0.07, starts: 0.06, defending: 0.07, feedback: 0.05, composure: 0.06 };
export type DriverType = 'qualifier' | 'tyre-whisperer' | 'rain-master' | 'street-fighter' | 'wall' | 'professor' | 'raw-talent' | 'complete';

/** `skills` are points above or below the driver's rating for somebody rated 90 or lower. */
export const DRIVER_TYPES: Record<DriverType, { label: string; strong: string; weak: string; skills: Partial<DriverSkills> }> = {
  qualifier: { label: 'Qualifying specialist', strong: 'one fast lap', weak: 'tyres and wheel-to-wheel', skills: { qualifying: 10, racePace: 1, starts: 2, tyreManagement: -9, racecraft: -6 } },
  'tyre-whisperer': { label: 'Tyre whisperer', strong: 'long stints', weak: 'one fast lap', skills: { tyreManagement: 12, consistency: 4, racePace: 2, qualifying: -8, starts: -4 } },
  'rain-master': { label: 'Rain master', strong: 'wet races', weak: 'tyre wear', skills: { wetWeather: 13, composure: 3, racecraft: 2, tyreManagement: -5, qualifying: -2 } },
  'street-fighter': { label: 'Street fighter', strong: 'overtaking and starts', weak: 'mistakes and tyres', skills: { racecraft: 13, starts: 9, racePace: 2, composure: -12, tyreManagement: -6, consistency: -4, feedback: -3 } },
  wall: { label: 'The wall', strong: 'defending', weak: 'overtaking', skills: { defending: 13, composure: 5, consistency: 3, racecraft: -8, qualifying: -1 } },
  professor: { label: 'The professor', strong: 'feedback and consistency', weak: 'starts and fighting', skills: { feedback: 13, consistency: 8, composure: 5, tyreManagement: 2, starts: -10, racecraft: -6, qualifying: -2 } },
  'raw-talent': { label: 'Raw talent', strong: 'pure speed', weak: 'mistakes and feedback', skills: { qualifying: 4, racePace: -1, wetWeather: 1, composure: -15, consistency: -13, feedback: -11, tyreManagement: -3 } },
  complete: { label: 'All-rounder', strong: 'no weak spot', weak: 'no special weapon', skills: {} },
};

const KNOWN_TYPES: Record<string, DriverType> = {
  'Max Verstappen': 'complete', 'Lando Norris': 'tyre-whisperer', 'Oscar Piastri': 'complete', 'Charles Leclerc': 'qualifier',
  'Lewis Hamilton': 'rain-master', 'George Russell': 'qualifier', 'Kimi Antonelli': 'raw-talent', 'Carlos Sainz': 'professor',
  'Alex Albon': 'tyre-whisperer', 'Fernando Alonso': 'wall', 'Lance Stroll': 'rain-master', 'Isack Hadjar': 'raw-talent',
  'Liam Lawson': 'street-fighter', 'Arvid Lindblad': 'raw-talent', 'Yuki Tsunoda': 'street-fighter', 'Esteban Ocon': 'wall',
  'Oliver Bearman': 'raw-talent', 'Pierre Gasly': 'rain-master', 'Franco Colapinto': 'street-fighter', 'Nico Hulkenberg': 'qualifier',
  'Gabriel Bortoleto': 'professor', 'Sergio Perez': 'tyre-whisperer', 'Valtteri Bottas': 'professor', 'Daniel Ricciardo': 'street-fighter',
};
/** How often each type turns up among invented drivers. Juniors are more often raw and less often finished all-rounders. */
const NEWCOMER_TYPES: readonly DriverType[] = ['raw-talent', 'raw-talent', 'raw-talent', 'qualifier', 'qualifier', 'tyre-whisperer', 'tyre-whisperer', 'rain-master', 'street-fighter', 'street-fighter', 'wall', 'professor', 'complete'];

export function isDriverType(value: unknown): value is DriverType {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(DRIVER_TYPES, value);
}

/** Well-known drivers always keep their own type; everybody else gets one from the seed. */
export function driverTypeFor(name: string, seed: number): DriverType {
  return KNOWN_TYPES[name.normalize('NFD').replace(/[\u0300-\u036f]/g, '')] ?? NEWCOMER_TYPES[(seed >>> 0) % NEWCOMER_TYPES.length];
}

/**
 * Skills for a driver of this type whose weighted overall is `rating`. Near the top the differences shrink, because
 * nobody gets to 98 with a real weakness. `noise` gives a small personal difference per skill, from -2 to 2.
 */
export function typicalSkills(type: DriverType, rating: number, overall: (skills: DriverSkills) => number, noise: (skill: DriverSkill) => number = () => 0): DriverSkills {
  const spread = Math.max(0.25, Math.min(1, (102 - rating) / 12));
  const skills = Object.fromEntries(DRIVER_SKILLS.map(skill => [skill, rating + ((DRIVER_TYPES[type].skills[skill] ?? 0) + noise(skill)) * spread])) as DriverSkills;
  const rounded = () => Object.fromEntries(DRIVER_SKILLS.map(skill => [skill, Math.max(35, Math.min(99, Math.round(skills[skill])))])) as DriverSkills;
  for (let step = 0; step < 60; step++) {
    const missing = rating - overall(rounded());
    if (Math.abs(missing) < 0.5) break;
    for (const skill of DRIVER_SKILLS) skills[skill] = Math.max(35, Math.min(99, skills[skill] + Math.sign(missing) * 0.5));
  }
  return rounded();
}

/**
 * The skill that gets better with experience: the one the race taught, or else the one that lags most behind what is
 * usual for this type. Without this, the same skill grew every time until it reached 99 and the type was gone.
 */
export function skillToDevelop(skills: DriverSkills, typical: DriverSkills, roll: number, learned?: DriverSkill): DriverSkill {
  const ahead = (skill: DriverSkill) => skills[skill] - typical[skill];
  if (learned && skills[learned] < 99 && ahead(learned) < 2) return learned;
  const open = DRIVER_SKILLS.filter(skill => skills[skill] < 99);
  const least = Math.min(...open.map(ahead));
  const lagging = open.filter(skill => ahead(skill) < least + 1);
  return lagging.length ? lagging[(roll >>> 0) % lagging.length] : 'racePace';
}
