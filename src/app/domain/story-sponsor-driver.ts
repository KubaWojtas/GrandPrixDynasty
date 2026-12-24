import { costText } from './owner-money-text';
import { sponsorMemory, type SponsorFacts, type SponsorStory } from './sponsor-stories';

const accept = (f: SponsorFacts) => ({ key: 'accept', label: `Agree: ${f.driver} drives for you next season` });

/** A partner pays when a certain driver is in your car next season. */
export const sponsorDriverStory: SponsorStory = {
  causes: { stay: 'They want your driver to stay', sign: 'They want you to sign a driver' },
  endings: { agreed: 'You agreed on a bonus', raised: 'You agreed on a higher bonus', declined: 'You kept the choice to yourself', ignored: 'You did not answer them' },
  opening: (cause, f) => [cause === 'stay'
    ? { key: 'sponsor-driver-stay', versions: [
      { subject: `Do not let ${f.driver} go`, body: `${f.driver} is the face of our campaign, and his contract ends after this season. We pay you ${costText(f.amount)} when he drives for you next year.` },
      { subject: `Our customers love ${f.driver}`, body: `Everybody here has a picture with ${f.driver}. If he still drives for you next season, we have ${costText(f.amount)} ready for you.` },
      { subject: `What happens to ${f.driver}?`, body: `We read that ${f.driver} has no contract for next year. Keep him, and ${costText(f.amount)} is yours.` },
    ] }
    : { key: 'sponsor-driver-sign', versions: [
      { subject: `Have you thought about ${f.driver}?`, body: `We would love to see our name next to ${f.driver}. Bring him to the team for next season and we pay you ${costText(f.amount)}.` },
      { subject: `We want ${f.driver}`, body: `Our marketing people have one name on their list: ${f.driver}. If he drives for you next season, you get ${costText(f.amount)}.` },
      { subject: 'An idea for next season', body: `${f.driver} would sell a lot of our products. It is your team, but there is ${costText(f.amount)} for you when you sign him.` },
    ] }, ...sponsorMemory(f)],
  options: (_cause, f) => [accept(f), { key: 'more', label: 'Ask for more money' }, { key: 'decline', label: 'Say that you choose your own drivers' }],
  reply: (_cause, answers, f) => answers.length === 1 && answers[0] === 'more' ? {
    letter: [f.raises
      ? { key: 'sponsor-driver-more', versions: [
        { subject: 'You drive a hard bargain', body: `We looked at the numbers again. ${costText(f.more)}, and not a cent more.` },
        { subject: 'Our new offer', body: `${f.driver} is worth it to us. We can go up to ${costText(f.more)}.` },
        { subject: 'All right then', body: `I had to ask the board, but they said yes: ${costText(f.more)} when he is in your car.` },
      ] }
      : { key: 'sponsor-driver-no-more', versions: [
        { subject: 'This was our best offer', body: `${costText(f.amount)} is all that we have for this. Please tell us yes or no.` },
        { subject: 'We cannot go higher', body: `Our budget for this year is fixed. It is still ${costText(f.amount)}, if you want it.` },
        { subject: 'No more than this', body: `We thought that ${costText(f.amount)} was generous. The offer stands, but it will not grow.` },
      ] }],
    options: [accept(f), { key: 'decline', label: 'Say no' }],
  } : null,
  ending: (_cause, answers, f) => {
    const last = answers[answers.length - 1];
    if (last === 'accept') return answers.length > 1 && f.raises ? 'raised' : 'agreed';
    return last === 'silence' ? 'ignored' : 'declined';
  },
  letter: (_cause, ending, f) => [{
    agreed: { key: 'sponsor-driver-agreed', versions: [
      { subject: 'Then we have a deal', body: `When the new season starts with ${f.driver} in your car, we send you ${costText(f.amount)}. This also counts when our contract has ended.` },
      { subject: 'Our signature is on it', body: `We are already working on the posters with ${f.driver}. Please do not let us down.` },
      { subject: 'Good news for both of us', body: `${costText(f.amount)} for you, and ${f.driver} for our campaign. We look forward to it.` },
    ] },
    raised: { key: 'sponsor-driver-raised', versions: [
      { subject: 'Agreed, for the higher sum', body: `You get ${costText(f.more)} when ${f.driver} drives for you next season. For that money we count on you.` },
      { subject: 'You got what you asked for', body: `The board has signed for ${costText(f.more)}. Now it is up to you: ${f.driver} has to be in your car.` },
      { subject: 'A good negotiation', body: `We both know that it is a lot of money. Put ${f.driver} in the car next season, and it is yours.` },
    ] },
    declined: { key: 'sponsor-driver-declined', versions: [
      { subject: 'We understand', body: 'It is your team, and you decide who drives. It was worth asking.' },
      { subject: 'A pity', body: 'We will have to think of another campaign. No hard feelings.' },
      { subject: 'Clear answer', body: 'We would have liked to hear something else, but at least we know where we stand.' },
    ] },
    ignored: { key: 'sponsor-driver-ignored', versions: [
      { subject: 'No answer is also an answer', body: 'We made you a serious offer and heard nothing. We have withdrawn it.' },
      { subject: 'We waited for you', body: 'A short reply would have been enough. The offer is gone.' },
      { subject: 'Our offer is closed', body: 'We asked you something and you did not take the time to answer. That is a disappointment.' },
    ] },
  }[ending]!],
};
