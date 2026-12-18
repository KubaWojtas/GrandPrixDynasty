/**
 * Names for drivers the game invents: free agents, rookies and academy juniors.
 * Contracts, ratings and race results are all kept by driver name, so two drivers may never share one.
 */
const FIRST_NAMES = ['Luca', 'Theo', 'Elias', 'Mateo', 'Nico', 'Rafael', 'Alex', 'Noah', 'Milan', 'Jonas', 'Leo', 'Enzo', 'Oscar', 'Adrian', 'Felix', 'Ivo', 'Mikael', 'Gabriel', 'Tomás', 'Emil', 'Ryo', 'Santiago', 'Matteo', 'Liam', 'Victor', 'Elliot', 'Oliver', 'Kai', 'Samir', 'Finn', 'Jamie', 'Arthur', 'Hugo', 'Lars', 'Diego', 'Marek', 'Sem', 'Aarav', 'Haruto', 'Callum'];
const SURNAMES = ['Moreau', 'Novak', 'Costa', 'Lindberg', 'Varga', 'Sato', 'Petrov', 'Silva', 'De Wilde', 'Keller', 'Marin', 'Haddad', 'Kovac', 'Laurent', 'Berg', 'Rossi', 'Sørensen', 'Tanaka', 'Ruiz', 'Ricci', 'O’Connor', 'Fischer', 'Mercer', 'Moretti', 'Andersson', 'Bennett', 'Nakamura', 'Walker', 'Romano', 'Meyer', 'Lind', 'Janssen', 'Visser', 'Almeida', 'Nowak', 'Dubois', 'Sharma', 'Campbell', 'Herrera', 'Virtanen'];

/** Keeps the suggested name when nobody has it yet, and otherwise finds a free one. The same seed gives the same name. */
export function unusedDriverName(seed: number, taken: ReadonlySet<string>, suggestion = ''): string {
  if (suggestion && !taken.has(suggestion)) return suggestion;
  const total = FIRST_NAMES.length * SURNAMES.length, start = Math.abs(Math.floor(seed)) % total;
  // 7 shares no factor with the number of combinations, so every combination comes by once.
  for (let step = 0; step < total; step++) {
    const pick = (start + step * 7) % total;
    const name = `${FIRST_NAMES[pick % FIRST_NAMES.length]} ${SURNAMES[Math.floor(pick / FIRST_NAMES.length)]}`;
    if (!taken.has(name)) return name;
  }
  return `${FIRST_NAMES[start % FIRST_NAMES.length]} ${SURNAMES[start % SURNAMES.length]} ${taken.size}`;
}
