import type { OwnerStory } from './owner-stories';
import { chance } from './storylines';

/** After years with the same team the owner thinks about selling it. Only the owner decides. */
export const saleStory: OwnerStory = {
  causes: { years: 'The owner had the team for many years' },
  endings: { stays: 'The owner decided to stay', offer: 'The owner looked at an offer for the team', waits: 'The owner put the idea of a sale away' },
  opening: (_cause, f) => [{ key: 'owner-sale', versions: [
    { subject: 'We are thinking about the future', body: `We have owned this team for ${f.years} seasons. That is a long time, and we ask ourselves if somebody else should take over. You know the team best. What do you think?` },
    { subject: 'Between us: a sale', body: `Nobody else knows this yet. After ${f.years} seasons we are thinking about selling the team. We want to hear from you before we talk to anyone.` },
    { subject: `${f.years} seasons is a long time`, body: 'Owning a racing team costs a lot of energy. We wonder if it is time for a new owner. Your opinion matters to us.' },
  ] }],
  options: () => [
    { key: 'stay', label: 'Ask them to stay' },
    { key: 'help', label: 'Help them find a good buyer' },
    { key: 'out', label: 'Stay out of it' },
  ],
  ending: (_cause, answers, f, roll) => {
    if (answers[0] === 'stay') return roll < chance(f.confidence) ? 'stays' : roll % 2 ? 'offer' : 'waits';
    return roll < (answers[0] === 'help' ? 85 : 50) ? 'offer' : 'waits';
  },
  letter: (_cause, ending, f) => [{
    stays: { key: 'owner-sale-stays', versions: [
      { subject: 'We are staying', body: 'Your words helped us decide. We are not done here, and we will not talk about a sale for at least three seasons.' },
      { subject: 'No sale', body: 'We slept on it, and we want to see where this goes with you. The team is not for sale for the next three seasons.' },
      { subject: 'You convinced us', body: 'We believe in what you are building. For three seasons at least you can count on us.' },
    ] },
    offer: { key: 'owner-sale-offer', versions: [
      { subject: `${f.buyer} is interested`, body: `${f.buyer} has made an offer for the team. We will take our time to decide, and you will hear from us in the coming weeks.` },
      { subject: 'There is a buyer', body: `We spoke with ${f.buyer}, and there is an offer on the table. The decision is ours, but you will be the first to know.` },
      { subject: 'An offer for the team', body: `It went faster than we thought: ${f.buyer} wants to buy the team. We are looking at the numbers now and will tell you what we decide.` },
    ] },
    waits: { key: 'owner-sale-waits', versions: [
      { subject: 'Not this year', body: 'We looked around and nothing felt right. We keep the team for now.' },
      { subject: 'We leave it for now', body: 'There is no good buyer at the moment. We put the idea away and may come back to it later.' },
      { subject: 'Nothing changes for now', body: 'We decided to wait. Go on with your work, we are still here.' },
    ] },
  }[ending]!],
};
