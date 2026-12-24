import { paymentText } from './owner-money-text';
import { ENGINE_COSTS, type RareFacts, type RareStory } from './rare-stories';

const others = (f: RareFacts) => [
  { key: 'strong', label: `${f.strong}, ${f.strongWord}, for ${paymentText(ENGINE_COSTS.strong)}` },
  { key: 'cheap', label: `${f.cheap}, ${f.cheapWord}, for ${paymentText(ENGINE_COSTS.cheap)}` },
];

/** The engine supplier stops. It writes the first mails, and the ending tells what is in the car next season. */
export const engineStory: RareStory = {
  causes: { focus: 'They wanted to build engines for fewer teams', costs: 'It cost them too much' },
  endings: { strong: 'You chose the strongest other engine', cheap: 'You chose the cheapest engine', stays: 'They stayed for more money', late: 'You were too late to choose' },
  opening: (cause, f) => [cause === 'focus'
    ? { key: 'rare-engine-focus', versions: [
      { subject: 'We stop with your engines', body: `After this season we want to put all our people on fewer cars. From ${f.nextYear} you need another engine. We tell you now, so that you have time to look around.` },
      { subject: `No ${f.supplier} engine next year`, body: `It is not about your team. We simply cannot build good engines for everybody, so we will not deliver to you in ${f.nextYear}.` },
      { subject: 'The end of our deal', body: `Our board has decided to deliver engines to fewer teams. This is our last season together.` },
    ] }
    : { key: 'rare-engine-costs', versions: [
      { subject: 'We have to stop', body: `Every engine that we send you costs us more than you pay. We cannot go on like this after the season, so for ${f.nextYear} you need another supplier.` },
      { subject: `${f.supplier} cuts its costs`, body: `We have to save money, and your engines are on the list. You can count on us until the last race, but not in ${f.nextYear}.` },
      { subject: 'A hard decision', body: `We looked at the numbers for weeks. Our deal does not fit in our budget any more. After this season it ends.` },
    ] }, { key: 'rare-engine-ask', versions: [{ body: `${f.strong} and ${f.cheap} both have engines for you.` }, { body: `We know that ${f.strong} and ${f.cheap} are open to a deal.` }, { body: `You could talk to ${f.strong} or ${f.cheap}. They can both deliver.` }] }],
  options: (_cause, f) => [...others(f), { key: 'stay', label: `Ask ${f.supplier} to stay, for ${paymentText(ENGINE_COSTS.stay)}` }],
  reply: (_cause, answers, f) => answers.length === 1 && answers[0] === 'stay' && !f.keeps ? {
    letter: [{ key: 'rare-engine-no', versions: [
      { subject: 'Our answer is still no', body: `It is a good offer, and we talked about it for a long time. But we have made our choice. Please do not wait too long to find another engine.` },
      { subject: 'It is not about the money', body: `Even for this sum we cannot do it. ${f.strong} and ${f.cheap} are waiting for your call.` },
      { subject: 'Thank you, but no', body: 'We are honoured that you want to keep us. We will help you to change to another engine as well as we can.' },
    ] }],
    options: others(f),
  } : null,
  ending: (_cause, answers) => ({ strong: 'strong', cheap: 'cheap', stay: 'stays' } as Record<string, string>)[answers[answers.length - 1]] ?? 'late',
  letter: (_cause, ending, f) => [{
    strong: { key: 'rare-engine-strong', versions: [
      { subject: `You race with ${f.strong} from ${f.nextYear}`, body: `We heard that you signed with ${f.strong}. Good choice. We will miss you on the track, but not behind us.` },
      { subject: 'A good engine for you', body: `${f.strong} has confirmed it to us: they deliver from ${f.nextYear}. Until then we give you everything we have.` },
      { subject: 'All the best with your new engine', body: `Our engineers will give all the drawings that they need to ${f.strong}. Your new car can be ready in time.` },
    ] },
    cheap: { key: 'rare-engine-cheap', versions: [
      { subject: `You race with ${f.cheap} from ${f.nextYear}`, body: `We heard that you signed with ${f.cheap}. It saves you a lot of money. We wish you good luck.` },
      { subject: 'Your deal is done', body: `${f.cheap} told us that they deliver from ${f.nextYear}. We will help them where we can.` },
      { subject: 'Good luck next season', body: `So it is ${f.cheap} for you. We finish this season together first, and we will do it well.` },
    ] },
    stays: { key: 'rare-engine-stays', versions: [
      { subject: 'We stay', body: 'You made us change our minds. For this money we can keep a group of people on your engines.' },
      { subject: 'One more time', body: 'We did not expect that you would fight for us like this. The deal goes on.' },
      { subject: 'All right, we go on', body: `Our board needed a day, and then they said yes. You will have a ${f.supplier} engine next year too.` },
    ] },
    late: { key: 'rare-engine-late', versions: [
      { subject: `Only ${f.cheap} was left`, body: `You waited too long, and the best engines were gone. ${f.cheap} delivers from ${f.nextYear}, and they asked ${paymentText(ENGINE_COSTS.late)} because they knew that you had no choice.` },
      { subject: 'We found somebody for you', body: `We did not hear from you, and without an engine you cannot race. ${f.cheap} takes over in ${f.nextYear}, for ${paymentText(ENGINE_COSTS.late)}.` },
      { subject: 'It was almost too late', body: `The FIA asked us who would deliver your engines. It will be ${f.cheap}, and it costs you ${paymentText(ENGINE_COSTS.late)}.` },
    ] },
  }[ending]!],
};
