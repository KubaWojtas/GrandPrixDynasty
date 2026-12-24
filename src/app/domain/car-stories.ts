import { body, type LetterPart, type StoryScript } from './storylines';
import { copycatStory } from './story-copycat';
import { directionsStory } from './story-directions';
import { fiaStory } from './story-fia';
import { flawStory } from './story-flaw';
import { newPartStory } from './story-new-part';
import { shortcutStory } from './story-shortcut';

/** What a car story knows. */
export interface CarStoryFacts {
  /** The part it is about, in lower case. */
  part: string;
  /** Names of areas of the car, such as 'aerodynamics'. */
  area: string; otherArea: string;
  rival: string;
  /** Your two race drivers. */
  drivers: string[];
  /** Points of car rating the part should bring. */
  gain: number;
  /** Technical failures in the last five races. */
  failures: number;
  /** The chance in percent that the part fails its test. */
  failure: number;
  /** The technical director's rating. */
  director: number;
  /** The driver ahead of his teammate, or '' when they are level. */
  leader: string;
  /** The driver you gave the only new part to, or ''. */
  holder: string;
  /** After the race with one new part: who had it and who did not, with place 0 for a car that did not finish. */
  withPart: CarFinish | null; without: CarFinish | null;
}
export interface CarFinish { name: string; place: number }
export type CarStory = StoryScript<CarStoryFacts>;

/** The stories about the car, told by the technical director. */
export const CAR_STORIES: Record<string, CarStory> = {
  'new-part': newPartStory, directions: directionsStory, flaw: flawStory, shortcut: shortcutStory, copycat: copycatStory, fia: fiaStory,
};

/** You paid for something that is no longer needed. */
export const refundLetter = (): LetterPart[] => [{ key: 'car-refund', versions: body(
  'Things changed before we could start on what you asked for, so it is no longer needed. The money is back in the budget.',
  'We did not need the work you paid for after all. I have stopped it, and the money is back in the budget.',
  'What you decided no longer applies to the car as it is now. We cancelled it, and you have the money back.',
).map(item => ({ ...item, subject: 'No longer needed' })) }];

/** Answers that cost money. Work on the car counts towards the cost cap, lawyers do not. */
export const STORY_COSTS: Record<string, { cost: number; label: string; car: boolean }> = {
  repair: { cost: 3_000_000, label: 'Repair of a design flaw', car: true },
  'repair-known': { cost: 2_200_000, label: 'Repair of a design flaw', car: true },
  patch: { cost: 1_200_000, label: 'Quick fix for a design flaw', car: true },
  investigate: { cost: 400_000, label: 'Investigation of technical failures', car: true },
  tests: { cost: 350_000, label: 'Extra tests for a new part', car: true },
  develop: { cost: 1_000_000, label: 'Extra design work', car: true },
  protest: { cost: 500_000, label: 'Protest to the FIA', car: false },
  fight: { cost: 600_000, label: 'FIA hearing about a part', car: false },
};
