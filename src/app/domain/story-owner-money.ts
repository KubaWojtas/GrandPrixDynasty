import type { OwnerStory } from './owner-stories';
import { costText, placeText } from './owner-money-text';

/** The owner offers money, and wants a place in the championship for it. */
export const moneyStory: OwnerStory = {
  causes: { tight: 'The budget was tight', short: 'The team was just short of its objective' },
  endings: { deal: 'You took the money and its target', 'easy-deal': 'You agreed on less money for an easier target', declined: 'You did not take the money' },
  opening: (cause, f) => [cause === 'tight'
    ? { key: 'owner-money-tight', versions: [
      { subject: 'We can help with the budget', body: `We saw the accounts, and there is not much left. We can put ${costText(f.amount)} into the team. In return we want ${placeText(f.target)} at the end of the season. If you miss it, half of the money comes back to us.` },
      { subject: 'Money for the team', body: `You cannot build a good team with an empty account. We offer ${costText(f.amount)}, and we expect ${placeText(f.target)} this season. Miss it, and you pay half of it back.` },
      { subject: 'An offer from us', body: `The team needs money and we have it: ${costText(f.amount)}. Our condition is this result: ${placeText(f.target)}. Without that result, half goes back to us.` },
    ] }
    : { key: 'owner-money-short', versions: [
      { subject: 'So close to the objective', body: `The team is P${f.position}, and P${f.target} is within reach. We can add ${costText(f.amount)} to the budget if you promise us that place. If you miss it, half of the money comes back to us.` },
      { subject: 'What do you need for the last step?', body: `P${f.position} is good, but not what we agreed for this season. Here is ${costText(f.amount)} to reach P${f.target}. If it does not work, we want half of it back.` },
      { subject: 'A push for the objective', body: `We believe that P${f.target} is possible. We will pay ${costText(f.amount)} to help you get there. If the season ends lower than that, you return half.` },
    ] }],
  options: (_cause, f) => [
    { key: 'accept', label: `Accept ${costText(f.amount)} for P${f.target}` },
    ...(f.easyTarget ? [{ key: 'easier', label: 'Ask for an easier target' }] : []),
    { key: 'decline', label: 'Thank them and decline' },
  ],
  reply: (_cause, answers, f) => answers.length !== 1 || answers[0] !== 'easier' ? null : f.softens
    ? { letter: [{ key: 'owner-money-soft', versions: [
      { subject: 'Less money, easier target', body: `We can live with P${f.easyTarget}. But then we also pay less: ${costText(f.easyAmount)}. The rest stays the same, and half comes back if you miss it.` },
      { subject: 'We can meet you halfway', body: `Fair enough. P${f.easyTarget} is the target, and the amount becomes ${costText(f.easyAmount)}. If you miss it, you return half.` },
      { subject: 'A smaller deal', body: `If P${f.target} is too much, take ${costText(f.easyAmount)} for P${f.easyTarget}. Half of it is ours again if it fails.` },
    ] }], options: [{ key: 'accept-easy', label: `Accept ${costText(f.easyAmount)} for P${f.easyTarget}` }, { key: 'accept', label: `Take the first offer: ${costText(f.amount)} for P${f.target}` }, { key: 'decline', label: 'Thank them and decline' }] }
    : { letter: [{ key: 'owner-money-firm', versions: [
      { subject: 'Our offer stays the same', body: `We thought about it, and P${f.target} is what we want for ${costText(f.amount)}. This is our last word.` },
      { subject: 'No easier terms', body: `We do not pay for less than P${f.target}. The ${costText(f.amount)} is still there if you want it.` },
      { subject: 'Take it or leave it', body: `The target stays P${f.target} and the amount stays ${costText(f.amount)}. The choice is yours.` },
    ] }], options: [{ key: 'accept', label: `Accept ${costText(f.amount)} for P${f.target}` }, { key: 'decline', label: 'Thank them and decline' }] },
  ending: (_cause, answers) => ({ accept: 'deal', 'accept-easy': 'easy-deal' } as Record<string, string>)[answers[answers.length - 1]] ?? 'declined',
  letter: (_cause, ending, f) => [{
    deal: { key: 'owner-money-deal', versions: [
      { subject: 'The money is in your account', body: `${costText(f.amount)} is on its way. We look forward to P${f.target}.` },
      { subject: 'We have a deal', body: `You have the ${costText(f.amount)}. At the end of the season we look at the table together, and we hope to see ${placeText(f.target)}.` },
      { subject: 'Now show us', body: `The ${costText(f.amount)} is yours to use. P${f.target} is what we agreed.` },
    ] },
    'easy-deal': { key: 'owner-money-easy', versions: [
      { subject: 'Agreed on the smaller amount', body: `${costText(f.easyAmount)} is in the budget now, and P${f.easyTarget} is the target.` },
      { subject: 'A careful deal', body: `We paid the ${costText(f.easyAmount)}. ${placeText(f.easyTarget)}, and everybody is happy.` },
      { subject: 'The smaller deal is done', body: `You have ${costText(f.easyAmount)} more to spend. We count on P${f.easyTarget}.` },
    ] },
    declined: { key: 'owner-money-declined', versions: [
      { subject: 'Then we keep our money', body: 'No deal, and no hard feelings. The season objective stays what it was.' },
      { subject: 'The offer is off the table', body: 'We understand that you do not want to promise this. The team goes on without the extra money.' },
      { subject: 'Maybe another time', body: 'We respect a careful answer. You will have to do it with what you have.' },
    ] },
  }[ending]!],
};
