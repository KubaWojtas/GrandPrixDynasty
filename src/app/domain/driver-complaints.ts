/**
 * Why a driver complains to the press after a race. A complaint always has a reason from the race itself;
 * tension in the garage only decides whether he says it out loud.
 */
export const COMPLAINT_REASONS = ['contact', 'failure', 'tyres', 'places', 'teammate'] as const;
export type ComplaintReason = typeof COMPLAINT_REASONS[number];

/** Races a driver keeps quiet after a complaint. */
export const COMPLAINT_REST = 4;

/** Places lost from the grid, or behind his teammate, before he makes a point of it. */
const MANY_PLACES = 6;

export interface ComplaintRace {
  results: { name: string; position: number; status: string; points: number }[];
  /** Grid position per driver. */
  grid: Record<string, number>;
  events: string[];
}

/** The reasons this race gave `driver` to complain, the strongest first. */
export function complaintReasons(driver: string, teammate: string, race: ComplaintRace): ComplaintReason[] {
  const own = race.results.find(result => result.name === driver);
  const other = race.results.find(result => result.name === teammate);
  if (!own) return [];
  const finished = own.status === 'Finished' && own.position > 0;
  const happened = (pattern: RegExp) => race.events.some(event => event.includes(driver) && pattern.test(event));
  const reasons: ComplaintReason[] = [];
  if (race.events.some(event => event.startsWith('TEAMMATE CONTACT') && event.includes(driver) && event.includes(teammate))) reasons.push('contact');
  if (!finished && happened(/ failure/i)) reasons.push('failure');
  if (happened(/critically worn tyres/i)) reasons.push('tyres');
  if (finished && own.position - (race.grid[driver] ?? own.position) >= MANY_PLACES) reasons.push('places');
  if (finished && other && other.points > 0 && own.points === 0 && own.position - other.position >= MANY_PLACES) reasons.push('teammate');
  return reasons;
}

/** The story in the press for a reason. `pick` chooses between the two versions. */
export function complaintMail(reason: ComplaintReason, facts: { driver: string; teammate: string; race: string }, pick: number): { subject: string; body: string } {
  const { driver, teammate, race } = facts;
  const stories: Record<ComplaintReason, [string, string][]> = {
    contact: [
      [`${driver} blames ${teammate} for their contact`, `The two cars touched during the ${race}, and ${driver} did not keep it inside the team. "There was no need for that move," he told reporters. "Someone has to set the rules between us."`],
      [`${driver}: "That is not how teammates race"`, `After the contact with ${teammate} in the ${race}, ${driver} spoke to the press before he spoke to you. He wants to know whose side the team is on.`],
    ],
    failure: [
      [`${driver} loses patience with the car's reliability`, `His ${race} ended with a mechanical failure. "I can only drive a car that finishes," ${driver} said on television.`],
      [`${driver}: "We gave this one away ourselves"`, `${driver} had to park the car in the ${race} after a failure, and openly asked whether the factory is checking its parts well enough.`],
    ],
    tyres: [
      [`${driver} says he was left out too long`, `Worn-out tyres gave him a puncture in the ${race}. "I could feel it coming, and we stayed out," ${driver} said about the pit wall.`],
      [`${driver} questions the pit wall`, `A puncture on old tyres ruined his ${race}. ${driver} told the press that the call to stop should have come much earlier.`],
    ],
    places: [
      [`${driver} unhappy after falling through the field`, `He finished the ${race} far behind his place on the grid. "We went backwards all afternoon, and I had no answer," ${driver} said.`],
      [`${driver}: "Our race pace is not good enough"`, `After losing many places in the ${race}, ${driver} said in public that the team prepares for qualifying and forgets the race.`],
    ],
    teammate: [
      [`${driver} wonders if both cars are equal`, `${teammate} scored points in the ${race} while ${driver} finished well behind. "Same team, two very different cars today," he told reporters.`],
      [`${driver} asks for the same support as ${teammate}`, `While ${teammate} took points in the ${race}, ${driver} was nowhere near them. He hinted that one side of the garage gets more attention.`],
    ],
  };
  const versions = stories[reason];
  const [subject, body] = versions[pick % versions.length];
  return { subject, body: `${body} You can back him, give a measured answer, or criticise him in public. The board is watching how you handle it.` };
}
