import { AGENT_BONUS, type AcademyStory } from './academy-stories';
import { costText, paymentText } from './owner-money-text';
import { chance } from './storylines';

/** The agent of a junior wants more. */
export const juniorAgentStory: AcademyStory = {
  causes: { contract: 'His contract was almost over', unhappy: 'His agent was not satisfied' },
  endings: { paid: 'You paid more', promised: 'You promised the next step', calmed: 'He told his agent to calm down', angry: 'His agent was furious', sold: 'You let him go for money', stays: 'You kept him to his contract', gone: 'He left the academy' },
  opening: (cause, f) => [cause === 'contract'
    ? { key: 'academy-agent-contract', versions: [
      { subject: `The contract of ${f.name}`, body: `The contract of ${f.name} is almost over. My phone rings every day, so I would like to know what he is worth to you.` },
      { subject: `Let us talk about ${f.name}`, body: `There is not much left of his contract, and there is a lot of interest in ${f.name}. We expect a serious offer.` },
      { subject: `Time for a new deal for ${f.name}`, body: `${f.name} has become better every month. What he gets from you has not. We need to change that now.` },
    ] }
    : { key: 'academy-agent-unhappy', versions: [
      { subject: `${f.name} deserves more`, body: `I look after ${f.name}, and I am not happy with how things are going. He gets too little money and too little attention.` },
      { subject: 'We are losing our patience', body: `Other academies treat their best drivers like stars. ${f.name} has to ask for everything twice.` },
      { subject: `What is your plan with ${f.name}?`, body: `I hear nice words about ${f.name}, but I see nothing on paper. That has to change, or we will look around.` },
    ] }],
  options: (_cause, f) => [
    { key: 'pay', label: `Pay ${paymentText(AGENT_BONUS)} and €0.10m a year more, for two extra seasons` },
    ...(f.canPromiseReserve ? [{ key: 'step-reserve', label: 'Promise the place of reserve driver within 8 races' }] : f.canSeat ? [{ key: 'step-seat', label: `Promise a race seat by the start of ${f.seatYear}` }] : []),
    { key: 'junior', label: `Talk to ${f.name} yourself` },
    { key: 'refuse', label: 'Refuse' },
  ],
  reply: (_cause, answers, f) => answers.length === 1 && answers[0] === 'refuse' ? {
    letter: [{ key: 'academy-agent-offer', versions: [
      { subject: `${f.rival} wants ${f.name}`, body: `You leave me no choice. ${f.rival} pays you ${costText(f.fee)} if he can go now. I advise you to take it.` },
      { subject: 'Then we have another offer', body: `I have ${f.rival} on the other line. ${costText(f.fee)} for you, and a better future for ${f.name}.` },
      { subject: 'Your last chance', body: `${f.rival} does see what ${f.name} is worth: ${costText(f.fee)}. Sell him, or show us that you want him.` },
    ] }],
    options: [{ key: 'sell', label: `Let him go to ${f.rival} for ${costText(f.fee)}` }, { key: 'pay', label: `Pay ${paymentText(AGENT_BONUS)} and €0.10m a year more after all` }, { key: 'keep', label: 'Keep him to his contract' }],
  } : null,
  ending: (cause, answers, f, roll) => {
    const last = answers[answers.length - 1];
    if (last === 'pay') return 'paid';
    if (last.startsWith('step')) return 'promised';
    if (last === 'sell') return 'sold';
    if (last === 'junior') return roll < chance(20 + f.motivation * 0.7 - (f.brokenYear ? 20 : 0)) ? 'calmed' : 'angry';
    return roll < chance((cause === 'contract' ? 65 : 40) - f.mood / 3 + (last === 'silence' ? 15 : 0)) ? 'gone' : 'stays';
  },
  letter: (_cause, ending, f) => [{
    paid: { key: 'academy-agent-paid', versions: [
      { subject: 'A pleasure to do business with you', body: `The papers are signed. ${f.name} stays, and you will not hear from me for a while.` },
      { subject: 'That is what I wanted to see', body: `Now ${f.name} can think about driving again. I will leave the rest to him.` },
      { subject: 'Agreed', body: `You made the right choice. In a few years this money will look like nothing.` },
    ] },
    promised: { key: 'academy-agent-promised', versions: [
      { subject: 'We will wait for it', body: `I have told ${f.name}, and he was over the moon. Do not make me explain to him that it was only talk.` },
      { subject: 'I wrote it down', body: 'A promise costs nothing today. I will come back to it if it does not happen.' },
      { subject: 'Good', body: `That is the plan I asked for. ${f.name} knows about it, so there is no way back.` },
    ] },
    calmed: { key: 'academy-agent-calmed', versions: [
      { subject: `${f.name} has called me`, body: 'He told me to leave you alone. He likes it with you, so I will. For now.' },
      { subject: 'It seems that I was too fast', body: `${f.name} says that you had a good talk. He wants to stay, and he is the boss.` },
      { subject: 'You know how to talk to him', body: `I have seldom seen ${f.name} so sure. We drop our demands.` },
    ] },
    angry: { key: 'academy-agent-angry', versions: [
      { subject: 'Never do that again', body: `You went behind my back, and you brought ${f.name} into a difficult position. He did not like it either.` },
      { subject: 'This is not how it works', body: `${f.name} pays me so that he does not need to have these talks. You have made things worse.` },
      { subject: 'You talk to me, not to him', body: `${f.name} called me in tears after your talk. I will remember this when his contract ends.` },
    ] },
    sold: { key: 'academy-agent-sold', versions: [
      { subject: `${f.name} is on his way`, body: `${f.rival} has paid you ${costText(f.fee)}. ${f.name} asked me to thank everybody at the academy.` },
      { subject: 'The transfer is done', body: `${costText(f.fee)} for you, and a new start for ${f.name}. Everybody wins.` },
      { subject: `${f.rival} has a new driver`, body: `${f.name} trains there from tomorrow. The ${costText(f.fee)} is in your account.` },
    ] },
    stays: { key: 'academy-agent-stays', versions: [
      { subject: 'You win this time', body: `${f.name} stays where he is. But I do not forget how you treated us.` },
      { subject: 'A contract is a contract', body: 'Our lawyer says that you are right. He also says that contracts end.' },
      { subject: 'For now', body: `I did not find a better place for ${f.name}, so he stays. We will talk again.` },
    ] },
    gone: { key: 'academy-agent-gone', versions: [
      { subject: `${f.name} has left`, body: `We found a way out of the contract. ${f.name} drives for ${f.rival} from now on.` },
      { subject: 'You had your chance', body: `${f.name} has signed with ${f.rival}. You could have had him for a fair price.` },
      { subject: 'Too late', body: `This morning ${f.name} put his name on a contract with ${f.rival}. You get nothing for it.` },
    ] },
  }[ending]!],
};
