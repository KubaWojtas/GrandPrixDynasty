import { costText, paymentText } from './owner-money-text';
import { STAR_YEARS, starBonus, type RareFacts, type RareStory } from './rare-stories';

const sign = (f: RareFacts, salary: number) => ({ key: 'sign', label: `Sign him for ${STAR_YEARS} years in the seat of ${f.seatDriver}, for ${costText(salary)} a year and a bonus of ${paymentText(starBonus(salary))} now` });

/** One of the best drivers wants to drive for you, for less than he could get. */
export const starStory: RareStory = {
  causes: { title: 'He saw you win the title', loyal: 'He admired your ten years with one team' },
  endings: { signed: 'He signed for next season', cheap: 'He signed for a lower salary', declined: 'You said no', ignored: 'You did not answer him' },
  opening: (cause, f) => [cause === 'title'
    ? { key: 'rare-star-title', versions: [
      { subject: 'I want to drive for you', body: 'I have never written a mail like this. You have the team that wins, and that is where I want to be. My contract ends after this season.' },
      { subject: 'Do you have a place for me?', body: 'All last year I looked at the back of your cars. Next year I would like to sit in one. I am free after this season.' },
      { subject: 'Between you and me', body: 'My manager does not know that I write this. I want to win titles, and you know how to do that. Can we talk about next season?' },
    ] }
    : { key: 'rare-star-loyal', versions: [
      { subject: 'Ten years with one team', body: 'Everybody in this sport changes jobs all the time, and you stayed. I want to work with somebody like that. My contract ends after this season.' },
      { subject: 'I like how you work', body: 'For ten years I have watched how you treat your people. I have had enough of teams that change their plan every winter. I am free next year.' },
      { subject: 'I would like to join you', body: 'I can go to a richer team. But I would rather drive for somebody who keeps going when it gets hard, and you have shown that for ten years.' },
    ] }, { key: 'rare-star-price', versions: [
      { body: `Others offer me more, but I would sign with you for ${costText(f.salary)} a year.` },
      { body: `It is not about the money. ${costText(f.salary)} a year is enough for me.` },
      { body: `For ${costText(f.salary)} a year I am yours. That is a lot less than I can get somewhere else.` },
    ] }],
  options: (_cause, f) => [sign(f, f.salary), { key: 'lower', label: 'Ask if he would come for less' }, { key: 'decline', label: 'Say no, with thanks' }],
  reply: (_cause, answers, f) => answers.length === 1 && answers[0] === 'lower' ? {
    letter: [f.lowers
      ? { key: 'rare-star-lower', versions: [
        { subject: 'You are lucky that I like you', body: `My manager will be furious. ${costText(f.lowSalary)} a year, and I hope that you spend the rest on the car.` },
        { subject: 'All right', body: `I slept on it. If the difference goes into the car, I do it for ${costText(f.lowSalary)} a year.` },
        { subject: 'My last offer', body: `${costText(f.lowSalary)} a year. I have never driven for so little, but I want this.` },
      ] }
      : { key: 'rare-star-firm', versions: [
        { subject: 'This was already a low price', body: `I offered you something that nobody else gets. It stays ${costText(f.salary)} a year.` },
        { subject: 'I had hoped for another answer', body: `I came to you myself, and now you ask for a discount. ${costText(f.salary)} a year, yes or no?` },
        { subject: 'No, not less', body: `I know what I am worth. ${costText(f.salary)} a year is fair, and you know that too.` },
      ] }],
    options: [sign(f, f.lowers ? f.lowSalary : f.salary), { key: 'decline', label: 'Say no, with thanks' }],
  } : null,
  ending: (_cause, answers, f) => {
    const last = answers[answers.length - 1];
    if (last === 'sign') return answers.length > 1 && f.lowers ? 'cheap' : 'signed';
    return last === 'silence' ? 'ignored' : 'declined';
  },
  letter: (_cause, ending, f) => [{
    signed: { key: 'rare-star-signed', versions: [
      { subject: 'See you next season', body: 'I have signed, and I feel ten years younger. Tell your people that I want to know everything about the car.' },
      { subject: 'I am one of you now', body: 'The contract is on its way back to you. I cannot wait to put on your colours.' },
      { subject: 'It is done', body: 'My name is on the paper, and I am happy. Let us win something together.' },
    ] },
    cheap: { key: 'rare-star-cheap', versions: [
      { subject: 'Signed, for a friendly price', body: `${costText(f.lowSalary)} a year. Please do not tell the other drivers. See you next season.` },
      { subject: 'You got me cheap', body: 'I have signed. Now you owe me a very fast car.' },
      { subject: 'My manager is not talking to me', body: 'But I am happy. The contract is signed, and I will be there next season.' },
    ] },
    declined: { key: 'rare-star-declined', versions: [
      { subject: 'A pity', body: 'I respect it. You have your plan, and I am not in it. See you on the track.' },
      { subject: 'Thank you for your honesty', body: 'I would rather hear no than nothing. Maybe another time.' },
      { subject: 'Then we stay rivals', body: 'I thought that it would be a good match. Now I will have to beat you.' },
    ] },
    ignored: { key: 'rare-star-ignored', versions: [
      { subject: 'I have made other plans', body: 'I wrote to you myself, and you did not answer. That tells me enough.' },
      { subject: 'Forget my mail', body: 'I waited for two race weekends. I will look for a team that does want me.' },
      { subject: 'Never mind', body: 'I do not write mails like that often. I will not send you another one.' },
    ] },
  }[ending]!],
};
