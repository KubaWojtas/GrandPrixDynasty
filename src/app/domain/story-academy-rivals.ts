import { RESERVE_COST, TEST_DAY_COST, type AcademyStory } from './academy-stories';
import { paymentText } from './owner-money-text';
import { chance } from './storylines';

/** Two juniors want the same place. The academy director writes these mails. */
export const juniorRivalsStory: AcademyStory = {
  causes: { reserve: 'They both wanted to be reserve driver', attention: 'They both wanted to be the first man of the academy' },
  endings: { chosen: 'You chose one of them', test: 'A test day decided it', peace: 'They worked it out together', feud: 'It became a feud' },
  opening: (cause, f) => [cause === 'reserve'
    ? { key: 'academy-rivals-reserve', versions: [
      { subject: 'Two drivers for one place', body: `We have one place for a reserve driver, and both ${f.name} and ${f.other} are ready for it. They both know that, and it is getting tense here.` },
      { subject: `${f.name} or ${f.other}?`, body: `Both of them asked me today who will be the reserve driver. I did not know what to say, so I ask you.` },
      { subject: 'Who becomes the reserve driver?', body: `${f.name} and ${f.other} do not eat at the same table any more. As long as nobody chooses, it only gets worse.` },
    ] }
    : { key: 'academy-rivals-attention', versions: [
      { subject: `${f.name} against ${f.other}`, body: `They both want the most time in the simulator and the best people around them. Yesterday they did not even shake hands.` },
      { subject: 'Trouble in the academy', body: `${f.name} and ${f.other} are almost equally fast, and they both want to be number one here. The others start to choose sides.` },
      { subject: 'There can be only one first man', body: `Every morning ${f.name} and ${f.other} race each other to the simulator. It was funny at first, but now it is not.` },
    ] }],
  options: (cause, f) => [
    { key: 'first', label: `Choose ${f.name}${cause === 'reserve' ? ` as reserve driver, for ${paymentText(RESERVE_COST)}` : ''}` },
    { key: 'second', label: `Choose ${f.other}${cause === 'reserve' ? ` as reserve driver, for ${paymentText(RESERVE_COST)}` : ''}` },
    { key: 'test', label: `Let a test day decide, for ${paymentText(TEST_DAY_COST + (cause === 'reserve' ? RESERVE_COST : 0))}` },
    { key: 'alone', label: 'Let them work it out' },
  ],
  ending: (_cause, answers, f, roll) => {
    if (answers[0] === 'first' || answers[0] === 'second') return 'chosen';
    if (answers[0] === 'test') return 'test';
    return roll < chance(20 + f.motivation / 3 - (answers[0] === 'silence' ? 15 : 0)) ? 'peace' : 'feud';
  },
  letter: (cause, ending, f) => [{
    chosen: { key: 'academy-rivals-chosen', versions: [
      { subject: `${f.winner} is very happy`, body: `${f.winner} could not stop smiling. ${f.loser} went home without a word, so I will keep an eye on him.` },
      { subject: 'I have told them', body: `${f.winner} thanked me three times. ${f.loser} asked what he had done wrong, and I did not have a good answer.` },
      { subject: 'A clear choice', body: `At least they know where they stand now. ${f.winner} works harder than ever. ${f.loser} needs some time.` },
    ] },
    test: { key: 'academy-rivals-test', versions: [
      { subject: `${f.winner} wins the test`, body: `It was close, but ${f.winner} was faster on both kinds of tyres. ${f.loser} was the first to shake his hand.` },
      { subject: 'The clock has decided', body: `${f.winner} beat ${f.loser} by a tenth. Nobody can argue with that, and nobody does.` },
      { subject: 'What a day', body: `They pushed each other to their best times of the year. In the end ${f.winner} was just ahead of ${f.loser}.` },
    ] },
    peace: { key: 'academy-rivals-peace', versions: [
      { subject: 'They have made up', body: `${f.name} and ${f.other} went for a long bike ride and came back laughing. ${cause === 'reserve' ? 'They will wait for your choice together.' : 'They share the simulator now.'}` },
      { subject: 'No help needed', body: `I found ${f.name} and ${f.other} looking at the same data this morning. They make each other better now.` },
      { subject: 'Good news from the academy', body: `The two of them talked it out. ${f.name} even helped ${f.other} with his start.` },
    ] },
    feud: { key: 'academy-rivals-feud', versions: [
      { subject: 'It has become worse', body: `${f.name} and ${f.other} drove into each other in a kart race, on purpose. They do not talk any more.` },
      { subject: 'This is hurting both of them', body: `${f.name} and ${f.other} look at each other and not at their own driving. Their times go down.` },
      { subject: 'I had to send them both home', body: `${f.name} and ${f.other} had a fight in the gym. I wish that somebody had made a choice.` },
    ] },
  }[ending]!],
};
