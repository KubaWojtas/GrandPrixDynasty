import { juniorMemory, RESERVE_COST, type AcademyFacts, type AcademyStory } from './academy-stories';
import { paymentText } from './owner-money-text';
import { chance } from './storylines';

const seat = (f: AcademyFacts) => f.canSeat ? [{ key: 'plan', label: `Promise him a race seat by the start of ${f.seatYear}` }] : [];

/** A junior thinks that it is his turn. */
export const juniorSeatStory: AcademyStory = {
  causes: { ready: 'He thinks that he is as good as your race drivers', waiting: 'He has waited for years' },
  endings: { promised: 'You promised him a race seat', reserve: 'He became reserve driver', practice: 'You promised him a Friday practice', waits: 'He agreed to wait', gone: 'He left the academy' },
  opening: (cause, f) => [cause === 'ready'
    ? { key: 'academy-seat-ready', versions: [
      { subject: 'I am ready for Formula 1', body: `I looked at my times next to those of ${f.driver}. The difference is small, and I am only ${f.age}. When is it my turn?` },
      { subject: 'Give me a chance', body: `I respect ${f.driver}, but I know what I can do in that car. I want to race for you, not to watch.` },
      { subject: 'What do I still have to prove?', body: `Everybody in the academy tells me that I am good enough. ${f.driver} has a seat and I do not. I would like to know why.` },
    ] }
    : { key: 'academy-seat-waiting', versions: [
      { subject: 'How long do I have to wait?', body: 'I have been in your academy for years. I train, I listen and I wait. I need to know where this is going.' },
      { subject: 'I do not want to be a talent forever', body: `I am ${f.age} now, and other drivers of my age already race. What is your plan with me?` },
      { subject: 'Time to talk about my future', body: 'Each winter somebody tells me to be patient for one more year. I have been patient for long enough.' },
    ] }, ...juniorMemory(f)],
  options: (_cause, f) => [
    ...seat(f),
    ...(f.canReserve ? [{ key: 'reserve', label: `Make him reserve driver now, for ${paymentText(RESERVE_COST)}` }] : []),
    ...(f.canPractice ? [{ key: 'practice', label: 'Promise him a Friday practice within 8 races' }] : []),
    { key: 'patience', label: 'Ask him to be patient' },
  ],
  reply: (_cause, answers, f) => answers.length === 1 && answers[0] === 'patience' ? {
    letter: [{ key: 'academy-seat-patience', versions: [
      { subject: 'Patient until when?', body: 'I hear that word a lot. Is there a seat for me one day, or not? Just tell me the truth.' },
      { subject: 'That is what they always say', body: 'If you believe in me, then say when. If you do not, then say that too.' },
      { subject: 'I need more than that', body: 'I can wait when I know what I am waiting for. Do you see me in one of your cars?' },
    ] }],
    options: [...seat(f), { key: 'no', label: 'Tell him honestly that you cannot promise anything' }],
  } : null,
  ending: (_cause, answers, f, roll) => {
    const last = answers[answers.length - 1];
    if (last === 'plan') return 'promised';
    if (last === 'reserve' || last === 'practice') return last;
    // An honest answer helps, and silence does not.
    return roll < chance(70 - f.motivation / 2 + (last === 'silence' ? 25 : 0) + (f.brokenYear ? 15 : 0)) ? 'gone' : 'waits';
  },
  letter: (_cause, ending, f) => [{
    promised: { key: 'academy-seat-promised', versions: [
      { subject: 'You will not regret this', body: `A race seat by the start of ${f.seatYear}. I have already called my parents. Thank you for believing in me.` },
      { subject: 'Now I know what I work for', body: `${f.seatYear} is not that far away. I will be ready for it, I promise.` },
      { subject: 'I will hold on to that', body: `You gave me your word, and that is enough for me. See you on the grid.` },
    ] },
    reserve: { key: 'academy-seat-reserve', versions: [
      { subject: 'Your new reserve driver', body: 'My name is on a real race suit now. It is not a race seat yet, but it is a big step.' },
      { subject: 'Thank you', body: 'I will be at every race with my helmet ready. If one of them cannot drive, I am there.' },
      { subject: 'One step closer', body: 'I walked through the garage today and it felt different. I will show you that you made the right choice.' },
    ] },
    practice: { key: 'academy-seat-practice', versions: [
      { subject: 'I cannot wait for that Friday', body: 'One hour in the real car. I will use every minute of it.' },
      { subject: 'That is all I need', body: 'Give me one practice and look at the times. After that we can talk again.' },
      { subject: 'I am ready when you call', body: 'I have started to learn all the tracks by heart. Tell me which Friday it will be.' },
    ] },
    waits: { key: 'academy-seat-waits', versions: [
      { subject: 'At least you are honest', body: 'It is not what I hoped for, but I would rather know. I stay, and I will keep pushing.' },
      { subject: 'I will prove it to you', body: 'Then I have to become so good that you cannot say no. I am back in the simulator tomorrow.' },
      { subject: 'All right', body: 'I am disappointed, and I needed a few days. But this is still the team that I want to race for.' },
    ] },
    gone: { key: 'academy-seat-gone', versions: [
      { subject: 'I have made my choice', body: `${f.rival} gives me a clear plan, and I need that. Thank you for everything that I learned here.` },
      { subject: 'This is goodbye', body: `I have signed with ${f.rival}. I hope that you will see what I can do, from the other side.` },
      { subject: 'I am leaving the academy', body: `I waited and I asked, and I did not hear what I needed to hear. ${f.rival} believes in me.` },
    ] },
  }[ending]!],
};
