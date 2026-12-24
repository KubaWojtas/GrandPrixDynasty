import { chance, memory, PROUD, surname, type StoryScript } from './storylines';

const AREAS: Record<string, { part: string; feel: string }> = {
  engine: { part: 'the engine', feel: 'On every straight I see the others drive away from me' },
  aero: { part: 'the aerodynamics', feel: 'In the fast corners I have to lift where others stay flat' },
  chassis: { part: 'the chassis', feel: 'In the slow corners the car does not do what I ask' },
};
/** What you promise him, as shown on the driver page. */
export const areaPromise = (area: string): string => `${({ engine: 'An engine', aero: 'An aerodynamics', chassis: 'A chassis' } as Record<string, string>)[area]} upgrade within eight races`;

/** He knows where the car loses time and wants the next upgrade there. */
export const carSayStory: StoryScript = {
  causes: { engine: 'He asked for work on the engine', aero: 'He asked for work on the aerodynamics', chassis: 'He asked for work on the chassis' },
  endings: { promise: 'You promised him the upgrade', heard: 'He felt heard', 'let-down': 'He felt that nobody listened' },
  opening: (cause, f) => {
    const { part, feel } = AREAS[cause];
    return [{ key: `car-say-${cause}`, versions: [
      { subject: `${surname(f.name)} knows what the car needs`, body: `${feel}. I think the next upgrade should be for ${part}.` },
      { subject: `${surname(f.name)} wants a say in the car`, body: `I have driven this car for a while now, and our weak point is ${part}. ${feel}. Can we work on that first?` },
      { subject: `${surname(f.name)}: "Please look at ${part}"`, body: `${feel}. I am not an engineer, but I feel every lap where we lose time: it is ${part}.` },
    ] }, ...memory(f)];
  },
  options: cause => [
    { key: 'promise', label: `Promise an upgrade for ${AREAS[cause].part} within eight races` },
    { key: 'work', label: 'Let him work with the engineers' },
    { key: 'plan', label: 'Explain your own plan for the car' },
    { key: 'drive', label: 'Tell him that his job is to drive' },
  ],
  ending: (_cause, answers, f, roll) => {
    if (answers[0] === 'promise') return 'promise';
    const base = { work: 65, plan: 50, drive: 20 }[answers[0]] ?? 10;
    const character = answers[0] === 'work' ? (f.personality === 'The Perfectionist' ? 20 : f.personality === 'The Hothead' ? -20 : 0)
      : answers[0] === 'plan' ? (f.personality === 'The Team Player' ? 20 : f.personality === 'The Perfectionist' ? -15 : 0) : PROUD.includes(f.personality) ? -10 : 0;
    return roll < chance(base + character + (f.loyalty - 60) * 0.4) ? 'heard' : 'let-down';
  },
  letter: (cause, ending, f) => [{
    promise: { key: 'car-say-promise', versions: [
      { subject: `${surname(f.name)} looks forward to the upgrade`, body: `Great. Eight races, and ${AREAS[cause].part} gets better. I will tell you honestly if it works.` },
      { subject: `${surname(f.name)} is glad you listen`, body: `That is good to hear. I count on it: something new for ${AREAS[cause].part} within eight races.` },
      { subject: `${surname(f.name)}: "Then we agree"`, body: `Thank you. I will tell my engineer. I keep an eye on ${AREAS[cause].part} in the next eight races.` },
    ] },
    heard: { key: 'car-say-heard', versions: [
      { subject: `${surname(f.name)} feels heard`, body: 'Thank you for taking me seriously. I understand better now how you look at the car.' },
      { subject: `${surname(f.name)} is happy with your answer`, body: 'That is all I wanted: to be part of it. Back to work.' },
      { subject: `${surname(f.name)} trusts the plan`, body: 'Good answer. I may not agree with everything, but I know now that you thought about it.' },
    ] },
    'let-down': { key: 'car-say-let-down', versions: [
      { subject: `${surname(f.name)} will keep it to himself`, body: 'I tried to help. Next time I will just drive the car and say nothing.' },
      { subject: `${surname(f.name)} is disappointed`, body: 'I know this car better than anyone, and it does not seem to matter. That is a pity.' },
      { subject: `${surname(f.name)}: "So much for my opinion"`, body: 'I had expected more interest. I will do my job, but do not ask me why we are slow.' },
    ] },
  }[ending]!],
};
