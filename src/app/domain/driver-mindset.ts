/**
 * What goes on in a driver's head and in the garage, and what that does on track. Used for every driver on the grid.
 * Pure functions: the same situation always gives the same answer.
 */
export const PERSONALITIES = ['The Perfectionist', 'The Team Player', 'The Ambitious Star', 'The Hothead', 'The Veteran', 'The Future Champion'] as const;
export type Personality = typeof PERSONALITIES[number];

/** Real drivers get a fixed character; invented drivers get theirs from their name. */
const KNOWN: Record<string, Personality> = {
  'lando norris': 'The Perfectionist', 'oscar piastri': 'The Future Champion', 'charles leclerc': 'The Perfectionist', 'lewis hamilton': 'The Veteran',
  'max verstappen': 'The Ambitious Star', 'isack hadjar': 'The Hothead', 'george russell': 'The Ambitious Star', 'kimi antonelli': 'The Future Champion',
  'fernando alonso': 'The Veteran', 'lance stroll': 'The Hothead', 'alex albon': 'The Team Player', 'carlos sainz': 'The Perfectionist',
  'esteban ocon': 'The Hothead', 'oliver bearman': 'The Ambitious Star', 'liam lawson': 'The Hothead', 'arvid lindblad': 'The Future Champion',
  'pierre gasly': 'The Team Player', 'franco colapinto': 'The Hothead', 'nico hulkenberg': 'The Veteran', 'gabriel bortoleto': 'The Future Champion',
  'sergio perez': 'The Team Player', 'valtteri bottas': 'The Team Player', 'yuki tsunoda': 'The Hothead', 'daniel ricciardo': 'The Team Player' };

const plain = (name: string): string => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** `seed` is a stable number for this name. Nobody is a veteran before turning 30. */
export function basePersonality(name: string, seed: number, age?: number): Personality {
  const known = KNOWN[plain(name)];
  if (known) return known;
  const personality = PERSONALITIES[seed % PERSONALITIES.length];
  return personality === 'The Veteran' && age !== undefined && age < 30 ? 'The Future Champion' : personality;
}

export type DrivingStyle = {
  /** How often the driver goes for a gap. 1 is ordinary, also for the other numbers. */
  attack: number;
  /** How easily a fight ends in contact. */
  contact: number;
  /** Lock-ups, spins and crashes. */
  mistakes: number;
  /** Seconds a lap at full title pressure; negative means faster. */
  pressurePace: number;
  /** Extra mistakes at full title pressure. */
  pressureMistakes: number;
  note: string;
};

const STYLES: Record<Personality, DrivingStyle> = {
  'The Hothead': { attack: 1.3, contact: 2, mistakes: 1.25, pressurePace: 0.04, pressureMistakes: 0.6, note: 'goes for every gap, but hits more cars and makes more mistakes' },
  'The Ambitious Star': { attack: 1.18, contact: 1.35, mistakes: 1.05, pressurePace: -0.02, pressureMistakes: 0.2, note: 'attacks hard and does not give way to a teammate' },
  'The Future Champion': { attack: 1.05, contact: 0.9, mistakes: 1, pressurePace: -0.05, pressureMistakes: -0.3, note: 'ice cold: at their best when the title is at stake' },
  'The Perfectionist': { attack: 0.92, contact: 0.7, mistakes: 0.75, pressurePace: 0.02, pressureMistakes: 0.15, note: 'few mistakes and little contact, but waits for a sure pass' },
  'The Veteran': { attack: 0.95, contact: 0.6, mistakes: 0.85, pressurePace: -0.02, pressureMistakes: -0.2, note: 'picks fights wisely and stays calm under pressure' },
  'The Team Player': { attack: 0.95, contact: 0.8, mistakes: 0.95, pressurePace: 0, pressureMistakes: 0, note: 'lets a faster teammate through and follows team orders' },
};
/** The numbers without the description. */
export type OnTrackStyle = Omit<DrivingStyle, 'note'>;
export function drivingStyle(personality: string): DrivingStyle { return STYLES[personality as Personality] ?? STYLES['The Perfectionist']; }

/** Settled: no effect. Above it a driver is quicker, below it slower. */
export const SETTLED_MORALE = 60;

/** Seconds a lap: about a tenth between a very happy and a settled driver, and the same the other way. */
export function moralePace(morale: number): number {
  return (SETTLED_MORALE - morale) * 0.0025;
}

/** State of mind of one driver for one race. */
export type DriverMind = { personality: string; morale: number; /** Of the title fight. */ pressure: number; /** Of the crowd, in his home race only. */ home?: number; /** Extra mistakes from his form and your choice in that race, as a share. */ homeMistakes?: number; style?: OnTrackStyle };
/** Everything that weighs on a driver in one race, from 0 to 1. */
export const totalPressure = (title: number, home = 0): number => Math.min(1, title + home);

/** The driver's own mix, or the plain personality when there is none, as in races from older saves. */
export function styleOf(mind: DriverMind): OnTrackStyle { return mind.style ?? drivingStyle(mind.personality); }

/** How easily this driver's fights end in contact. An unhappy driver takes more risks. */
export function contactFactor(mind: DriverMind): number {
  return styleOf(mind).contact * (1 + (SETTLED_MORALE - mind.morale) * 0.004);
}

/** Multiplies the chance of a mistake: character, mood and the pressure of a title fight or a home race. */
export function mistakeFactor(mind: DriverMind): number {
  const style = styleOf(mind);
  return style.mistakes * Math.max(0.75, 1 + (SETTLED_MORALE - mind.morale) * 0.006) * (1 + totalPressure(mind.pressure, mind.home) * style.pressureMistakes) * (1 + (mind.homeMistakes ?? 0));
}

export function pressurePace(personality: string, composure: number, pressure: number, style: OnTrackStyle = drivingStyle(personality)): number {
  return pressure === 0 ? 0 : pressure * (style.pressurePace + Math.max(-12, Math.min(20, 84 - composure)) * 0.002);
}

/**
 * How heavily the title weighs on a driver, from 0 to 1. It starts in the last third of the season and only for the
 * drivers who can still win it. A leader whom nobody can catch feels nothing.
 */
export function titlePressure(i: { points: number; leader: number; second: number; roundsLeft: number; rounds: number }): number {
  const lastThird = i.rounds / 3, reach = 12 * i.roundsLeft;
  if (i.roundsLeft <= 0 || i.roundsLeft > lastThird || i.leader - i.points > reach || i.leader - i.second > reach) return 0;
  return Math.round((0.4 + 0.6 * (1 - (i.roundsLeft - 1) / lastThird)) * 100) / 100;
}

/** Mood after a race: did the driver get out of the car what was in it, and did they beat their teammate? */
export function moraleAfterRace(i: { morale: number; finish: number; expected: number; dnf: boolean; beatTeammate?: boolean; extra?: number }): number {
  const result = i.dnf ? -5 : Math.max(-4, Math.min(4, Math.round((i.expected - i.finish) * 0.6))) + (i.finish === 1 ? 3 : i.finish <= 3 ? 2 : i.finish <= 10 ? 1 : 0);
  const teammate = i.dnf || i.beatTeammate === undefined ? 0 : i.beatTeammate ? 1 : -1;
  // Every mood fades: a driver slowly returns to settled.
  const fades = (SETTLED_MORALE - i.morale) * 0.12;
  return Math.max(0, Math.min(100, Math.round(i.morale + result + teammate + (i.extra ?? 0) + fades)));
}

const PROUD: readonly string[] = ['The Hothead', 'The Ambitious Star'];

/** Friction between two drivers who have just become teammates, from 0 to 100. */
export function startingFriction(a: string, b: string): number {
  let friction = 30;
  for (const personality of [a, b]) friction += PROUD.includes(personality) ? 10 : personality === 'The Team Player' ? -10 : personality === 'The Veteran' ? -3 : 0;
  return friction;
}

/** Friction after a race in a rival garage. */
export function frictionAfterRace(i: { friction: number; start: number; a: string; b: string; places: number | null; contact: boolean; helped: boolean; sharedPodium: boolean }): number {
  const proud = Number(PROUD.includes(i.a)) + Number(PROUD.includes(i.b));
  const change = (i.contact ? 18 : 0) - (i.helped ? 3 : 0) - (i.sharedPodium ? 3 : 0) + (i.places !== null && i.places <= 2 ? 1 + proud : 0);
  return Math.max(0, Math.min(100, Math.round(i.friction + change + (i.start - i.friction) * 0.06)));
}

/** From this friction teammates are tense: an order costs the one who gives way more, and proud drivers ignore it. */
export const TENSE_FRICTION = 55;
/** From here only a team player still does what the team asks. */
export const HOSTILE_FRICTION = 72;
export function defiesOrder(personality: string, friction: number): boolean {
  return friction >= (PROUD.includes(personality) ? TENSE_FRICTION : personality === 'The Team Player' ? Infinity : HOSTILE_FRICTION);
}
/** Morale the driver who has to give way loses. */
export const orderCost = (friction: number): number => friction >= TENSE_FRICTION ? 5 : 2;
/** Between races a garage slowly returns to how these two started. */
export const frictionFades = (friction: number, start: number): number => Math.max(0, Math.min(100, Math.round(friction + (start - friction) * 0.06)));

export type TeammateAnswer = 'lets-by' | 'holds' | 'fights' | 'races';

/**
 * What happens when a driver catches a teammate. `order` is the team's wish: let the car behind through, or keep the
 * order. See defiesOrder for who ignores it; a team player does not need to be asked.
 */
export function answerTeammate(i: { ahead: string; behind: string; friction: number; margin: number; order: 'none' | 'let-by' | 'hold' }): TeammateAnswer {
  const defies = (personality: string) => defiesOrder(personality, i.friction);
  if (i.order === 'let-by') return defies(i.ahead) ? 'fights' : 'lets-by';
  if (i.order === 'hold' && i.margin < 2) return defies(i.behind) ? 'fights' : 'holds';
  if (i.friction >= 60) return 'fights';
  if (i.margin > 0.6 && (i.ahead === 'The Team Player' || (i.friction < 25 && !PROUD.includes(i.ahead)))) return 'lets-by';
  return 'races';
}
