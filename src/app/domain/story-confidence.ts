import { chance, PROUD, surname, type StoryScript } from './storylines';

export const SIMULATOR_COST = 250_000;
/** What works depends on who he is. */
const FIT: Record<string, Record<string, number>> = {
  time: { 'The Team Player': 20, 'The Veteran': 20, 'The Hothead': -10, 'The Ambitious Star': -5 },
  calm: { 'The Future Champion': 10, 'The Team Player': 5, 'The Hothead': -30, 'The Ambitious Star': -25 },
  push: { 'The Hothead': 25, 'The Ambitious Star': 25, 'The Team Player': -20, 'The Perfectionist': -10 },
  simulator: { 'The Perfectionist': 25, 'The Future Champion': 20, 'The Veteran': -20, 'The Hothead': -10 },
};

/** He crashed, his mood is low and he no longer trusts himself. */
export const confidenceStory: StoryScript = {
  causes: { crash: 'He lost his confidence after a crash', contact: 'He lost his confidence after contact with other cars' },
  endings: { back: 'He found his confidence again', slow: 'He slowly got better', worse: 'It got worse' },
  opening: (cause, f) => [cause === 'contact' ? { key: 'confidence-contact', versions: [
    { subject: `${surname(f.name)} sees trouble everywhere`, body: 'Another car ended my Sunday not long ago. Now I leave a gap when I should attack, and I know it.' },
    { subject: `${surname(f.name)} has lost his nerve in traffic`, body: 'Since that contact I hesitate when someone is next to me. That is not how I want to drive.' },
    { subject: `${surname(f.name)}: "I hold back"`, body: 'I keep thinking about the contact that ended my race. When a car comes close, I lift. I need to get rid of that.' },
  ] } : { key: 'confidence-crash', versions: [
    { subject: `${surname(f.name)} doubts himself`, body: 'I have to be honest with you. Since my crash I do not trust myself at the limit any more, and I do not know how to change it.' },
    { subject: `${surname(f.name)} has lost his feeling`, body: 'I keep seeing my crash. Every time I turn in, I wait for the car to go. I cannot drive like that.' },
    { subject: `${surname(f.name)}: "Something is wrong"`, body: 'You saw my crash. The mistake was mine, and it stays in my head. I need some help here.' },
  ] }],
  options: (_cause, f) => [
    { key: 'time', label: 'Give him time and show your support' },
    { key: 'calm', label: 'Ask him to drive calmly for a few races' },
    { key: 'push', label: 'Tell him you expect more' },
    ...(f.budget >= SIMULATOR_COST ? [{ key: 'simulator', label: 'Give him extra simulator work (€250,000)' }] : []),
  ],
  ending: (_cause, answers, f, roll) => {
    const good = chance((answers[0] === 'push' ? 38 : 48) + (FIT[answers[0]]?.[f.personality] ?? 0) + (f.loyalty - 50) * 0.3);
    if (answers[0] === 'silence') return roll < 35 ? 'slow' : 'worse';
    return roll < good ? 'back' : roll < Math.min(95, good + 30) ? 'slow' : 'worse';
  },
  letter: (_cause, ending, f) => [{
    back: { key: 'confidence-back', versions: [
      { subject: `${surname(f.name)} is himself again`, body: 'I wanted you to know that it feels good again. Your answer was what I needed.' },
      { subject: `${surname(f.name)}: "The feeling is back"`, body: 'I slept well for the first time in weeks. I can feel the car again, and I look forward to the next race.' },
      { subject: `${surname(f.name)} has found his confidence`, body: 'Thank you for how you handled this. I believe in myself again, and I want to show it on track.' },
    ] },
    slow: { key: 'confidence-slow', versions: [
      { subject: `${surname(f.name)} takes small steps`, body: 'It is a bit better. I am not there yet, but I think I am going the right way.' },
      { subject: `${surname(f.name)} needs more time`, body: 'Some days are good and some are not. I will get there, only not from one day to the next.' },
      { subject: `${surname(f.name)} is working on it`, body: 'Do not expect wonders in the next race. But I am less worried than I was.' },
    ] },
    worse: { key: 'confidence-worse', versions: [
      { subject: `${surname(f.name)} feels alone with it`, body: PROUD.includes(f.personality) ? 'I expected more from you. I feel that you do not know me at all.' : 'It does not get any better. I feel more pressure now than before I wrote to you.' },
      { subject: `${surname(f.name)} is still struggling`, body: 'I tried, but it is getting worse. I almost wish I had not told you.' },
      { subject: `${surname(f.name)} gets no further`, body: 'I had hoped to feel better by now. I do not, and I have the feeling that I have to solve this without the team.' },
    ] },
  }[ending]!],
};
