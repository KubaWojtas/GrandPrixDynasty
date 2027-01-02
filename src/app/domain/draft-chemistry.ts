/** People who really worked together make a drafted team stronger. Pure functions on the picks and the facts in the catalogue. */
import type { DraftCard, DraftCatalogue, DraftPicks, DraftRole } from './draft-picks';
import { draftCar, REAL_TEAM_CHEMISTRY } from './draft-season';
import { surname } from './storylines';

export { REAL_TEAM_CHEMISTRY };

/** Two people in the team who strengthen or weaken it, by so many rating points for the whole team. */
export type ChemistryLink = { from: 'driver1' | 'driver2'; to: 'driver2' | 'engine' | 'principal'; points: number; text: string };

/** The name for in a sentence: nobody is called Jr. */
const short = (name: string): string => surname(name.replace(/ Jr\.$/, ''));
/** From this rating on, a driver wants to be number one. */
const STAR = 94;

function driverLink({ mates }: DraftCatalogue, first: DraftCard, second: DraftCard): ChemistryLink | null {
  const team = mates[[first.name, second.name].sort().join('|')], [a, b] = short(first.name) === short(second.name) ? [first.name, second.name] : [short(first.name), short(second.name)];
  if (team) return { from: 'driver1', to: 'driver2', points: 2, text: `${a} and ${b} were team-mates at ${team}` };
  return first.rating >= STAR && second.rating >= STAR ? { from: 'driver1', to: 'driver2', points: -2, text: `${a} and ${b} both want to be number one` } : null;
}
/** How well a driver knows an engine or a principal. An engine can come from several teams. */
function knows({ careers }: DraftCatalogue, from: 'driver1' | 'driver2', driver: DraftCard, to: 'engine' | 'principal', card: DraftCard): ChemistryLink | null {
  const teams = careers[driver.name] ?? {}, name = short(driver.name);
  if ([card.team, ...card.teams ?? []].some(team => teams[team]?.includes(card.season))) return { from, to, points: 2, text: `${name} ${to === 'engine' ? 'raced with the' : 'worked with'} ${card.name} in ${card.season}` };
  return teams[card.team] ? { from, to, points: 1, text: `${name} drove for ${card.team}, but not in ${card.season}` } : null;
}

/** Every link in this team. An engine or principal who knows both drivers counts once, and the reserve makes no links. */
export function chemistryLinks(catalogue: DraftCatalogue, picks: DraftPicks): ChemistryLink[] {
  const { driver1, driver2 } = picks, links = [driver1 && driver2 ? driverLink(catalogue, driver1, driver2) : null];
  for (const to of ['engine', 'principal'] as const) {
    const card = picks[to], [first, second] = (['driver1', 'driver2'] as const).map(from => card && picks[from] ? knows(catalogue, from, picks[from], to, card) : null);
    links.push((second?.points ?? 0) > (first?.points ?? 0) ? second : first);
  }
  return links.filter(link => link !== null);
}
export const chemistry = (catalogue: DraftCatalogue, picks: DraftPicks): number => chemistryLinks(catalogue, picks).reduce((sum, { points }) => sum + points, 0);
/** What this card would bring to the team. */
export const cardLink = (catalogue: DraftCatalogue, picks: DraftPicks, role: DraftRole, card: DraftCard): ChemistryLink | null =>
  chemistryLinks(catalogue, { ...picks, [role]: card }).find(link => link.to === role) ?? null;
/** How strong the team is so far, chemistry included: the two drivers, and the car as far as it is picked. */
export function teamRating(catalogue: DraftCatalogue, picks: DraftPicks): number | null {
  const { driver1, driver2, engine, principal } = picks, drivers = [driver1, driver2].filter(card => card !== undefined);
  if (!drivers.length) return null;
  const crew = drivers.reduce((sum, card) => sum + card.rating, 0) / drivers.length, car = engine && (principal ? draftCar({ engine, principal }).rating : engine.rating);
  return Math.round(car ? (crew + car) / 2 : crew) + chemistry(catalogue, picks);
}
export const signed = (points: number): string => points > 0 ? `+${points}` : points < 0 ? `−${-points}` : '0';
