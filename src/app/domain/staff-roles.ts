import { partInfo, type PartKey } from './car-parts';

/**
 * The eight jobs of your key staff and what each one brings. Everything is counted from a rating of 60, so an empty
 * job neither helps nor hurts. Rivals have no staff of their own: their cars already count as having normal people.
 */
export type StaffRoleKey = 'technicalDirector' | 'headOfAero' | 'chiefDesigner' | 'headOfPowerUnit' | 'factoryManager' | 'raceEngineer' | 'sportingDirector' | 'headOfStrategy';
/** Which way your support for somebody works: on a part, on the drivers or on the name of the team. */
export type StaffSide = 'technical' | 'race' | 'sporting';
export type StaffJob = {
  key: StaffRoleKey; group: 'car' | 'factory'; side: StaffSide; title: string;
  /** What the job is for, in a few words. */
  gain: string;
  /** What the person wants from you, what supporting that costs, and what the person says before a race. */
  wish: string; wishReason: string; wishCost: number; agenda: string;
  /** Salary a year at a rating of 65, and for each point above it. */
  salary: number; salaryPerPoint: number;
  /** Days somebody from a rival sits out, and the extra days for the very best. */
  leaveDays: number; leaveExtra: number;
  specialism: string; specialisms: string[];
};

export const STAFF_JOBS: readonly StaffJob[] = [
  { key: 'technicalDirector', group: 'car', side: 'technical', title: 'Technical director', gain: 'New parts fail their test less often',
    wish: 'More confidence in the R&D roadmap', wishReason: 'The technical department wants protected development resources and fewer mid-project priority changes.', wishCost: 400_000, agenda: 'The technical group waits for your view on the next parts.',
    salary: 1_650_000, salaryPerPoint: 105_000, leaveDays: 180, leaveExtra: 180, specialism: 'Aerodynamics & development', specialisms: ['Aerodynamics & CFD', 'Vehicle dynamics', 'Materials & manufacturing', 'Simulation correlation'] },
  { key: 'headOfAero', group: 'car', side: 'technical', title: 'Head of aerodynamics', gain: 'Better aero parts, and more from every tunnel run',
    wish: 'More time for new aero ideas', wishReason: 'The aero group wants room to try ideas that do not go on the car at once.', wishCost: 250_000, agenda: 'The aero group wants to know which part of the car comes first in the tunnel.',
    salary: 700_000, salaryPerPoint: 60_000, leaveDays: 120, leaveExtra: 120, specialism: 'Floors and wings', specialisms: ['Floors and wings', 'Wind tunnel work', 'Computer airflow models', 'Cooling and bodywork'] },
  { key: 'chiefDesigner', group: 'car', side: 'technical', title: 'Chief designer', gain: 'Better chassis parts and a better car for next year',
    wish: 'An early start on next year\'s car', wishReason: 'The design office wants fewer late changes to this year\'s car.', wishCost: 250_000, agenda: 'The design office wants a clear choice between this year\'s car and the next one.',
    salary: 700_000, salaryPerPoint: 60_000, leaveDays: 120, leaveExtra: 120, specialism: 'Chassis design', specialisms: ['Chassis design', 'Suspension', 'Light structures', 'Whole-car layout'] },
  { key: 'headOfPowerUnit', group: 'car', side: 'technical', title: 'Head of power unit', gain: 'Better engine and gearbox parts, fewer breakdowns',
    wish: 'Longer tests on the engine bench', wishReason: 'The engine group wants more hours on the bench before a part goes on the car.', wishCost: 250_000, agenda: 'The engine group wants to agree how hard the engine may run.',
    salary: 700_000, salaryPerPoint: 60_000, leaveDays: 120, leaveExtra: 120, specialism: 'Engines and gearboxes', specialisms: ['Engines and gearboxes', 'Hybrid systems', 'Cooling', 'Reliability'] },
  { key: 'factoryManager', group: 'factory', side: 'technical', title: 'Factory manager', gain: 'Parts are made faster and fail their test less often',
    wish: 'Better machines in the workshop', wishReason: 'The workshop wants to replace its oldest machines.', wishCost: 250_000, agenda: 'The factory wants to know which part goes first when two are waiting.',
    salary: 700_000, salaryPerPoint: 60_000, leaveDays: 60, leaveExtra: 60, specialism: 'Production planning', specialisms: ['Production planning', 'Carbon parts', 'Quality control', 'Test rigs'] },
  { key: 'raceEngineer', group: 'factory', side: 'race', title: 'Race engineer', gain: 'Better setups and more pace in the race',
    wish: 'More simulator and preparation time', wishReason: 'The race team wants additional preparation time to improve driver feedback and weekend execution.', wishCost: 250_000, agenda: 'Race operations wants a clear line on setup and driver feedback before the next weekend.',
    salary: 1_500_000, salaryPerPoint: 105_000, leaveDays: 60, leaveExtra: 60, specialism: 'Vehicle performance & setup', specialisms: ['Race strategy', 'Vehicle setup', 'Tyre management', 'Performance engineering'] },
  { key: 'sportingDirector', group: 'factory', side: 'sporting', title: 'Sporting director', gain: 'Every race weekend costs less',
    wish: 'Stronger commercial and sporting influence', wishReason: 'The sporting department wants more resource for partner relationships and operational planning.', wishCost: 200_000, agenda: 'Commercial and sporting operations want backing for their cost-control and paddock plan.',
    salary: 1_400_000, salaryPerPoint: 105_000, leaveDays: 120, leaveExtra: 90, specialism: 'Operations & commercial relations', specialisms: ['Regulatory affairs', 'Team operations', 'Commercial partnerships', 'Cost-cap compliance'] },
  { key: 'headOfStrategy', group: 'factory', side: 'race', title: 'Head of strategy', gain: 'Better race calls and pit stops',
    wish: 'More people on the race data', wishReason: 'The strategy group wants to follow every rival during a race.', wishCost: 200_000, agenda: 'The strategy group wants to agree how much risk you take with a pit stop.',
    salary: 700_000, salaryPerPoint: 60_000, leaveDays: 60, leaveExtra: 60, specialism: 'Race strategy', specialisms: ['Race strategy', 'Pit stop drills', 'Tyre models', 'Weather calls'] },
];
export const STAFF_KEYS: readonly StaffRoleKey[] = STAFF_JOBS.map(job => job.key);
/** The jobs that are filled when you take over a team. */
export const STARTING_STAFF: readonly StaffRoleKey[] = ['technicalDirector', 'raceEngineer', 'sportingDirector'];
export const isStaffRole = (role: unknown): role is StaffRoleKey => STAFF_KEYS.some(key => key === role);
export const staffJob = (role: StaffRoleKey): StaffJob => STAFF_JOBS.find(job => job.key === role)!;

/** People who meet every day. How well they get on counts for their work. */
const WORK_TOGETHER: readonly [StaffRoleKey, StaffRoleKey][] = [
  ['technicalDirector', 'raceEngineer'], ['technicalDirector', 'sportingDirector'], ['raceEngineer', 'sportingDirector'],
  ['technicalDirector', 'headOfAero'], ['technicalDirector', 'chiefDesigner'], ['technicalDirector', 'headOfPowerUnit'], ['technicalDirector', 'factoryManager'],
  ['headOfAero', 'chiefDesigner'], ['chiefDesigner', 'factoryManager'], ['raceEngineer', 'headOfStrategy'], ['sportingDirector', 'headOfStrategy'],
];
export const workTogether = (a: StaffRoleKey, b: StaffRoleKey): boolean => WORK_TOGETHER.some(pair => pair.includes(a) && pair.includes(b) && a !== b);
/** Every pair of jobs that works together once. */
export const staffPairs = (): readonly (readonly [StaffRoleKey, StaffRoleKey])[] => WORK_TOGETHER;

export function staffSalary(role: StaffRoleKey, rating: number): number {
  const job = staffJob(role);
  return Math.max(600_000, Math.round((job.salary + (rating - 65) * job.salaryPerPoint) / 100_000) * 100_000);
}

// ---- What a rating brings ------------------------------------------------------------------------------------

const above = (rating: number): number => Math.max(0, rating - 60);
const PART_GAIN = 0.005, TUNNEL_GAIN = 0.004, NEXT_CAR_GAIN = 0.005, RELIABILITY = 0.1, FACTORY_TESTS = 0.0015, PIT_STOP = 0.0015, TRAFFIC = 0.01;
/** From this rating a part spends a week less in the factory. */
const FAST_FACTORY = 80;
const NORMAL_STOP_SECONDS = 22.8;
const HEADS: Record<'aero' | 'chassis' | 'engine', StaffRoleKey> = { aero: 'headOfAero', chassis: 'chiefDesigner', engine: 'headOfPowerUnit' };

/** How many times its normal gain a part brings. A team that buys its engine can only improve the gearbox behind it. Weight is
 * counted in kilos, so nobody makes that more. */
export function partGain(part: PartKey, ratingOf: (role: StaffRoleKey) => number, buysEngine: boolean): number {
  const { area } = partInfo(part);
  if (part === 'weight' || (area === 'engine' && buysEngine && part !== 'gearbox')) return 1;
  return 1 + above(ratingOf(HEADS[area])) * PART_GAIN;
}
export const reliabilityPartGain = (headOfPowerUnit: number): number => 1 + above(headOfPowerUnit) * PART_GAIN;
export const tunnelHelp = (headOfAero: number): number => 1 + above(headOfAero) * TUNNEL_GAIN;
export const nextCarHelp = (chiefDesigner: number): number => 1 + above(chiefDesigner) * NEXT_CAR_GAIN;
export const powerUnitReliability = (headOfPowerUnit: number): number => above(headOfPowerUnit) * RELIABILITY;
export const factoryWeeksSaved = (factoryManager: number): number => factoryManager >= FAST_FACTORY ? 1 : 0;
export const factoryTestHelp = (factoryManager: number): number => above(factoryManager) * FACTORY_TESTS;
export const pitStopHelp = (headOfStrategy: number): number => 1 - above(headOfStrategy) * PIT_STOP;
export const trafficHelp = (headOfStrategy: number): number => 1 - above(headOfStrategy) * TRAFFIC;

/** What somebody with this rating brings, in numbers. */
export function staffJobHelp(role: StaffRoleKey, rating: number, buysEngine: boolean): string {
  const points = above(rating), percent = (value: number) => `${Math.round(points * value * 100)}%`;
  if (!points) return `${staffJob(role).gain}, from a rating above 60.`;
  switch (role) {
    case 'technicalDirector': return `A part fails its test ${Math.round(points * 0.2)} times less in every hundred.`;
    case 'headOfAero': return `Aero parts bring ${percent(PART_GAIN)} more, and you get ${percent(TUNNEL_GAIN)} more tunnel runs.`;
    case 'chiefDesigner': return `Chassis parts bring ${percent(PART_GAIN)} more, and the engineers do ${percent(NEXT_CAR_GAIN)} more on next year's car.`;
    case 'headOfPowerUnit': return `${buysEngine ? 'You buy your engine, so only gearbox and reliability parts' : 'Engine, gearbox and reliability parts'} bring ${percent(PART_GAIN)} more. Reliability +${(points * RELIABILITY).toFixed(1)}.`;
    case 'factoryManager': return `A part fails its test ${Math.round(points * FACTORY_TESTS * 100)} times less in every hundred${factoryWeeksSaved(rating) ? ', and spends a week less in the factory.' : `. From a rating of ${FAST_FACTORY} it also spends a week less in the factory.`}`;
    case 'raceEngineer': return `Both cars are ${(points * 0.0006).toFixed(3)} s a lap faster, and the first setup of a weekend is better.`;
    case 'sportingDirector': return `A race weekend costs ${percent(0.003)} less.`;
    case 'headOfStrategy': return `A pit stop is ${(points * PIT_STOP * NORMAL_STOP_SECONDS).toFixed(1)} s shorter, and costs ${percent(TRAFFIC)} less time in traffic.`;
  }
}
