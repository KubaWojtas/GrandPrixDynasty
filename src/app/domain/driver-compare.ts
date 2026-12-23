/**
 * Side-by-side comparison of a driver with your own drivers (GPD-31). Pure: the game gathers the numbers,
 * this file decides which value is better and writes the short verdict.
 */

/** One driver in the comparison. Skills are rounded to five when `exact` is false. */
export type CompareColumn = {
  name: string; team: string; own: boolean; exact: boolean;
  rating: number; age: number; potential: string; type: string;
  skills: number[];
  points: number; wins: number; podiums: number; averageFinish: number | null;
  titles: number; careerWins: number; seasons: number;
  salary: number | null; salaryLabel: string; contractUntil: string;
};

/** One line of the table. `best` holds the columns that are clearly better; empty when nobody is. */
export type CompareRow = { label: string; values: string[]; best: number[] };
export type CompareGroup = { title: string; rows: CompareRow[] };

type Direction = 'higher' | 'lower' | 'none';

/** The columns that beat every other column by at least `margin`. A tie at the top marks nobody. */
export function bestColumns(values: (number | null)[], direction: Direction, margin = 1): number[] {
  if (direction === 'none') return [];
  const known = values.map((value, index) => ({ value, index })).filter((item): item is { value: number; index: number } => item.value !== null);
  if (known.length < 2) return [];
  const sorted = [...known].sort((a, b) => direction === 'higher' ? b.value - a.value : a.value - b.value);
  const gap = Math.abs(sorted[0].value - sorted[1].value);
  return gap >= margin ? [sorted[0].index] : [];
}

function row(label: string, values: (number | null)[], direction: Direction, show: (value: number | null, index: number) => string, margin = 1): CompareRow {
  return { label, values: values.map(show), best: bestColumns(values, direction, margin) };
}

/** The comparison table, grouped like the profile itself. */
export function compareGroups(columns: CompareColumn[], skillLabels: string[], money: (amount: number) => string): CompareGroup[] {
  const plain = (value: number | null) => value === null ? '–' : String(value);
  // An estimate is rounded to five, so a smaller gap than five tells you nothing.
  const anyEstimate = columns.some(column => !column.exact);
  const skillMargin = anyEstimate ? 5 : 1;
  return [
    { title: 'At a glance', rows: [
      row('Rating', columns.map(column => column.rating), 'higher', plain),
      row('Age', columns.map(column => column.age), 'none', plain),
      { label: 'Potential', values: columns.map(column => column.potential), best: [] },
      { label: 'Type', values: columns.map(column => column.type), best: [] },
    ] },
    { title: 'Skills', rows: skillLabels.map((label, skill) =>
      row(label, columns.map(column => column.skills[skill] ?? null), 'higher', (value, index) => value === null ? '–' : `${columns[index].exact ? '' : '≈'}${value}`, skillMargin)) },
    { title: 'This season', rows: [
      row('Points', columns.map(column => column.points), 'higher', plain),
      row('Wins', columns.map(column => column.wins), 'higher', plain),
      row('Podiums', columns.map(column => column.podiums), 'higher', plain),
      row('Average finish', columns.map(column => column.averageFinish), 'lower', value => value === null ? '–' : `P${value}`),
    ] },
    { title: 'Career', rows: [
      row('World titles', columns.map(column => column.titles), 'higher', plain),
      row('Wins', columns.map(column => column.careerWins), 'higher', plain),
      row('Seasons in F1', columns.map(column => column.seasons), 'none', plain),
    ] },
    { title: 'Contract', rows: [
      { label: 'Salary', values: columns.map(column => column.salary === null ? '–' : `${column.salaryLabel === 'Asking' ? 'Asks ' : ''}${money(column.salary)}`), best: [] },
      { label: 'Contract', values: columns.map(column => column.contractUntil), best: [] },
    ] },
  ];
}

/** One plain sentence per driver of yours: how the profiled driver compares with him. */
export function compareVerdicts(subject: CompareColumn, others: CompareColumn[], money: (amount: number) => string): string[] {
  const margin = subject.exact && others.every(other => other.exact) ? 1 : 5;
  return others.map(other => {
    const ahead = subject.skills.filter((value, skill) => value - (other.skills[skill] ?? value) >= margin).length;
    const behind = subject.skills.filter((value, skill) => (other.skills[skill] ?? value) - value >= margin).length;
    const gap = subject.rating - other.rating;
    const rating = gap === 0 ? `Rated the same as ${other.name}` : `Rated ${Math.abs(gap)} ${gap > 0 ? 'higher' : 'lower'} than ${other.name}`;
    const total = subject.skills.length;
    const skills = ahead && behind ? `better at ${ahead} of ${total} skills and worse at ${behind}`
      : ahead ? `better at ${ahead} of ${total} skills and worse at none` : behind ? `worse at ${behind} of ${total} skills and better at none` : 'level on every skill';
    const cost = subject.salary !== null && other.salary !== null && Math.abs(subject.salary - other.salary) >= 100_000
      ? ` ${subject.salaryLabel === 'Asking' ? 'Asks' : 'Earns'} ${money(Math.abs(subject.salary - other.salary))} a year ${subject.salary > other.salary ? 'more' : 'less'}.` : '';
    return `${rating}, ${skills}.${cost}`;
  });
}
