import type { OwnerStory } from './owner-stories';
import { chance } from './storylines';

/** The owner has a driver in mind for the free seat. */
export const driverWishStory: OwnerStory = {
  causes: { name: 'The owner wanted a bigger name', cheap: 'The owner wanted a cheaper driver' },
  endings: { sign: 'You promised to sign the driver', talk: 'You promised to talk to the driver', convinced: 'The owner trusted your own choice', doubt: 'The owner did not like your answer' },
  opening: (cause, f) => [cause === 'name'
    ? { key: 'owner-driver-name', versions: [
      { subject: `We want ${f.driver}`, body: `The contract of ${f.seatDriver} ends this season, and ${f.driver} could come. A driver like that brings results and attention. We would like to see him in our car next season.` },
      { subject: 'A big name for next season', body: `Everybody we meet asks about ${f.driver}. He can be free for next season, and so can the seat of ${f.seatDriver}. Why is he not with us yet?` },
      { subject: `Have you thought about ${f.driver}?`, body: `We have a wish for next season. ${f.driver} is one of the best we can get, and there is a seat when the contract of ${f.seatDriver} ends.` },
    ] }
    : { key: 'owner-driver-cheap', versions: [
      { subject: 'The same speed for less money', body: `${f.seatDriver} earns a lot, and his contract ends this season. ${f.driver} is almost as good and costs much less. We would like you to sign him.` },
      { subject: `Look at ${f.driver}`, body: `We compared salaries. ${f.driver} asks far less than ${f.seatDriver}, and the results are close. That money can go to the team.` },
      { subject: 'A cheaper driver for next season', body: `When the contract of ${f.seatDriver} ends, we want to save on that seat. ${f.driver} looks like the right man to us.` },
    ] }],
  options: (_cause, f) => [
    { key: 'sign', label: `Promise to sign ${f.driver}` },
    { key: 'talk', label: `Promise to talk to ${f.driver}` },
    { key: 'explain', label: 'Explain your own choice' },
  ],
  ending: (_cause, answers, f, roll) => {
    if (answers[0] === 'sign' || answers[0] === 'talk') return answers[0];
    return answers[0] === 'explain' && roll < chance(30 + (f.onCourse ? 25 : 0) + (f.confidence - 50) / 2) ? 'convinced' : 'doubt';
  },
  letter: (_cause, ending, f) => [{
    sign: { key: 'owner-driver-sign', versions: [
      { subject: 'We count on you', body: `That is good news. We expect to see ${f.driver} in our car when the new season starts.` },
      { subject: `${f.driver} for next season`, body: 'We are happy that you agree. Make sure it is done before the new season.' },
      { subject: 'A promise is a promise', body: `Then it is settled between us: ${f.driver} drives for us next season. The talks are your job.` },
    ] },
    talk: { key: 'owner-driver-talk', versions: [
      { subject: 'Talking is a start', body: `Good. Open talks with ${f.driver} before the new season, and let us see what he says.` },
      { subject: 'That is all we ask', body: `We do not tell you whom to sign. But we want to know that you spoke with ${f.driver} before the winter is over.` },
      { subject: 'Keep us informed', body: `A conversation with ${f.driver} costs nothing. We trust that you will have it before next season.` },
    ] },
    convinced: { key: 'owner-driver-convinced', versions: [
      { subject: 'You know the drivers best', body: 'Your explanation makes sense. We leave the choice of drivers to you.' },
      { subject: 'We see your point', body: 'We had not looked at it that way. Go with your own plan for the seat.' },
      { subject: 'Fine, your choice', body: `Forget what we said about ${f.driver}. Your results give you the right to decide.` },
    ] },
    doubt: { key: 'owner-driver-doubt', versions: [
      { subject: 'We are not convinced', body: `It is your decision, but we still think ${f.driver} is the better choice. We will watch this seat closely.` },
      { subject: 'We hoped for another answer', body: `We will not force you to take ${f.driver}. But we expected you to take our wish more seriously.` },
      { subject: 'Then prove us wrong', body: 'You go your own way. That is allowed, but it does cost you some of our trust.' },
    ] },
  }[ending]!],
};
