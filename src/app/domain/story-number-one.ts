import { body, chance, memory, PROUD, surname, type LetterPart, type StoryScript } from './storylines';

/** He scores more than his teammate and wants to be the number one driver. */
export const numberOneStory: StoryScript = {
  causes: { points: 'He asked for number one status', support: 'He no longer wanted to be the second driver' },
  endings: { status: 'You made him the number one driver', promise: 'You promised him number one status if he stayed ahead', accepts: 'He accepted that he is not the number one', angry: 'He was angry about his place in the team' },
  opening: (cause, f) => [cause === 'support' ? { key: 'number-one-support', versions: [
    { subject: `${surname(f.name)} is tired of helping`, body: `My contract says I support ${f.teammate}. The results say I am the faster driver this season. I think it is time to change that.` },
    { subject: `${surname(f.name)}: "Who supports whom?"`, body: `I accepted the second role because you asked me to. Now I finish in front of ${f.teammate} more often than behind him. I want to be the number one driver.` },
    { subject: `${surname(f.name)} wants a new role`, body: `I did what my role asks of me. But this season I am the one who gets the results, not ${f.teammate}. I want my role to match that.` },
  ] } : { key: 'number-one-points', versions: [
    { subject: `${surname(f.name)} wants to be number one`, body: `I want to talk about my place in the team. I am doing better than ${f.teammate}, and I want to be the number one driver.` },
    { subject: `${surname(f.name)}: "Look at the results"`, body: `The season speaks for itself. When it matters, I want the team behind me, and not behind both of us.` },
    { subject: `${surname(f.name)} asks for the lead`, body: `I think I have earned number one status this season. ${f.teammate} is a good driver, but the results are clear.` },
  ] }, f.lead < 20 ? { key: 'number-one-races', versions: body(
    `I finished ahead of ${f.teammate} in ${f.wins} of the ${f.duels} races we both finished.`,
    `In ${f.wins} of our ${f.duels} races I crossed the line before him.`,
    `Count the races: ${f.wins} of the ${f.duels} went my way.`) } : { key: 'number-one-gap', versions: body(
    `I have ${f.lead} points more than ${f.teammate}.`,
    `The difference between us is ${f.lead} points. That is not luck.`,
    `${f.lead} points: that is how far I am ahead of ${f.teammate}.`) }, ...memory(f)],
  options: (_cause, f) => [
    { key: 'now', label: 'Make him the number one driver now' },
    { key: 'promise', label: 'Promise it if he is still ahead after six races' },
    { key: 'equal', label: `Say that he and ${f.teammate} stay equal` },
    { key: 'no', label: f.teammate ? `Tell him that ${f.teammate} stays first` : 'Say no' },
  ],
  ending: (_cause, answers, f, roll) => {
    if (answers[0] === 'now') return 'status';
    if (answers[0] === 'promise') return 'promise';
    const character = f.personality === 'The Team Player' ? 20 : f.personality === 'The Veteran' ? 10 : PROUD.includes(f.personality) ? -15 : 0;
    return roll < chance(50 + (f.loyalty - 50) * 0.5 + character - (answers[0] === 'no' ? 25 : answers[0] === 'silence' ? 35 : 0)) ? 'accepts' : 'angry';
  },
  letter: (_cause, ending, f) => [{
    status: { key: 'number-one-status', versions: [
      { subject: `${surname(f.name)} thanks you for the trust`, body: `That means a lot to me. I will show you every weekend that it was the right choice. ${f.teammate} will need some time to get used to it.` },
      { subject: `${surname(f.name)} is the number one`, body: `Thank you. I know what you expect from me now, and I am ready for it. Please talk to ${f.teammate} as well.` },
      { subject: `${surname(f.name)}: "I will not let you down"`, body: `Good. Then I will lead this team the way a number one should. I understand that ${f.teammate} will not like this.` },
    ] },
    promise: { key: 'number-one-promise', versions: [
      { subject: `${surname(f.name)} accepts the challenge`, body: `Fair enough. Six races, and then we look at the results again. I will hold you to it.` },
      { subject: `${surname(f.name)} counts on your word`, body: `Six more races ahead of ${f.teammate}, and the status is mine. I can work with that.` },
      { subject: `${surname(f.name)}: "Six races"`, body: `I would have liked it now, but this is clear. I will stay ahead, and then I expect you to do what you said.` },
    ] },
    accepts: { key: 'number-one-accepts', versions: [
      { subject: `${surname(f.name)} leaves it at that`, body: `I hoped for another answer, but I understand it. I will keep doing my best, and maybe we talk about it again one day.` },
      { subject: `${surname(f.name)} respects your choice`, body: `You run the team, so it is your decision. I will do my work as I always do.` },
      { subject: `${surname(f.name)} moves on`, body: `All right. I said what I had to say. Let us concentrate on the next race.` },
    ] },
    angry: { key: 'number-one-angry', versions: [
      { subject: `${surname(f.name)} does not accept this`, body: `So results do not count here. Other teams have noticed what I do this season, even if you have not.` },
      { subject: `${surname(f.name)}: "Then what do I drive for?"`, body: `I get the results and nothing changes. Do not be surprised when my phone rings and I answer it.` },
      { subject: `${surname(f.name)} feels passed over`, body: `I am very disappointed. My manager says there are teams that would build around me. I will listen to them now.` },
    ] },
  }[ending]!],
};

/** After six races the results decide: he is owed the status, or the promise is off. */
export function leadLetter(name: string, teammate: string, owed: boolean): LetterPart[] {
  const short = surname(name);
  return owed ? [{ key: 'lead-owed', versions: [
    { subject: `${short}: "Six races later"`, body: `Six races later I am still ahead of ${teammate}. You know what you promised me.` },
    { subject: `${short} did his part`, body: `I stayed ahead of ${teammate}, as we agreed. Now it is your turn.` },
    { subject: `${short} reminds you of your promise`, body: `The six races are over and the results are on my side. I would like my number one status now.` },
  ] }, { key: 'lead-how', versions: body(...Array(3).fill('You can give him the status on his driver page, under Talks. After the next race he counts it as a broken promise.')) }]
    : [{ key: 'lead-lapsed', versions: [
      { subject: `${short} is no longer ahead`, body: `The six races are over, and ${teammate} has caught up with me. A deal is a deal: I will not ask for the status now.` },
      { subject: `${short} keeps to the deal`, body: `I said I would stay ahead and I did not. So you owe me nothing. I will have to try again.` },
      { subject: `${short}: "Not this time"`, body: `I had hoped to write a different mail. ${teammate} did better in these six races, so our deal is off.` },
    ] }];
}
