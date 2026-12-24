import type { CarStory } from './car-stories';

/** A rival brings something that looks a lot like your best idea. */
export const copycatStory: CarStory = {
  causes: { copy: 'A rival copied one of your ideas' },
  endings: { upheld: 'The FIA agreed with your protest', rejected: 'The FIA rejected your protest', ahead: 'You answered with a new idea', copied: 'You let the rival copy it', press: 'The press took your side', sour: 'The press called you a bad loser' },
  opening: (_cause, f) => [{ key: 'copycat', versions: [
    { subject: `${f.rival} copied our idea`, body: `Look at the photos of the new ${f.rival} car. That is our ${f.area}, almost line for line. We are among the best in that area, and they want the same. What do we do?` },
    { subject: `The new ${f.rival} car looks familiar`, body: `My engineers recognised it at once. ${f.rival} has taken our solution for the ${f.area}. It will bring them closer. We can protest, answer with something better, or live with it.` },
    { subject: 'Someone has been looking at our car', body: `${f.rival} will race with a copy of our work on the ${f.area}. A protest may not succeed, but I do not like to watch this and say nothing.` },
  ] }],
  options: () => [
    { key: 'protest', label: 'Protest to the FIA, €500k' },
    { key: 'develop', label: 'Develop our idea further, €1.0m' },
    { key: 'press', label: 'Tell the press about it' },
    { key: 'leave', label: 'Let it go' },
  ],
  ending: (_cause, answers, _f, roll) => {
    if (answers[0] === 'protest') return roll < 55 ? 'upheld' : 'rejected';
    if (answers[0] === 'press') return roll < 55 ? 'press' : 'sour';
    return answers[0] === 'develop' ? 'ahead' : 'copied';
  },
  letter: (_cause, ending, f) => [{
    upheld: { key: 'copycat-upheld', versions: [
      { subject: 'The FIA agrees with us', body: `${f.rival} has to take the copy off the car. They gain nothing from it.` },
      { subject: 'Our protest was successful', body: `The stewards saw what we saw. ${f.rival} goes back to its old parts.` },
      { subject: `${f.rival} must remove the copy`, body: `It was worth the money. The FIA does not allow ${f.rival} to race with our idea.` },
    ] },
    rejected: { key: 'copycat-rejected', versions: [
      { subject: 'The FIA rejects our protest', body: `The FIA says that ${f.rival} did its own work. We lost the money, and they are a little closer to us with their ${f.area}.` },
      { subject: 'No luck with the protest', body: `Looking alike is not against the rules, says the FIA. ${f.rival} keeps the parts and comes a little closer.` },
      { subject: `${f.rival} may keep it`, body: `Our evidence was not strong enough. ${f.rival} gains on us in the ${f.area}.` },
    ] },
    ahead: { key: 'copycat-ahead', versions: [
      { subject: 'We are already working on the next step', body: `${f.rival} comes a little closer with its copy. We answer with something new: start a part for the ${f.area} within eight races, and it is ready a week sooner with less risk.` },
      { subject: 'Let them copy the old one', body: `They have our last idea, and we have the next one. A new part for the ${f.area} takes a week less now, if we start it within eight races.` },
      { subject: 'The best answer is a better part', body: `The design office is motivated. ${f.rival} gains a little for now, but our next part for the ${f.area} has a head start for eight races.` },
    ] },
    copied: { key: 'copycat-copied', versions: [
      { subject: `${f.rival} has come closer`, body: `As expected, the copy works. ${f.rival} is a little stronger with its ${f.area} now.` },
      { subject: 'The copy works for them', body: `${f.rival} gained from our idea. It is a compliment, in a way.` },
      { subject: `We watch ${f.rival} catch up`, body: `Their ${f.area} got better with our solution. We keep our eyes on our own work.` },
    ] },
    press: { key: 'copycat-press', versions: [
      { subject: 'The press is on our side', body: `Every paper has the two photos next to each other. ${f.rival} still gains from the copy, but everyone knows whose idea it was. That is good for our name.` },
      { subject: 'Everyone has seen the photos', body: `The story did us good: people now talk about our design office. It does not stop ${f.rival} from using the copy.` },
      { subject: `${f.rival} has some explaining to do`, body: `The journalists asked them the right questions. The copy stays on their car, but our reputation has grown.` },
    ] },
    sour: { key: 'copycat-sour', versions: [
      { subject: 'The press did not like our story', body: `They wrote that we complain because ${f.rival} is getting faster. That hurts our name a little, and the copy stays on their car.` },
      { subject: 'That did not go well', body: `The papers call us bad losers. ${f.rival} says nothing and races with the copy.` },
      { subject: 'We should have kept quiet', body: `The story turned against us, and ${f.rival} gains from our idea anyway.` },
    ] },
  }[ending]!],
};
