import { chance, memory, surname, type StoryOption, type StoryScript } from './storylines';

const ANSWERS: StoryOption[] = [
  { key: 'invite', label: 'Invite him for talks' },
  { key: 'wait', label: 'Ask him to wait a while' },
  { key: 'decline', label: 'Say no, and thank him' },
];

/** Someone who drove for you before wants to come back. */
export const comebackStory: StoryScript = {
  causes: { seat: 'He had no seat and wanted to come back', home: 'He wanted to come back to your team' },
  endings: { open: 'He was open to an offer', elsewhere: 'He chose another direction', understands: 'You said no, and he understood' },
  opening: (cause, f) => [cause === 'seat' ? { key: 'comeback-seat', versions: [
    { subject: `${surname(f.name)} would like to come back`, body: `My last season with you was ${f.lastYear}. I have no seat at the moment, and I heard that you may have one next year. I would like to come back to ${f.team}.` },
    { subject: `A message from ${f.name}`, body: `You know what I can do, because I did it for you until ${f.lastYear}. I am free, and I want to race again. Is there a place for me?` },
    { subject: `${surname(f.name)} is looking for a seat`, body: `I watch the races from home and I do not like it. My time at ${f.team} was a good one. Would you take me back?` },
  ] } : { key: 'comeback-home', versions: [
    { subject: `${surname(f.name)} wants to return`, body: `My contract ends this season, and I think back to my time at ${f.team} more often than I expected. Could there be a place for me next year?` },
    { subject: `${surname(f.name)} looks back at ${f.team}`, body: `My last season with you was ${f.lastYear}, and I have learned a lot since. I am free after this season. I would like to come home.` },
    { subject: `${surname(f.name)}: "I miss the old team"`, body: `I often think about the work we did together. If you need a driver for next year, I would be happy to talk.` },
  ] }, ...(f.keptYear > f.brokenYear ? memory({ keptYear: f.keptYear, brokenYear: 0 }) : [])],
  options: () => [ANSWERS[0], { key: 'ask', label: 'Ask why he wants to return' }, ANSWERS[1], ANSWERS[2]],
  reply: (cause, answers, f) => answers.length === 1 && answers[0] === 'ask' ? { options: ANSWERS, letter: [{ key: `comeback-why-${cause}`, versions: cause === 'seat' ? [
    { subject: `${surname(f.name)} explains`, body: 'Because I am not finished. I know the people at your factory, and I would be fast from the first day.' },
    { subject: `${surname(f.name)} gives his reasons`, body: 'I could wait for a call from another team. But I would rather drive for people I know.' },
    { subject: `${surname(f.name)}: "A fair question"`, body: 'I had time to think about what I want. It is not only the money. I want to race for a team that knows me.' },
  ] : [
    { subject: `${surname(f.name)} explains his plan`, body: 'I never felt as much at home as I did with you. That turned out to be worth more than I thought.' },
    { subject: `${surname(f.name)} is open about it`, body: 'Where I am now, I am one of many. With you I had a part in where the team was going.' },
    { subject: `${surname(f.name)}: "I will be honest"`, body: `I have seen how another team works. Now I know what I had at ${f.team}.` },
  ] }] } : null,
  ending: (_cause, answers, f, roll) => {
    const last = answers[answers.length - 1];
    if (last === 'invite') return 'open';
    if (last === 'decline') return 'understands';
    return last === 'wait' && roll < chance(45 + (f.loyalty - 50) * 0.5) ? 'open' : 'elsewhere';
  },
  letter: (_cause, ending, f) => [{
    open: { key: 'comeback-open', versions: [
      { subject: `${surname(f.name)} waits for your offer`, body: 'I would like that. Make me an offer on the driver market. I will not ask for the highest price.' },
      { subject: `${surname(f.name)} is ready to talk`, body: 'Good. My manager knows about it. You will find that I ask less from you than from anyone else.' },
      { subject: `${surname(f.name)}: "Let us do this"`, body: `I still want to come to ${f.team}. Send me an offer, and we will work it out. Money is not the main thing for me.` },
    ] },
    elsewhere: { key: 'comeback-elsewhere', versions: [
      { subject: `${surname(f.name)} looks somewhere else`, body: 'I could not wait any longer. I am now looking at other options for next year. No hard feelings.' },
      { subject: `${surname(f.name)} has stopped waiting`, body: 'I had hoped for a clear answer. Without one I have to think about my own future, and that is not with you this year.' },
      { subject: `${surname(f.name)} makes other plans`, body: `It would have been nice to come back to ${f.team}. But I need to know where I stand, so I will go another way.` },
    ] },
    understands: { key: 'comeback-understands', versions: [
      { subject: `${surname(f.name)} understands`, body: 'Thank you for being clear. I had to ask. I wish the team all the best.' },
      { subject: `${surname(f.name)} thanks you`, body: 'That is a pity, but I would rather have an honest no than a vague maybe. We will see each other in the paddock.' },
      { subject: `${surname(f.name)} takes it well`, body: 'I understand. You have to do what is right for the team. Good luck with the rest of the season.' },
    ] },
  }[ending]!],
};
