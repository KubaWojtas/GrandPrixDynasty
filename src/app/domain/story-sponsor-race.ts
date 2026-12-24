import { costText, placeText } from './owner-money-text';
import { sponsorMemory, type SponsorStory } from './sponsor-stories';
import { chance } from './storylines';

/** A bonus for one race that means a lot to them. */
export const homeRaceStory: SponsorStory = {
  causes: { home: 'It is the race in their home country', guests: 'They invite their most important customers' },
  endings: { agreed: 'You agreed on a bonus for one race', raised: 'You doubled the bonus and the risk', 'no-deal': 'There was no deal' },
  opening: (cause, f) => [cause === 'home'
    ? { key: 'sponsor-race-home', versions: [
      { subject: 'Our home race', body: `The ${f.race} Grand Prix is in our own country, and everybody who works here will watch. We pay you ${costText(f.amount)} extra when one of your cars finishes ${placeText(f.place)}.` },
      { subject: 'Make us proud at home', body: `Our whole company comes to the ${f.race} Grand Prix. Finish ${placeText(f.place)} there and we add ${costText(f.amount)}.` },
      { subject: `Something special for the ${f.race} Grand Prix`, body: `At home we want to show what we are part of. There is ${costText(f.amount)} for you when you finish ${placeText(f.place)}.` },
    ] }
    : { key: 'sponsor-race-guests', versions: [
      { subject: 'A weekend with important guests', body: `We take our biggest customers to the ${f.race} Grand Prix. If one of your cars finishes ${placeText(f.place)}, we pay ${costText(f.amount)} extra.` },
      { subject: `We are coming to the ${f.race} Grand Prix`, body: `Two hundred guests, and all of them will look at your cars. Finish ${placeText(f.place)} and ${costText(f.amount)} is yours.` },
      { subject: 'Help us to impress', body: `At the ${f.race} Grand Prix we hope to sign our largest contract of the year. A finish of ${placeText(f.place)} would help, and it is worth ${costText(f.amount)} to us.` },
    ] }, ...sponsorMemory(f)],
  options: (_cause, f) => [
    { key: 'accept', label: `Agree: ${costText(f.amount)} for ${placeText(f.place)}` },
    ...(f.hardPlace < f.place ? [{ key: 'double', label: `Propose ${costText(f.amount * 2)} for ${placeText(f.hardPlace)}, and pay ${costText(f.stake)} if it fails` }] : []),
    { key: 'decline', label: 'Thank them, but do not promise anything' },
  ],
  ending: (_cause, answers, f, roll) => {
    if (answers[0] === 'accept') return 'agreed';
    if (answers[0] === 'double') return roll < chance(40 + f.satisfaction / 3) ? 'raised' : 'agreed';
    return 'no-deal';
  },
  letter: (_cause, ending, f) => [{
    agreed: { key: 'sponsor-race-agreed', versions: [
      { subject: 'See you there', body: `It is agreed: ${costText(f.amount)} for ${placeText(f.place)} at the ${f.race} Grand Prix.` },
      { subject: 'We are looking forward to it', body: `The ${costText(f.amount)} is ready. All you have to do is finish ${placeText(f.place)} at the ${f.race} Grand Prix.` },
      { subject: 'Our offer stands', body: `${placeText(f.place)} at the ${f.race} Grand Prix, for ${costText(f.amount)}. We hope that we have to pay it.` },
    ] },
    raised: { key: 'sponsor-race-raised', versions: [
      { subject: 'We like your courage', body: `${costText(f.amount * 2)} for ${placeText(f.hardPlace)} at the ${f.race} Grand Prix. If you fail, you owe us ${costText(f.stake)}.` },
      { subject: 'Then we raise the bet', body: `Our board laughed, and then said yes. ${placeText(f.hardPlace)} brings you ${costText(f.amount * 2)}, and anything less costs you ${costText(f.stake)}.` },
      { subject: 'You sound sure of yourself', body: `We accept: ${costText(f.amount * 2)} if you finish ${placeText(f.hardPlace)}, and ${costText(f.stake)} for us if you do not.` },
    ] },
    'no-deal': { key: 'sponsor-race-no-deal', versions: [
      { subject: 'Another time', body: `We still come to the ${f.race} Grand Prix, just without a bonus.` },
      { subject: 'No bonus then', body: 'We had hoped that you would like the idea. We will enjoy the race anyway.' },
      { subject: 'We keep the money', body: `That is all right. We will be at the ${f.race} Grand Prix and hope for a good result.` },
    ] },
  }[ending]!],
};
