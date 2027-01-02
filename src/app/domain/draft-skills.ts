/** The ten skills of the career for a driver card of the draft. They follow from the name and the rating, so nothing of them is stored. */
import { hash } from './draft-picks';
import { DRIVER_SKILL_WEIGHTS, DRIVER_SKILLS, driverTypeFor, typicalSkills } from './driver-types';
import type { DriverSkill, DriverSkills, DriverType } from './driver-types';

/** Well-known drivers the career does not know. Names without accents. */
const RETIRED: Record<string, DriverType> = {
  'Michael Schumacher': 'complete', 'Mika Hakkinen': 'qualifier', 'Kimi Raikkonen': 'complete', 'Sebastian Vettel': 'qualifier', 'Jenson Button': 'tyre-whisperer', 'Nico Rosberg': 'professor',
  'Juan Pablo Montoya': 'street-fighter', 'David Coulthard': 'wall', 'Rubens Barrichello': 'rain-master', 'Felipe Massa': 'qualifier', 'Mark Webber': 'qualifier', 'Robert Kubica': 'complete',
  'Jacques Villeneuve': 'street-fighter', 'Jean Alesi': 'rain-master', 'Jarno Trulli': 'qualifier', 'Ralf Schumacher': 'qualifier', 'Giancarlo Fisichella': 'qualifier', 'Heinz-Harald Frentzen': 'rain-master',
  'Nick Heidfeld': 'professor', 'Olivier Panis': 'professor', 'Jos Verstappen': 'rain-master', 'Takuma Sato': 'street-fighter', 'Kamui Kobayashi': 'street-fighter', 'Adrian Sutil': 'rain-master',
  'Romain Grosjean': 'raw-talent', 'Pastor Maldonado': 'raw-talent', 'Kevin Magnussen': 'street-fighter', 'Daniil Kvyat': 'street-fighter',
};

const mean = (skills: DriverSkills, counted: readonly DriverSkill[]): number =>
  counted.reduce((sum, skill) => sum + skills[skill] * DRIVER_SKILL_WEIGHTS[skill], 0) / counted.reduce((sum, skill) => sum + DRIVER_SKILL_WEIGHTS[skill], 0);

export function draftSkills(name: string, rating: number): DriverSkills {
  const type = RETIRED[name.normalize('NFD').replace(/[\u0300-\u036f]/g, '')] ?? driverTypeFor(name, hash(`${name}|draft-type`));
  return typicalSkills(type, rating, skills => mean(skills, DRIVER_SKILLS), skill => hash(`${name}|${skill}`) % 5 - 2);
}

const RACE_SKILLS = DRIVER_SKILLS.filter(skill => !['qualifying', 'wetWeather', 'feedback'].includes(skill));
/** What the skills come down to on the track. */
export function draftForm(name: string, rating: number): { oneLap: number; race: number; rain: number } {
  const skills = draftSkills(name, rating);
  return { oneLap: skills.qualifying, race: mean(skills, RACE_SKILLS), rain: skills.wetWeather };
}
