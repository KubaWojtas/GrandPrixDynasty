/**
 * Running costs of the team organisation. A front-running team employs far more people and runs a bigger
 * factory than a newcomer, so its fixed costs are much higher: roughly €8M a season for the smallest team
 * up to about €110M for the biggest. Driver salaries and race operations are charged separately.
 */

/** Organisation size is expressed on the car-rating scale (about 75 to 95). */
export function annualOrganisationCost(organisationRating: number): number {
  const rating = Math.max(70, Math.min(99, organisationRating));
  return Math.round(8_000_000 * Math.exp(0.154 * (rating - 77)) / 10_000) * 10_000;
}

/** Share of the organisation cost that is people (salaries of the workforce); the rest is factory and buildings. */
export const PEOPLE_SHARE = 0.7;

export function organisationCostPerRace(organisationRating: number, racesInSeason: number): { people: number; buildings: number } {
  const perRace = annualOrganisationCost(organisationRating) / Math.max(1, racesInSeason);
  return { people: Math.round(perRace * PEOPLE_SHARE), buildings: Math.round(perRace * (1 - PEOPLE_SHARE)) };
}

/** Approximate workforce for the organisation size, for the finance screen. */
export function headcount(organisationRating: number): number {
  return Math.round((300 + Math.max(0, organisationRating - 70) * 50) / 10) * 10;
}

/** The organisation size whose yearly cost equals the given amount (inverse of annualOrganisationCost). */
export function affordableOrganisationRating(annualAmount: number): number {
  return 77 + Math.log(Math.max(1, annualAmount) / 8_000_000) / 0.154;
}

/**
 * Each season the organisation moves halfway towards its target and never jumps. The target is the car's level,
 * capped by what last season's income can carry (at most 55% of it spent on workforce and buildings).
 */
export function nextOrganisationRating(current: number, carRating: number, lastSeasonIncome?: number): number {
  const affordable = lastSeasonIncome === undefined ? carRating : affordableOrganisationRating(lastSeasonIncome * 0.55);
  const target = Math.max(70, Math.min(carRating, affordable));
  return Math.round((current + (target - current) * 0.5) * 10) / 10;
}

/** Bigger teams start a career with bigger reserves: €15M plus a quarter of a season's organisation cost. */
export function startingBudget(organisationRating: number): number {
  return Math.round((15_000_000 + annualOrganisationCost(organisationRating) * 0.25) / 100_000) * 100_000;
}
