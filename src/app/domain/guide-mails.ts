/** The mails a new career starts with: one for each part of the dock. They only explain, so they can be read or skipped. */
export type GuidePlace = { section: 'hq' | 'inbox' | 'team' | 'car' | 'business' | 'season'; tab: string; label: string };
export type GuideMail = { key: string; subject: string; body: string; place: GuidePlace };

export const GUIDE_MAILS: readonly GuideMail[] = [
  { key: 'home', subject: 'Home: where every day starts', place: { section: 'hq', tab: 'career', label: 'Home' },
    body: 'Home shows what needs a decision, the next race and how the team stands. When you are not sure what to do, start here.' },
  { key: 'inbox', subject: 'Inbox and Continue: how time passes', place: { section: 'inbox', tab: 'inbox', label: 'Inbox' },
    body: 'The button at the bottom always holds your next step. Between races it says Continue. Quiet days pass together, up to a week at once. It stops when mail comes in, when something needs you and when race week starts. The space bar does the same. Mail that needs an answer says how long you have. Paddock stories are under News.' },
  { key: 'team', subject: 'Team: drivers, staff and contracts', place: { section: 'team', tab: 'team', label: 'Team' },
    body: 'Here you find your drivers and how they feel, your staff, the academy, the driver market and every contract. Look at the contracts in good time: a driver without a new deal leaves at the end of the season.' },
  { key: 'car', subject: 'Car: upgrades, engines and facilities', place: { section: 'car', tab: 'development', label: 'Car' },
    body: 'Here you see how fast the car is, start upgrades and compare yourself with rivals. Upgrades take weeks, so start early. You also change worn engines and gearboxes here. Too many new ones in a season cost places on the grid. The factory buildings are under Facilities.' },
  { key: 'finances', subject: 'Finances: budget and sponsors', place: { section: 'business', tab: 'finances', label: 'Finances' },
    body: 'Here you see what you have, what comes in after each race and what you have promised to pay. You start with three sponsors and can sign more under Sponsors. Every sponsor has a target, and missing it makes them unhappy.' },
  { key: 'season', subject: 'Season: calendar, standings and your job', place: { section: 'season', tab: 'calendar', label: 'Season' },
    body: 'Here you find the calendar, the standings, the rules and what the board expects of you. The race weekend opens by itself in race week: practice, qualifying, your race plan and then the race.' },
];
