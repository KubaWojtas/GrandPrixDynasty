import type { StoryScript } from './storylines';
import { carSayStory } from './story-car-say';
import { comebackStory } from './story-comeback';
import { confidenceStory } from './story-confidence';
import { falloutStory } from './story-fallout';
import { numberOneStory } from './story-number-one';
import { veteranStory } from './story-veteran';

/** The stories about drivers. A driver who does not want to renew has his own rules, see story-no-renewal.ts. */
export const DRIVER_STORIES: Record<string, StoryScript> = {
  'number-one': numberOneStory, confidence: confidenceStory, fallout: falloutStory, veteran: veteranStory, 'car-say': carSayStory, comeback: comebackStory,
};
