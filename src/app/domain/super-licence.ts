/**
 * Super licence eligibility for emergency / race-day cover.
 * Pure functions only: no Angular, no component state, so they can be unit-tested directly.
 * Simplified FIA-style rule: minimum age 18 and at least 40 calculated points.
 */
export const SUPER_LICENCE_MIN_AGE = 18;
export const SUPER_LICENCE_MIN_POINTS = 40;
export const SUPER_LICENCE_MAX_POINTS = 60;

/** The minimum a prospect needs to be scored (AI call-ups, rival academies). */
export type LicenceProspect = { age: number; rating: number; potential: number };

/** A reserve driver on the player's roster, who also accrues experience and practice running. */
export type LicenceReserve = LicenceProspect & {
  experience?: number;
  academySeasons?: number;
  practiceSessions?: number;
};

function clampPoints(raw: number): number {
  return Math.max(0, Math.min(SUPER_LICENCE_MAX_POINTS, Math.round(raw)));
}

/** Points for a prospect with no race-weekend history (used for AI teams' academy graduates). */
export function prospectLicencePoints(prospect: LicenceProspect): number {
  return clampPoints(
    prospect.rating * 0.38 +
      prospect.potential * 0.08 +
      Math.max(0, prospect.age - SUPER_LICENCE_MIN_AGE) * 1.5 +
      5
  );
}

/** Points for one of the player's reserves: adds experience and FP1 practice running. */
export function reserveLicencePoints(reserve: LicenceReserve): number {
  const experience = reserve.experience ?? (reserve.academySeasons ?? 0) * 3;
  return clampPoints(
    reserve.rating * 0.38 +
      reserve.potential * 0.08 +
      Math.max(0, reserve.age - SUPER_LICENCE_MIN_AGE) * 1.5 +
      experience * 1.2 +
      (reserve.practiceSessions ?? 0) * 2.5 +
      5
  );
}

export function hasSuperLicence(reserve: LicenceReserve): boolean {
  return reserve.age >= SUPER_LICENCE_MIN_AGE && reserveLicencePoints(reserve) >= SUPER_LICENCE_MIN_POINTS;
}

export function licenceEligibilityLabel(reserve: LicenceReserve): string {
  if (reserve.age < SUPER_LICENCE_MIN_AGE) return `Age ${reserve.age} · minimum age ${SUPER_LICENCE_MIN_AGE}`;
  const points = reserveLicencePoints(reserve);
  if (points < SUPER_LICENCE_MIN_POINTS) return `Super Licence ${points}/${SUPER_LICENCE_MIN_POINTS}`;
  return `Eligible · ${points} licence points`;
}
