/**
 * Pure per-race finance and contract-cost rules. Everything the rule needs is passed in
 * explicitly, so these functions can be tested without Angular or component state. Money is in euros.
 */

/** Guaranteed prize money assumed for every projected race. */
export const PRIZE_FLOOR_PER_RACE = 2_150_000;
const BASE_OPERATING_COST_PER_RACE = 1_350_000;

/** Races in a season can never be treated as zero when spreading an annual figure. */
function races(seasonRaceCount: number): number {
  return Math.max(1, seasonRaceCount);
}

/** Annual amount spread evenly across the season's races, rounded to whole euros. */
export function salaryPerRace(annualSalary: number, seasonRaceCount: number): number {
  return Math.round(annualSalary / races(seasonRaceCount));
}

/** Staff on an expired contract (no races remaining) are paid a 25% premium per race. */
export function staffSalaryPerRace(staff: { annualSalary: number; racesRemaining: number }, seasonRaceCount: number): number {
  return Math.round(staff.annualSalary / races(seasonRaceCount) * (staff.racesRemaining <= 0 ? 1.25 : 1));
}

/** Operating cost per race falls 0.3% for every Sporting Director rating point above 60. */
export function operatingCostPerRace(sportingDirectorRating: number): number {
  return Math.round(BASE_OPERATING_COST_PER_RACE * (1 - Math.max(0, sportingDirectorRating - 60) * 0.003));
}

export type MerchandiseInputs = {
  fanPopularity: number;
  sponsorBrandImage: number;
  merchandiseLevel: number;
  appeal: number;
  teamReputation: number;
};
export function merchandiseRevenue(i: MerchandiseInputs): number {
  return Math.round(
    (25_000 + i.fanPopularity * 1_800 + i.sponsorBrandImage * 700 + i.merchandiseLevel * 95_000 + i.appeal * 1_200) *
      (0.85 + i.teamReputation / 300)
  );
}

/** Raw total of base payments, used on the sponsorship screen. */
export function totalBasePayments(deals: ReadonlyArray<{ basePayment: number }>): number {
  return deals.reduce((sum, deal) => sum + deal.basePayment, 0);
}

/**
 * Base payments as counted in the next-race projection: each deal is sanitised
 * (missing/NaN -> 0, rounded, never negative), unlike `totalBasePayments`.
 */
export function projectedGuaranteedSponsorship(deals: ReadonlyArray<{ basePayment: number }>): number {
  return deals.reduce((sum, deal) => sum + Math.max(0, Math.round(deal.basePayment || 0)), 0);
}

export function totalPerformanceBonuses(deals: ReadonlyArray<{ performanceBonus: number }>): number {
  return deals.reduce((sum, deal) => sum + deal.performanceBonus, 0);
}

/** €100k per race for every academy driver still below their potential. */
export function academyProgrammeCost(roster: ReadonlyArray<{ rating: number; potential: number }>): number {
  return roster.filter((driver) => driver.rating < driver.potential).length * 100_000;
}

/** Renewing a driver costs 15% of their current annual salary. */
export function contractRenewalCost(currentAnnualSalary: number): number {
  return Math.round(currentAnnualSalary * 0.15);
}

/**
 * Buying a driver out of a contract costs 35% of salary (nearest 10k). Free agents, and drivers whose
 * contract ends within one season, cost nothing.
 */
export function driverMarketBuyout(
  driver: { currentTeam: string; racesRemaining: number; annualSalary: number },
  seasonRaceCount: number
): number {
  return driver.currentTeam === 'Free Agent' || driver.racesRemaining <= seasonRaceCount
    ? 0
    : buyoutFee(driver.annualSalary);
}

/** The buyout rate: 35% of a salary, rounded to the nearest €10k. */
export function buyoutFee(annualSalary: number): number {
  return Math.round(annualSalary * 0.35 / 10_000) * 10_000;
}

export function netChange(income: number, expenses: number): number {
  return income - expenses;
}
