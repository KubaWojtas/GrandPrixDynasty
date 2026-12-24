import type { OwnerStory } from './owner-stories';

const DEAL = 'In return we want two top three finishes in three seasons, and this season is the first.';

/** After a title the owner wants to stay at the top, and pays for it. */
export const planStory: OwnerStory = {
  causes: { title: 'You won a title last season' },
  endings: { building: 'The owner paid for a building', staff: 'The owner paid for a reward for the staff', none: 'You made no plan with the owner' },
  opening: () => [{ key: 'owner-plan', versions: [
    { subject: 'How do we stay at the top?', body: `The title was only the start. We want to pay for something that keeps this team strong. ${DEAL}` },
    { subject: 'A plan after the title', body: `Winning once is nice, staying there is harder. Tell us what the team needs and we pay for it. ${DEAL}` },
    { subject: 'We want more of this', body: `We enjoyed last season very much. Choose something that helps the team, and send us the bill. ${DEAL}` },
  ] }],
  options: (_cause, f) => [
    ...(f.building ? [{ key: 'building', label: `Let them pay for a better ${f.building}` }] : []),
    { key: 'staff', label: 'Let them pay for a reward for the staff' },
    { key: 'none', label: 'Make no promises about the coming years' },
  ],
  ending: (_cause, answers, f) => answers[0] === 'building' ? (f.building ? 'building' : 'staff') : answers[0] === 'staff' ? 'staff' : 'none',
  letter: (_cause, ending, f) => [{
    building: { key: 'owner-plan-building', versions: [
      { subject: 'The builders are on their way', body: `Work on the ${f.building} starts today, and we pay for all of it. Now it is up to you: two top three finishes in three seasons.` },
      { subject: `A better ${f.building}`, body: 'We signed the contract with the builders, and it does not cost the team anything. We count on two top three finishes in three seasons.' },
      { subject: 'We are building', body: `The ${f.building} gets better at our expense. Two of the three seasons should end in the top three.` },
    ] },
    staff: { key: 'owner-plan-staff', versions: [
      { subject: 'A thank you to the staff', body: 'Everybody in the team gets a reward from us, and the mood is excellent. We count on two top three finishes in three seasons.' },
      { subject: 'The staff deserve it', body: 'We told your people ourselves. They trust the team more now. Two of the three seasons should end in the top three.' },
      { subject: 'We looked after your people', body: 'The reward for the staff is paid. Now help them to two top three finishes in three seasons.' },
    ] },
    none: { key: 'owner-plan-none', versions: [
      { subject: 'No plan, then', body: 'We understand that you do not want to promise results. We go on year by year.' },
      { subject: 'One year at a time', body: 'That is an honest answer. We keep our money, and you keep your freedom.' },
      { subject: 'We leave it at this', body: 'No plan and no conditions. Enjoy the title, you earned it.' },
    ] },
  }[ending]!],
};
