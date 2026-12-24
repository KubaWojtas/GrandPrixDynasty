import { paymentText } from './owner-money-text';
import type { RareFacts, RareStory } from './rare-stories';

const own = (f: RareFacts) => [
  { key: 'rebuild', label: `Rebuild it with the insurance for ${paymentText(f.rebuild)}, in ${f.days} days` },
  { key: 'fast', label: `Rebuild it in ${f.fastDays} days for ${paymentText(f.fast)}` },
];
const take = (f: RareFacts) => ({ key: 'insurance', label: `Take ${paymentText(f.insurance)} from the insurance and leave it` });

/** Part of the factory burns down. The head of the factory writes these mails. */
export const fireStory: RareStory = {
  causes: { fire: 'There was a fire at the factory' },
  endings: { rebuilt: 'You rebuilt it', fast: 'You rebuilt it in half the time', owner: 'The owner paid for it', insured: 'You took the insurance money' },
  opening: (_cause, f) => [{ key: 'rare-fire', versions: [
    { subject: 'Fire at the factory', body: `There was a fire in the ${f.building} last night. Nobody is hurt, but a large part of it is gone. We have lost a full level of what we built there.` },
    { subject: 'We had a terrible night', body: `At three in the morning the alarm went off in the ${f.building}. The fire brigade saved the rest of the factory. Everybody is safe, but the ${f.building} is one level lower now.` },
    { subject: `The ${f.building} has burned`, body: `I am standing next to what is left of the ${f.building}. A cable got too hot, they think. All our people are fine. The building is not, and it has lost a level.` },
  ] }],
  options: (_cause, f) => [...own(f), { key: 'owner', label: 'Ask the owner to pay for it' }, take(f)],
  reply: (_cause, answers, f) => answers.length === 1 && answers[0] === 'owner' && !f.ownerPays ? {
    letter: [{ key: 'rare-fire-no', versions: [
      { subject: 'The owner says no', body: 'I showed them the pictures, but they do not want to put more money in now. We have to solve this with our own budget.' },
      { subject: 'No help from the owner', body: 'They were kind about it, and the answer was still no. What do you want to do?' },
      { subject: 'We have to do it alone', body: 'The owner says that this is what an insurance is for. So it is up to us again.' },
    ] }],
    options: [...own(f), take(f)],
  } : null,
  ending: (_cause, answers) => ({ rebuild: 'rebuilt', fast: 'fast', owner: 'owner' } as Record<string, string>)[answers[answers.length - 1]] ?? 'insured',
  letter: (_cause, ending, f) => [{
    rebuilt: { key: 'rare-fire-rebuilt', versions: [
      { subject: 'The builders have started', body: `The insurance pays the other half. In ${f.days} days we have our ${f.building} back.` },
      { subject: 'We are building again', body: `The first trucks came this morning. It will take ${f.days} days, and then the ${f.building} is as good as before.` },
      { subject: 'Up again', body: `Half of the factory came to look when the work started. ${f.days} days, they say.` },
    ] },
    fast: { key: 'rare-fire-fast', versions: [
      { subject: 'They work day and night', body: `There are lamps everywhere, and nobody sleeps. In ${f.fastDays} days the ${f.building} is ready.` },
      { subject: 'Full speed', body: `Three teams of builders work in turns. It costs a lot, but we only have to wait ${f.fastDays} days.` },
      { subject: 'It goes fast', body: `I have never seen people build like this. ${f.fastDays} days, and we are back.` },
    ] },
    owner: { key: 'rare-fire-owner', versions: [
      { subject: 'The owner pays for everything', body: `They did not even let me finish my story. The work starts now and takes ${f.days} days.` },
      { subject: 'Good news after a bad week', body: `The owner takes care of the bill. In ${f.days} days we can use the ${f.building} again.` },
      { subject: 'We do not have to pay', body: `The owner came to see the damage and signed on the spot. The builders need ${f.days} days.` },
    ] },
    insured: { key: 'rare-fire-insured', versions: [
      { subject: 'The insurance has paid', body: `We got ${paymentText(f.insurance)}. The ruins are gone, and we work with what we have left.` },
      { subject: 'We leave it like this', body: `${paymentText(f.insurance)} is in the account. The people from the ${f.building} have moved closer together.` },
      { subject: 'The case is closed', body: `The insurance sent us ${paymentText(f.insurance)}. If you want the ${f.building} back later, we can always build again.` },
    ] },
  }[ending]!],
};
