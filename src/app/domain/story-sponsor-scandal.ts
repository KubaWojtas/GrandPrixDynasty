import { paymentText } from './owner-money-text';
import type { SponsorStory } from './sponsor-stories';
import { chance } from './storylines';

const trouble: Record<string, string> = { accounts: 'false accounts', pollution: 'poison in the river', data: 'stolen customer data' };

/** A partner is in the news for the wrong reasons. The commercial director writes these mails. */
export const scandalStory: SponsorStory = {
  causes: { accounts: 'Their accounts were false', pollution: 'Their factory polluted a river', data: 'They leaked customer data' },
  endings: { over: 'It blew over, and they are grateful', damage: 'It hurt the name of the team', returned: 'Their logo came back after two races', ended: 'You ended the partnership' },
  opening: (cause, f) => [
    { key: `sponsor-scandal-${cause}`, versions: ({
      accounts: [
        { subject: `${f.name} is on every front page`, body: `The police searched the head office of ${f.name} this morning. They say that the accounts were false for years.` },
        { subject: `Bad news about ${f.name}`, body: `A former bookkeeper of ${f.name} has gone to the newspapers. It seems that the company made its profits look much bigger than they were.` },
        { subject: `Have you read about ${f.name}?`, body: `${f.name} is accused of fraud. The head of the company has already stepped down.` },
      ],
      pollution: [
        { subject: `${f.name} is on the evening news`, body: `A factory of ${f.name} has poisoned a river. There are pictures of dead fish everywhere, and our car with their logo is right next to them.` },
        { subject: `A big problem at ${f.name}`, body: `For months, a factory of ${f.name} let dirty water run into a river. The people who live there are furious.` },
        { subject: `Angry mail about ${f.name}`, body: `Since this morning we get letters from fans. ${f.name} polluted a river and kept quiet about it.` },
      ],
      data: [
        { subject: `${f.name} lost the data of its customers`, body: `Names, addresses and bank numbers from ${f.name} are for sale online. They knew it for weeks and said nothing.` },
        { subject: `Trouble at ${f.name}`, body: `${f.name} has been hacked. Thousands of customers lost their data, and some of them are our fans.` },
        { subject: `${f.name} is under fire`, body: `The data of a great many customers of ${f.name} is out in the open. The government has started an investigation.` },
      ],
    } as Record<string, { subject: string; body: string }[]>)[cause] },
    { key: 'sponsor-scandal-ask', versions: [
      { body: 'Their name is on our car. What do we do?' },
      { body: 'Journalists have already called me twice. We need a decision from you.' },
      { body: 'They ask us to stand by them. I would like to hear what you want.' },
    ] }],
  options: (_cause, f) => [
    { key: 'keep', label: `Stand by ${f.name}` },
    { key: 'pause', label: `Take their logo off for two races and pay back ${paymentText(f.payment * 2)}` },
    { key: 'end', label: 'End the contract now' },
  ],
  reply: (cause, answers, f) => answers.length === 1 && answers[0] === 'pause' ? {
    letter: [{ key: 'sponsor-scandal-back', versions: [
      { subject: `${f.name} wants to come back`, body: `${f.name} has said sorry on television and has new people at the top. They ask if their logo can go back on the car.` },
      { subject: 'It is getting quieter', body: `The newspapers write less about the ${trouble[cause]}. ${f.name} would like to be on our car again.` },
      { subject: `A letter from ${f.name}`, body: `${f.name} thanks us for the time we gave them. They have admitted what went wrong and want to continue with us.` },
    ] }],
    options: [{ key: 'back', label: 'Put the logo back' }, { key: 'end', label: 'End the contract after all' }],
  } : null,
  ending: (_cause, answers, _f, roll) => {
    const last = answers[answers.length - 1];
    if (last === 'end') return 'ended';
    if (answers[0] === 'pause') return 'returned';
    return roll < chance(last === 'silence' ? 60 : 45) ? 'damage' : 'over';
  },
  letter: (_cause, ending, f) => [{
    over: { key: 'sponsor-scandal-over', versions: [
      { subject: 'The storm has passed', body: `Nobody talks about it any more. ${f.name} will not forget that we stood by them, and they pay 10% more from now on.` },
      { subject: `${f.name} says thank you`, body: 'Other partners ran away and we did not. They have raised their payment by 10%.' },
      { subject: 'It ended well', body: `The worst is behind us. ${f.name} called me in person and offered 10% more for each race.` },
    ] },
    damage: { key: 'sponsor-scandal-damage', versions: [
      { subject: 'This has hurt us', body: `There were protests at our gate, against ${f.name} and against us. Other companies are more careful with us now.` },
      { subject: 'Our name is in the story now', body: 'The newspapers write about us as the team that looked away. New partners will be harder to find.' },
      { subject: 'We should have done more', body: 'Fans held up banners about it. It will take time before people have forgotten this.' },
    ] },
    returned: { key: 'sponsor-scandal-returned', versions: [
      { subject: `${f.name} is back on the car`, body: 'Hardly anybody noticed, and that is good news. We handled this well.' },
      { subject: 'The logo is back', body: `It cost us some money, but not our good name. ${f.name} is glad to be back.` },
      { subject: 'Back to normal', body: `The logo of ${f.name} is on the car again. A newspaper even wrote that we did it the right way.` },
    ] },
    ended: { key: 'sponsor-scandal-ended', versions: [
      { subject: `We have said goodbye to ${f.name}`, body: 'Their name is off the car and the lawyers agree that there is nothing to pay. Now we need a new partner.' },
      { subject: 'The contract is over', body: `${f.name} was angry, but they had no case. People respect us for it.` },
      { subject: 'A clean car', body: 'We lose their money, but the reactions are good. I will look for somebody else.' },
    ] },
  }[ending]!],
};
