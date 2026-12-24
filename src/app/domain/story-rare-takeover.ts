import { costText } from './owner-money-text';
import { TAKEOVER_MONEY, type RareStory } from './rare-stories';
import { chance } from './storylines';

/** Somebody wants to buy the team and asks for your support. The buyer writes these mails. */
export const takeoverStory: RareStory = {
  causes: { title: 'The team had just won a title', broke: 'The team was nearly out of money' },
  endings: { sold: 'The team was sold', rich: 'The team was sold, and the buyer put money in it', against: 'The team was sold against your advice', blocked: 'The owner said no', withdrawn: 'The buyer walked away' },
  opening: (cause, f) => [cause === 'title'
    ? { key: 'rare-takeover-title', versions: [
      { subject: 'We want to buy a winning team', body: 'We watched you win, and we want to be part of that. We are going to make an offer to the owner. Your word counts there, so we would like to have you on our side.' },
      { subject: 'An offer for the champions', body: `Behind ${f.buyer} are people who love racing and who like to win. We want to buy the team, and we want you to stay. Will you support us?` },
      { subject: 'Can we talk about your team?', body: 'Champions are seldom for sale, but everything has a price. Before we go to the owner, we want to know what you think.' },
    ] }
    : { key: 'rare-takeover-broke', versions: [
      { subject: 'We can help your team', body: 'We know that the team is almost out of money. We are ready to buy it. The owner will ask you what you think, so we ask you first.' },
      { subject: 'A way out', body: `${f.buyer} buys companies in trouble and makes them healthy again. We would like to do that with your team. Can we count on you?` },
      { subject: 'Before it is too late', body: 'We have seen your accounts, and they do not look good. We want to make the owner an offer. It would help if you were behind it.' },
    ] }],
  options: () => [
    { key: 'support', label: 'Support their offer' },
    { key: 'money', label: `Support it if they put ${costText(TAKEOVER_MONEY)} in the team` },
    { key: 'oppose', label: 'Ask the owner not to sell' },
  ],
  ending: (_cause, answers, f, roll) => {
    if (answers[0] === 'support') return roll < 85 ? 'sold' : 'withdrawn';
    if (answers[0] === 'money') return roll < 50 ? 'rich' : 'withdrawn';
    if (answers[0] === 'oppose') return roll < chance(40 + f.confidence / 2) ? 'blocked' : 'against';
    return roll < 50 ? 'sold' : 'withdrawn';
  },
  letter: (_cause, ending, f) => [{
    sold: { key: 'rare-takeover-sold', versions: [
      { subject: 'The team is ours', body: 'The owner has signed. We are proud to be here, and we look forward to working with you.' },
      { subject: 'It is done', body: `From today the team belongs to ${f.buyer}. You keep your job, and we will talk soon about our plans.` },
      { subject: 'Your new owner says hello', body: 'It took one long night, and then we had a deal. Let us build something together.' },
    ] },
    rich: { key: 'rare-takeover-rich', versions: [
      { subject: 'You drive a hard bargain', body: `We bought the team, and the ${costText(TAKEOVER_MONEY)} is in your account. We like people who know what they want.` },
      { subject: 'As you asked', body: `The team is ours, and ${costText(TAKEOVER_MONEY)} is yours to spend. Use it well.` },
      { subject: 'A deal is a deal', body: `The owner signed this morning. We have sent the ${costText(TAKEOVER_MONEY)} as we agreed.` },
    ] },
    against: { key: 'rare-takeover-against', versions: [
      { subject: 'We bought the team anyway', body: 'We know that you were against it. The owner thought differently. You can stay, but you will have to win our trust.' },
      { subject: 'The owner has sold', body: 'You asked the owner to say no, and we heard about that. Let us see if we can work together.' },
      { subject: 'Not what you wanted', body: `The team belongs to ${f.buyer} now. We do not forget who was against us, but we do look at results.` },
    ] },
    blocked: { key: 'rare-takeover-blocked', versions: [
      { subject: 'You have a loyal owner', body: 'We made a very good offer, and the answer was no. The owner told us that your opinion was the reason.' },
      { subject: 'The owner does not sell', body: 'We got one sentence back: not without the support of the team principal. We will look for another team.' },
      { subject: 'You win', body: 'We did not expect the owner to listen to you like that. Good luck with the team.' },
    ] },
    withdrawn: { key: 'rare-takeover-withdrawn', versions: [
      { subject: 'We have changed our minds', body: 'After a second look at the numbers we have decided not to make an offer. We wish you all the best.' },
      { subject: 'No offer after all', body: 'Our investors could not agree with each other. The team stays with its owner.' },
      { subject: 'It was not meant to be', body: 'We talked for days and did not find a price that everybody liked. We are leaving it here.' },
    ] },
  }[ending]!],
};
