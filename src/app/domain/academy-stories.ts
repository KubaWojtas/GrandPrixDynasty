import { body, type LetterPart, type StoryScript } from './storylines';
import { juniorAgentStory } from './story-academy-agent';
import { juniorRivalsStory } from './story-academy-rivals';
import { juniorSeatStory } from './story-academy-seat';

/** What an academy story knows. */
export interface AcademyFacts {
  name: string; age: number; rating: number;
  /** Your slower race driver. */
  driver: string;
  seasons: number; motivation: number; mood: number;
  /** He is the reserve driver now. */
  reserve: boolean;
  /** What you can do or promise: only what is possible. */
  canSeat: boolean; canReserve: boolean; canPractice: boolean; canPromiseReserve: boolean;
  /** He has to have the race seat when this season starts. */
  seatYear: number;
  /** The other junior, and who came out on top. */
  other: string; winner: string; loser: string;
  /** The team that wants him, and what it pays. */
  rival: string; fee: number;
  brokenYear: number; keptYear: number;
}
export type AcademyStory = StoryScript<AcademyFacts>;

export const ACADEMY_STORIES: Record<string, AcademyStory> = { 'academy-seat': juniorSeatStory, 'academy-agent': juniorAgentStory, 'academy-rivals': juniorRivalsStory };
export const RESERVE_COST = 250_000;
export const AGENT_BONUS = 300_000;
export const TEST_DAY_COST = 200_000;
/** Seasons until he has to have his race seat. */
export const SEAT_SEASONS = 2;
export const JUNIOR_PROMISES = { 'junior-seat': 'A race seat', 'junior-reserve': 'A place as reserve driver', 'junior-practice': 'A Friday practice in the car' } as const;
export type JuniorPromiseType = keyof typeof JUNIOR_PROMISES;

export function brokenJuniorPromise(type: JuniorPromiseType): LetterPart[] {
  const versions: Record<JuniorPromiseType, [string, string][]> = {
    'junior-seat': [
      ['You promised me a race seat', 'I waited for two seasons, and the seat went to somebody else. I have signed with another team.'],
      ['I am leaving', 'I turned down other teams because you gave me your word. I will not do that again. This was my last day here.'],
      ['Two years for nothing', 'Every winter I thought that it was my turn. Now I know better. I am going to a team that wants me to race.']],
    'junior-reserve': [
      ['The reserve place', 'You told me that I would be reserve driver by now. I am still waiting, and I start to doubt your word.'],
      ['Still not your reserve driver', 'I told my parents about the reserve place. Now I have to explain why it did not happen.'],
      ['What did your promise mean?', 'You said that I would get the reserve place soon. Soon has passed.']],
    'junior-practice': [
      ['No Friday practice', 'I was ready for that practice every single race weekend. You never called me.'],
      ['I never got in the car', 'You promised me one Friday in the car. I watched them all from the garage.'],
      ['One hour was all I asked', 'One Friday practice was what we agreed on. I am disappointed that it was too much.']],
  };
  return [{ key: `${type}-broken`, versions: versions[type].map(([subject, text]) => ({ subject, body: text })) }];
}
/** You kept it before the reply to your promise was written. */
export const promiseAlreadyKept = (): LetterPart[] => [{ key: 'junior-promise-done', versions: [
  { subject: 'That was quick', body: 'You kept your word before I could even answer you. Thank you.' },
  { subject: 'You do what you say', body: 'I was still writing to you about your promise, and it is already done. That does not happen often.' },
  { subject: 'Already done', body: 'I wanted to say that I count on your promise. I can delete that mail now.' },
] }];
/** One line about an earlier promise, only when there was one. */
export function juniorMemory(f: Pick<AcademyFacts, 'brokenYear' | 'keptYear'>): LetterPart[] {
  if (f.brokenYear) return [{ key: 'junior-memory-broken', versions: body(
    `In ${f.brokenYear} you made a promise that you did not keep. That is why I ask you now.`,
    `I have not forgotten ${f.brokenYear}, when your promise came to nothing.`,
    `After what happened in ${f.brokenYear} I want a clear answer.`) }];
  if (f.keptYear) return [{ key: 'junior-memory-kept', versions: body(
    `You kept your promise in ${f.keptYear}, so I trust you with this.`,
    `In ${f.keptYear} you did what you said. I hope that I can count on you again.`,
    `I know that your word counts, because you kept it in ${f.keptYear}.`) }];
  return [];
}
