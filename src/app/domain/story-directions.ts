import type { LetterPart, StoryOption } from './storylines';
import type { CarStory } from './car-stories';

/** Two areas of the car are equally weak, and the engineers do not agree on which one to work first. */
export const directionsStory: CarStory = {
  causes: { equal: 'Two areas of the car were equally weak' },
  endings: { first: 'You chose the first direction', second: 'You chose the second direction', split: 'The work was split', director: 'The technical director decided', none: 'The engineers got no answer' },
  opening: (_cause, f): LetterPart[] => [{ key: 'directions', versions: [
    { subject: 'Two engineers, two directions', body: `Our ${f.area} and our ${f.otherArea} are about equally weak, and my two lead engineers do not agree. One wants everyone on the ${f.area}, the other on the ${f.otherArea}. The area we choose gets a faster start on its next part.` },
    { subject: `The ${f.area} or the ${f.otherArea}?`, body: `We argue about this every morning. The car loses about as much with its ${f.area} as with its ${f.otherArea}. If you choose one, we put our best people on its next part.` },
    { subject: 'The design office needs a choice', body: `There are two good plans on my desk: one for the ${f.area}, one for the ${f.otherArea}. We are equally weak in both, so the numbers do not decide it. Which one do we prepare first?` },
  ] }],
  options: (_cause, f): StoryOption[] => [
    { key: 'first', label: `Work on the ${f.area} first` },
    { key: 'second', label: `Work on the ${f.otherArea} first` },
    { key: 'split', label: 'Split the work between both' },
    { key: 'director', label: 'Leave it to the technical department' },
  ],
  ending: (_cause, answers) => answers[0] === 'silence' ? 'none' : answers[0],
  letter: (_cause, ending, f) => {
    const chosen = (area: string, key: string) => ({ key: `directions-${key}`, versions: [
      { subject: `We go for the ${area}`, body: `Clear. The preparation for the ${area} has started. If you order a part for it within eight races, it is ready a week sooner and has a better chance to pass its test.` },
      { subject: `Everyone on the ${area}`, body: `The choice helps: both engineers now work on the ${area}. The next part for it takes a week less and is safer in its test, if we start it within eight races.` },
      { subject: `The ${area} comes first`, body: `One of the two is disappointed, but the plan is clear. Order the next part for the ${area} within eight races, and you get it a week sooner with less risk in the test.` },
    ] });
    return [{
      first: chosen(f.area, 'chosen'), second: chosen(f.otherArea, 'chosen'),
      split: { key: 'directions-split', versions: [
        { subject: 'We work on both', body: `We split the group. The next part for the ${f.area} and the next one for the ${f.otherArea} both have a slightly better chance in their test. Neither comes sooner.` },
        { subject: 'Half and half', body: `Both plans go on, each with half the people. Nobody wins time this way, but the next part in each area is a little safer in its test.` },
        { subject: 'Both engineers keep their plan', body: `That keeps the peace. We prepare the ${f.area} and the ${f.otherArea} side by side, which lowers the risk of a failed test a little for both.` },
      ] },
      director: { key: 'directions-director', versions: [
        { subject: `Our choice: the ${f.area}`, body: `Thank you for the trust. We looked at the numbers once more and chose the ${f.area}. The next part for it, started within eight races, has a better chance to pass its test.` },
        { subject: `We start with the ${f.area}`, body: `I listened to both engineers and decided for the ${f.area}. Order a part for it within eight races, and our preparation makes its test safer.` },
        { subject: 'The technical department has decided', body: `It is the ${f.area}. The preparation is under way, and it helps the next part through its test if we start that part within eight races.` },
      ] },
      none: { key: 'directions-none', versions: [
        { subject: 'We go on as before', body: 'We did not hear from you, so nothing changes. Both engineers still think they are right.' },
        { subject: 'No choice, no head start', body: 'Without a decision I could not put extra people on either plan. We continue with the normal work.' },
        { subject: 'The discussion is still open', body: 'We waited for your choice as long as we could. The preparation did not start, so the next part takes its normal time.' },
      ] },
    }[ending]!];
  },
};

/** After the next part of an area with a head start: did the extra work pay off? */
export function headStartLetter(part: string, failedTests: number): LetterPart[] {
  return [failedTests ? { key: 'head-start-late', versions: [
    { subject: 'The extra preparation was not enough', body: `The ${part} is on the car, but it failed a test first. The head start did not pay off as we had hoped.` },
    { subject: 'On the car, later than planned', body: `We prepared the ${part} longer than usual, and still it went back to the factory once. It is on the car now.` },
    { subject: 'A head start that we lost again', body: `The ${part} needed repairs after its test, so the time we won is gone. At least it is on the car.` },
  ] } : { key: 'head-start-paid', versions: [
    { subject: 'The extra preparation paid off', body: `The ${part} passed its test at the first try and is on the car. The extra work was worth it.` },
    { subject: 'First try, and on the car', body: `You gave us the time to prepare the ${part} well. It passed at once.` },
    { subject: 'The head start worked', body: `No failed test and no repairs: the ${part} is on the car. The design office is proud of this one.` },
  ] }];
}
