/**
 * The agents behind the drivers. An agent represents a few drivers and has one opinion of you, 0 to 100, that counts
 * in the talks with all of them. What belongs to one driver, such as rival interest, stays in his DriverAgentProfile.
 */
export type AgentStyle = 'relationship' | 'hard-bargain' | 'pragmatic' | 'ambition-first';

/** Three agents for every style, so a driver keeps the style he already had. */
export const AGENTS: Record<AgentStyle, readonly string[]> = {
  relationship: ['Vera Lindholm', 'Paolo Conti', 'Amara Osei'],
  'hard-bargain': ['Viktor Drach', 'Helen Marsh', 'Bruno Salvi'],
  pragmatic: ['Ingrid Halvorsen', 'Tomas Reyes', 'Claire Fontaine'],
  'ambition-first': ['Dario Belli', 'Naomi Clarke', 'Stefan Kurz'],
};

/** What you do in talks, and how it changes the agent's opinion of you. */
export const OPINION_CHANGE = {
  signed: 8, 'asked-to-wait': -3, withdrawn: -4, declined: -5, pushed: -6, 'talks-ended': -8, lapsed: -10, criticised: -10, 'promise-broken': -15,
} as const;
export type AgentTreatment = keyof typeof OPINION_CHANGE;

export const NEUTRAL_OPINION = 50;
const GOOD_OPINION = 65, BAD_OPINION = 35;

export const agentNameFor = (style: AgentStyle, seed: number): string => AGENTS[style][Math.abs(seed) % AGENTS[style].length];
export const changedOpinion = (opinion: number, treatment: AgentTreatment): number => Math.max(0, Math.min(100, opinion + OPINION_CHANGE[treatment]));
/** Each winter a quarter of the distance to neutral disappears. */
export const opinionAfterWinter = (opinion: number): number => Math.round(NEUTRAL_OPINION + (opinion - NEUTRAL_OPINION) * 0.75);
/** What the opinion does to the price: 5% less at best, 5% more at worst. */
export const opinionPrice = (opinion: number): number => 1 - (opinion - NEUTRAL_OPINION) / NEUTRAL_OPINION * 0.05;
/** 1 for an agent who likes you, -1 for one who does not: a day sooner or later, and an offer more or fewer. */
export const opinionStep = (opinion: number): -1 | 0 | 1 => (opinion >= GOOD_OPINION ? 1 : opinion <= BAD_OPINION ? -1 : 0);

export function opinionLabel(opinion: number): string {
  return ['Does not like working with you.', 'Neutral about you.', 'Likes working with you.'][opinionStep(opinion) + 1];
}

/** "Also represents A, B and C.", with at most three names. */
export function clientsLine(others: readonly string[]): string {
  if (!others.length) return 'Represents nobody else here.';
  const shown = others.slice(0, 3), more = others.length - shown.length;
  const parts = more ? [...shown, `${more} more`] : shown;
  return `Also represents ${parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0]}.`;
}
