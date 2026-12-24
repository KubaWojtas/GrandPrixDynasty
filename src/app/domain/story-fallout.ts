import { body, chance, PROUD, surname, type StoryScript } from './storylines';

/** Your two drivers can no longer stand each other. */
export const falloutStory: StoryScript = {
  causes: { contact: 'He fell out with his teammate after contact on track', fight: 'He fell out with his teammate after a close race' },
  endings: { peace: 'The two made peace', truce: 'They agreed to leave each other alone', worse: 'The quarrel got worse' },
  opening: (cause, f) => [cause === 'contact' ? { key: 'fallout-contact', versions: [
    { subject: `${surname(f.name)} has had enough of ${surname(f.teammate)}`, body: `We touched on track, and I am done with it. ${f.teammate} drives as if I am from another team.` },
    { subject: `${surname(f.name)}: "He drove into me"`, body: `A teammate should leave you room. ${f.teammate} does not. If nothing happens, we will lose both cars one day.` },
    { subject: `Trouble between ${surname(f.name)} and ${surname(f.teammate)}`, body: `You saw the contact between ${f.teammate} and me. I cannot just shake his hand and forget it.` },
  ] } : { key: 'fallout-fight', versions: [
    { subject: `${surname(f.name)} no longer talks to ${surname(f.teammate)}`, body: `${f.teammate} fights me harder than anyone else on the grid. That costs us both time, and I am tired of it.` },
    { subject: `${surname(f.name)}: "Is he my teammate?"`, body: `Every time I am near ${f.teammate}, he makes it a fight. We are supposed to work together.` },
    { subject: `Cold air between ${surname(f.name)} and ${surname(f.teammate)}`, body: `It does not work between ${f.teammate} and me. After the last race we did not say a word to each other.` },
  ] }, { key: 'fallout-ask', versions: body('I want to know what you are going to do about it.', 'You are the boss here. Please do something.', 'I leave it to you, but it cannot go on like this.') }],
  options: (_cause, f) => [
    { key: 'side', label: 'Tell him that he is right' },
    { key: 'defend', label: `Defend ${f.teammate}` },
    { key: 'together', label: 'Bring both drivers together for a talk' },
    { key: 'rule', label: 'Make a rule: no fighting between teammates' },
  ],
  ending: (cause, answers, f, roll) => {
    const proud = [f.personality, f.matePersonality].filter(item => PROUD.includes(item)).length;
    const kind = [f.personality, f.matePersonality].filter(item => item === 'The Team Player').length;
    const base = answers[0] === 'together' ? 45 + kind * 15 - proud * 15 + (cause === 'fight' ? 5 : -5)
      : answers[0] === 'rule' ? 35 + proud * 10 + (cause === 'contact' ? 8 : 0)
      : answers[0] === 'side' ? 28 + (f.matePersonality === 'The Team Player' ? 15 : 0)
      : answers[0] === 'defend' ? 18 + (f.loyalty - 50) * 0.4 : 0;
    const good = chance(base + (f.loyalty - 50) * 0.2);
    // Nothing you did can have made peace.
    if (answers[0] === 'silence') return roll < 35 ? 'truce' : 'worse';
    return roll < good ? 'peace' : roll < Math.min(95, good + 35) ? 'truce' : 'worse';
  },
  letter: (_cause, ending, f) => [{
    peace: { key: 'fallout-peace', versions: [
      { subject: `${surname(f.name)} and ${surname(f.teammate)} make peace`, body: `${f.teammate} and I have talked it out. We will race each other hard, but fair. Thank you for stepping in.` },
      { subject: `${surname(f.name)}: "We are good again"`, body: `We both said what was on our minds, and it helped. ${f.teammate} is not a bad teammate after all.` },
      { subject: `Peace between ${surname(f.name)} and ${surname(f.teammate)}`, body: `It is settled. We even laughed about it. From now on we work for the same team again.` },
    ] },
    truce: { key: 'fallout-truce', versions: [
      { subject: `${surname(f.name)} keeps his distance`, body: `${f.teammate} and I will not be friends. But we agreed to leave each other alone, and that is enough for now.` },
      { subject: `A cold truce with ${surname(f.teammate)}`, body: 'We do our work and we stay out of each other\'s way. Do not ask for more than that.' },
      { subject: `${surname(f.name)} lets it rest`, body: `I still do not agree with ${f.teammate}. But I will not make it bigger than it is.` },
    ] },
    worse: { key: 'fallout-worse', versions: [
      { subject: `${surname(f.name)} and ${surname(f.teammate)} are further apart`, body: `It has only become worse. ${f.teammate} is now angry with you too. I do not know how we get through this season.` },
      { subject: `${surname(f.name)}: "This solved nothing"`, body: `${f.teammate} and I do not speak any more, and half of the garage has picked a side.` },
      { subject: `The quarrel in the garage grows`, body: `I hoped you could end this. Now ${f.teammate} trusts nobody here, and I will not give him an inch on track.` },
    ] },
  }[ending]!],
};
