import { ENGINE_POWER } from './circuit-profiles';
import type { StoryScript } from './storylines';
import { engineStory } from './story-rare-engine';
import { fireStory } from './story-rare-fire';
import { starStory } from './story-rare-star';
import { takeoverStory } from './story-rare-takeover';

/** What a rare event knows. */
export interface RareFacts {
  /** The fire: which building, what each way out costs or brings, and how many days the work takes. */
  building: string; rebuild: number; fast: number; insurance: number; days: number; fastDays: number; ownerPays: boolean;
  /** The engine: who leaves, who can replace them and at what price, and the first season with it. */
  supplier: string; strong: string; cheap: string; strongWord: string; cheapWord: string; keeps: boolean; nextYear: number;
  /** The takeover. */
  buyer: string; confidence: number;
  /** The star: whose seat he would take, and what he asks a year. */
  name: string; seatDriver: string; salary: number; lowSalary: number; lowers: boolean;
}
export type RareStory = StoryScript<RareFacts>;

export const RARE_STORIES: Record<string, RareStory> = { 'rare-fire': fireStory, 'rare-engine': engineStory, 'rare-takeover': takeoverStory, 'rare-star': starStory };
/** One season in so many can have this event, when there is a reason for it. */
export const RARE_ODDS: Record<string, number> = { 'rare-fire': 6, 'rare-engine': 6, 'rare-takeover': 3, 'rare-star': 2 };
/** Seasons before the same event can happen again. */
export const RARE_REST_SEASONS = 5;
export const ENGINE_COSTS = { strong: 5_000_000, cheap: 1_000_000, stay: 4_000_000, late: 2_000_000 } as const;
export const TAKEOVER_MONEY = 8_000_000;
export const STAR_YEARS = 2;
export const STAR_LOYAL_SEASONS = 10;
/** What he gets for signing. */
export const starBonus = (salary: number): number => Math.round(salary * 0.12 / 10_000) * 10_000;

/** The other suppliers, the strongest engine first. */
export const otherEngines = (supplier: string): string[] => Object.keys(ENGINE_POWER).filter(name => name !== supplier).sort((a, b) => ENGINE_POWER[b] - ENGINE_POWER[a]);
export function engineWord(from: string, to: string): string {
  const difference = ENGINE_POWER[to] - ENGINE_POWER[from];
  return difference >= 2 ? 'a stronger engine' : difference <= -2 ? 'a weaker engine' : 'an engine that is about as strong';
}
