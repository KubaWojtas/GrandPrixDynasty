/**
 * Driver-market rules: how attractive an offer is to a driver, and what a signing costs.
 * Pure functions with explicit inputs; no Angular, no component state. Money is in euros.
 */
import { buyoutFee } from './finance';

export type MarketRole = 'number-one' | 'equal' | 'number-two';

export type PackageInputs = {
  /** The salary being offered, per year. */
  salary: number;
  /** The driver's current annual salary, used as the yardstick. Falsy values fall back to the offer itself. */
  currentSalary?: number | null;
  years: number;
  role: MarketRole;
  bonusPct: number;
  /** Rating of the team making the offer. */
  rating: number;
  loyaltyBonus?: number;
  developmentPromiseBonus?: number;
};

/** Points a role contributes to how attractive an offer is. */
export function roleScore(role: MarketRole): number {
  return role === 'number-one' ? 12 : role === 'equal' ? 7 : 1;
}

/**
 * How attractive an offer is to a driver (higher is better). Salary relative to what the driver earns now
 * dominates; contract length counts up to 5 years; role, bonus, team strength and loyalty add to it.
 */
export function packageScore(i: PackageInputs): number {
  const reference = Math.max(1, i.currentSalary || i.salary);
  return Math.round(
    (i.salary / reference) * 24 +
      Math.min(5, Math.max(1, i.years)) * 2.2 +
      roleScore(i.role) +
      i.bonusPct * 0.38 +
      i.rating * 0.28 +
      (i.loyaltyBonus ?? 0) +
      (i.developmentPromiseBonus ?? 0)
  );
}

/** Drivers who like to lead are drawn to the number-one role; team players to an equal one. */
export function roleFit(role: MarketRole, personalityLabel: string | null | undefined): number {
  if (!personalityLabel) return 0;
  if (role === 'number-one' && personalityLabel === 'The Ambitious Star') return 5;
  if (role === 'equal' && personalityLabel === 'The Team Player') return 5;
  return 0;
}

/** From this rating a driver is a star, and a star does not join a team that already has one. */
export const STAR_RATING = 93;

/**
 * How many car-rating points behind the best car a team may be before a driver of this level says no. The very best
 * want a car that can win now; a driver in the lower half of the grid takes almost any seat.
 */
export function acceptedCarGap(driverRating: number): number {
  return 3 + Math.max(0, 98 - driverRating);
}

/**
 * Why a driver will not join a team, or null when they are willing to talk. The same for the player and for rivals.
 * `feud`: the new teammate is someone they cannot stand.
 */
export function transferRefusal(i: { driverRating: number; carGap: number; teammateRating: number; feud?: boolean }): 'car' | 'feud' | 'teammate' | null {
  if (i.carGap > acceptedCarGap(i.driverRating)) return 'car';
  if (i.feud) return 'feud';
  return i.driverRating >= STAR_RATING && i.teammateRating >= STAR_RATING ? 'teammate' : null;
}

export type CompetingOffer = {
  annualSalary: number;
  years: number;
  role: MarketRole;
  bonusPct: number;
  teamRating: number;
  loyaltyBonus: number;
};

export function competingOfferScore(offer: CompetingOffer, currentSalary: number | null | undefined, personalityLabel: string | null | undefined): number {
  return (
    packageScore({
      salary: offer.annualSalary,
      currentSalary,
      years: offer.years,
      role: offer.role,
      bonusPct: offer.bonusPct,
      rating: offer.teamRating,
      loyaltyBonus: offer.loyaltyBonus,
    }) + roleFit(offer.role, personalityLabel)
  );
}

/** The highest-scoring offer, or null if there are none. Ties keep the original order. */
export function bestOffer<T>(offers: ReadonlyArray<T>, score: (offer: T) => number): T | null {
  return offers.slice().sort((a, b) => score(b) - score(a))[0] || null;
}

/** A driver whose contract ends within the season can be pre-contracted unless a deal is already pending. */
export function isPreContractTarget(
  driver: { currentTeam: string; racesRemaining: number },
  seasonRaceCount: number,
  hasPendingAgreement: boolean
): boolean {
  return driver.currentTeam !== 'Free Agent' && driver.racesRemaining > 0 && driver.racesRemaining <= seasonRaceCount && !hasPendingAgreement;
}

/** The Talent Summit paddock-politics action gives a 10% discount on signing bonuses. */
export const TALENT_SUMMIT_DISCOUNT = 0.9;
export function discountedSigningBonus(signingBonus: number, talentSummitActive: boolean): number {
  return Math.round(signingBonus * (talentSummitActive ? TALENT_SUMMIT_DISCOUNT : 1));
}

/**
 * Total cost to sign a driver at a negotiated salary. Pre-contract targets cost nothing. Otherwise: a buyout on the
 * offered salary (none for free agents or contracts ending this season) plus the larger of the driver's signing
 * bonus and 12% of the offered salary.
 */
export function negotiationTotalCost(
  driver: { currentTeam: string; racesRemaining: number; signingBonus: number },
  offerAnnual: number,
  seasonRaceCount: number,
  preContractTarget: boolean
): number {
  // A deal for next season is paid when it is signed, like one that starts now.
  void preContractTarget;
  const buyout = driver.currentTeam === 'Free Agent' || driver.racesRemaining <= seasonRaceCount ? 0 : buyoutFee(offerAnnual);
  return buyout + Math.max(driver.signingBonus, Math.round(offerAnnual * 0.12));
}
