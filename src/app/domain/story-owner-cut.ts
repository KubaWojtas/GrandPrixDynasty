import type { OwnerStory } from './owner-stories';
import { costText } from './owner-money-text';
import { chance } from './storylines';

/** The owner takes money out of the team. */
export const cutStory: OwnerStory = {
  causes: { results: 'The results were below the objective', business: 'The owner had a bad year in business' },
  endings: { cut: 'The owner took money out of the budget', saving: 'You saved on the car instead', off: 'You kept the budget', empty: 'There was no money left to take' },
  opening: (cause, f) => [cause === 'results'
    ? { key: 'owner-cut-results', versions: [
      { subject: 'We are paying too much for P' + f.position, body: `P${f.position} is not what we agreed. We do not want to keep paying for this, so we plan to take ${costText(f.amount)} out of the budget.` },
      { subject: 'A cut in the budget', body: `The results are well below our objective. We want ${costText(f.amount)} back from the team budget. Tell us what you think before we do it.` },
      { subject: 'The money and the results', body: `We looked at what we spend and at the table, where we find you in P${f.position}. We think ${costText(f.amount)} less is fair.` },
    ] }
    : { key: 'owner-cut-business', versions: [
      { subject: 'A difficult year for us', body: `This has nothing to do with you. Our other companies have a bad year, and we need ${costText(f.amount)} from the team budget.` },
      { subject: 'We need some money back', body: `Business is slow outside racing. We would like to take ${costText(f.amount)} out of the team. We are sorry to ask this.` },
      { subject: 'Bad news about the budget', body: `Our own income has dropped this year. The team has to do with ${costText(f.amount)} less, unless you have a better idea.` },
    ] }],
  options: (_cause, f) => [
    { key: 'accept', label: `Accept the cut of ${costText(f.amount)}` },
    ...(f.canSave ? [{ key: 'save', label: `Spend ${costText(f.amount)} less on the car this season instead` }] : []),
    { key: 'fight', label: 'Fight the cut' },
  ],
  ending: (cause, answers, f, roll) => {
    if (answers[0] === 'save') return 'saving';
    return answers[0] === 'fight' && roll < chance((cause === 'results' ? 25 : 40) + (f.onCourse ? 15 : 0) + (f.confidence - 50) / 2) ? 'off' : f.payable ? 'cut' : 'empty';
  },
  letter: (_cause, ending, f) => [{
    cut: { key: 'owner-cut-cut', versions: [
      { subject: 'The cut goes ahead', body: `We have taken ${costText(f.payable)} out of the budget. We know that this does not make your work easier.` },
      { subject: 'The budget is smaller now', body: `The decision is final, and ${costText(f.payable)} is with us. Please plan the rest of the season with what is left.` },
      { subject: 'We did what we had to do', body: `The cut of ${costText(f.payable)} is done. We hope that we do not have to ask this again soon.` },
    ] },
    empty: { key: 'owner-cut-empty', versions: [
      { subject: 'There is nothing to take', body: 'We looked at the account again. All the money that is left is needed, so there will be no cut.' },
      { subject: 'The budget is already empty', body: 'We cannot take what is not there. Forget the cut, and be careful with your spending.' },
      { subject: 'No cut after all', body: 'What is left in the budget is already promised to parts. We leave it alone.' },
    ] },
    saving: { key: 'owner-cut-saving', versions: [
      { subject: 'A good solution', body: `You keep the money, and you spend ${costText(f.amount)} less on the car until the winter. We can agree to that.` },
      { subject: 'Save it on the car', body: `We leave the budget alone. The limit for work on the car is ${costText(f.amount)} lower for the rest of the season.` },
      { subject: 'We accept your idea', body: `No cut, but a lower limit for the car: ${costText(f.amount)} less until the winter. After that it is back to normal.` },
    ] },
    off: { key: 'owner-cut-off', versions: [
      { subject: 'You keep your budget', body: 'You made a strong case. We will find the money somewhere else.' },
      { subject: 'No cut', body: 'You stood up for your team, and we respect that. The budget stays as it is.' },
      { subject: 'We changed our mind', body: 'You are right that this would hurt the team too much. Forget about the cut.' },
    ] },
  }[ending]!],
};
