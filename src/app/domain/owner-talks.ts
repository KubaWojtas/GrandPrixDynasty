import type { BuildingKey } from './buildings';

/**
 * Talks with the owner about a new building. The manager picks an argument and may ask the owner to pay half. The owner
 * looks at their trust in the manager, their own plans for the team, the money and what was already built this season.
 */

export type OwnerMandate = 'growth' | 'profitability' | 'rebuild';
export type BuildingCase = 'performance' | 'future' | 'finance';
export type BuildingFunding = 'team' | 'shared';
export type OwnerAnswer = { answer: 'yes' | 'counter' | 'no'; reason: string };

const YES_SCORE = 50;
const SHARED_PENALTY = 15;
export const BUILDINGS_PER_SEASON = 2;
/** After a no, the owner does not want to talk about buildings for this many days. */
export const DAYS_AFTER_A_NO = 28;

/** The argument that fits the owner's plan for the team, and the one that fits the building. */
const MANDATE_CASE: Record<OwnerMandate, BuildingCase> = { growth: 'performance', profitability: 'finance', rebuild: 'future' };
const BUILDING_CASE: Record<BuildingKey, BuildingCase> = { pitCrew: 'performance', factory: 'performance', windTunnel: 'future', suspensionRig: 'future', engineBench: 'future', simulator: 'finance', cfd: 'finance' };

export const OWNER_WISH: Record<OwnerMandate, string> = {
  growth: 'I want this team to move up, and soon.',
  profitability: 'I look at every euro that leaves this company.',
  rebuild: 'I am building a team for the long run, so I have some patience.',
};

/** What the team itself pays for a building. */
export function teamShare(cost: number, funding: BuildingFunding): number {
  return funding === 'shared' ? Math.round(cost / 2) : cost;
}

export function answerBuildingRequest(i: {
  building: BuildingKey;
  /** The level the building would get, 1 to 3. */
  level: number;
  cost: number;
  cash: number;
  argument: BuildingCase;
  funding: BuildingFunding;
  mandate: OwnerMandate;
  /** Trust of the board and pressure of the investors, 0 to 100. */
  confidence: number;
  pressure: number;
  approvedThisSeason: number;
  /** The manager chose facilities as the season plan. */
  inSeasonPlan: boolean;
}): OwnerAnswer {
  if (teamShare(i.cost, i.funding) > i.cash) return { answer: 'no', reason: 'The team cannot even pay its own part. Come back when the money is there.' };
  if (i.approvedThisSeason >= BUILDINGS_PER_SEASON) return { answer: 'no', reason: 'We have done enough building for one season. Ask me again next year.' };
  const fits = MANDATE_CASE[i.mandate] === i.argument;
  const share = i.cost / Math.max(1, i.cash);
  const money = share <= 0.1 ? 10 : share <= 0.25 ? 4 : share <= 0.5 ? -4 : -15;
  const score = i.confidence * 0.5 - i.pressure * 0.15 + (fits ? 12 : -4) + (BUILDING_CASE[i.building] === i.argument ? 6 : 0)
    + money - (i.level - 1) * 5 - i.approvedThisSeason * 16 + (i.inSeasonPlan ? 10 : 0) - (i.funding === 'shared' ? SHARED_PENALTY : 0);
  if (score >= YES_SCORE) return { answer: 'yes', reason: i.funding === 'shared' ? 'You have convinced me. I will pay half of it myself.' : 'You have convinced me. Build it.' };
  if (i.funding === 'shared' && score + SHARED_PENALTY >= YES_SCORE) return { answer: 'counter', reason: 'It is a good plan, but I will not put my own money in. You may build it if the team pays for everything.' };
  if (i.confidence < 45) return { answer: 'no', reason: 'First show me better results. I do not trust the direction of the team enough to spend this now.' };
  if (i.approvedThisSeason > 0) return { answer: 'no', reason: 'We already started one building this season. One big project at a time.' };
  if (money < 0) return { answer: 'no', reason: 'This takes too big a part of our cash. I will not take that risk.' };
  if (!fits) return { answer: 'no', reason: `That is not what I am looking for. ${OWNER_WISH[i.mandate]}` };
  return { answer: 'no', reason: 'I understand your point, but I am not convinced yet. Give me more results and ask again.' };
}
