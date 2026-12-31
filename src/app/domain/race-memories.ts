import { pointsForPosition } from './classification';

/** One of your cars in a race that you led the team in. `out`: he did not finish. */
export type OwnResult = { name: string; position: number; out: boolean };
/** A race of your career, in the order they were raced. `league` is '' for F1. */
export type OwnRace = { year: number; round: number; race: string; league: string; own: OwnResult[] };

/** Races for you that are worth a word, and after those every fifty. */
const isMilestone = (races: number): boolean => races === 25 || (races > 0 && races % 50 === 0);
/** A run of races in the points is told at every fifth race. */
const POINTS_RUN_STEP = 5;

const both = (names: readonly string[]): string => names.join(' and ');
const finished = (race: OwnRace): OwnResult[] => race.own.filter(car => !car.out).sort((a, b) => a.position - b.position);
const bestOf = (race: OwnRace): number => finished(race)[0]?.position ?? Infinity;
const inPoints = (race: OwnRace): boolean => pointsForPosition(bestOf(race)) > 0;
const racesOf = (history: readonly OwnRace[], name: string): number => history.filter(race => race.own.some(car => car.name === name)).length;
const everTopped = (history: readonly OwnRace[], name: string, place: number): boolean => history.some(race => race.own.some(car => car.name === name && !car.out && car.position <= place));
/** A race in the middle of a sentence. */
const raceText = (race: OwnRace): string => `the ${race.league ? race.race.replace('Grand Prix', 'feature race') : race.race}`;
const placesText = (race: OwnRace): string => {
  const home = finished(race).map(car => `${car.name} P${car.position}`), out = race.own.filter(car => car.out).map(car => car.name);
  if (!home.length) return out.length > 1 ? 'neither car finished' : `${out[0]} did not finish`;
  return both(home) + (out.length ? `, and ${both(out)} did not finish` : '');
};

/** The one memory worth telling before the next race, or ''. The rarest wins. */
export function memoryBefore(history: readonly OwnRace[], next: { year: number; race: string; league: string; drivers: readonly string[] }): string {
  if (!history.length) return '';
  for (const count of [...new Set(next.drivers.map(name => racesOf(history, name) + 1))].filter(isMilestone).sort((a, b) => b - a)) {
    const names = next.drivers.filter(name => racesOf(history, name) + 1 === count);
    return `${both(names)} ${names.length > 1 ? 'start their' : 'starts his'} ${count}th race for you.`;
  }
  const here = history.filter(race => race.race === next.race && race.league === next.league && race.year < next.year);
  const when = (year: number) => (year === next.year - 1 ? 'last year' : `in ${year}`);
  const won = here.filter(race => bestOf(race) === 1).at(-1);
  if (won) return `You won here ${when(won.year)}, with ${finished(won)[0].name}.`;
  const newcomers = next.drivers.filter(name => !racesOf(history, name));
  if (newcomers.length) return `${both(newcomers)} ${newcomers.length > 1 ? 'race' : 'races'} for you for the first time.`;
  const last = here.at(-1);
  if (!last) return '';
  const place = when(last.year), first = bestOf(last) <= 3 && !history.some(race => (race.year < last.year || (race.year === last.year && race.round < last.round)) && bestOf(race) <= 3);
  return `${place[0].toUpperCase()}${place.slice(1)} here: ${placesText(last)}${first ? '. It was your first podium' : ''}.`;
}

/** What `race` added to the career that came before it: the one line to tell, and the drivers it lifts. */
export function memoryAfter(history: readonly OwnRace[], race: OwnRace): { text: string; lifted: string[] } {
  const home = finished(race);
  const wins = home.filter(car => car.position === 1 && !everTopped(history, car.name, 1)).map(car => car.name);
  const podiums = home.filter(car => car.position <= 3 && !everTopped(history, car.name, 3)).map(car => car.name);
  const lifted = race.own.map(car => car.name).filter(name => wins.includes(name) || isMilestone(racesOf(history, name) + 1));
  return { text: afterText(history, race, wins, podiums), lifted };
}

function afterText(history: readonly OwnRace[], race: OwnRace, wins: string[], podiums: string[]): string {
  if (wins.length) return `${wins[0]} wins for you for the first time.`;
  if (podiums.length) return `${both(podiums)} ${podiums.length > 1 ? 'are' : 'is'} on the podium for you for the first time.`;
  const same = history.filter(item => item.league === race.league);
  const runs = [0];
  for (const item of [...same, race]) { if (inPoints(item)) runs[runs.length - 1]++; else runs.push(0); }
  const run = runs.at(-1)!;
  if (run >= POINTS_RUN_STEP && run % POINTS_RUN_STEP === 0 && run > Math.max(0, ...runs.slice(0, -1))) return `${run} races in a row in the points: a new record for you.`;
  const here = same.filter(item => item.race === race.race), best = bestOf(race);
  if (!here.length || best === Infinity) return '';
  if (here.every(item => bestOf(item) > best)) return `P${best} is your best result here so far.`;
  // The last time it went as well as this; only worth telling when there was a worse year in between.
  const as = here.filter(item => bestOf(item) <= best).at(-1)!;
  return as === here.at(-1) ? '' : `Your best result here since ${as.year}.`;
}

/** The season in a few lines for the winter: the best day, the worst day and what was new. '' without at least two races. */
export function seasonMemories(history: readonly OwnRace[], year: number): string {
  const season = history.filter(race => race.year === year), before = history.filter(race => race.year < year);
  if (season.length < 2) return '';
  // A place each, with a car that did not finish behind everybody.
  const worth = (race: OwnRace) => race.own.reduce((sum, car) => sum + (car.out ? 30 : car.position), 0) / race.own.length;
  const best = season.reduce((a, b) => (bestOf(b) < bestOf(a) || (bestOf(b) === bestOf(a) && worth(b) < worth(a)) ? b : a));
  const worst = season.reduce((a, b) => (worth(b) > worth(a) ? b : a));
  const lines = [`Our best day was ${raceText(best)}: ${placesText(best)}.`];
  if (worst !== best) lines.push(`Our worst day was ${raceText(worst)}: ${placesText(worst)}.`);
  const news = season.flatMap((race, at) => {
    const earlier = [...before, ...season.slice(0, at)];
    const milestones = race.own.filter(car => isMilestone(racesOf(earlier, car.name) + 1)).map(car => `${car.name} drove his ${racesOf(earlier, car.name) + 1}th race for you at ${raceText(race)}`);
    return [...finished(race).filter(car => car.position === 1 && !everTopped(earlier, car.name, 1)).map(car => `${car.name} won for you for the first time at ${raceText(race)}`), ...milestones];
  });
  return [...lines, ...news.map(line => `${line}.`)].join(' ');
}
