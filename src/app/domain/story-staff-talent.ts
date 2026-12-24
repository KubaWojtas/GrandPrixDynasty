import { costText, paymentText } from './owner-money-text';
import type { StaffStory } from './staff-stories';

/** An assistant wants a chance. */
export const talentStory: StaffStory = {
  causes: { ready: 'Almost as good as the boss', waiting: 'No training for two seasons' },
  endings: { promoted: 'Got the job', learning: 'Stayed to learn more', back: 'Went back to learning after the trial', waits: 'Accepted to wait', gone: 'Left for another team' },
  opening: (cause, f) => [cause === 'ready'
    ? { key: 'staff-talent-ready', versions: [
      { subject: 'I am ready for more', body: `I have learned a lot from ${f.boss}. I believe that I can do the job of ${f.job} myself now. Give me a chance to show it.` },
      { subject: 'Will you give me a chance?', body: `People already come to me with questions that ${f.boss} should answer. I want to be your ${f.job} one day, and I hope that day is close.` },
      { subject: 'My future in this team', body: `I do not want to be an assistant for ever. The work of ${f.boss} holds no secrets for me any more.` },
    ] }
    : { key: 'staff-talent-waiting', versions: [
      { subject: 'Have you forgotten me?', body: `I came here to learn the job of ${f.job}. For two seasons nobody has invested in me. I wonder if I am in the right place.` },
      { subject: 'I am standing still', body: `I still do the same work as two years ago, and there was no training at all. I want to know what you plan to do with me.` },
      { subject: 'A question about my future', body: `Other assistants of my age get training and responsibility. I get coffee for ${f.boss}. Is there a plan for me?` },
    ] }],
  options: (_cause, f) => [
    { key: 'promote', label: `Give them the job now, for ${paymentText(f.promoteCost)} (${f.boss} leaves)` },
    ...(f.canTrial ? [{ key: 'trial', label: `A trial of five races (${f.boss} steps back)` }] : []),
    ...(f.canTrain ? [{ key: 'training', label: 'Promise a training programme' }] : []),
    { key: 'patience', label: 'Ask for patience' },
  ],
  reply: (_cause, answers, f) => answers.length !== 1 || answers[0] !== 'trial' ? null : {
    letter: [f.rating >= f.bossRating - 5
      ? { key: 'staff-talent-report-good', versions: [
        { subject: 'My five races are over', body: `The trial is over, and I think it went well. I rate ${f.rating} and ${f.boss} rates ${f.bossRating}. I want to keep this job.` },
        { subject: 'What do you think of me now?', body: `I did the work of ${f.boss} for five races and nothing went wrong. The ratings are ${f.rating} for me and ${f.bossRating} for ${f.boss}. It is your choice.` },
        { subject: 'I have shown what I can do', body: `Five races, and I enjoyed every one of them. We are close: ${f.rating} against ${f.bossRating} for ${f.boss}. May I stay in this job?` },
      ] }
      : { key: 'staff-talent-report-hard', versions: [
        { subject: 'It was harder than I thought', body: `The trial is over. I made mistakes and I learned from them. I rate ${f.rating}, and ${f.boss} is still better with ${f.bossRating}. I leave the choice to you.` },
        { subject: 'Five difficult races', body: `I will be honest: I needed help more than once. The ratings are ${f.rating} for me and ${f.bossRating} for ${f.boss}. But I would like to go on.` },
        { subject: 'The end of my trial', body: `Now I know how much ${f.boss} does in a weekend. I am at ${f.rating} and ${f.boss} is at ${f.bossRating}, but I can grow into it.` },
      ] }],
    options: [{ key: 'keep', label: `Keep them in the job, for ${costText(f.promoteCost)} (${f.boss} leaves)` }, { key: 'back', label: `Give the job back to ${f.boss}` }],
  },
  ending: (_cause, answers, _f, roll) => {
    const last = answers[answers.length - 1];
    if (last === 'promote' || last === 'keep') return 'promoted';
    if (last === 'training') return 'learning';
    if (answers[0] === 'trial') return 'back';
    return roll < (last === 'patience' ? 35 : 70) ? 'gone' : 'waits';
  },
  letter: (_cause, ending, f) => [{
    promoted: { key: 'staff-talent-promoted', versions: [
      { subject: 'Thank you for this chance', body: `I moved into my new office today. I will do everything to be a good ${f.job}.` },
      { subject: 'My first days in the job', body: `It is strange to sit in this chair, but it feels right. You will not regret this.` },
      { subject: 'I will not let you down', body: `I called my parents to tell them that I am your ${f.job} now. Thank you for believing in me.` },
    ] },
    learning: { key: 'staff-talent-learning', versions: [
      { subject: 'I look forward to the training', body: 'That is what I wanted to hear. Tell me when it starts, and I will be there.' },
      { subject: 'Thank you for investing in me', body: 'A training programme is a good next step. I will stay and learn, and I count on your word.' },
      { subject: 'Good news', body: 'Now I know that there is a plan for me. I hope that the training comes soon.' },
    ] },
    back: { key: 'staff-talent-back', versions: [
      { subject: 'Back to my own desk', body: `I would have liked to stay in the job. But I learned more in five races with your trust than in a year of watching.` },
      { subject: 'I understand your choice', body: `${f.boss} has the job again. I know now what I still have to learn.` },
      { subject: 'It was a good experience', body: `I am an assistant again. Do not wait too long with the next chance, because I am ready to work for it.` },
    ] },
    waits: { key: 'staff-talent-waits', versions: [
      { subject: 'Then I will wait', body: 'It is not the answer I hoped for. I will give it more time, but not for ever.' },
      { subject: 'I will be patient', body: `I talked about it with ${f.boss}. I will stay and keep learning for now.` },
      { subject: 'All right', body: 'I accept it, for now. I hope that you think of me when something changes.' },
    ] },
    gone: { key: 'staff-talent-gone', versions: [
      { subject: 'I found a team that wants me', body: 'Another team gives me the chance that I did not get here. I have already packed my things.' },
      { subject: 'I am leaving', body: `Thank you for what I learned here, and thank ${f.boss} for me too. I am going to a team where I can grow.` },
      { subject: 'My last day', body: 'I asked for a chance and I did not get one. So I looked for it somewhere else, and I found it.' },
    ] },
  }[ending]!],
};
