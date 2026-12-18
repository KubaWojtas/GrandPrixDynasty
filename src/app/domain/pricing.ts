/**
 * Pure pricing rules: salaries, fees and costs that depend only on their inputs.
 * No Angular, no component state. Money is in euros.
 */
import type { StaffRole } from '../app.models';

/** One salary table for every place a driver's market value is needed. */
const SALARY_TIERS: ReadonlyArray<readonly [minRating: number, salary: number]> = [
  [92, 14_000_000],
  [89, 11_000_000],
  [86, 8_500_000],
  [83, 6_500_000],
  [80, 5_000_000],
  [76, 3_500_000],
];
const BASE_SALARY = 2_500_000;

export function salaryForRating(rating: number): number {
  for (const [minRating, salary] of SALARY_TIERS) if (rating >= minRating) return salary;
  return BASE_SALARY;
}

/** Hiring, renewing or retaining staff and commercial specialists costs 10% of annual salary. */
export const STAFF_FEE_RATE = 0.10;
export function staffFee(annualSalary: number): number {
  return Math.round(annualSalary * STAFF_FEE_RATE);
}

export function academyRecruitmentCost(prospect: { rating: number }): number {
  return Math.round((350_000 + Math.max(0, prospect.rating - 60) * 32_500) / 10_000) * 10_000;
}

export function rivalAcademyRecruitmentCost(prospect: { rating: number; potential: number }): number {
  return Math.round((500_000 + Math.max(0, prospect.rating - 55) * 42_000 + Math.max(0, prospect.potential - 75) * 18_000) / 10_000) * 10_000;
}

export function driverScoutCost(level: 'quick' | 'full'): number {
  return level === 'full' ? 250_000 : 100_000;
}

export function staffAmbitionCost(role: StaffRole): number {
  return role === 'technicalDirector' ? 400_000 : role === 'raceEngineer' ? 250_000 : 200_000;
}

export function sponsorActivationCost(kind: 'social' | 'hospitality' | 'appearance'): number {
  return { social: 25_000, hospitality: 100_000, appearance: 60_000 }[kind];
}

export function sponsorClauseLabel(clause: 'podium' | 'top5' | 'points'): string {
  return clause === 'podium' ? 'Podium finish' : clause === 'top5' ? 'Top-five finish' : 'Points finish';
}

export type AgentChoice = 'reserve-seat' | 'f1-pathway' | 'development' | 'salary';
/** `agent` is undefined for juniors without representation, which costs nothing to negotiate. */
export function academyAgentNegotiationCost(agent: { annualSupport: number } | undefined, choice: AgentChoice): number {
  if (!agent) return 0;
  return choice === 'salary' ? Math.max(150_000, agent.annualSupport * 1.5)
    : choice === 'development' ? 250_000
    : choice === 'reserve-seat' ? 150_000
    : 100_000;
}

export function staffProtegeSalary(protege: { rating: number }): number {
  return Math.round((1_000_000 + Math.max(0, protege.rating - 60) * 75_000) / 100_000) * 100_000;
}

export function rivalStaffSalary(target: { annualSalary: number }): number {
  return Math.round(target.annualSalary / 100_000) * 100_000;
}

export function constructorPreviewBudget(team: { rating: number }): number {
  return team.rating >= 92 ? 220_000_000 : team.rating >= 89 ? 190_000_000 : team.rating >= 85 ? 160_000_000 : team.rating >= 81 ? 135_000_000 : 115_000_000;
}
