import type { SponsorTarget } from '../app.models';
import { carSeconds, signedSeconds } from './car-seconds';
import { startingBudget } from './team-costs';

type Team = { name: string; color: string; rating: number; reliability: number; drivers: readonly { name: string; rating: number }[] };
export type PickerTeam<T extends Team> = { team: T; place: string; drivers: { name: string; rating: number }[]; budget: number; sponsorWants: string; gap: string };

/** What the sponsors of a new career ask for. A faster car means a harder target. */
export function startingSponsorTarget(teamRating: number): SponsorTarget {
  return teamRating >= 88 ? 'podium' : teamRating >= 82 ? 'top5' : 'points';
}

const WANTS: Record<SponsorTarget, string> = { podium: 'A podium', top5: 'A top five', points: 'Points' };
const ordinal = (place: number): string => `${place}${['th', 'st', 'nd', 'rd'][place] ?? 'th'}`;

/** The teams on the team picker, fastest car first. Teams with the same car rating share a place. */
export function pickerTeams<T extends Team>(teams: readonly T[]): PickerTeam<T>[] {
  const best = Math.max(...teams.map(team => team.rating));
  return [...teams].sort((a, b) => b.rating - a.rating).map(team => ({
    team,
    place: ordinal(1 + teams.filter(other => other.rating > team.rating).length),
    drivers: [...team.drivers].sort((a, b) => b.rating - a.rating),
    gap: team.rating === best ? 'Fastest' : signedSeconds(carSeconds(best - team.rating)),
    budget: startingBudget(team.rating),
    sponsorWants: WANTS[startingSponsorTarget(team.rating)]
  }));
}
