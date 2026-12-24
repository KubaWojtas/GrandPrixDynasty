import type { LetterPart, StoryOption } from './storylines';

/** The story of a driver who does not want to renew his contract, and your try to change his mind. */
export type NoRenewalCause = 'car' | 'money' | 'place' | 'promise' | 'valued';
export type NoRenewalNeed = 'upgrade' | 'pay' | 'number-one';
export type NoRenewalEnding = 'open' | 'condition' | 'good' | 'angry';

export interface NoRenewalFacts {
  name: string; team: string; teammate: string; position: number;
  ambition: string; carRating: number; driverRating: number;
  salary: number; marketSalary: number; offerSalary: number;
  numberOne: boolean; numberTwo: boolean; teammateFavoured: boolean; points: number; teammatePoints: number;
  loyalty: number; morale: number;
  /** Year of the last promise you broke or kept with him, or 0. */
  brokenYear: number; keptYear: number;
  /** The broken promise is from this or the last season. */
  brokenRecently: boolean;
  kept: number; broken: number;
}

/** What would help, per reason. */
const NEEDS: Record<NoRenewalCause, NoRenewalNeed> = { car: 'upgrade', promise: 'upgrade', money: 'pay', valued: 'pay', place: 'number-one' };
export const needFor = (cause: string): NoRenewalNeed => NEEDS[cause as NoRenewalCause] ?? 'pay';

/** His reasons to leave, the strongest first. */
export function causes(f: NoRenewalFacts): NoRenewalCause[] {
  const strength: [NoRenewalCause, number][] = [
    ['car', f.ambition === 'championship' && f.driverRating - f.carRating > 10 ? 40 + (f.driverRating - f.carRating) : 0],
    ['money', f.salary < f.marketSalary * 0.75 ? 40 + (1 - f.salary / f.marketSalary) * 60 : 0],
    ['place', !f.numberOne && (f.numberTwo || f.teammateFavoured) && f.points >= f.teammatePoints ? 58 : 0],
    ['promise', f.brokenYear && f.brokenRecently ? 62 : 0],
    ['valued', f.loyalty < 45 || f.morale < 43 ? 45 + Math.max(45 - f.loyalty, 43 - f.morale) : 0],
  ];
  return strength.filter(([, value]) => value > 0).sort((a, b) => b[1] - a[1]).map(([cause]) => cause);
}

const money = (amount: number) => `€${(amount / 1_000_000).toFixed(1).replace(/\.0$/, '')}m`;
const OFFER_LABELS: Record<NoRenewalNeed, (f: NoRenewalFacts) => string> = {
  upgrade: () => 'Offer an upgrade for the car',
  pay: f => `Offer ${money(f.offerSalary)} a year`,
  'number-one': () => 'Offer him number one status',
};

/** Ask, two offers of which the right one is there two times out of three, or accept it. */
export function firstOptions(cause: string, f: NoRenewalFacts, roll: number): StoryOption[] {
  const need = needFor(cause);
  const others = (['upgrade', 'pay', 'number-one'] as NoRenewalNeed[]).filter(offer => offer !== need && !(offer === 'number-one' && f.numberOne));
  const offers = roll % 3 < 2 || others.length < 2 ? [need, others[Math.floor(roll / 3) % others.length]] : others;
  if (Math.floor(roll / 6) % 2) offers.reverse();
  return [
    { key: 'ask', label: 'Ask what would change his mind' },
    ...offers.map(offer => ({ key: `offer-${offer}`, label: OFFER_LABELS[offer](f) })),
    { key: 'accept', label: 'Accept his decision' },
  ];
}

export function secondOptions(cause: string, f: NoRenewalFacts): StoryOption[] {
  const labels: Record<NoRenewalNeed, [string, string]> = {
    upgrade: ['Promise a new part on the car within eight races', 'Show him the plans for the car, without a promise'],
    pay: [`Promise at least ${money(f.offerSalary)} a year`, 'Say that pay is open for discussion'],
    'number-one': ['Promise number one status in his new contract', `Promise nothing, but say he and ${f.teammate} are equal to you`],
  };
  const [commit, smaller] = labels[needFor(cause)];
  return [{ key: 'commit', label: commit }, { key: 'smaller', label: smaller }, { key: 'team-first', label: 'Tell him the team comes first' }, { key: 'let-go', label: 'Let him go' }];
}

/** What you promised, as shown on the driver page and in contract talks. */
export function promiseText(cause: string, f: NoRenewalFacts): string {
  return { upgrade: 'A new part on the car within eight races', pay: `A contract of at least ${money(f.offerSalary)} a year`, 'number-one': 'Number one status in his new contract' }[needFor(cause)];
}

/** Chance from 3 to 92 that he is open to a new contract after your answers. Never shown to the player. */
export function stayChance(cause: string, answers: readonly string[], f: NoRenewalFacts): number {
  const [first, second] = answers;
  let score = 30;
  score += first === 'ask' ? 10 : first === `offer-${needFor(cause)}` ? 20 : first === 'silence' ? -15 : -5;
  score += second === 'commit' ? 30 : second === 'smaller' ? 10 : second === 'team-first' ? -5 : -20;
  score += (f.loyalty - 50) * 0.3 + Math.max(-20, Math.min(15, f.kept * 5 - f.broken * 9));
  score += f.ambition === 'stability' ? 5 : f.ambition === 'championship' && cause === 'car' ? -5 : 0;
  return Math.max(3, Math.min(92, Math.round(score)));
}

/** `roll` runs from 0 to 99. */
export function ending(cause: string, answers: readonly string[], f: NoRenewalFacts, roll: number): NoRenewalEnding {
  const last = answers[answers.length - 1];
  if (last === 'accept' || last === 'let-go') return 'good';
  const chance = stayChance(cause, answers, f);
  if (roll < chance && last !== 'silence') return last === 'commit' ? 'condition' : 'open';
  return chance < 30 ? 'angry' : 'good';
}

const body = (...texts: string[]) => texts.map(text => ({ body: text }));

/** One line about a promise from an earlier time, only when there was one. */
function memory(f: NoRenewalFacts): LetterPart[] {
  if (f.brokenYear) return [{ key: 'memory-broken', versions: body(
    `You also broke a promise to me in ${f.brokenYear}. I have not forgotten that.`,
    `And I still think about ${f.brokenYear}, when you did not keep your word.`,
    `It does not help that your promise in ${f.brokenYear} came to nothing.`) }];
  if (f.keptYear) return [{ key: 'memory-kept', versions: body(
    `You kept your word in ${f.keptYear}, so you deserve to hear this from me first.`,
    `I remember that you did what you promised in ${f.keptYear}. That is why I am writing to you myself.`,
    `You were honest with me in ${f.keptYear}, so I will be honest with you.`) }];
  return [];
}

export function openingLetter(cause: string, f: NoRenewalFacts): LetterPart[] {
  const short = f.name.split(' ').slice(-1)[0];
  const texts: Record<NoRenewalCause, { subject: string; body: string }[]> = {
    car: [
      { subject: `${short}: "I will not renew"`, body: `I have decided not to renew. I race to win titles, and we are P${f.position}. I do not see that changing soon.` },
      { subject: `${short} wants a faster car`, body: `My contract ends this season and I plan to leave. I give everything on Sunday, but this car cannot fight at the front.` },
      { subject: `${short} looks beyond ${f.team}`, body: `I want you to hear this from me. After this season I want to drive for a team that can win. Right now that is not ${f.team}.` },
    ],
    money: [
      { subject: `${short} will not sign again`, body: `I am not going to renew. Drivers at my level earn a lot more than I do here, and I have waited long enough.` },
      { subject: `${short}: "Look at what I earn"`, body: `When this contract ends, I will leave. My pay does not match what I bring to ${f.team}, and we both know it.` },
      { subject: `${short} plans to leave over pay`, body: `I have looked at what others are paid for the same work. I do not plan to sign another contract like this one.` },
    ],
    place: [
      { subject: `${short} is done with second place`, body: `I do not want to renew. The team is built around ${f.teammate}, while I score at least as many points.` },
      { subject: `${short}: "I am not a number two"`, body: `My contract ends this season and I will not extend it. I did not come here to help ${f.teammate} win.` },
      { subject: `${short} wants to lead a team`, body: `I plan to leave after this season. The points say I am at least as good as ${f.teammate}, but the team does not treat me that way.` },
    ],
    promise: [
      { subject: `${short} has lost trust`, body: `I am not going to renew. You made me a promise in ${f.brokenYear} and did not keep it. I need to be able to trust the people I drive for.` },
      { subject: `${short}: "You gave me your word"`, body: `I have thought about it for a long time and I want to leave. What you promised me in ${f.brokenYear} never came.` },
      { subject: `${short} remembers ${f.brokenYear}`, body: `Before you send me a new contract: I do not plan to sign it. After the promise you broke in ${f.brokenYear}, why would I believe the next one?` },
    ],
    valued: [
      { subject: `${short} does not feel at home`, body: `I do not want to renew. For a while now I have had the feeling that nobody here would miss me.` },
      { subject: `${short}: "Do you still want me here?"`, body: `My contract ends this season and I think it is best if I go. I do not feel that ${f.team} believes in me.` },
      { subject: `${short} thinks about leaving`, body: `I am writing because I plan to leave after this season. I do my work, but I no longer feel part of this team.` },
    ],
  };
  const reason = (cause in texts ? cause : 'valued') as NoRenewalCause;
  return [{ key: `opening-${reason}`, versions: texts[reason] }, ...(reason === 'promise' ? [] : memory(f))];
}

/** How he reacts to your first answer. */
export function mood(cause: string, first: string, f: NoRenewalFacts): 'warm' | 'unsure' | 'annoyed' {
  if (first === 'silence') return 'annoyed';
  if (first === `offer-${needFor(cause)}`) return 'warm';
  if (first === 'ask') return f.loyalty >= 40 ? 'warm' : 'unsure';
  return f.loyalty >= 40 ? 'unsure' : 'annoyed';
}

export function replyLetter(cause: string, first: string, f: NoRenewalFacts): LetterPart[] {
  const short = f.name.split(' ').slice(-1)[0];
  const how = mood(cause, first, f);
  const start: LetterPart = first === 'silence' ? { key: 'reply-silence', versions: [
    { subject: `${short} is still waiting`, body: 'I wrote to you and heard nothing. That says a lot.' },
    { subject: `${short}: "No answer?"`, body: 'I told you I want to leave, and you did not even reply.' },
    { subject: `${short} expected a reply`, body: 'Two races without an answer. I had hoped for more than that.' },
  ] } : first === 'ask' ? { key: `reply-ask-${how}`, versions: how === 'warm' ? [
    { subject: `${short} is willing to talk`, body: 'Thank you for asking. Not every team boss would.' },
    { subject: `${short} explains what he needs`, body: 'I am glad you ask before you make an offer. I will be open with you.' },
    { subject: `${short}: "Since you ask"`, body: 'You want to know what it would take. That is a fair question.' },
  ] : [
    { subject: `${short} is not convinced`, body: 'You could have asked me that a year ago. But here is my answer.' },
    { subject: `${short} answers, carefully`, body: 'I do not know if it still makes a difference, but you asked.' },
    { subject: `${short} doubts it helps`, body: 'I had almost given up on that question. I will tell you, but do not expect too much.' },
  ] } : how === 'warm' ? { key: 'reply-offer-warm', versions: [
    { subject: `${short} likes what he hears`, body: 'That is what I hoped to hear. You understand what this is about.' },
    { subject: `${short} is thinking again`, body: 'I did not expect that. It makes me think again.' },
    { subject: `${short}: "Now we are talking"`, body: 'Good. That is the right subject. But an idea is not enough.' },
  ] } : how === 'unsure' ? { key: 'reply-offer-unsure', versions: [
    { subject: `${short} is not sure`, body: 'I appreciate the offer, but it does not solve my problem.' },
    { subject: `${short} wants something else`, body: 'That is kind, but it is not why I want to leave.' },
    { subject: `${short} thanks you, but`, body: 'I can see that you are trying. It is just not what this is about.' },
  ] } : { key: 'reply-offer-annoyed', versions: [
    { subject: `${short} is annoyed`, body: 'Did you read my message? This is not what I wrote about.' },
    { subject: `${short}: "You are not listening"`, body: 'This is the problem. I tell you one thing and you answer another.' },
    { subject: `${short} loses patience`, body: 'An offer like that tells me you do not know why I want to leave.' },
  ] };
  const wants: Record<NoRenewalNeed, string[]> = {
    upgrade: ['Show me that the car is going forward. I want a new part on it soon, not next year.', 'If I see a real upgrade on the car in the coming races, I will think about it again.', 'I need proof that we are getting faster: a new part on the car, and a date for it.'],
    pay: [`Pay me what I am worth. For me that starts at ${money(f.offerSalary)} a year.`, `A contract of ${money(f.offerSalary)} a year would show me that you mean it.`, `If you want to keep me, let my contract show it: ${money(f.offerSalary)} a year.`],
    'number-one': ['Make me the number one driver, and put it in the contract.', `I want to lead this team. In writing, not in words, and not behind ${f.teammate}.`, 'I will only stay as the first driver of this team. That has to be in my contract.'],
  };
  const need = needFor(cause);
  // He does not ask for what you just offered: he wants it promised.
  if (first === `offer-${need}`) return [start, { key: `want-promise-${need}`, versions: body(...{
    upgrade: ['Can you promise that the part will be on the car soon? I need a date, not a plan.', 'If you give me your word that the part comes in the next races, I will listen.', 'Tell me that you will really bring it, and when. Then we can go on.'],
    pay: [`If ${money(f.offerSalary)} a year is a promise and not an opening bid, I will listen.`, `Will the contract really say ${money(f.offerSalary)}? Then give me your word.`, 'That number sounds right. Now I want to know that you will stand by it.'],
    'number-one': ['Will it be in the contract? Then give me your word on it.', `I have to be sure that you will not change your mind when ${f.teammate} complains.`, 'If that is a promise, and it goes in writing, I will listen.'],
  }[need]) }];
  return [start, { key: `want-${need}`, versions: body(...wants[need]) }];
}

export function endingLetter(cause: string, result: string, f: NoRenewalFacts): LetterPart[] {
  const short = f.name.split(' ').slice(-1)[0];
  const need = needFor(cause);
  if (result === 'condition') {
    const terms: Record<NoRenewalNeed, string[]> = {
      upgrade: ['But I expect that new part on the car within eight races.', 'I count on the upgrade you promised. Eight races, not more.', 'You have eight races to put the new part on the car. I will be watching.'],
      pay: [`I expect a contract of at least ${money(f.offerSalary)} a year, as you said.`, `The number we agreed is ${money(f.offerSalary)} a year. Please keep to it.`, `Just make sure the contract says ${money(f.offerSalary)} a year or more.`],
      'number-one': ['I expect to see number one status in the contract, as you said.', 'The contract has to say that I am the number one driver.', 'Just make sure that my place as number one is in writing.'],
    };
    return [{ key: 'ending-condition', versions: [
      { subject: `${short} will stay, on one condition`, body: 'You have changed my mind. I am ready to talk about a new contract.' },
      { subject: `${short} takes you at your word`, body: 'I believe you. Send my people a contract and we can talk.' },
      { subject: `${short} gives it a chance`, body: 'I have slept on it, and I want to give this another chance. We can talk about a contract.' },
    ] }, { key: `condition-${need}`, versions: body(...terms[need]) }];
  }
  if (result === 'open') return [{ key: 'ending-open', versions: [
    { subject: `${short} is open to a new contract`, body: 'I have thought about what you said. I am willing to talk about a new contract. Make me a fair offer.' },
    { subject: `${short} changes his mind`, body: 'Maybe I decided too soon. If you still want me, let us sit down and talk about a contract.' },
    { subject: `${short}: "Let us talk"`, body: 'You did not promise me the world, and I respect that. I am ready to look at an offer.' },
  ] }];
  if (result === 'angry') return [{ key: 'ending-angry', versions: [
    { subject: `${short} is leaving`, body: 'I have heard enough. I leave at the end of the season, and I will not pretend that I am happy about how this went.' },
    { subject: `${short}: "We are done"`, body: 'There is nothing left to discuss. I will finish the season because my contract says so, and then I am gone.' },
    { subject: `${short} closes the door`, body: 'You had your chance to keep me. I will drive for another team next year, and people may know why.' },
  ] }];
  return [{ key: 'ending-good', versions: [
    { subject: `${short} says goodbye`, body: `My decision stands: I leave after this season. Thank you for the time at ${f.team}. I will give everything until the last race.` },
    { subject: `${short} will leave after the season`, body: 'It is time for something new. No hard feelings. Who knows, maybe we work together again one day.' },
    { subject: `${short} has decided`, body: 'I am leaving at the end of the season, and nothing will change that. I will finish the job here properly.' },
  ] }];
}

export function endingLabel(result: string): string {
  return ({ open: 'He was open to a new contract', condition: 'He was open to a new contract, on one condition', good: 'He left on good terms', angry: 'He left angry' } as Record<string, string>)[result] ?? '';
}
export function causeLabel(cause: string): string {
  return ({ car: 'the car was too slow', money: 'his pay was too low', place: 'he wanted to lead the team', promise: 'you broke a promise', valued: 'he did not feel valued' } as Record<string, string>)[cause] ?? '';
}
/** What the press writes when he leaves angry. */
export function angryNews(cause: string, f: NoRenewalFacts): LetterPart[] {
  const why = causeLabel(cause);
  return [{ key: 'news-angry', versions: [
    { subject: `${f.name} leaves ${f.team} in anger`, body: `${f.name} will leave ${f.team} after this season, and he does not hide his feelings. According to people close to him, ${why}.` },
    { subject: `${f.name} is done with ${f.team}`, body: `"There is nothing left to discuss," ${f.name} told reporters about his exit at ${f.team}. The reason, as we hear it: ${why.replace(/^you /, 'the team ')}.` },
    { subject: `Bad blood between ${f.name} and ${f.team}`, body: `${f.name} walks away from ${f.team} at the end of the season. The talks to keep him ended badly.` },
  ].map(item => ({ ...item, body: item.body.replace(/, you broke/, ', the team broke') })) }];
}
/** His mail when you did not keep a promise. */
export function brokenPromiseLetter(name: string, promise: string): LetterPart[] {
  const short = name.split(' ').slice(-1)[0], what = `${promise.charAt(0).toLowerCase()}${promise.slice(1)}`;
  return [{ key: 'broken-promise', versions: [
    { subject: `${short}: "You gave me your word"`, body: `You promised me this: ${what}. It did not happen. I will remember that.` },
    { subject: `${short} is disappointed`, body: `I stayed open to this team because of one promise: ${what}. You did not keep it.` },
    { subject: `${short} expected more`, body: `We had an agreement: ${what}. I kept my side. You did not keep yours.` },
  ] }];
}
