import { paymentText, placeText } from './owner-money-text';
import { RESULT_RACES, sponsorMemory, type SponsorFacts, type SponsorStory } from './sponsor-stories';
import { chance } from './storylines';

const discount = (f: SponsorFacts) => ({ key: 'discount', label: `Lower their payment by 20%, to ${paymentText(f.payment * 0.8)} a race` });

/** A partner is unhappy with what it gets for its money. */
export const unhappyStory: SponsorStory = {
  causes: { misses: 'Your cars missed their target again and again', cold: 'They get too little for their money' },
  endings: { promised: 'You promised a result', cheaper: 'They stay for less money', eased: 'They stay with an easier target', stays: 'They stay, but they are not happy', leaves: 'They ended the partnership' },
  opening: (cause, f) => [cause === 'misses'
    ? { key: 'sponsor-results-misses', versions: [
      { subject: 'This cannot go on', body: 'Race after race we wait for the result in our contract, and it does not come. Our board wants to know what you are going to do.' },
      { subject: 'Another weekend without a result', body: 'We did not join you to watch other teams win. You have missed our target too many times in a row.' },
      { subject: 'We need to talk about the results', body: 'On Monday I had to explain to our board, once again, why our name was nowhere to be seen. I have run out of explanations.' },
    ] }
    : { key: 'sponsor-results-cold', versions: [
      { subject: 'Are we still important to you?', body: 'We pay you every race, but we feel like a sticker on a car. This is not the partnership that we had in mind.' },
      { subject: 'Our patience is running out', body: 'Between the results and the little attention we get, our people ask why we are still here. I find it hard to answer.' },
      { subject: 'We expected more', body: 'When we signed, everybody here was proud. That feeling is gone, and we have to do something about it.' },
    ] }, ...sponsorMemory(f)],
  options: (_cause, f) => [
    { key: 'promise', label: `Promise ${placeText(f.place)} within ${RESULT_RACES} races` },
    discount(f),
    ...(f.canEase ? [{ key: 'ease', label: 'Give them an easier target, with a 40% lower bonus' }] : []),
    { key: 'firm', label: 'Point to the contract' },
  ],
  reply: (_cause, answers, f) => answers.length === 1 && answers[0] === 'firm' ? {
    letter: [{ key: 'sponsor-results-firm', versions: [
      { subject: 'Then we would rather leave', body: 'We know what the contract says. We had hoped to hear something else from you. If nothing changes, we want to go.' },
      { subject: 'That is not an answer', body: 'A contract is not the same as a partnership. Make us a better offer, or let us leave.' },
      { subject: 'Our lawyers can read too', body: 'Of course there is a contract. We are asking you whether you still want us, and at what price.' },
    ] }],
    options: [discount(f), { key: 'release', label: 'Let them go' }, { key: 'firm', label: 'Hold them to the contract' }],
  } : null,
  ending: (_cause, answers, f, roll) => {
    const last = answers[answers.length - 1];
    if (last === 'promise') return 'promised';
    if (last === 'discount') return 'cheaper';
    if (last === 'ease') return 'eased';
    if (last === 'release') return 'leaves';
    return roll < chance(65 - f.satisfaction / 2 + (f.brokenYear ? 15 : 0) - (f.keptYear ? 15 : 0)) ? 'leaves' : 'stays';
  },
  letter: (_cause, ending, f) => [{
    promised: { key: 'sponsor-results-promised', versions: [
      { subject: 'We will hold you to that', body: `${placeText(f.place)} within ${RESULT_RACES} races. If it does not happen, we leave.` },
      { subject: 'One more chance', body: `Our board has agreed to wait ${RESULT_RACES} races. After that we want to see the result, or it is over.` },
      { subject: 'We are counting', body: `You have ${RESULT_RACES} races to show us that you mean it. We hope that you surprise us.` },
    ] },
    cheaper: { key: 'sponsor-results-cheaper', versions: [
      { subject: 'That is fair', body: 'For this price we can explain it to our board. We stay until the end of the contract.' },
      { subject: 'We accept the new price', body: 'It is good to see that you understand us. Let us look ahead now.' },
      { subject: 'A better balance', body: 'We pay less for the rest of the contract. That feels right, and we are happy to stay.' },
    ] },
    eased: { key: 'sponsor-results-eased', versions: [
      { subject: 'A target you can reach', body: 'We would rather celebrate something small than wait for something big. We agree with the new target.' },
      { subject: 'The new target is fine', body: 'It was perhaps too much to ask. With this target we can enjoy the races again.' },
      { subject: 'Let us start again', body: 'The new target fits your team better, and so does the lower bonus. We are staying.' },
    ] },
    stays: { key: 'sponsor-results-stays', versions: [
      { subject: 'We will sit it out', body: 'We keep to the contract, because we always do. Do not expect us to smile about it.' },
      { subject: 'Until the contract ends', body: 'We have decided not to break the contract. What happens after that depends on you.' },
      { subject: 'We stay, for now', body: 'Our board voted, and it was close. We are staying, but one more bad month could change that.' },
    ] },
    leaves: { key: 'sponsor-results-leaves', versions: [
      { subject: 'This is where it ends', body: 'We have ended our contract. Our name will be off your cars before the next race.' },
      { subject: 'Goodbye', body: 'We wish your people well, but our money goes to another project from today.' },
      { subject: 'Our board has decided', body: 'We are leaving. The partnership did not bring us what we had hoped for.' },
    ] },
  }[ending]!],
};
