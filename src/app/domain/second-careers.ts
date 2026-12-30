/**
 * What drivers do after they stop: some only take a break and race again years later, others work in the paddock.
 * Pure functions; the caller supplies the seeded rolls.
 */
import type { DriverCareerProfile } from '../app.models';
import { winterDecline } from './driver-ageing';
import { isStaffRole, type StaffRoleKey } from './staff-roles';

/** How a driver stopped: a break, his own choice, or for good (injured, or a farewell he announced). */
export type RaceExit = 'break' | 'choice' | 'final';
const BREAKS = [
  'He stops for now to be with his family. He does not rule out a return.',
  'He is worn out after years of travelling and takes a break from racing.',
  'He wants to race in other series for a while. He does not rule out a return.',
];

/** 'break' when a driver in his prime steps away for a while. About one driver every four seasons. */
export function breakReason(i: { age: number; hasSeat: boolean; roll: number }): 'break' | '' {
  return i.hasSeat && i.age >= 24 && i.age <= 34 && i.roll < 0.015 ? 'break' : '';
}
export function breakText(seed: number): string { return BREAKS[seed % BREAKS.length]; }

/** The chance in one winter that a driver who stopped wants to race again. */
export function comebackChance(i: { exit?: RaceExit; age: number; yearsAway: number }): number {
  if (i.exit === 'break') return i.age <= 38 && i.yearsAway >= 2 && i.yearsAway <= 6 ? 0.35 : 0;
  return i.exit === 'choice' && i.age <= 41 && i.yearsAway >= 1 && i.yearsAway <= 3 ? 0.05 : 0;
}
/** Below this rating no team would give him a seat again. */
export const COMEBACK_MIN_RATING = 70;
/** His rating after the years away: age counts as for anybody, and without racing he gets slower. */
export function comebackRating(rating: number, ageWhenStopped: number, yearsAway: number): number {
  let left = rating - Math.min(4, yearsAway);
  for (let year = 1; year <= yearsAway; year++) left -= winterDecline(ageWhenStopped + year, 0.5);
  return Math.round(left);
}

/** The jobs a former driver knows enough about: running a race weekend, not designing a car. */
export const PADDOCK_JOBS: readonly StaffRoleKey[] = ['sportingDirector', 'headOfStrategy'];
/** Does somebody who stopped racing want a job at a team this winter? */
export function wantsPaddockJob(i: { exit?: RaceExit; yearsAway: number; seasons: number; age: number; roll: number }): boolean {
  return i.exit !== 'break' && i.yearsAway >= 1 && i.yearsAway <= 6 && i.seasons >= 4 && i.age <= 60 && i.roll < 0.25;
}
/** How good the person is at the job, 66 to 90: more seasons on the grid help. */
export function paddockRating(seasons: number, seed: number): number { return 66 + Math.min(16, seasons) + seed % 9; }

type SecondCareer = Pick<DriverCareerProfile, 'paddockTeam' | 'paddockRole' | 'exit' | 'retiredYear' | 'retiredTeam' | 'retiredRating' | 'returnedYear' | 'legacyRole' | 'legacyTrust' | 'legacyTeam'
  | 'staffCareerRating' | 'staffCareerYears' | 'staffCareerProgress' | 'staffCareerLastReviewYear' | 'staffCareerRivalOffer'>;
const ROLES = ['unassigned', 'ambassador', 'mentor', 'driverCoach', 'academyDirector', 'sportingDirector', 'teamPrincipal'];
/** The part of a saved profile about life after racing. Anything that does not fit is left out. */
export function cleanSecondCareer(saved: any): SecondCareer {
  const number = (value: unknown, low: number, high: number) => Number.isFinite(value) ? Math.max(low, Math.min(high, Math.round(value as number))) : undefined;
  const text = (value: unknown) => typeof value === 'string' ? value.slice(0, 100) : undefined;
  const offer = saved.staffCareerRivalOffer;
  const found: SecondCareer = {
    paddockTeam: text(saved.paddockTeam), paddockRole: isStaffRole(saved.paddockRole) ? saved.paddockRole : undefined,
    exit: ['break', 'choice', 'final'].includes(saved.exit) ? saved.exit : undefined,
    retiredYear: number(saved.retiredYear, 2000, 2200), retiredTeam: text(saved.retiredTeam), retiredRating: number(saved.retiredRating, 1, 99), returnedYear: number(saved.returnedYear, 2000, 2200),
    legacyRole: ROLES.includes(saved.legacyRole) ? saved.legacyRole : undefined, legacyTrust: number(saved.legacyTrust, 0, 100), legacyTeam: text(saved.legacyTeam),
    staffCareerRating: number(saved.staffCareerRating, 1, 99), staffCareerYears: number(saved.staffCareerYears, 0, 60),
    staffCareerProgress: number(saved.staffCareerProgress, 0, 100), staffCareerLastReviewYear: number(saved.staffCareerLastReviewYear, 0, 2200),
    staffCareerRivalOffer: offer && typeof offer.team === 'string' && Number.isFinite(offer.salary) && Number.isFinite(offer.year) && ['pending', 'retained', 'accepted', 'declined'].includes(offer.status)
      ? { team: offer.team.slice(0, 100), salary: offer.salary, year: offer.year, status: offer.status } : undefined,
  };
  return Object.fromEntries(Object.entries(found).filter(([, value]) => value !== undefined)) as SecondCareer;
}
