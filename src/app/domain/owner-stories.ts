import { costText } from './owner-money-text';
import { body, type LetterPart, type OwnerAgreement, type StoryScript } from './storylines';
import { cutStory } from './story-owner-cut';
import { driverWishStory } from './story-owner-driver';
import { moneyStory } from './story-owner-money';
import { planStory } from './story-owner-plan';
import { saleStory } from './story-owner-sale';

/** What an owner story knows. */
export interface OwnerFacts {
  position: number;
  /** Money with a condition: the place that is asked, and the easier one. */
  target: number; easyTarget: number;
  amount: number; easyAmount: number;
  /** The owner is willing to ask for less. */
  softens: boolean;
  /** Board confidence. */
  confidence: number;
  /** You are at or above the season objective. */
  onCourse: boolean;
  /** Seasons this owner has had the team. */
  years: number;
  buyer: string;
  /** The driver the owner wants, and the one whose contract ends. */
  driver: string; seatDriver: string;
  /** The building the owner can pay for, or ''. */
  building: string;
  /** There is enough left under the spending limit to save on the car. */
  canSave: boolean;
  /** What a cut can take now, without the money for parts in the queue. */
  payable: number;
}
export type OwnerStory = StoryScript<OwnerFacts>;

export const OWNER_STORIES: Record<string, OwnerStory> = {
  'owner-money': moneyStory, 'owner-sale': saleStory, 'owner-driver': driverWishStory, 'owner-cut': cutStory, 'owner-plan': planStory,
};

/** Top three places a plan asks for, in the seasons it runs. */
export const PLAN_PLACES = 2;
export const PLAN_SEASONS = 3;

export type AgreementOutcome = 'target-kept' | 'target-broken' | 'plan-status' | 'plan-kept' | 'plan-broken' | 'wish-kept' | 'wish-broken' | 'wish-gone' | 'wish-tried' | 'new-owner';

/** What the owner writes when an agreement ends, and after each season of a plan. */
export function agreementLetter(outcome: AgreementOutcome, agreed: OwnerAgreement, now: { position: number; paid: number; left: number }): LetterPart[] {
  const seasons = `${now.left} season${now.left === 1 ? '' : 's'}`, places = `${agreed.met} top three finish${agreed.met === 1 ? '' : 'es'}`;
  const back = now.paid ? `${costText(now.paid)} goes back to us, as agreed.` : 'There is no money left to take back.';
  const texts: Record<AgreementOutcome, [string, string][]> = {
    'target-kept': [
      ['You reached the target', `We asked for P${agreed.position} and you finished P${now.position}. The ${costText(agreed.amount)} stays with the team. Well done.`],
      ['That money was well spent', `P${now.position} is what we hoped for. Our agreement is complete and you keep the ${costText(agreed.amount)}.`],
      ['A promise kept', `You said P${agreed.position} was possible, and it was. We will remember that the next time you ask for something.`],
    ],
    'target-broken': [
      ['The target was missed', `We agreed on P${agreed.position} and the season ended with P${now.position}. ${back}`],
      ['Our agreement about the money', `P${now.position} is not what we agreed. ${back} We expected more from this investment.`],
      ['We are disappointed', `The extra money should have brought P${agreed.position}. It became P${now.position}. ${back}`],
    ],
    'plan-status': [
      ['How our plan stands', `The season ended with P${now.position}. That makes ${places} so far, and we asked for two. We have ${seasons} left.`],
      ['Our plan after this season', `P${now.position} this year. We count ${places} of the two we agreed, with ${seasons} to go.`],
      ['A look at our agreement', `We keep an eye on the plan. After P${now.position} the count is ${places}, and the plan runs for ${seasons} more.`],
    ],
    'plan-kept': [
      ['The plan has worked', 'Two top three finishes in three seasons: you did what we agreed. This team is where it belongs.'],
      ['Three good seasons', 'Our plan ends today, and you kept your side of it. We are proud to own this team.'],
      ['You kept your word', 'We asked for two top three finishes and we got them. Our trust in you has grown.'],
    ],
    'plan-broken': [
      ['The plan did not work', `Three seasons brought ${places}, and we agreed on two. We expected more after the title.`],
      ['The end of our plan', `We gave you what you asked for. The result is ${places} in three seasons, which is not enough.`],
      ['Not what we agreed', `The plan ends with ${places} instead of two. We need to be more careful with our money.`],
    ],
    'wish-kept': [
      [`Thank you for ${surnameOf(agreed.person)}`, `You did what you promised about ${agreed.person}. That means a lot to us.`],
      ['You listened to us', `We asked you to act on ${agreed.person}, and you did. It is good to work like this.`],
      ['A promise kept', `We heard how it went with ${agreed.person}. Thank you for keeping your word.`],
    ],
    'wish-broken': [
      [`What happened with ${surnameOf(agreed.person)}?`, `You made us a promise about ${agreed.person}, and nothing came of it. That costs you some of our trust.`],
      ['You did not keep your word', `We counted on you to act on ${agreed.person}. It would have been better to say no.`],
      ['We expected more', `The new season starts and your promise about ${agreed.person} is still open. We take that as an answer.`],
    ],
    'wish-gone': [
      [`${surnameOf(agreed.person)} has stopped racing`, `${agreed.person} ended his career, so our wish is off the table. Nobody is to blame.`],
      ['Our wish is off the table', `We heard that ${agreed.person} does not race any more. You no longer have a promise to keep.`],
      ['It was not to be', `With the career of ${agreed.person} over, we can forget what we asked you.`],
    ],
    'wish-tried': [
      ['You did what you could', `You tried to bring ${agreed.person} to us, and it did not work out. We do not blame you for that.`],
      [`No ${surnameOf(agreed.person)} this time`, `We know that a driver decides for himself. ${agreed.person} did not come, and that is not your fault.`],
      ['It takes two to agree', `We had hoped to see ${agreed.person} in our car. He did not want it, so we let it go.`],
    ],
    'new-owner': [
      ['A clean start', 'What you agreed with the previous owner ends with the sale. We will not hold you to it.'],
      ['Old agreements', 'We saw what you had agreed with the owner before us. Those agreements are over now.'],
      ['We start from zero', 'The team has a new owner, so the old agreements no longer count.'],
    ],
  };
  const versions = texts[outcome];
  return [{ key: `agreement-${outcome}`, versions: body(...versions.map(item => item[1])).map((item, index) => ({ ...item, subject: versions[index][0] })) }];
}
const surnameOf = (name: string): string => name.split(' ').slice(-1)[0];
