/** What happens in a lower league besides racing. Every story is one mail with a choice. Pure text and rules. */
export type LeagueStoryFacts = {
  /** The driver it is about, his teammate, the F1 team, the sponsor and the money it is about. */
  driver: string; mate: string; f1Team: string; sponsor: string; money: number;
};
/** What an answer does: money for the team (below zero it costs), reputation, the mood of the driver and his teammate, and a special change. */
export type LeagueStoryEffect = {
  result: string; money?: number; label?: string; reputation?: number; mood?: number; mateMood?: number;
  special?: 'driver-leaves' | 'junior-stays-free' | 'half-price' | 'engineer-leaves' | 'sponsor-gone';
};
export type LeagueStory = {
  sender: (facts: LeagueStoryFacts) => string;
  letter: (facts: LeagueStoryFacts) => { subject: string; body: string };
  /** The last option also counts when you do not answer. */
  options: (facts: LeagueStoryFacts) => { key: string; label: string; effect: LeagueStoryEffect }[];
};

const last = (name: string) => name.split(' ').slice(-1)[0];
const euro = (value: number) => value >= 1_000_000 ? `€${(value / 1_000_000).toFixed(1)}m` : `€${Math.round(value / 1000)}k`;

export const LEAGUE_STORIES: Record<string, LeagueStory> = {
  'sponsor-stops': {
    sender: facts => facts.sponsor,
    letter: facts => ({ subject: 'We cannot pay the rest of the season', body: `Business is bad, and we have to stop as your sponsor. The ${euro(facts.money)} you still expected this season will not come. We can pay half of it if our name stays on the car.` }),
    options: facts => [
      { key: 'half', label: 'Take half', effect: { result: `${facts.sponsor} pays half. The name stays on the car until the end of the season.`, money: -facts.money / 2, label: `${facts.sponsor} pays only half`, special: 'sponsor-gone' } },
      { key: 'end', label: 'End the deal', effect: { result: `The deal is over and the money is gone. The place on the car is free for a new sponsor.`, money: -facts.money, label: `${facts.sponsor} stopped paying`, reputation: 1, special: 'sponsor-gone' } },
    ],
  },
  'f1-wants-driver': {
    sender: facts => facts.f1Team,
    letter: facts => ({ subject: `We want ${facts.driver} now`, body: `Our reserve driver is leaving, and ${facts.driver} is the one we want. He would come to us this week. We pay your team ${euro(facts.money)}, and you find somebody else for the rest of the season.` }),
    options: facts => [
      { key: 'go', label: 'Let him go', effect: { result: `${last(facts.driver)} is now the reserve driver of ${facts.f1Team}. He thanks you for the chance.`, money: facts.money, label: `${facts.f1Team} paid for ${facts.driver}`, reputation: 4, special: 'driver-leaves' } },
      { key: 'stay', label: 'Keep him this season', effect: { result: `${last(facts.driver)} finishes the season with you. He hopes ${facts.f1Team} will still want him in the winter.`, mood: -12 } },
    ],
  },
  family: {
    sender: facts => `The family of ${facts.driver}`,
    letter: facts => ({ subject: 'We pay, so we want to be heard', body: `We pay a lot for this seat. We want ${last(facts.driver)} to get new tyres first in practice, and somebody from the family at the pit wall. ${facts.mate} already has enough.` }),
    options: facts => [
      { key: 'refuse', label: 'The team decides', effect: { result: `The family is angry and pays ${euro(facts.money)} less this season. Your engineers and ${last(facts.mate)} like that you were clear.`, money: -facts.money, label: `The family of ${facts.driver} pays less`, mood: -4, mateMood: 6, reputation: 1 } },
      { key: 'agree', label: 'Give them what they ask', effect: { result: `The family is happy. ${last(facts.mate)} is not, and he knows why.`, mood: 6, mateMood: -10 } },
    ],
  },
  'junior-dropped': {
    sender: facts => facts.f1Team,
    letter: facts => ({ subject: `${facts.driver} leaves our junior programme`, body: `We stop with ${facts.driver}. He may stay with you, but we do not pay for his seat any more. That is ${euro(facts.money)} for the rest of this season.` }),
    options: facts => [
      { key: 'keep', label: 'He can stay for free', effect: { result: `${last(facts.driver)} will not forget this. The team has to find the money somewhere else.`, money: -facts.money, label: `${facts.f1Team} stopped paying for ${facts.driver}`, mood: 14, reputation: 1, special: 'junior-stays-free' } },
      { key: 'half', label: 'Ask him for half', effect: { result: `His family finds half of the money. ${last(facts.driver)} feels the pressure.`, money: -facts.money / 2, label: `${facts.f1Team} stopped paying for ${facts.driver}`, mood: -8, special: 'half-price' } },
    ],
  },
  'engineer-offer': {
    sender: () => 'Your head engineer',
    letter: facts => ({ subject: `${facts.f1Team} offered me a job`, body: `${facts.f1Team} wants me at their factory. I like it here, but they pay much better. With ${euro(facts.money)} extra I stay until the end of the season.` }),
    options: facts => [
      { key: 'pay', label: `Pay ${euro(facts.money)}`, effect: { result: 'Your head engineer stays. The rest of the team can keep working as they did.', money: -facts.money, label: 'Bonus for the head engineer' } },
      { key: 'go', label: 'Wish them luck', effect: { result: 'Your head engineer leaves for F1. The team is a little weaker without that experience.', reputation: 1, special: 'engineer-leaves' } },
    ],
  },
  'sponsor-day': {
    sender: facts => facts.sponsor,
    letter: facts => ({ subject: 'A day with our customers', body: `We want both drivers for a full day with our customers, two days before the next race. We pay ${euro(facts.money)} for it.` }),
    options: facts => [
      { key: 'yes', label: 'Do it', effect: { result: `The customers had a great day. ${last(facts.driver)} and ${last(facts.mate)} are tired before the race weekend starts.`, money: facts.money, label: `Customer day for ${facts.sponsor}`, mood: -5, mateMood: -5 } },
      { key: 'no', label: 'The drivers need their rest', effect: { result: `${facts.sponsor} understands. The drivers are glad.`, mood: 3, mateMood: 3 } },
    ],
  },
  teammates: {
    sender: facts => facts.driver,
    letter: facts => ({ subject: `I cannot work with ${last(facts.mate)}`, body: `${facts.mate} looked at my data and told the other drivers about it. I do not want to share my data with him any more.` }),
    options: facts => [
      { key: 'together', label: 'Bring them together', effect: { result: `It takes a long evening, but they shake hands. The meal and the hotel cost ${euro(facts.money)}.`, money: -facts.money, label: 'An evening with both drivers', mood: 5, mateMood: 4 } },
      { key: 'back', label: `Back ${last(facts.driver)}`, effect: { result: `${last(facts.driver)} feels supported. ${last(facts.mate)} says it never happened.`, mood: 8, mateMood: -10 } },
      { key: 'ignore', label: 'They must solve it', effect: { result: 'Nobody says a word about it any more, and that is the problem.', mood: -5, mateMood: -3 } },
    ],
  },
  'old-parts': {
    sender: () => 'Your workshop',
    letter: facts => ({ subject: 'Used parts for a good price', body: `Another team sells its used parts. We would save ${euro(facts.money)} on repairs. The drivers would rather have new ones.` }),
    options: facts => [
      { key: 'buy', label: 'Buy the used parts', effect: { result: `The team saves ${euro(facts.money)}. Both drivers noticed the old parts at once.`, money: facts.money, label: 'Saved with used parts', mood: -4, mateMood: -4 } },
      { key: 'new', label: 'Only new parts', effect: { result: 'The drivers trust the car, and that is worth something too.', mood: 3, mateMood: 3 } },
    ],
  },
};
