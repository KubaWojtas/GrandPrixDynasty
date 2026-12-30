import { carSeconds } from './car-seconds';
import type { CarFinish, CarStory } from './car-stories';

const finish = (car: CarFinish | null) => !car ? '' : car.place ? `${car.name} finished P${car.place}` : `${car.name} did not finish`;

/** A new part passed its test, but for the first race there is only one. */
export const newPartStory: CarStory = {
  causes: { new: 'Only one new part was ready for the race' },
  endings: { ahead: 'The car with the new part finished in front', behind: 'The car with the new part finished behind', stopped: 'The race told little about the new part', waited: 'Both cars waited for the new part', absent: 'The driver with the new part did not race' },
  opening: (_cause, f) => [{ key: 'new-part', versions: [
    { subject: 'One new part, two drivers', body: `The ${f.part} has passed its test. It should bring about ${carSeconds(f.gain).toFixed(2)} s a lap. The problem: only one is ready for the next race. After that race both cars get it. Who drives with it first?` },
    { subject: `The ${f.part} is ready, but only one of them`, body: `Good news from the test rig: the ${f.part} works. We expect about ${carSeconds(f.gain).toFixed(2)} s a lap from it. The factory can finish just one before the next race, and the second one straight after it. You decide which car gets it.` },
    { subject: 'Who gets the new part first?', body: `We have one ${f.part} ready to race, worth about ${carSeconds(f.gain).toFixed(2)} s a lap according to our tests. The second one comes after the next race. Whoever does not get it will not like that, so I leave the choice to you.` },
  ] }],
  options: (_cause, f) => [
    ...f.drivers.map(name => ({ key: `give:${name}`, label: `Give it to ${name}` })),
    ...(f.leader ? [{ key: 'points', label: `Let the results decide: ${f.leader}` }] : []),
    { key: 'wait', label: 'Wait until there are two' },
  ],
  ending: (_cause, answers, f) => {
    if (['wait', 'silence'].includes(answers[0]) || !f.holder) return 'waited';
    if (!f.withPart) return 'absent';
    if (!f.withPart.place || !f.without?.place) return 'stopped';
    return f.withPart.place < f.without.place ? 'ahead' : 'behind';
  },
  letter: (_cause, ending, f) => {
    const both = `${finish(f.withPart)} with the ${f.part}${f.without ? `, and ${finish(f.without)} without it` : ''}`;
    return [{
      ahead: { key: 'new-part-ahead', versions: [
        { subject: 'The new part had a good first race', body: `${both}. One race proves little, but the numbers match our tests. Both cars have the part from now on.` },
        { subject: 'First race with the new part', body: `${both}. That is what we hoped for. The second one is ready, so both drivers have it at the next race.` },
        { subject: 'The new part does its job', body: `${both}. We are happy with what we measured. From now on it is on both cars.` },
      ] },
      behind: { key: 'new-part-behind', versions: [
        { subject: 'The new part works, the result did not show it', body: `${both}. The part itself did what our tests promised, but a race is about more than one part. Both cars have it from now on.` },
        { subject: 'First race with the new part: no advantage yet', body: `${both}. The gain is small, so one bad start or pit stop hides it. The second one is ready for the next race.` },
        { subject: 'A quiet debut for the new part', body: `${both}. I had hoped for more, but we see nothing wrong in the numbers. Both drivers have it at the next race.` },
      ] },
      stopped: { key: 'new-part-stopped', versions: [
        { subject: 'The race told us little about the new part', body: `${both || 'We could not compare the two cars'}. That makes it hard to compare the two cars. Both have the part from now on.` },
        { subject: 'No clear answer about the new part', body: `${both || 'We could not compare the two cars'}. We have to trust our tests for now. The second part is ready for the next race.` },
        { subject: 'We still wait for a real comparison', body: `${both || 'We could not compare the two cars'}. We learned less than we wanted. From the next race both cars have the part.` },
      ] },
      absent: { key: 'new-part-absent', versions: [
        { subject: 'The new part did not race', body: `${f.holder} did not start, so the ${f.part} stayed in the garage. The second one is ready now, and both cars have it from today.` },
        { subject: 'No first race for the new part', body: `We prepared the ${f.part} for ${f.holder}, but another driver was in the car. We race it on both cars from now on.` },
        { subject: 'The new part has to wait for its debut', body: `Without ${f.holder} in the car we did not use the ${f.part}. Both cars have it for the next race.` },
      ] },
      waited: { key: 'new-part-waited', versions: [
        { subject: 'Both cars now have the new part', body: `We raced without it, and now there are two. The ${f.part} is on both cars from today.` },
        { subject: 'Two new parts are ready', body: `The second ${f.part} is finished. It took one more race, but nobody in the garage feels second best.` },
        { subject: 'The wait is over', body: `Both cars have the ${f.part} now. We gave away a small gain at the last race, and kept the peace.` },
      ] },
    }[ending]!];
  },
};
