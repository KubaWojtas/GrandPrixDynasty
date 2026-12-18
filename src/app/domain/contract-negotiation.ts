/**
 * Salary negotiation for driver and staff contracts. Pure functions: no Angular, no component state.
 *
 * The player offers an annual salary and a contract length. The other side has a demand (what they ask for at
 * their preferred length) and a hidden floor (the least they would sign for). Each offer gets one of four replies:
 *  - accept: the offer meets what they currently ask;
 *  - counter, close: the offer clears their floor, so they meet you partway ("make it €1.2m");
 *  - counter, gap: the offer is short; they come down a little and lose some patience;
 *  - counter, lowball: far too low; they do not move and lose patience twice as fast;
 *  - walk away: out of patience. A short offer after a "final" counter ends the talks.
 * Asking for a length they do not want raises the price by 3% per year of difference.
 */

export type ContractTerms = { salary: number; years: number };

export type OfferTone = 'accepted' | 'close' | 'gap' | 'lowball' | 'walked-away';

export type OfferReply = {
  tone: OfferTone;
  /** Their counter-proposal; absent when they accept or walk away. */
  counter?: ContractTerms & { final: boolean };
  /** Patience left after this offer. */
  patience: number;
  /** How far they have come down from their demand (0 = not at all, 1 = all the way to their floor). */
  concession: number;
};

/** Salary steps the UI and counters use: €25k below €1m, €50k below €5m, €100k below €15m, €250k above. */
export function salaryStep(salary: number): number {
  return salary < 1_000_000 ? 25_000 : salary < 5_000_000 ? 50_000 : salary < 15_000_000 ? 100_000 : 250_000;
}

/** Rounds a salary to its step; `up` rounds a counter-offer up so it never undercuts what was said. */
export function roundSalary(salary: number, up = false): number {
  const step = salaryStep(salary);
  const value = (up ? Math.ceil(salary / step) : Math.round(salary / step)) * step;
  return Math.max(step, value);
}

/** Price multiplier for a contract length away from the preferred one: +3% per year of difference. */
export function lengthPremium(years: number, preferredYears: number): number {
  return 1 + 0.03 * Math.abs(years - preferredYears);
}

/**
 * The least they would sign for, as a share of their demand: 0.80 to 0.93. Loyal people and those with less
 * bargaining power (leverage 0 to 1) accept less.
 */
export function floorRatio(loyalty: number, leverage: number): number {
  return Math.max(0.8, Math.min(0.93, 0.88 - (loyalty - 50) * 0.002 + leverage * 0.05));
}

/** How many offers they will hear before walking away: 2 to 5, more for loyal people and patient agents. */
export function startingPatience(loyalty: number, agentPatience = 0): number {
  return Math.max(2, Math.min(5, 3 + (loyalty >= 65 ? 1 : loyalty < 35 ? -1 : 0) + (agentPatience >= 6 ? 1 : agentPatience <= -5 ? -1 : 0)));
}

/** What they ask for right now at a given length, after any concessions so far. */
export function currentAsk(demand: number, floor: number, concession: number, years: number, preferredYears: number): number {
  const premium = lengthPremium(years, preferredYears);
  return roundSalary((demand - (demand - demand * floor) * Math.min(1, concession)) * premium, true);
}

/** How far each kind of offer moves them toward their floor. A lowball moves them nowhere. */
const CONCESSION_STEP: Record<'close' | 'gap' | 'lowball', number> = { close: 0.4, gap: 0.2, lowball: 0 };

/**
 * Their reply to an offer.
 * @param demand their asking salary at the preferred length
 * @param floor their floor as a share of demand (see floorRatio)
 * @param concession how far they have already come down (0 to 1)
 * @param patience offers left before they walk away
 * @param finalWarning true if their last counter was "final": a further short offer ends the talks
 */
export function replyToOffer(i: {
  offer: ContractTerms;
  demand: number;
  floor: number;
  preferredYears: number;
  concession: number;
  patience: number;
  finalWarning?: boolean;
}): OfferReply {
  const premium = lengthPremium(i.offer.years, i.preferredYears);
  const ask = currentAsk(i.demand, i.floor, i.concession, i.offer.years, i.preferredYears);
  if (i.offer.salary >= ask * 0.985) return { tone: 'accepted', patience: i.patience, concession: i.concession };

  const floorSalary = i.demand * i.floor * premium;
  const tone: 'close' | 'gap' | 'lowball' = i.offer.salary >= floorSalary ? 'close' : i.offer.salary >= floorSalary * 0.8 ? 'gap' : 'lowball';
  const patience = i.patience - (tone === 'lowball' ? 2 : 1);
  if (tone !== 'close' && (patience < 0 || i.finalWarning)) return { tone: 'walked-away', patience: Math.max(0, patience), concession: i.concession };

  const concession = Math.min(1, i.concession + CONCESSION_STEP[tone]);
  const newAsk = currentAsk(i.demand, i.floor, concession, i.offer.years, i.preferredYears);
  // A close offer is met at least halfway; the counter never drops to the offer itself.
  const counterSalary = tone === 'close' ? Math.min(newAsk, roundSalary((i.offer.salary + ask) / 2, true)) : newAsk;
  if (counterSalary <= i.offer.salary) return { tone: 'accepted', patience: i.patience, concession };
  // Two years or more away from what they want: they also push the length one year toward their preference.
  const counterYears = Math.abs(i.offer.years - i.preferredYears) >= 2 ? i.offer.years + Math.sign(i.preferredYears - i.offer.years) : i.offer.years;
  return { tone, counter: { salary: counterSalary, years: counterYears, final: patience <= 0 }, patience: Math.max(0, patience), concession };
}

/**
 * How the agreed salary compares with their demand at that length: above 0 is generous, below 0 is a bargain.
 * Used for relationship effects after signing.
 */
export function generosity(agreed: ContractTerms, demand: number, preferredYears: number): number {
  return agreed.salary / (demand * lengthPremium(agreed.years, preferredYears)) - 1;
}

/** Total salary over the contract. */
export function contractValue(terms: ContractTerms): number {
  return terms.salary * terms.years;
}

/**
 * Contract length a driver wants: security-minded drivers want long deals, flexible ones short deals.
 * 1 to 5 years.
 */
export function preferredDriverYears(ambition?: string, trait?: string): number {
  const base = ambition === 'stability' ? 4 : ambition === 'flexibility' ? 2 : 3;
  const shift = trait === 'fickle' ? -1 : trait === 'resilient' || trait === 'model-citizen' ? 1 : 0;
  return Math.max(1, Math.min(5, base + shift));
}

/** Contract length a staff member wants: the best want short deals to keep their options open. 1 to 4 years. */
export function preferredStaffYears(rating: number): number {
  return rating >= 88 ? 2 : rating < 76 ? 4 : 3;
}

/**
 * What a driver's agent asks for in a renewal, per year at the preferred length.
 * @param currentSalary the salary on the current contract
 * @param ratingSalary the market rate for the driver's rating
 * @param leverage the agent's leverage (0 relationship-led, 12 hard bargainer)
 * @param demandMultiplier the agent's demand multiplier (1 = neutral; rises after rejected offers)
 * @param rivalInterest rival interest, 0 to 100
 * @param loyalty the driver's trust in the team, 0 to 100
 * @param morale the driver's morale, 0 to 100
 * @param salaryAdjustment personality salary shift from the terms on offer (e.g. +0.035)
 * @param packageAdjustment personality points from the non-salary terms; each point is worth 0.4% of salary
 */
export function driverRenewalDemand(i: {
  currentSalary: number;
  ratingSalary: number;
  leverage: number;
  demandMultiplier: number;
  rivalInterest: number;
  loyalty: number;
  morale: number;
  salaryAdjustment: number;
  packageAdjustment: number;
}): number {
  const base = Math.max(i.currentSalary * 1.03, i.ratingSalary);
  const factor = 1 + i.leverage / 100 + (i.demandMultiplier - 1) * 0.5 + i.rivalInterest / 1000 - (i.loyalty - 50) / 400
    + (i.morale < 40 ? 0.04 : 0) + i.salaryAdjustment - i.packageAdjustment * 0.004;
  return roundSalary(base * Math.max(0.85, Math.min(1.4, factor)), true);
}

/**
 * What a staff member asks for. A new hire asks for the listed salary; a renewal asks for a rise that grows with
 * rating and shrinks with loyalty.
 */
export function staffContractDemand(i: { salary: number; rating: number; loyalty: number; renewal: boolean }): number {
  if (!i.renewal) return roundSalary(i.salary, true);
  const factor = 1.04 + Math.max(0, i.rating - 80) * 0.004 - (i.loyalty - 60) / 500;
  return roundSalary(i.salary * Math.max(1, factor), true);
}

// ---------------------------------------------------------------------------------------------------------------
// Sponsor deals: the same talks in the other direction. The team asks for a guaranteed amount per year; the
// sponsor opens with an offer and will go up to a hidden ceiling. Asking for more than they can pay costs patience.
// ---------------------------------------------------------------------------------------------------------------

/** Rounds down to the salary step, so a sponsor's counter never promises more than it said. */
export function roundDown(amount: number): number {
  const step = salaryStep(amount);
  return Math.max(step, Math.floor(amount / step) * step);
}

/**
 * The most a sponsor will pay, as a multiple of its opening offer: 1.04 to 1.30. A good brand fit, a happy
 * partner, a good relationship and rival bidding raise it.
 */
export function sponsorCeilingRatio(i: { fit: number; satisfaction: number; relationship: number; biddingHeat: number; relationshipWeight: number }): number {
  const ratio = 1.12 + (i.fit - 50) * 0.002 + (i.satisfaction - 60) * 0.0015 * i.relationshipWeight
    + (i.relationship - 60) * 0.001 * i.relationshipWeight + (i.biddingHeat - 50) * 0.001;
  return Math.max(1.04, Math.min(1.3, ratio));
}

/** What the sponsor offers right now at a given length, after any concessions so far. */
export function currentBid(opening: number, ceiling: number, concession: number, years: number, preferredYears: number): number {
  return roundDown((opening + (opening * ceiling - opening) * Math.min(1, concession)) / lengthPremium(years, preferredYears));
}

/**
 * The sponsor's reply to what the team asks for.
 * @param ask the guaranteed amount per year and the length the team asks for
 * @param opening the sponsor's opening offer per year, at its preferred length
 * @param ceiling the sponsor's ceiling as a multiple of the opening offer (see sponsorCeilingRatio)
 */
export function replyToAsk(i: {
  ask: ContractTerms;
  opening: number;
  ceiling: number;
  preferredYears: number;
  concession: number;
  patience: number;
  finalWarning?: boolean;
}): OfferReply {
  const premium = lengthPremium(i.ask.years, i.preferredYears);
  const bid = currentBid(i.opening, i.ceiling, i.concession, i.ask.years, i.preferredYears);
  if (i.ask.salary <= bid * 1.015) return { tone: 'accepted', patience: i.patience, concession: i.concession };

  const ceilingAmount = i.opening * i.ceiling / premium;
  const tone: 'close' | 'gap' | 'lowball' = i.ask.salary <= ceilingAmount ? 'close' : i.ask.salary <= ceilingAmount * 1.2 ? 'gap' : 'lowball';
  const patience = i.patience - (tone === 'lowball' ? 2 : 1);
  if (tone !== 'close' && (patience < 0 || i.finalWarning)) return { tone: 'walked-away', patience: Math.max(0, patience), concession: i.concession };

  const concession = Math.min(1, i.concession + CONCESSION_STEP[tone]);
  const newBid = currentBid(i.opening, i.ceiling, concession, i.ask.years, i.preferredYears);
  // A close ask is met at least halfway; the counter never reaches the ask itself.
  const counterAmount = tone === 'close' ? Math.max(newBid, roundDown((i.ask.salary + bid) / 2)) : newBid;
  if (counterAmount >= i.ask.salary) return { tone: 'accepted', patience: i.patience, concession };
  const counterYears = Math.abs(i.ask.years - i.preferredYears) >= 2 ? i.ask.years + Math.sign(i.preferredYears - i.ask.years) : i.ask.years;
  return { tone, counter: { salary: counterAmount, years: counterYears, final: patience <= 0 }, patience: Math.max(0, patience), concession };
}
