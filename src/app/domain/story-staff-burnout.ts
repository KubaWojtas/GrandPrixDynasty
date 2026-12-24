import { HELP_COST, REST_RACES, type StaffStory } from './staff-stories';
import { costText } from './owner-money-text';
import { chance } from './storylines';

/** Somebody has worked too hard for too long. */
export const burnoutStory: StaffStory = {
  causes: { season: 'The last season was very hard', friction: 'There was too much trouble at work' },
  endings: { rested: 'Came back stronger after a rest', helped: 'Got better with extra help', holds: 'Kept going without help', collapse: 'Could not go on' },
  opening: (cause, f) => [f.colleague
    ? { key: `staff-burnout-colleague-${cause}`, versions: [
      { subject: `I am worried about ${f.name}`, body: `${f.name} would never tell you this, so I will. ${cause === 'season' ? 'Last season took too much' : 'All the trouble at work takes too much'}, and I think that it can go wrong soon.` },
      { subject: `Have you seen ${f.name} lately?`, body: `Your ${f.job} is the first to arrive and the last to leave, and looks worn out. ${cause === 'season' ? 'It has been like that since last season.' : 'The arguments do not help either.'} You need to do something.` },
      { subject: 'Somebody needs your help', body: `I found ${f.name} asleep at the desk this morning. ${cause === 'season' ? 'There was no break after that awful season.' : 'There is too much tension in that department.'} Please talk about it.` },
    ] }
    : cause === 'season'
      ? { key: 'staff-burnout-season', versions: [
        { subject: 'I am tired', body: 'Last season was the hardest of my life, and I went on without a break. I notice that I make mistakes now.' },
        { subject: 'I cannot keep this up', body: 'After last year I thought that the winter would help. It did not. I sleep badly and I forget things.' },
        { subject: 'I have to tell you something', body: 'I have worked every weekend since that terrible season. My doctor says that I must slow down.' },
      ] }
      : { key: 'staff-burnout-friction', versions: [
        { subject: 'It is too much for me', body: 'Every day there is another argument. I go home with a headache and I come back with one.' },
        { subject: 'I am running on empty', body: 'I like the work, but all the trouble around it wears me out. I do not know how long I can go on.' },
        { subject: 'I need to be honest', body: 'The tension of the last months has worn me out. I cannot do my job like this.' },
      ] }],
  options: (_cause, f) => [
    ...(f.canRest ? [{ key: 'rest', label: `${REST_RACES} races of rest (${f.assistant} takes over)` }] : []),
    { key: 'help', label: `Pay for extra help, ${costText(HELP_COST)}` },
    { key: 'go-on', label: `Ask ${f.name} to keep going` },
  ],
  ending: (_cause, answers, f, roll) => {
    if (answers[0] === 'rest') return 'rested';
    if (answers[0] === 'help') return 'helped';
    return roll < chance(55 + f.friction / 4 + (answers[0] === 'silence' ? 15 : 0)) ? 'collapse' : 'holds';
  },
  letter: (_cause, ending, f) => [{
    rested: { key: 'staff-burnout-rested', versions: [
      { subject: 'I am back', body: `I slept, I walked and I did not look at one screen. Thank you, and thank ${f.assistant || 'the team'} for doing my work.` },
      { subject: 'Ready to work again', body: 'These weeks were what I needed. I have new ideas and I want to start today.' },
      { subject: 'Thank you for the rest', body: 'Not every team would have done this for me. I feel better than I have in years.' },
    ] },
    helped: { key: 'staff-burnout-helped', versions: [
      { subject: 'It is getting better', body: 'With the extra people I can go home on time. I am not there yet, but every week is a little better.' },
      { subject: 'The help has arrived', body: 'Two new people took over part of my work. I can breathe again. Thank you.' },
      { subject: 'A lot less on my desk', body: 'I did not want to ask for help, and I am glad that you gave it. Slowly it goes the right way.' },
    ] },
    holds: { key: 'staff-burnout-holds', versions: [
      { subject: 'I am still here', body: 'I got through it on my own. But I asked you for help, and I did not get it.' },
      { subject: 'The worst is over', body: 'It goes a little better now. I did that myself, and I will remember it.' },
      { subject: 'I kept going', body: 'I went on without a rest or any help. Please do not let it come to that again.' },
    ] },
    collapse: { key: 'staff-burnout-collapse', versions: [
      { subject: 'I could not go on', body: 'Yesterday I broke down at work. I will do what I can, but I will not be myself for the rest of the season.' },
      { subject: 'My doctor has decided for me', body: 'I may only work half days until the winter. I told you that this could happen.' },
      { subject: 'It went wrong', body: 'I had to be driven home from the factory. I am back, but do not expect too much from me this season.' },
    ] },
  }[ending]!],
};
