import { chance, surname, type StoryScript } from './storylines';

/** An older driver wonders whether this is his last season. */
export const veteranStory: StoryScript = {
  causes: { age: 'He thought about ending his career', tired: 'He had lost the joy of racing' },
  endings: { stays: 'He decided to go on for another year', later: 'He wanted to decide after the season', last: 'He announced that this was his last season' },
  opening: (cause, f) => [cause === 'tired' ? { key: 'veteran-tired', versions: [
    { subject: `${surname(f.name)} misses the joy`, body: `I notice that I look forward to going home more than to the next race. I am ${f.age}, and I wonder if it is time to stop.` },
    { subject: `${surname(f.name)} is tired`, body: 'The travelling, the training, the pressure: it costs me more than it used to. I am thinking about ending my career.' },
    { subject: `${surname(f.name)}: "Do I still want this?"`, body: 'I used to be the first one at the track. Lately I am not. I am asking myself if I should go on after this season.' },
  ] } : { key: 'veteran-age', versions: [
    { subject: `${surname(f.name)} thinks about stopping`, body: `I am ${f.age} now, and I have started to think about life after racing. I have not decided anything, but you should know.` },
    { subject: `${surname(f.name)} looks at the years ahead`, body: `At ${f.age} you do not plan three seasons ahead any more. I am asking myself if this one should be the last.` },
    { subject: `${surname(f.name)}: "How long do I go on?"`, body: 'My family asks me when I will stop, and I no longer have an answer ready. I wanted to talk to you before I talk to anyone else.' },
  ] }],
  options: () => [
    { key: 'stay', label: 'Ask him to go on for one more year' },
    { key: 'lighter', label: 'Offer him fewer duties outside the races' },
    { key: 'heart', label: 'Tell him to follow his heart' },
    { key: 'decide', label: 'Ask him to decide now' },
  ],
  ending: (_cause, answers, f, roll) => {
    const answer = answers[0];
    const base = { stay: 42, lighter: 45, heart: 28, decide: 38 }[answer] ?? 0;
    const fit = answer === 'lighter' ? (f.ambition === 'life-outside-racing' ? 20 : f.ambition === 'championship' ? -15 : 0) : answer === 'stay' && f.ambition === 'championship' ? 10 : 0;
    const stays = chance(base + fit + (f.loyalty - 50) * 0.3 + (f.motivation - 50) * 0.5 - Math.max(0, f.age - 37) * 3);
    if (answer === 'silence') return roll < 50 ? 'later' : 'last';
    if (roll < stays) return 'stays';
    // Whoever asks for a decision gets one.
    return answer !== 'decide' && roll < Math.min(95, stays + 30) ? 'later' : 'last';
  },
  letter: (_cause, ending, f) => [{
    stays: { key: 'veteran-stays', versions: [
      { subject: `${surname(f.name)} goes on`, body: 'I have made up my mind: I am not done yet. I will race next year as well.' },
      { subject: `${surname(f.name)}: "One more year"`, body: 'I talked about it at home, and we agree. There is at least one more season in me.' },
      { subject: `${surname(f.name)} still wants to race`, body: 'Your mail made me think about why I started. I will not stop this winter.' },
    ] },
    later: { key: 'veteran-later', versions: [
      { subject: `${surname(f.name)} takes his time`, body: 'I cannot give you an answer now. I will finish the season first and decide in the winter.' },
      { subject: `${surname(f.name)} has not decided`, body: 'It changes from day to day. Let me race, and after the last Grand Prix I will know.' },
      { subject: `${surname(f.name)} waits until the winter`, body: 'I do not want to decide this between two races. You will hear from me when the season is over.' },
    ] },
    last: { key: 'veteran-last', versions: [
      { subject: `${surname(f.name)} will stop after this season`, body: `This is my last season. I tell you now, so that you have time to find someone for my seat at ${f.team}. I will give everything until the last lap.` },
      { subject: `${surname(f.name)}: "It is time"`, body: 'I have decided to end my career after the last race of this year. It feels right. You can start looking for my successor.' },
      { subject: `${surname(f.name)} announces his farewell`, body: `When this season ends, I hang up my helmet. Thank you for the time at ${f.team}. Please look for someone good for my car.` },
    ] },
  }[ending]!],
};
