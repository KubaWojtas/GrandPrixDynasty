/**
 * Staff profiles: a short biography and a career before the game, for people who only exist in the game.
 * Pure functions: no Angular, no component state. The same person always gets the same story, because every
 * choice comes from a hash of their id.
 */

export type StaffKind = 'technical' | 'commercial' | 'scout';

/** Everything the story is built from. `since` is the year the person started in their current job. */
export type StaffPerson = {
  id: string;
  name: string;
  /** e.g. 'raceEngineer', 'partnershipsManager', 'scout'. */
  roleKey: string;
  /** e.g. "Race Engineer". */
  roleTitle: string;
  kind: StaffKind;
  rating: number;
  experienceYears: number;
  /** Current employer, or '' for someone without a job. */
  team: string;
  since: number;
  /** Only for somebody who used to be a racing driver. */
  racer?: { age: number; seasons: number; until: number; stints: { from: number; to: number; team: string }[] };
};

export type StaffJob = { from: number; to: number | null; team: string; title: string };

/** The steps up to each role, lowest first. The role itself is the step after the last one. */
const LADDERS: Record<string, string[]> = {
  technicalDirector: ['Aerodynamicist', 'Head of aerodynamics', 'Deputy technical director'],
  headOfAero: ['Aerodynamicist', 'Senior aerodynamicist'],
  chiefDesigner: ['Design engineer', 'Head of composite design'],
  headOfPowerUnit: ['Engine engineer', 'Head of engine testing'],
  factoryManager: ['Production engineer', 'Workshop manager'],
  headOfStrategy: ['Data engineer', 'Race strategist'],
  raceEngineer: ['Data engineer', 'Performance engineer'],
  sportingDirector: ['Team coordinator', 'Team manager'],
  partnershipsManager: ['Partnerships executive'],
  activationCoordinator: ['Events coordinator'],
  marketingSpecialist: ['Marketing executive'],
  scout: ['Data analyst'],
};

const F1_TEAMS = ['Mercedes', 'Ferrari', 'Red Bull Racing', 'McLaren', 'Aston Martin', 'Alpine', 'Williams', 'Racing Bulls', 'Haas', 'Audi', 'Cadillac'];
/** The first year each team raced under its current name; older jobs go to teams that existed then. */
const FIRST_YEAR: Record<string, number> = { Haas: 2016, Alpine: 2021, 'Aston Martin': 2021, 'Racing Bulls': 2024, Audi: 2026, Cadillac: 2026 };
const JUNIOR_TEAMS = ['Prema', 'ART Grand Prix', 'Hitech', 'Carlin', 'MP Motorsport', 'Trident'];
const AGENCIES = ['a sports marketing agency', 'a global events agency', 'a sponsorship consultancy'];

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** The person's age in a year: they started work at 22 to 25. */
export function staffAge(person: StaffPerson): number {
  if (person.racer) return person.racer.age;
  return 22 + (hash(`${person.id}|age`) % 4) + Math.max(0, Math.round(person.experienceYears));
}

/**
 * The jobs before the current one, oldest first. Earlier jobs climb the ladder toward the current role, at other
 * teams. Commercial people start at an agency, scouts work for junior teams, and some engineers start there too.
 */
export function pastJobs(person: StaffPerson, year: number): StaffJob[] {
  if (person.racer) return person.racer.stints.map(stint => ({ ...stint, title: 'Racing driver' }));
  const start = year - Math.max(0, Math.round(person.experienceYears));
  const end = Math.min(person.since, year);
  if (end <= start) return [];
  const ladder = LADDERS[person.roleKey] ?? ['Assistant'];
  const seed = hash(`${person.id}|jobs`);
  const years = end - start;
  const count = Math.min(ladder.length, years >= 6 ? 3 : years >= 3 ? 2 : 1);
  const steps = ladder.slice(-count);
  const placeFor = (index: number, from: number): string => {
    if (person.kind === 'commercial' && index === 0) return AGENCIES[(seed >>> 3) % AGENCIES.length];
    if (person.kind === 'scout' || (index === 0 && person.kind === 'technical' && (seed >>> 5) % 3 === 0)) return JUNIOR_TEAMS[(seed >>> (7 + index)) % JUNIOR_TEAMS.length];
    const others = F1_TEAMS.filter(team => team !== person.team && (FIRST_YEAR[team] ?? 0) <= from);
    return others[(seed >>> (9 + index * 3)) % others.length];
  };
  const jobs: StaffJob[] = [];
  for (let index = 0, from = start; index < count && from < end; index++) {
    const to = index === count - 1 ? end : Math.min(end, from + Math.max(1, Math.round(years / count)));
    const team = placeFor(index, from), previous = jobs[jobs.length - 1];
    // A promotion at the same team is one longer stay with the newer title.
    if (previous?.team === team) { previous.to = to; previous.title = steps[index]; }
    else jobs.push({ from, to, team, title: steps[index] });
    from = to;
  }
  return jobs;
}

const article = (word: string) => /^[aeiou]/i.test(word) ? 'an' : 'a';
const lower = (title: string) => title.charAt(0).toLowerCase() + title.slice(1);

/** How the paddock rates the person, in words. */
export function reputationLine(person: StaffPerson): string {
  const role = person.roleTitle.toLowerCase();
  if (person.rating >= 88) return 'Rated among the best in the paddock at the job.';
  if (person.rating >= 80) return `A strong, proven ${role}.`;
  if (person.rating >= 70) return `A solid ${role} who is still improving.`;
  return 'Still learning the job, and cheaper for it.';
}

/**
 * Three short paragraphs: who they are, where they come from, and what they are known for.
 * `specialism` is only given when the player knows it.
 */
export function staffBiography(person: StaffPerson, jobs: readonly StaffJob[], year: number, specialism = ''): string[] {
  const years = Math.max(0, Math.round(person.experienceYears));
  const where = person.team ? ` at ${person.team}` : '';
  const who = `${person.name} is ${article(person.roleTitle)} ${person.roleTitle.toLowerCase()}${where}, aged ${staffAge(person)}${person.racer ? ', and a former racing driver' : `, with ${years === 0 ? 'no' : years} year${years === 1 ? '' : 's'} in the sport`}.`;
  const path: string[] = [];
  const [first, ...rest] = jobs;
  if (person.racer) path.push(`Raced in Formula 1 until ${person.racer.until}${jobs.length ? `, last for ${jobs[jobs.length - 1].team}` : ''}.`);
  else if (first) path.push(`Started in ${first.from} as ${article(first.title)} ${lower(first.title)} at ${first.team}.`);
  if (!person.racer) for (const job of rest) path.push(`Moved to ${job.team} in ${job.from} as ${lower(job.title)}.`);
  if (!person.team) path.push('Is looking for a new job.');
  else path.push(person.since >= year ? `Joined ${person.team} this year.` : `Has been at ${person.team} since ${person.since}.`);
  const known = [reputationLine(person), specialism ? `Known for ${lower(specialism)}.` : ''].filter(Boolean).join(' ');
  return [who, path.join(' '), known];
}
