import { body, type LetterPart, type StoryScript } from './storylines';
import { burnoutStory } from './story-staff-burnout';
import { clashStory } from './story-staff-clash';
import { offerStory } from './story-staff-offer';
import { talentStory } from './story-staff-talent';

/** What a staff story knows. */
export interface StaffFacts {
  /** Who tells it, and the job it is about. */
  name: string; job: string;
  /** The rating of whoever tells it. */
  rating: number;
  /** For an assistant: the person who has the job now. */
  boss: string; bossRating: number;
  /** The other person in a clash. */
  other: string; otherJob: string;
  /** The team that wants somebody, the yearly salary it offers and your bonus to match it. */
  rival: string; salary: number; bonus: number;
  trust: number; otherTrust: number; friction: number;
  /** Promises you broke, and the last year you broke or kept one (0 is never). */
  broken: number; brokenYear: number; keptYear: number;
  /** Who can take over for a while, or ''. */
  assistant: string;
  /** There was no training yet this season. */
  canTrain: boolean;
  /** Enough races are left for a trial, or for a rest with a stand-in. */
  canTrial: boolean; canRest: boolean;
  promoteCost: number;
  /** Who writes instead, when there is too little trust, or ''. */
  colleague: string;
}
export type StaffStory = StoryScript<StaffFacts>;

export const STAFF_STORIES: Record<string, StaffStory> = {
  'staff-offer': offerStory, 'staff-clash': clashStory, 'staff-talent': talentStory, 'staff-burnout': burnoutStory,
};
export const TRIAL_RACES = 5;
export const REST_RACES = 6;
export const HELP_COST = 1_500_000;
/** What a promise says on the Staff page. */
export const STAFF_PROMISES = { training: 'A training programme', say: 'More say in the plans: back their plan or support their wish' } as const;
export type StaffPromiseType = keyof typeof STAFF_PROMISES;

export function brokenStaffPromise(type: StaffPromiseType): LetterPart[] {
  const versions: [string, string][] = type === 'training' ? [
    ['The training never came', 'You promised me a training programme, and I waited for it. Nothing happened. I will remember that.'],
    ['About the training', 'I believed you when you said I could learn more here. It was only talk.'],
    ['Still no training', 'The time you asked for is over and there was no training. I am disappointed in you.'],
  ] : [
    ['Nothing has changed', 'You promised me more say in the plans. I still hear about decisions when they are already made.'],
    ['Who listens to me?', 'We agreed that my opinion would count. In all these races you never backed me once.'],
    ['Your promise to me', 'I stayed because you said that you would listen. You did not, and I will remember that.'],
  ];
  return [{ key: `staff-promise-${type}`, versions: body(...versions.map(item => item[1])).map((item, index) => ({ ...item, subject: versions[index][0] })) }];
}
