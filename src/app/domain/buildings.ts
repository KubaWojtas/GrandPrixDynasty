import { partInfo, type PartKey } from './car-parts';

/**
 * The seven buildings of your team. Each has three levels. Rivals have none of their own: their normal parts already
 * stand for an average factory. `power` is the level times the condition, so an old building helps a little less.
 */
export type BuildingKey = 'windTunnel' | 'cfd' | 'factory' | 'suspensionRig' | 'simulator' | 'engineBench' | 'pitCrew';
export type Building = {
  key: BuildingKey; name: string;
  /** In the middle of a sentence. */
  inText: string;
  about: string;
  group: 'parts' | 'team';
  /** Price of levels 1, 2 and 3. */
  costs: [number, number, number];
  /** Building time of level 1. */
  days: number;
};

export const BUILDINGS: readonly Building[] = [
  { key: 'windTunnel', name: 'Wind tunnel', inText: 'wind tunnel', about: 'Tests the shape of wings and floors.', group: 'parts', costs: [2_800_000, 4_200_000, 5_800_000], days: 56 },
  { key: 'cfd', name: 'CFD computers', inText: 'computer centre', about: 'Tries ideas on a computer first.', group: 'parts', costs: [1_800_000, 2_800_000, 4_000_000], days: 28 },
  { key: 'factory', name: 'Factory', inText: 'factory', about: 'Makes the parts for both cars.', group: 'parts', costs: [3_000_000, 4_600_000, 6_500_000], days: 56 },
  { key: 'suspensionRig', name: 'Suspension rig', inText: 'suspension rig', about: 'Shakes the car like a real track.', group: 'parts', costs: [1_600_000, 2_600_000, 3_800_000], days: 28 },
  { key: 'simulator', name: 'Simulator', inText: 'simulator', about: 'The drivers practise and test new parts.', group: 'team', costs: [2_200_000, 3_400_000, 4_800_000], days: 35 },
  { key: 'engineBench', name: 'Engine test bench', inText: 'engine test bench', about: 'For teams that build their own engine.', group: 'team', costs: [3_200_000, 4_800_000, 6_600_000], days: 56 },
  { key: 'pitCrew', name: 'Pit crew centre', inText: 'pit crew centre', about: 'Drills for wheel guns and release timing.', group: 'team', costs: [1_400_000, 2_400_000, 3_800_000], days: 28 },
];
export const BUILDING_KEYS = BUILDINGS.map(building => building.key);
export const HIGHEST_LEVEL = 3;
const EXTRA_DAYS = 14;
const LOWEST_CONDITION = 45;

export const buildingInfo = (key: BuildingKey): Building => BUILDINGS.find(building => building.key === key)!;
/** Price of the next level, or of the last one when there is no next level. */
export const buildingCost = (key: BuildingKey, level: number): number => buildingInfo(key).costs[Math.min(HIGHEST_LEVEL - 1, level)];
export const buildingDays = (key: BuildingKey, level: number): number => buildingInfo(key).days + level * EXTRA_DAYS;

const forEach = (value: (key: BuildingKey) => number) => Object.fromEntries(BUILDING_KEYS.map(key => [key, value(key)])) as Record<BuildingKey, number>;
export const noBuildings = () => forEach(() => 0);
export const newConditions = () => forEach(() => 100);
/** Levels and conditions from a save. A building that an older save does not know starts at level 0. */
export const savedLevels = (saved: any) => forEach(key => Math.max(0, Math.min(HIGHEST_LEVEL, Math.floor(Number(saved?.[key]) || 0))));
export const savedConditions = (saved: any) => forEach(key => Math.max(LOWEST_CONDITION, Math.min(100, Number(saved?.[key]) || 100)));

// ---- What they give ----------------------------------------------------------------------------------------------

const AERO_GAIN = 0.04, RIG_GAIN = 0.05, ENGINE_GAIN = 0.05;
const RUNS = 0.08, TYRES = 0.02, FRIDAY = 0.1;
const PIT_STOP_PERCENT = 4;

/** The building where a part is tested. Weight saving has none. */
export function buildingOfPart(part: PartKey): 'windTunnel' | 'suspensionRig' | 'engineBench' | null {
  const { area } = partInfo(part);
  return area === 'aero' ? 'windTunnel' : area === 'engine' ? 'engineBench' : part === 'weight' ? null : 'suspensionRig';
}
/** How many times its normal gain a part brings. */
export function buildingPartGain(part: PartKey, powerOf: (key: BuildingKey) => number): number {
  const key = buildingOfPart(part);
  return key ? 1 + powerOf(key) * { windTunnel: AERO_GAIN, suspensionRig: RIG_GAIN, engineBench: ENGINE_GAIN }[key] : 1;
}
export const tunnelRunsGain = (cfdPower: number): number => 1 + cfdPower * RUNS;
/** Weeks are whole, so the quicker analysis comes in one step. */
export const analysisWeeksSaved = (part: PartKey, cfdLevel: number): number => partInfo(part).area === 'aero' && cfdLevel >= 2 ? 1 : 0;
/** How many parts the factory can make at the same time. */
export const factoryPlaces = (factoryLevel: number): number => factoryLevel >= 1 ? 2 : 1;
export const factoryLevelWeeksSaved = (factoryLevel: number): number => factoryLevel >= 2 ? 1 : 0;
/** Kilos a weight saving part takes off. */
export const weightStep = (factoryLevel: number): number => factoryLevel >= 3 ? 3 : 2;
export const rigTyreWear = (rigPower: number): number => 1 - rigPower * TYRES;
export const fridayGain = (simulatorPower: number): number => 1 + simulatorPower * FRIDAY;

/** What a building gives at a level, in one line. */
export function buildingEffect(key: BuildingKey, level: number, condition = 100): string {
  if (level < 1) return 'Not built yet';
  const percent = (share: number) => `${Math.round(share * 100 * level * condition / 100)}%`;
  switch (key) {
    case 'windTunnel': return `${percent(AERO_GAIN)} more from aero parts, fewer failed tests`;
    case 'cfd': return `${percent(RUNS)} more tunnel runs${level >= 2 ? ', and a week less analysis for aero' : ''}`;
    case 'factory': return ['Two parts in the factory at once', 'Two parts at once, each a week faster', 'Two at once, a week faster, and 3 kg a weight step'][level - 1];
    case 'suspensionRig': return `${percent(RIG_GAIN)} more from suspension and brakes, ${percent(TYRES)} less tyre wear`;
    case 'simulator': return `Friday practice gives ${percent(FRIDAY)} more, fewer failed tests`;
    case 'engineBench': return `${percent(ENGINE_GAIN)} more from engine parts and gearbox, and fewer failed tests`;
    case 'pitCrew': return `Pit stops ${percent(PIT_STOP_PERCENT / 100)} faster`;
  }
}
