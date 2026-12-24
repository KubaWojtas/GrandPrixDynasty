import type { CarStory } from './car-stories';

/** A part is in the factory while a rival is close. Skipping the last checks saves time and adds risk. */
export const shortcutStory: CarStory = {
  causes: { passed: 'A rival had passed you in the standings', close: 'A rival was close in the standings' },
  endings: { sooner: 'The part came early', fragile: 'The part came early, but it was fragile', failed: 'The part went back to the factory', tested: 'You asked for extra tests', plan: 'You kept to the plan' },
  opening: (cause, f) => [{ key: `shortcut-${cause}`, versions: cause === 'passed' ? [
    { subject: `${f.rival} passed us. Shall we hurry?`, body: `${f.rival} went past us in the standings in the last three races. The ${f.part} is in the factory now. If we skip the last checks it can be on the car within days, but then we do not know everything about it.` },
    { subject: 'A shortcut for the new part', body: `We were ahead of ${f.rival} three races ago, and now we are behind. I can bring the ${f.part} forward by leaving out the last checks. It is a risk, and it is your call.` },
    { subject: `We can answer ${f.rival} sooner`, body: `Losing the place to ${f.rival} hurts. The ${f.part} is nearly made. Without the final checks we could race it early, if you accept that something may go wrong.` },
  ] : [
    { subject: 'We could race the new part sooner', body: `It is close with ${f.rival} in the standings. The ${f.part} is in the factory now. If we skip the last checks it can be on the car within days, but then we do not know everything about it.` },
    { subject: 'A shortcut for the new part', body: `Every point counts against ${f.rival}. I can bring the ${f.part} forward by leaving out the last checks. It is a risk, and it is your call.` },
    { subject: `A chance to surprise ${f.rival}`, body: `There is little between us and ${f.rival}. The ${f.part} is nearly made. Without the final checks we could race it early, if you accept that something may go wrong.` },
  ] }],
  options: () => [
    { key: 'skip', label: 'Skip the last checks' },
    { key: 'tests', label: 'Run extra tests instead, €350k' },
    { key: 'plan', label: 'Keep to the plan' },
  ],
  ending: (_cause, answers, f, roll) => {
    if (answers[0] !== 'skip') return answers[0] === 'tests' ? 'tested' : 'plan';
    // What the test would have found is still in the part.
    return roll < f.failure + 8 ? 'failed' : roll < f.failure + 33 ? 'fragile' : 'sooner';
  },
  letter: (_cause, ending, f) => [{
    sooner: { key: 'shortcut-sooner', versions: [
      { subject: 'The shortcut worked', body: `The ${f.part} is on the car already, and everything holds. We were lucky, and I will not make a habit of it.` },
      { subject: 'On the car, ahead of time', body: `We left out the last checks and nothing went wrong. Both cars have the ${f.part} from today.` },
      { subject: 'The new part is early', body: `The ${f.part} is fitted. The engineers slept badly, but the numbers are good.` },
    ] },
    fragile: { key: 'shortcut-fragile', versions: [
      { subject: 'The new part is on, but it is fragile', body: `The ${f.part} is on the car and it is quick. It also shakes more than it should. Reliability is lower for the next three races, until we have made it stronger.` },
      { subject: 'Fast, but not strong', body: `We race the ${f.part} from today. We now see what the last checks would have told us: it wears out other parts. It takes three races to put that right.` },
      { subject: 'Early, with a price', body: `The ${f.part} is fitted and it does what it should for speed. For the next three races we run more risk of a failure.` },
    ] },
    failed: { key: 'shortcut-failed', versions: [
      { subject: 'The shortcut went wrong', body: `The ${f.part} broke the first time we used it. It goes back to the factory for about two weeks, and then we test it properly.` },
      { subject: 'Back to the factory', body: `We wanted to be quick, and now we are slower. The ${f.part} has to be changed before we can test it again.` },
      { subject: 'We should have checked it', body: `The ${f.part} did not survive its first run. Repairs take about two weeks.` },
    ] },
    tested: { key: 'shortcut-tested', versions: [
      { subject: 'Extra tests are planned', body: `We take the careful way. The ${f.part} gets extra tests, which halves the chance that it fails.` },
      { subject: 'No risk with the new part', body: `Good. The test team has more time for the ${f.part} now, so a bad surprise is only half as likely.` },
      { subject: 'We do it properly', body: `The extra tests for the ${f.part} are on the schedule. It is not faster, but it is much safer.` },
    ] },
    plan: { key: 'shortcut-plan', versions: [
      { subject: 'We keep to the plan', body: `The ${f.part} goes through its normal test. It will be ready when it is ready.` },
      { subject: 'No shortcut', body: `Understood. We finish the ${f.part} the way we planned it.` },
      { subject: 'The normal test it is', body: `We leave the schedule as it is. I will let the results of the ${f.part} speak for themselves.` },
    ] },
  }[ending]!],
};
