import { body, type LetterPart, type StoryScript } from './storylines';
import { costText, placeText } from './owner-money-text';
import { sponsorDriverStory } from './story-sponsor-driver';
import { homeRaceStory } from './story-sponsor-race';
import { unhappyStory } from './story-sponsor-results';
import { scandalStory } from './story-sponsor-scandal';

/** What a sponsor story knows. */
export interface SponsorFacts {
  name: string; satisfaction: number;
  /** What they pay each race. */
  payment: number;
  /** The place they want to see: a promised result, or the bonus at one race; and the harder one. */
  place: number; hardPlace: number;
  /** The target in the contract can still be easier. */
  canEase: boolean;
  /** The bonus for a driver or for one race, the higher one for a driver, and what a failed bet costs. */
  amount: number; more: number; stake: number;
  /** They are willing to pay more. */
  raises: boolean;
  driver: string; race: string;
  /** Last year in which you broke or kept your word with this brand (0 is never). */
  brokenYear: number; keptYear: number;
}
export type SponsorStory = StoryScript<SponsorFacts>;

export const SPONSOR_STORIES: Record<string, SponsorStory> = {
  'sponsor-results': unhappyStory, 'sponsor-driver': sponsorDriverStory, 'sponsor-scandal': scandalStory, 'sponsor-race': homeRaceStory,
};
/** What you can agree with a sponsor: a result soon, a driver for next season, or a place at one race. */
export const SPONSOR_PROMISES: readonly string[] = ['sponsor-result', 'sponsor-driver', 'sponsor-race'];
export const RESULT_RACES = 4;
/** Races without their logo after a scandal. */
export const PAUSE_RACES = 2;
/** Where each brand comes from, by the country on the calendar. */
export const SPONSOR_HOME: Record<string, string> = {
  'Apex Dynamics': 'United Kingdom', 'Helix Technologies': 'United States', 'Northstar Energy': 'Canada', 'VoltEdge': 'Japan', 'Stratos Cloud': 'United States', 'Veloce Mobility': 'Italy',
  'Pinnacle Finance': 'Singapore', 'BluePeak Systems': 'Australia', 'Vertex Logistics': 'Belgium', 'Nova Performance': 'Spain', 'Titan Materials': 'Austria', 'Orbit Communications': 'Qatar',
};
/** A later contract with the same brand has a number after its name. */
export const brandOf = (name: string): string => name.replace(/ \d+$/, '');

/** One line about an earlier agreement, only when there was one. */
export function sponsorMemory(f: Pick<SponsorFacts, 'brokenYear' | 'keptYear'>): LetterPart[] {
  if (f.brokenYear) return [{ key: 'sponsor-memory-broken', versions: body(
    `We have not forgotten that you did not keep your word in ${f.brokenYear}.`,
    `After ${f.brokenYear} we need more than nice words from you.`,
    `Some of our people still talk about ${f.brokenYear}, when your promise came to nothing.`) }];
  if (f.keptYear) return [{ key: 'sponsor-memory-kept', versions: body(
    `In ${f.keptYear} you did what you said you would do, so we trust you.`,
    `We remember ${f.keptYear}. You kept your word then.`,
    `You kept our agreement in ${f.keptYear}, and that still counts here.`) }];
  return [];
}

export type SponsorOutcome = 'result-kept' | 'result-broken' | 'driver-kept' | 'driver-broken' | 'driver-gone' | 'race-kept' | 'race-lost';
/** What they write when an agreement is over. */
export function sponsorOutcomeLetter(outcome: SponsorOutcome, f: { place: number; amount: number; stake: number; subject: string }): LetterPart[] {
  const money = costText(f.amount), place = placeText(f.place), cost = f.stake ? ` As agreed, you owe us ${costText(f.stake)}.` : '';
  const texts: Record<SponsorOutcome, [string, string][]> = {
    'result-kept': [
      ['That is what we asked for', `You promised us ${place}, and you did it. Our board is happy again.`],
      ['You kept your word', 'We watched the race together and cheered at the end. Thank you for the result you promised.'],
      ['Trust restored', 'A few weeks ago we had our doubts. This result has taken them away.']],
    'result-broken': [
      ['We are leaving', `You promised us ${place}, and it did not happen. We end our contract today.`],
      ['Time is up', `We gave you ${RESULT_RACES} races and did not see the result. Our name will come off your car.`],
      ['The end of our partnership', 'We believed your promise and it came to nothing. We will spend our money somewhere else.']],
    'driver-kept': [
      [`We are happy with ${f.subject}`, `${f.subject} is in your car, just as we agreed. We have sent you ${money}.`],
      ['A deal is a deal', `Our posters with ${f.subject} are ready to print. The ${money} is on its way.`],
      ['Exactly the driver we wanted', `${f.subject} drives for you this season, so you get the ${money} that we promised.`]],
    'driver-broken': [
      [`Where is ${f.subject}?`, `We agreed that ${f.subject} would drive for you this season. He does not, so there is no bonus and we are disappointed.`],
      ['This is not what we agreed', `Our whole campaign was built around ${f.subject}. Now we have to start again.`],
      ['No driver, no bonus', `You told us that ${f.subject} would be in your car. We will think twice before we make another agreement.`]],
    'driver-gone': [
      ['It was not up to you', `It is a pity that ${f.subject} does not drive for you, but we know that it was his own choice. The bonus is off the table.`],
      ['No hard feelings', `${f.subject} went his own way, and nobody can blame you for that. We do not pay the bonus.`],
      [`Without ${f.subject}`, `We had hoped to see ${f.subject} in your car. He decided otherwise, so our agreement is over.`]],
    'race-kept': [
      ['What a weekend', `Our guests saw you reach ${place} at the ${f.subject} Grand Prix. The ${money} is yours.`],
      ['Our guests loved it', `Nobody wanted to go home after the ${f.subject} Grand Prix. You earned your ${money}.`],
      ['Money well spent', `You reached the place we agreed on, in front of all our people. We have sent you ${money}.`]],
    'race-lost': [
      ['Not our weekend', `We hoped for ${place} at the ${f.subject} Grand Prix. It did not happen, so there is no bonus.${cost}`],
      ['Our guests went home quietly', `The ${f.subject} Grand Prix did not go as we had hoped.${cost || ' There is no bonus, but thank you for trying.'}`],
      ['No bonus this time', `You did not reach the place we agreed on.${cost || ' We will not pay the bonus.'}`]],
  };
  return [{ key: `sponsor-${outcome}`, versions: texts[outcome].map(([subject, text]) => ({ subject, body: text })) }];
}
