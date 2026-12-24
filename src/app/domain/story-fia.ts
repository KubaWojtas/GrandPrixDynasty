import type { CarStory } from './car-stories';

/** The FIA wants to know more about a package on your car. */
export const fiaStory: CarStory = {
  causes: { front: 'The FIA looked at a team in the top five', rival: 'A rival had asked the FIA about your part' },
  endings: { legal: 'The part is legal', changed: 'The part is legal after a change', removed: 'The part had to come off the car' },
  opening: (cause, f) => [{ key: `fia-${cause}`, versions: cause === 'rival' ? [
    { subject: 'The FIA has questions about our car', body: `We protested against ${f.rival}, and now they do the same to us. The FIA wants to know how our ${f.part} works. Our points are safe, but the part is not.` },
    { subject: `${f.rival} strikes back`, body: `${f.rival} asked the FIA to look at our ${f.part}. I think it is legal, but the rule leaves some room. How do we answer?` },
    { subject: `A question about the ${f.part}`, body: `After our protest I expected this. ${f.rival} has pointed the FIA to our ${f.part}. We have to give an answer.` },
  ] : [
    { subject: 'The FIA has questions about our car', body: `When you race near the front, people look closely. The FIA wants to know how our ${f.part} works. Our points are safe, but the part is not.` },
    { subject: `The FIA looks at the ${f.part}`, body: `Two inspectors spent an hour at our car. I think the ${f.part} is legal, but the rule leaves some room. How do we answer?` },
    { subject: `A question about the ${f.part}`, body: `The FIA is not sure that our ${f.part} follows the rules. We have to give an answer.` },
  ] }],
  options: () => [
    { key: 'explain', label: 'Explain how it works' },
    { key: 'change', label: 'Change the part ourselves' },
    { key: 'fight', label: 'Fight for it with lawyers, €600k' },
  ],
  ending: (_cause, answers, f, roll) => {
    if (answers[0] === 'change') return 'changed';
    if (answers[0] === 'fight') return roll < 75 ? 'legal' : 'removed';
    if (answers[0] === 'silence') return roll < 50 ? 'changed' : 'removed';
    const convinced = 40 + Math.max(0, Math.min(20, (f.director - 60) / 2));
    return roll < convinced ? 'legal' : roll < 90 ? 'changed' : 'removed';
  },
  letter: (_cause, ending, f) => [{
    legal: { key: 'fia-legal', versions: [
      { subject: 'The part is legal', body: `The FIA accepts our ${f.part} as it is. Nothing changes on the car.` },
      { subject: 'No more questions from the FIA', body: `They have seen enough: the ${f.part} follows the rules. We can go back to work.` },
      { subject: `The ${f.part} stays on the car`, body: 'The answer came this morning, and it is good news. The part is allowed.' },
    ] },
    changed: { key: 'fia-changed', versions: [
      { subject: 'Legal, after a small change', body: `We changed the ${f.part} and the FIA accepts it now. It brings a little less than before.` },
      { subject: 'We had to give something up', body: `The ${f.part} may stay, in a slightly different shape. That costs us a small part of its gain.` },
      { subject: 'The part stays, a little slower', body: `The new version of the ${f.part} is within the rules. We lose a little of what it brought.` },
    ] },
    removed: { key: 'fia-removed', versions: [
      { subject: 'The part has to come off', body: `The FIA does not allow our ${f.part}. It is off the car from today. Our points are safe.` },
      { subject: 'Bad news from the FIA', body: `We lost this one. We have to race without the ${f.part}, and need another part to win back what it brought.` },
      { subject: `We lose the ${f.part}`, body: 'The decision is final: the part is against the rules. The results so far stay as they are, but the car gets slower.' },
    ] },
  }[ending]!],
};
