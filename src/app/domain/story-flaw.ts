import type { CarStory } from './car-stories';
import type { StoryOption } from './storylines';

const PATCH: StoryOption = { key: 'patch', label: 'Fix the worst of it, €1.2m' };
const DRIVE: StoryOption = { key: 'drive', label: 'Drive with it until the winter' };

/** The car keeps breaking down. `part` is the part that failed most. */
export const flawStory: CarStory = {
  causes: { failures: 'The car had several technical failures' },
  endings: { solved: 'The flaw is solved', half: 'The worst is over', back: 'The flaw stays in the car', 'patch-failed': 'The quick fix did not work' },
  opening: (_cause, f) => [{ key: 'flaw', versions: [
    { subject: 'I think there is a flaw in our design', body: `We had ${f.failures} technical failures in the last five races, the most recent with the ${f.part}. That is no longer bad luck. We can repair it properly, fix the worst of it, or look for the cause first. The work counts towards the cost cap.` },
    { subject: `${f.failures} failures in five races`, body: `The latest failure was the ${f.part}. I do not believe in coincidence any more: something in the design is wrong. How much time and money do we spend on it?` },
    { subject: 'The car keeps letting us down', body: `Another failure, this time the ${f.part}, and ${f.failures} in the last five races. If we do nothing, it may happen again before the winter. I need to know how far we go.` },
  ] }],
  options: () => [
    { key: 'repair', label: 'Repair it properly, €3.0m' }, PATCH,
    { key: 'investigate', label: 'Find the cause first, €0.4m' }, DRIVE,
  ],
  reply: (_cause, answers, f) => answers.length === 1 && answers[0] === 'investigate' ? {
    letter: [{ key: 'flaw-found', versions: [
      { subject: 'We found the cause', body: `It is the ${f.part}. The parts around it get too hot and move too much. Now that we know where to look, a proper repair is cheaper and almost sure to work.` },
      { subject: 'The investigation is finished', body: `We took everything apart. The trouble starts at the ${f.part}: the load on it is higher than we calculated. A repair costs less than I first thought.` },
      { subject: `It is the ${f.part}`, body: `The engineers are sure of it. The design around the ${f.part} is too weak for a whole race. We know exactly what to change, if you want us to.` },
    ] }],
    options: [{ key: 'repair-known', label: 'Repair it properly, €2.2m' }, PATCH, DRIVE],
  } : null,
  ending: (_cause, answers, _f, roll) => {
    const last = answers[answers.length - 1];
    if (last === 'repair') return roll < 80 ? 'solved' : 'half';
    if (last === 'repair-known') return roll < 95 ? 'solved' : 'half';
    return last !== 'patch' ? 'back' : roll < 65 ? 'half' : 'patch-failed';
  },
  letter: (_cause, ending) => [{
    solved: { key: 'flaw-solved', versions: [
      { subject: 'The flaw is out of the car', body: 'We changed the design and tested it for days. The car is clearly more reliable for the rest of the season.' },
      { subject: 'Problem solved', body: 'The new design holds. You can see it in the reliability of the car, and it stays that way until the winter.' },
      { subject: 'The repair worked', body: 'No more surprises from this one. For the rest of the season the car is more reliable than before.' },
    ] },
    half: { key: 'flaw-half', versions: [
      { subject: 'Better, but not perfect', body: 'The worst is over. The car is a little more reliable until the winter, but we did not get everything out.' },
      { subject: 'Half of the problem is gone', body: 'We made the weak spot stronger. It helps a little for the rest of the season, though I would have liked more.' },
      { subject: 'A step in the right direction', body: 'The fix does some of what we wanted. Reliability is slightly better until the end of the season.' },
    ] },
    'patch-failed': { key: 'flaw-patch-failed', versions: [
      { subject: 'The quick fix did not work', body: 'We made the weak spot stronger, and it still moves too much. The money is gone and the flaw is not. Until the winter the risk of a technical failure is a little higher.' },
      { subject: 'Our fix was not enough', body: 'I am sorry, the quick repair does not hold. The problem stays, and reliability is a little lower until the end of the season.' },
      { subject: 'The flaw is stronger than our fix', body: 'We tried the cheap way and it failed. The car carries this problem until the winter, with a little more risk of a failure.' },
    ] },
    back: { key: 'flaw-back', versions: [
      { subject: 'The flaw is still in the car', body: 'We live with it for now. Until the winter the risk of a technical failure is a little higher.' },
      { subject: 'We race on with the problem', body: 'The weak spot is still there, and it gets worse with every race. Reliability is a little lower until the end of the season.' },
      { subject: 'This one will follow us until the winter', body: 'The problem is not solved. The new car can fix it, but until then we run a little more risk of a failure.' },
    ] },
  }[ending]!],
};
