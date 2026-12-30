/**
 * Circuit character and car-to-track fit. Pure functions: no Angular, no component state.
 *
 * Every circuit has its own demands: how much top speed and downforce matter, how hard it is on tyres, how easy it
 * is to overtake, how likely a Safety Car is and how long the pit lane is. Every car has a power edge (from its
 * engine) and a downforce edge (from its aero), each about -1 to +1 against the field. A car's fit for a circuit
 * is the lap time those edges, plus the chosen wing level, gain or lose there.
 */
import { windLoss, type WindKind } from './race-wind';

export type CircuitProfile = {
  key: string;
  /** Name used in the UI, e.g. "Monza". */
  shortName: string;
  laps: number;
  /** Reference lap time in seconds. */
  lapSeconds: number;
  /** How much top speed matters, 0 to 100. */
  power: number;
  /** How much downforce (cornering grip) matters, 0 to 100. */
  downforce: number;
  /** How fast tyres age: 1 is average, about 2 makes a two-stop quicker than a one-stop. */
  tyreWear: number;
  /** How easy overtaking is: 1 is average, about 0.25 (Monaco) to 1.35 (Monza). */
  overtaking: number;
  /** Safety Car and VSC likelihood multiplier: 1 is average; street circuits are higher. */
  safetyCar: number;
  /** Base time lost in the pit lane, in seconds. */
  pitLoss: number;
  /** The most laps one set of dry tyres may do in this season's race; not set when there is no limit. */
  maxStint?: number;
  /** One line describing what the circuit rewards. */
  character: string;
};

type ProfileRow = CircuitProfile & { match: RegExp };

const row = (key: string, match: RegExp, shortName: string, laps: number, lapSeconds: number, power: number, downforce: number,
  tyreWear: number, overtaking: number, safetyCar: number, pitLoss: number, character: string): ProfileRow =>
  ({ key, match, shortName, laps, lapSeconds, power, downforce, tyreWear, overtaking, safetyCar, pitLoss, character });

/**
 * Matched against the lower-cased race name (and circuit, when given). Calendar names use adjectives
 * ("Belgian Grand Prix"), so patterns cover both the adjective and the country or circuit name.
 * "spa" is not used on its own because it would also match "Spanish".
 */
const PROFILES: ProfileRow[] = [
  row('monaco', /monaco|monte carlo/, 'Monaco', 78, 72.5, 5, 100, 0.65, 0.25, 1.5, 25.5,
    'Tight streets where downforce is everything and qualifying decides the race.'),
  row('singapore', /singapore|marina bay/, 'Marina Bay', 62, 93.0, 15, 95, 1, 0.45, 1.8, 25.5,
    'Slow night street circuit: high downforce, few passes and a frequent Safety Car.'),
  row('hungary', /hungar|hungaroring/, 'Hungaroring', 70, 77.0, 15, 95, 1.1, 0.5, 0.8, 21.0,
    '"Monaco without the walls": twisty, high downforce and hard to pass.'),
  row('dutch', /dutch|netherland|zandvoort/, 'Zandvoort', 72, 72.0, 25, 90, 1.15, 0.5, 1.1, 21.5,
    'Banked, narrow and twisty: downforce matters and overtaking is rare.'),
  row('barcelona', /barcelona|catalunya|spanish/, 'Barcelona', 66, 78.5, 45, 85, 1.6, 0.8, 0.7, 22.0,
    'The all-round test: long fast corners that punish a car without downforce and wear the tyres.'),
  row('japan', /japan|suzuka/, 'Suzuka', 53, 90.5, 50, 80, 1.45, 0.75, 0.9, 22.5,
    'Flowing high-speed esses: a downforce circuit that rewards a well-balanced car.'),
  row('silverstone', /british|silverstone|great britain/, 'Silverstone', 52, 87.5, 55, 80, 1.55, 1.0, 1.0, 21.0,
    'Very fast corners such as Maggotts and Becketts: downforce matters and tyres suffer.'),
  row('qatar', /qatar|lusail/, 'Lusail', 57, 83.0, 45, 85, 1.8, 0.85, 0.8, 25.0,
    'Relentless medium and high-speed corners: the toughest circuit on tyres.'),
  row('imola', /imola|emilia/, 'Imola', 63, 76.5, 40, 75, 1, 0.55, 1.1, 24.0,
    'Old-school and narrow: track position is hard to win back.'),
  row('austin', /united states|austin|americas/, 'Austin', 56, 96.0, 55, 70, 1.3, 1.1, 1.0, 21.0,
    'A mix of everything: high-speed esses, a long back straight and heavy braking.'),
  row('madrid', /madrid|madring/, 'Madring', 57, 90.0, 55, 65, 1, 0.9, 1.4, 22.0,
    'Part street circuit: a balanced layout with walls close enough to bring out the Safety Car.'),
  row('mexico', /mexico/, 'Mexico City', 71, 78.0, 70, 60, 0.9, 1.0, 1.0, 22.0,
    'Thin air at altitude: engines and top speed count, downforce is hard to find.'),
  row('australia', /australia|albert park|melbourne/, 'Albert Park', 58, 79.5, 55, 55, 0.95, 0.95, 1.4, 19.5,
    'A fast park circuit with walls nearby: balanced, and a Safety Car is common.'),
  row('china', /chinese|china|shanghai/, 'Shanghai', 56, 94.0, 60, 55, 1.4, 1.15, 1.0, 22.5,
    'A huge back straight and long corners that are hard on the front tyres.'),
  row('miami', /miami/, 'Miami', 57, 91.0, 65, 50, 1.05, 1.05, 1.2, 21.0,
    'Long straights and a slow, tight stadium section: top speed slightly ahead of downforce.'),
  row('brazil', /são paulo|sao paulo|brazil|interlagos/, 'Interlagos', 71, 70.5, 60, 55, 1.1, 1.2, 1.4, 21.0,
    'Short lap, a long uphill run to the line and changeable weather: plenty of passing.'),
  row('abu-dhabi', /abu dhabi|yas marina/, 'Yas Marina', 58, 85.0, 65, 55, 0.9, 1.0, 0.8, 22.0,
    'Two long straights then a slow final sector: power with some downforce.'),
  row('sepang', /sepang|malaysia/, 'Sepang', 56, 96.0, 65, 60, 1.6, 1.2, 0.9, 21.5,
    'Two long straights, fast sweepers and tropical heat: hard on tyres, with rain never far away.'),
  row('bahrain', /bahrain|sakhir/, 'Sakhir', 57, 92.0, 65, 55, 1.75, 1.25, 0.8, 23.0,
    'Abrasive desert asphalt and heavy braking zones: tyre wear decides the strategy.'),
  row('austria', /austria|red bull ring|spielberg/, 'Red Bull Ring', 71, 64.0, 70, 40, 1.1, 1.15, 0.9, 20.5,
    'A short lap of long uphill straights and big braking zones: top speed matters.'),
  row('canada', /canad|montreal|gilles villeneuve/, 'Montreal', 70, 74.0, 75, 30, 0.85, 1.15, 1.5, 19.5,
    'Stop-start straights and chicanes beside the Wall of Champions: power and a likely Safety Car.'),
  row('saudi', /saudi|jeddah/, 'Jeddah', 50, 89.0, 85, 35, 0.8, 1.2, 1.6, 21.0,
    'The fastest street circuit: low downforce, high speed and walls everywhere.'),
  row('spa', /belgi|spa-francorchamps|francorchamps/, 'Spa', 44, 105.0, 85, 50, 1.15, 1.3, 1.2, 21.5,
    'Long full-throttle runs through Eau Rouge and the Kemmel straight: top speed rules.'),
  row('baku', /baku|azerbaijan/, 'Baku', 51, 102.0, 85, 30, 0.8, 1.35, 1.7, 21.0,
    'A 2 km flat-out run along the seafront: low downforce, slipstream battles and chaos.'),
  row('las-vegas', /las vegas/, 'Las Vegas', 50, 94.0, 95, 15, 0.75, 1.3, 1.3, 21.0,
    'Cold night and the 1.9 km Strip straight: pure top speed, very low downforce.'),
  row('portimao', /portug|portim|algarve/, 'Portimão', 66, 82.0, 55, 65, 1.2, 0.95, 0.9, 22.0,
    'Blind crests and big elevation changes: a flowing rollercoaster that rewards a balanced car.'),
  row('istanbul', /turk|istanbul/, 'Istanbul Park', 58, 88.0, 60, 70, 1.3, 1.1, 1.0, 22.5,
    'The long four-apex Turn 8 loads the tyres, and a long back straight gives chances to pass.'),
  row('misano', /misano/, 'Misano', 70, 68.0, 40, 70, 1.05, 0.7, 0.9, 22.0,
    'A flat circuit by the sea: one fast right after another, then heavy braking.'),
  row('vallelunga', /vallelunga/, 'Vallelunga', 72, 66.0, 45, 65, 1.1, 0.65, 0.8, 22.0,
    'Old and narrow: a fast first part, then slow corners where the tyres suffer.'),
  row('mugello', /mugello/, 'Mugello', 59, 77.0, 55, 85, 1.4, 0.75, 0.9, 22.0,
    'Fast, flowing corners over the hills, and a long straight to pass on.'),
  row('monza', /italian|italy|monza/, 'Monza', 53, 81.0, 100, 5, 0.85, 1.35, 1.0, 24.0,
    'The Temple of Speed: the lowest downforce of the year and the slipstream decides.'),
];

/** Used for race names that match no circuit, such as historical or custom events. */
export const DEFAULT_CIRCUIT_PROFILE: CircuitProfile = {
  key: 'default', shortName: 'Circuit', laps: 57, lapSeconds: 88, power: 50, downforce: 50, tyreWear: 1, overtaking: 1,
  safetyCar: 1, pitLoss: 23.2, character: 'A balanced circuit with no single strength rewarded.',
};

/** The profile for a race, from its name and (optionally) its circuit. */
export function circuitProfile(raceName: string, circuit = ''): CircuitProfile {
  const text = `${raceName} ${circuit}`.toLowerCase();
  const found = PROFILES.find(profile => profile.match.test(text));
  if (!found) return DEFAULT_CIRCUIT_PROFILE;
  const { match: _match, ...profile } = found;
  return profile;
}

// ---------------------------------------------------------------------------------------------------------------
// Car character

/** 2026 power-unit strength by supplier; differences, not absolute horsepower. */
export const ENGINE_POWER: Record<string, number> = {
  Mercedes: 92, Ferrari: 89, Honda: 88, 'Red Bull Ford': 87, Audi: 84,
};
const FIELD_AVERAGE_POWER = 89;

/** 2026 power-unit supplier for each current team. */
export const TEAM_ENGINE_SUPPLIER: Record<string, string> = {
  Mercedes: 'Mercedes', McLaren: 'Mercedes', Williams: 'Mercedes', Alpine: 'Mercedes',
  Ferrari: 'Ferrari', Haas: 'Ferrari', Cadillac: 'Ferrari',
  'Red Bull Racing': 'Red Bull Ford', 'Racing Bulls': 'Red Bull Ford',
  'Aston Martin': 'Honda', Audi: 'Audi',
};

/**
 * Each team's 2026 chassis philosophy, from -1 (low drag, light on downforce) to +1 (high downforce).
 * Aero upgrades move a car toward more downforce during a career.
 */
export const TEAM_DOWNFORCE_BIAS: Record<string, number> = {
  McLaren: 0.7, 'Aston Martin': 0.4, Ferrari: 0.2, Alpine: 0.1, 'Red Bull Racing': -0.1, 'Racing Bulls': -0.1,
  Mercedes: -0.2, Haas: -0.2, Audi: -0.3, Cadillac: -0.4, Williams: -0.6,
};

export type CarCharacter = { engineSupplier: string; powerEdge: number; downforceEdge: number };

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/**
 * A team's character: whether its car leans toward top speed or toward downforce. Overall strength is already in
 * the team rating, so the two edges are centred to sum to zero: a car that is strong at everything (strong engine
 * and lots of downforce) is neutral here, while a strong engine on a low-downforce chassis is a "power car".
 * `aeroLevelsAboveBaseline` is how many aero upgrade levels the team has developed beyond its starting car; each
 * leans the car 0.08 further toward downforce before centring. Unknown teams are neutral.
 */
export function carCharacter(teamName: string, aeroLevelsAboveBaseline = 0): CarCharacter {
  const engineSupplier = TEAM_ENGINE_SUPPLIER[teamName] ?? '';
  const power = ENGINE_POWER[engineSupplier];
  const rawPower = power === undefined ? 0 : clamp((power - FIELD_AVERAGE_POWER) / 4, -1, 1);
  const rawDownforce = clamp((TEAM_DOWNFORCE_BIAS[teamName] ?? 0) + aeroLevelsAboveBaseline * 0.08, -1, 1);
  const centre = (rawPower + rawDownforce) / 2;
  return { engineSupplier, powerEdge: rawPower - centre + 0, downforceEdge: rawDownforce - centre + 0 };
}

// ---------------------------------------------------------------------------------------------------------------
// Wing level

export type WingLevel = 'low' | 'medium' | 'high';

/**
 * What each wing level trades. Low wing: more top speed, less grip, more tyre sliding. High wing: the opposite,
 * and steadier in the rain. Both move the car away from its designed balance, which costs `balancePenalty`
 * seconds a lap, so they only pay off where the circuit clearly favours them.
 */
export const WING_SETUPS: Record<WingLevel, { label: string; power: number; downforce: number; tyreWear: number; wetPenalty: number; balancePenalty: number; summary: string }> = {
  low: { label: 'Low downforce', power: 0.5, downforce: -0.5, tyreWear: 1.08, wetPenalty: 1.12, balancePenalty: 0.03,
    summary: 'Faster on the straights and easier to overtake, slower in corners and harder on tyres.' },
  medium: { label: 'Medium downforce', power: 0, downforce: 0, tyreWear: 1, wetPenalty: 1, balancePenalty: 0,
    summary: 'A balanced compromise.' },
  high: { label: 'High downforce', power: -0.5, downforce: 0.5, tyreWear: 0.95, wetPenalty: 0.85, balancePenalty: 0.03,
    summary: 'Faster in corners, gentler on tyres and steadier in the rain, slower on the straights.' },
};

/** Lap time (seconds) that a full edge is worth at a circuit where that quality matters completely. */
export const TRACK_FIT_SECONDS = 0.32;

/**
 * Lap-time change, in seconds (negative is faster), from how well the car and wing level suit the circuit.
 * Over the field this averages out near zero, so it reshuffles teams without making every car faster.
 */
export function trackFitSeconds(car: Pick<CarCharacter, 'powerEdge' | 'downforceEdge'>, profile: CircuitProfile, wing: WingLevel = 'medium'): number {
  const setup = WING_SETUPS[wing];
  const power = clamp(car.powerEdge + setup.power, -1.5, 1.5);
  const downforce = clamp(car.downforceEdge + setup.downforce, -1.5, 1.5);
  return -TRACK_FIT_SECONDS * (power * profile.power / 100 + downforce * profile.downforce / 100) + setup.balancePenalty;
}

/** Rough average time a lap's tyre wear costs, used to weigh a wing level's wear against its pace. */
const AVERAGE_WEAR_SECONDS_PER_LAP = 0.3;

/**
 * Expected lap-time cost of a wing level at a circuit: track fit, plus extra tyre wear,
 * plus (when rain is likely) its effect on grip in the wet, plus what the wind costs an average driver with it.
 */
export function wingLevelCost(car: Pick<CarCharacter, 'powerEdge' | 'downforceEdge'>, profile: CircuitProfile, wing: WingLevel, rainChance = 0, wind: WindKind = 0): number {
  const setup = WING_SETUPS[wing];
  const wearCost = (setup.tyreWear - 1) * profile.tyreWear * AVERAGE_WEAR_SECONDS_PER_LAP;
  const rainCost = rainChance >= 55 ? (setup.wetPenalty - 1) * 1.2 : 0;
  return trackFitSeconds(car, profile, wing) + wearCost + rainCost + windLoss(wind, 80, wing);
}

/** The engineer's wing level: the one with the lowest expected cost. Ties keep medium. */
export function recommendedWingLevel(car: Pick<CarCharacter, 'powerEdge' | 'downforceEdge'>, profile: CircuitProfile, rainChance = 0, wind: WindKind = 0): WingLevel {
  return (['medium', 'low', 'high'] as WingLevel[]).reduce((best, wing) =>
    wingLevelCost(car, profile, wing, rainChance, wind) < wingLevelCost(car, profile, best, rainChance, wind) - 1e-9 ? wing : best);
}

/** Short labels for a profile's demands, for the race-weekend screen. */
export function circuitTraits(profile: CircuitProfile): string[] {
  const traits: string[] = [];
  if (profile.power >= 75) traits.push('Power circuit');
  else if (profile.downforce >= 80) traits.push('Downforce circuit');
  else traits.push('Balanced circuit');
  if (profile.tyreWear >= 1.4) traits.push('High tyre wear'); else if (profile.tyreWear <= 0.85) traits.push('Low tyre wear');
  if (profile.overtaking <= 0.6) traits.push('Hard to overtake'); else if (profile.overtaking >= 1.2) traits.push('Easy to overtake');
  if (profile.safetyCar >= 1.4) traits.push('Safety Car likely');
  return traits;
}
