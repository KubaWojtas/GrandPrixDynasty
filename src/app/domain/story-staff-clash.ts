import type { StaffStory } from './staff-stories';
import { chance } from './storylines';

/** Two of your senior people cannot work together. */
export const clashStory: StaffStory = {
  causes: { ideas: 'They want different things', respect: 'They had a fight' },
  endings: { peace: 'They made peace', backed: 'You supported the one who wrote to you', betrayed: 'You supported the other one', cold: 'It stayed cold between them' },
  opening: (cause, f) => [cause === 'ideas'
    ? { key: 'staff-clash-ideas', versions: [
      { subject: `Working with ${f.other}`, body: `${f.other} and I do not agree on anything any more. When I plan something, the ${f.otherJob} plans the opposite.` },
      { subject: 'We are pulling in two directions', body: `The team notices that ${f.other} and I want different things. We need somebody who makes a choice, and that is you.` },
      { subject: 'This does not work', body: `I tried to find a way with ${f.other}. Every meeting ends without a decision, and my people lose time because of it.` },
    ] }
    : { key: 'staff-clash-respect', versions: [
      { subject: `I have had enough of ${f.other}`, body: `${f.other} blamed my department in front of everybody. I do not accept that from the ${f.otherJob}.` },
      { subject: 'There was a fight today', body: `You will hear it anyway: ${f.other} and I shouted at each other in the factory. It has been coming for months.` },
      { subject: `${f.other} goes too far`, body: `I found out that ${f.other} changed my plans without telling me. This is not how colleagues treat each other.` },
    ] }],
  options: (_cause, f) => [{ key: 'support', label: `Support ${f.name}` }, { key: 'other', label: `Support ${f.other}` }, { key: 'table', label: 'Bring both to the table' }, { key: 'leave', label: 'Let them solve it' }],
  ending: (_cause, answers, f, roll) => {
    if (answers[0] === 'support') return 'backed';
    if (answers[0] === 'other') return 'betrayed';
    return roll < (answers[0] === 'table' ? chance((f.trust + f.otherTrust) / 2) : 20) ? 'peace' : 'cold';
  },
  letter: (_cause, ending, f) => [{
    peace: { key: 'staff-clash-peace', versions: [
      { subject: 'We talked it out', body: `${f.other} and I sat down for two hours. We will never be friends, but we know how to work together now.` },
      { subject: 'It is behind us', body: `I said sorry, and so did ${f.other}. We have made clear who decides what.` },
      { subject: 'Peace in the factory', body: `You can forget my last mail. ${f.other} and I found a way, and we already planned the next weeks together.` },
    ] },
    backed: { key: 'staff-clash-backed', versions: [
      { subject: 'Thank you for your support', body: `It helps that you chose a side. ${f.other} is not happy about it, so you may want to have a word there.` },
      { subject: 'Now it is clear', body: `Everybody knows where you stand now. ${f.other} hardly speaks to me, but the work can go on.` },
      { subject: 'I will not forget this', body: `You stood behind me, and that means a lot. I think that ${f.other} feels let down.` },
    ] },
    betrayed: { key: 'staff-clash-betrayed', versions: [
      { subject: 'I expected something else', body: `I came to you for help, and you chose ${f.other}. I will do my job, but I am disappointed.` },
      { subject: 'So I am the problem?', body: `You support ${f.other}. I accept the decision, but I do not have to like it.` },
      { subject: 'Next time I will say nothing', body: `I was open with you, and it was used against me. ${f.other} must be pleased.` },
    ] },
    cold: { key: 'staff-clash-cold', versions: [
      { subject: 'Nothing has changed', body: `${f.other} and I avoid each other now. We send mails to people who sit ten metres away.` },
      { subject: 'It is still cold here', body: `There is no more shouting, but there is no talking either. The work with ${f.other} suffers from it.` },
      { subject: 'We have not solved it', body: `I had hoped for a better end. ${f.other} and I only speak when we have to.` },
    ] },
  }[ending]!],
};
