import { costText, paymentText } from './owner-money-text';
import type { StaffFacts, StaffStory } from './staff-stories';
import { chance, memory } from './storylines';

const matchOption = (f: StaffFacts) => ({ key: 'match', label: `Match it: ${costText(f.salary)} a year and a bonus of ${paymentText(f.bonus)}` });

/** A rival team wants one of your senior people. */
export const offerStory: StaffStory = {
  causes: { trust: 'They did not feel trusted', money: 'A rival offered more money', job: 'A rival offered a bigger job' },
  endings: { matched: 'You matched the offer', promised: 'Stayed for a promise', loyal: 'Stayed without anything in return', leaves: 'Left for a rival' },
  opening: (cause, f) => [{
    trust: { key: 'staff-offer-trust', versions: [
      { subject: `${f.rival} has called me`, body: `${f.rival} wants me as ${f.job} and offers ${costText(f.salary)} a year. I would not have listened if I felt trusted here.` },
      { subject: 'I am thinking about leaving', body: `I have an offer from ${f.rival}: ${costText(f.salary)} a year. To be honest, I often feel that nobody here needs my opinion.` },
      { subject: 'We need to talk about my future', body: `The people at ${f.rival} asked me what I would change, and they listened. It has been a while since that happened here. They offer ${costText(f.salary)} a year.` },
    ] },
    money: { key: 'staff-offer-money', versions: [
      { subject: `An offer from ${f.rival}`, body: `${f.rival} offers me ${costText(f.salary)} a year. That is a lot more than I earn here, and I cannot ignore it.` },
      { subject: 'Somebody wants to pay me more', body: `I like my work here. But ${f.rival} came with ${costText(f.salary)} a year, and I have to think about my family too.` },
      { subject: 'You should hear this from me', body: `Before you read it somewhere else: ${f.rival} wants me and offers ${costText(f.salary)} a year. What can you do?` },
    ] },
    job: { key: 'staff-offer-job', versions: [
      { subject: `${f.rival} offers me a bigger job`, body: `${f.rival} wants to give me a larger department and ${costText(f.salary)} a year. I am not sure that I can still grow here.` },
      { subject: 'A chance to take the next step', body: `I have been your ${f.job} for a while now. ${f.rival} offers me more people, more responsibility and ${costText(f.salary)} a year.` },
      { subject: 'I have to make a choice', body: `${f.rival} asked me to build a new group for them, for ${costText(f.salary)} a year. It is the kind of job I have always wanted.` },
    ] },
  }[cause]!, ...memory(f)],
  options: (_cause, f) => [matchOption(f), { key: 'ask', label: 'Ask what is really wrong' }, { key: 'release', label: 'Let them go' }],
  reply: (cause, answers, f) => {
    if (answers.length !== 1 || answers[0] !== 'ask') return null;
    // Without a training left this season, the wish is to be heard.
    const wish = cause === 'money' ? 'money' : cause === 'job' && f.canTrain ? 'training' : 'say';
    return {
      letter: [{
        money: { key: 'staff-offer-wish-money', versions: [
          { subject: 'It really is the money', body: 'Nothing is wrong. I am happy here, but I want to be paid what I am worth.' },
          { subject: 'An honest answer', body: 'You asked, so I will be honest: this is only about the salary.' },
          { subject: 'There is no secret', body: 'I have no other reason. If the money were the same, I would not think about leaving.' },
        ] },
        training: { key: 'staff-offer-wish-training', versions: [
          { subject: 'I want to keep learning', body: 'It is not only the job title. I have the feeling that I stopped learning here. A training programme would change that.' },
          { subject: 'What I miss here', body: 'Thank you for asking. I want to get better at my work, and nobody has invested in that for a long time.' },
          { subject: 'What would make me stay', body: 'Give me a real training programme this season, and I have a reason to stay.' },
        ] },
        say: { key: 'staff-offer-wish-say', versions: [
          { subject: 'I want to be heard', body: 'It is not the money. I want a say in the plans, and I want you to back me when it matters.' },
          { subject: 'What is really wrong', body: 'Decisions about my department are made without me. If that changes, I will stay.' },
          { subject: 'Thank you for asking', body: 'You are the first to ask. I need to know that my opinion counts when we make plans.' },
        ] },
      }[wish]],
      options: [...(wish === 'money' ? [] : [{ key: `promise-${wish}`, label: wish === 'training' ? 'Promise a training programme' : 'Promise more say in the plans' }]), matchOption(f), { key: 'refuse', label: 'Say that you cannot offer more' }],
    };
  },
  ending: (_cause, answers, f, roll) => {
    const last = answers[answers.length - 1];
    if (last === 'match') return 'matched';
    if (last.startsWith('promise')) return roll < chance(80 + (f.trust - 60) / 2 - 25 * f.broken) ? 'promised' : 'leaves';
    return last === 'refuse' && roll < chance(f.trust - 30 - 20 * f.broken) ? 'loyal' : 'leaves';
  },
  letter: (_cause, ending, f) => [{
    matched: { key: 'staff-offer-matched', versions: [
      { subject: 'I am staying', body: `Thank you. I have told ${f.rival} that I am not coming. Let us get back to work.` },
      { subject: 'A fair offer', body: 'You did what I asked, and I appreciate it. I am staying with the team.' },
      { subject: `No thanks, ${f.rival}`, body: 'I signed the new terms this morning. It feels good to know what I am worth to you.' },
    ] },
    promised: { key: 'staff-offer-promised', versions: [
      { subject: 'I believe you', body: `I said no to ${f.rival}. I am counting on your promise, so please do not let me wait too long.` },
      { subject: 'Then I will stay', body: 'What you promised matters more to me than their money. I will stay and see what happens.' },
      { subject: 'We have an agreement', body: 'I am staying because of what you said. I hope that I will not regret it.' },
    ] },
    loyal: { key: 'staff-offer-loyal', versions: [
      { subject: 'I am staying anyway', body: 'You could not offer me more, but you were honest. I am not ready to leave these people.' },
      { subject: 'My heart is here', body: `I thought about it for a long time. ${f.rival} pays more, but this is my team.` },
      { subject: 'I turned them down', body: 'It was not easy, but I will stay. I hope that you remember this when we talk again.' },
    ] },
    leaves: { key: 'staff-offer-leaves', versions: [
      { subject: `I am going to ${f.rival}`, body: `I have accepted the offer and I start there right away. Your team needs a new ${f.job}.` },
      { subject: 'This is goodbye', body: `I made my choice: I am leaving for ${f.rival}. Thank you for the time we worked together.` },
      { subject: 'I have signed somewhere else', body: `By the time you read this, my desk is empty. I am the new ${f.job} of ${f.rival}.` },
    ] },
  }[ending]!],
};
