/**
 * The manager: ten stats from 0 to 10, the styles that fill them in, what each stat does and how it grows.
 * Five is an average team principal and changes nothing, so a career without a manager plays as it always did.
 */
export type ManagerStat = 'negotiating' | 'sponsors' | 'engineering' | 'setup' | 'raceCalls' | 'coaching' | 'youth' | 'scouting' | 'people' | 'board';
export type ManagerStyle = 'engineer' | 'racer' | 'dealmaker' | 'talent' | 'motivator' | 'allrounder';
export type ManagerStats = Record<ManagerStat, number>;
export type PointRule = 'finish' | 'target' | 'beat' | 'race' | 'title';
export type Manager = {
  name: string; nationality: string; style: ManagerStyle; stats: ManagerStats;
  /** Points earned and not spent yet. */
  points: number;
  /** Points spent since the last season paid out, per stat. */
  spent: Partial<ManagerStats>;
  seasons: { year: number; earned: number; rules: PointRule[] }[];
};

export const AVERAGE_STAT = 5;
export const MAX_STAT = 10;
export const MAX_START_POINTS = 75;

/** `effects` runs from much worse than average to much better. */
export const MANAGER_STATS: readonly { key: ManagerStat; name: string; text: string; effects: readonly [string, string, string, string, string] }[] = [
  { key: 'negotiating', name: 'Negotiating', text: 'Drivers ask for less', effects: ['Drivers ask for more', 'Drivers ask for a little more', 'Drivers ask for a normal salary', 'Drivers ask for a little less', 'Drivers ask for less'] },
  { key: 'sponsors', name: 'Sponsors', text: 'Better sponsor deals', effects: ['Sponsors offer less', 'Sponsors offer a little less', 'Sponsors offer the normal amount', 'Sponsors offer a little more', 'Sponsors offer more'] },
  { key: 'engineering', name: 'Engineering', text: 'New parts fail fewer tests', effects: ['New parts fail more tests', 'New parts fail a few more tests', 'New parts fail as often as normal', 'New parts fail slightly fewer tests', 'New parts fail fewer tests'] },
  { key: 'setup', name: 'Setup work', text: 'Practice teaches you more', effects: ['Practice teaches you less', 'Practice teaches you a little less', 'Practice teaches you the normal amount', 'Practice teaches you a little more', 'Practice teaches you more'] },
  { key: 'raceCalls', name: 'Race calls', text: 'Sharper calls when it rains', effects: ['Rain calls are often wrong', 'Rain calls are a little less sharp', 'Rain calls are as good as normal', 'Rain calls are a little sharper', 'Rain calls are sharper'] },
  { key: 'coaching', name: 'Driver coaching', text: 'Your drivers improve faster', effects: ['Drivers improve slower', 'Drivers improve slightly slower', 'Drivers improve at normal speed', 'Drivers improve slightly faster', 'Drivers improve faster'] },
  { key: 'youth', name: 'Youth', text: 'Academy drivers grow faster', effects: ['Academy drivers grow slower', 'Academy drivers grow slightly slower', 'Academy drivers grow at normal speed', 'Academy drivers grow slightly faster', 'Academy drivers grow faster'] },
  { key: 'scouting', name: 'Scouting', text: 'Reports are more accurate', effects: ['Reports are less accurate', 'Reports are a little less accurate', 'Reports are as accurate as normal', 'Reports are a little more accurate', 'Reports are more accurate'] },
  { key: 'people', name: 'People', text: 'Morale drops less', effects: ['Morale drops faster', 'Morale drops a little faster', 'Morale drops at normal speed', 'Morale drops a little less', 'Morale drops less'] },
  { key: 'board', name: 'Board', text: 'The board stays patient', effects: ['The board loses patience sooner', 'The board is a little less patient', 'The board is as patient as normal', 'The board is a little more patient', 'The board stays patient'] }
];

/** Each recipe shows how twenty points are spread. */
export const MANAGER_STYLES: readonly { key: ManagerStyle; name: string; recipe: Partial<ManagerStats> }[] = [
  { key: 'engineer', name: 'Engineer', recipe: { engineering: 5, setup: 4, raceCalls: 3, scouting: 2 } },
  { key: 'racer', name: 'Former racer', recipe: { setup: 5, coaching: 4, raceCalls: 3, people: 2 } },
  { key: 'dealmaker', name: 'Dealmaker', recipe: { sponsors: 5, negotiating: 4, board: 3, people: 2 } },
  { key: 'talent', name: 'Talent builder', recipe: { youth: 5, coaching: 4, scouting: 3, people: 2 } },
  { key: 'motivator', name: 'Motivator', recipe: { people: 5, board: 4, coaching: 3, negotiating: 2 } },
  { key: 'allrounder', name: 'All-rounder', recipe: Object.fromEntries(MANAGER_STATS.map(stat => [stat.key, 2])) }
];

export const START_POINTS: readonly { points: number; name: string }[] = [
  { points: 0, name: '0, rookie' }, { points: 10, name: '10' }, { points: 20, name: '20' }, { points: 35, name: '35' }, { points: 50, name: '50, average' }, { points: 75, name: '75, the best' }
];

export const NATIONALITIES: readonly string[] = ['American', 'Argentinian', 'Australian', 'Austrian', 'Belgian', 'Brazilian', 'British', 'Canadian', 'Chinese', 'Colombian', 'Czech', 'Danish', 'Dutch', 'Estonian', 'Finnish', 'French', 'German', 'Hungarian', 'Indian', 'Indonesian', 'Irish', 'Italian', 'Japanese', 'Malaysian', 'Mexican', 'Monégasque', 'Moroccan', 'New Zealander', 'Norwegian', 'Polish', 'Portuguese', 'Romanian', 'Saudi', 'Singaporean', 'South African', 'South Korean', 'Spanish', 'Swedish', 'Swiss', 'Thai', 'Turkish', 'Ukrainian', 'Emirati', 'Venezuelan'];

const fill = (value: (key: ManagerStat) => number): ManagerStats => Object.fromEntries(MANAGER_STATS.map(({ key }) => [key, value(key)])) as ManagerStats;
export const totalPoints = (stats: ManagerStats): number => MANAGER_STATS.reduce((sum, { key }) => sum + stats[key], 0);
export const styleName = (style: ManagerStyle): string => MANAGER_STYLES.find(item => item.key === style)!.name;
const recipeOf = (style: ManagerStyle): ManagerStats => fill(key => MANAGER_STYLES.find(item => item.key === style)!.recipe[key] ?? 1);

/** Gives out points one by one, each to the stat that is furthest behind its share. */
function share(weights: ManagerStats, points: number): ManagerStats {
  const stats = fill(() => 0);
  for (let left = points; left > 0; left--) {
    const open = MANAGER_STATS.filter(({ key }) => stats[key] < MAX_STAT);
    if (!open.length) break;
    const next = open.reduce((best, stat) => ((stats[stat.key] + 0.5) / weights[stat.key] < (stats[best.key] + 0.5) / weights[best.key] ? stat : best));
    stats[next.key]++;
  }
  return stats;
}
export const spreadPoints = (style: ManagerStyle, points: number): ManagerStats => share(recipeOf(style), points);

/** The best stats first. */
export const strongest = (stats: ManagerStats, count = 3): typeof MANAGER_STATS[number][] => [...MANAGER_STATS].sort((a, b) => stats[b.key] - stats[a.key]).slice(0, count);

/** The best three in words: "youth, driver coaching and scouting". */
export function strongestText(stats: ManagerStats): string {
  const [a, b, c] = strongest(stats).map(stat => stat.name.toLowerCase());
  return `${a}, ${b} and ${c}`;
}

/** From -1 for a stat of 0, through 0 for an average one, to 1 for a stat of 10. */
export const edge = (value: number): number => (Math.max(0, Math.min(MAX_STAT, value)) - AVERAGE_STAT) / AVERAGE_STAT;
export const driverAsk = (value: number): number => 1 - edge(value) * 0.06;
export const sponsorPay = (value: number): number => 1 + edge(value) * 0.08;
export const partFailure = (value: number): number => 1 - edge(value) * 0.3;
export const practiceLearning = (value: number): number => 1 + edge(value) * 0.25;
export const driverGrowth = (value: number): number => 1 + edge(value) * 0.3;
/** The chance that a week in the academy counts double, or, below zero, does not count. */
export const youthStepChance = (value: number): number => edge(value) * 0.35;
export const scoutingQuality = (value: number): number => edge(value) * 10;
export const moraleDrop = (value: number): number => 1 - edge(value) * 0.4;
export const boardAnger = (value: number): number => 1 - edge(value) * 0.3;
/** Laps sooner (or later) that the cars change tyres when the weather turns. */
export const weatherReaction = (value: number): number => Math.round(edge(value));

/** A drop in morale, made smaller or larger by the manager. A rise stays as it is. */
export function softenedMorale(before: number, after: number, people: number): number {
  return after >= before ? after : Math.max(0, before - Math.round((before - after) * moraleDrop(people)));
}

export function effectText(stat: ManagerStat, value: number): string {
  const level = value <= 2 ? 0 : value < AVERAGE_STAT ? 1 : value === AVERAGE_STAT ? 2 : value <= 7 ? 3 : 4;
  return MANAGER_STATS.find(item => item.key === stat)!.effects[level];
}

/** What a season pays. `target` is the last place that meets the board's target. */
export function seasonPoints(i: { finished: boolean; position: number | null; target: number; raceWins: number; titles: number }): { key: PointRule; name: string; points: number; met: boolean }[] {
  const place = i.position ?? Infinity;
  return [
    { key: 'finish', name: 'Finish the season', points: 2, met: i.finished },
    { key: 'target', name: 'Meet the board\'s target', points: 2, met: place <= i.target },
    { key: 'beat', name: 'Beat it by two places', points: 2, met: place <= i.target - 2 },
    { key: 'race', name: 'Win a race', points: 1, met: i.raceWins > 0 },
    { key: 'title', name: 'Win a championship', points: 3, met: i.titles > 0 }
  ];
}

/** Game styles for the principals on the grid. Anyone else gets one from their name. */
const PRINCIPAL_STYLES: Record<string, ManagerStyle> = {
  'Andrea Stella': 'engineer', 'Fred Vasseur': 'talent', 'Laurent Mekies': 'engineer', 'Toto Wolff': 'dealmaker', 'James Vowles': 'engineer', 'Ayao Komatsu': 'engineer',
  'Mike Krack': 'racer', 'Alan Permane': 'racer', 'Flavio Briatore': 'dealmaker', 'Jonathan Wheatley': 'motivator', 'Graeme Lowdon': 'motivator'
};
const nameNumber = (text: string): number => [...text].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) >>> 0, 7);
export const principalStyle = (name: string): ManagerStyle => PRINCIPAL_STYLES[name] ?? MANAGER_STYLES[nameNumber(name) % MANAGER_STYLES.length].key;

/** Ten stats for the principal of another team: a rating of 86 is average, and the name decides the small differences. */
export function principalStats(name: string, rating: number): ManagerStats {
  const recipe = recipeOf(principalStyle(name));
  const points = Math.max(10, Math.min(MAX_START_POINTS, Math.round(50 + (rating - 86) * 2.75)));
  return share(fill(key => recipe[key] + 1 + (nameNumber(`${key}|${name}`) % 5) * 0.4), points);
}

/** Reads a saved manager; null when the career has none. */
export function restoredManager(saved: any): Manager | null {
  if (!saved || typeof saved.name !== 'string' || !saved.name.trim()) return null;
  const whole = (value: unknown, max: number, missing = 0) => (Number.isFinite(value) ? Math.max(0, Math.min(max, Math.floor(value as number))) : missing);
  const spent = Object.fromEntries(MANAGER_STATS.map(({ key }) => [key, whole(saved.spent?.[key], MAX_STAT)]).filter(([, value]) => value));
  return {
    name: saved.name.trim().slice(0, 40), nationality: NATIONALITIES.includes(saved.nationality) ? saved.nationality : '',
    style: MANAGER_STYLES.some(style => style.key === saved.style) ? saved.style : 'allrounder',
    stats: fill(key => whole(saved.stats?.[key], MAX_STAT, AVERAGE_STAT)), points: whole(saved.points, 999), spent,
    seasons: (Array.isArray(saved.seasons) ? saved.seasons : []).filter((item: any) => Number.isFinite(item?.year)).slice(-60)
      .map((item: any) => ({ year: item.year, earned: whole(item.earned, 10), rules: Array.isArray(item.rules) ? item.rules.filter((rule: unknown) => typeof rule === 'string') : [] }))
  };
}
