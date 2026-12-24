/**
 * Inbox rules: how a message is filed, how long a decision stays open,
 * what happens when it is ignored and how much correspondence is kept.
 */

export type InboxCategory = 'race' | 'medical' | 'drivers' | 'staff' | 'commercial' | 'board' | 'technical' | 'paddock';

export const INBOX_CATEGORIES: { key: InboxCategory; label: string; icon: string }[] = [
  { key: 'race', label: 'Races', icon: '🏁' },
  { key: 'drivers', label: 'Drivers & academy', icon: '♟' },
  { key: 'staff', label: 'Staff', icon: '★' },
  { key: 'commercial', label: 'Sponsors & money', icon: '€' },
  { key: 'board', label: 'Board & owners', icon: '♜' },
  { key: 'technical', label: 'Car development', icon: '⚙' },
  { key: 'paddock', label: 'Paddock news', icon: '◎' },
  { key: 'medical', label: 'Medical', icon: '✚' },
];

const DRIVER_ACTIONS = new Set([
  'scout-driver', 'academy-scout', 'academy-recruit', 'academy-development', 'driver-market', 'driver-contract-counteroffer',
  'rival-driver-approach', 'rival-driver-offer', 'driver-demand', 'star-retention-choice', 'agent-media-response',
  'driver-media-response', 'driver-discipline', 'driver-release-request',
]);

/** Files a message under one of the inbox categories, from its legacy category, sender, subject and decision. */
export function classifyCareerMail(category: string, sender: string, subject = '', actionKind?: string): InboxCategory {
  if (INBOX_CATEGORIES.some(item => item.key === category) && category !== 'race' && category !== 'medical') return category as InboxCategory;
  if (category === 'race' || /^race (engineering|operations)$/i.test(sender)) return 'race';
  if (category === 'medical' || /doctor|medical/i.test(sender)) return 'medical';
  if (actionKind === 'sponsor-sign' || actionKind === 'sponsor-renewal') return 'commercial';
  if (actionKind === 'regulation-review' || actionKind === 'rival-engineering-response') return 'technical';
  if (actionKind && DRIVER_ACTIONS.has(actionKind)) return 'drivers';
  const text = `${sender} ${subject}`;
  if (/board|owner|ownership|investor|team principal office|governance|employment terms/i.test(sender)) return 'board';
  if (/driver|agent|academy|talent scout|performance coach|youth/i.test(sender)) return 'drivers';
  if (/technical|engineering|development|regulation|aero|wind tunnel/i.test(sender)) return 'technical';
  if (/commercial|sponsor|finance|insurance|legal|partner/i.test(sender)) return 'commercial';
  if (/staff|director|recruit|succession|operations|hire|appointment/i.test(text)) return 'staff';
  if (/paddock|rival|press|historian|market|media/i.test(sender)) return 'paddock';
  return category === 'training' ? 'drivers' : 'staff';
}

const NEWS_SENDERS = /^(the paddock insider|paddock (digest|intelligence|desk|historian)|rival scouting network)$/i;

/**
 * Stories about the paddock and other teams belong on the News page. A message with a decision stays in the inbox,
 * and so do the press and paddock office, who write about your own team, and the contacts with job offers for you.
 */
export function isNewsMail(mail: { category: string; sender: string; action?: unknown }): boolean {
  if (mail.action) return false;
  return NEWS_SENDERS.test(mail.sender) || mail.category === 'paddock' && !/(press|paddock) office|paddock contacts/i.test(mail.sender);
}

/** Decisions that never expire on their own: they lock the weekend or run their own negotiation clock. */
export function decisionExpires(actionKind: string, driverResponse?: string): boolean {
  if (actionKind === 'required-briefing') return false;
  // An agent's answer runs on its own clock of days (features/agent-talks.feature.ts).
  if (actionKind === 'agent-reply' || actionKind === 'transfer-choice') return false;
  if (actionKind === 'rival-driver-offer' && driverResponse) return false;
  return true;
}

/** Number of race weekends a decision stays open. */
export const DECISION_WINDOW_RACES = 2;

/** Round before which a decision raised at `round` must be answered (capped at the final round). */
export function respondByRound(round: number, seasonRaceCount: number): number {
  return Math.max(1, Math.min(seasonRaceCount, round + DECISION_WINDOW_RACES));
}

/** What happens when the decision is left unanswered. */
export function ignoredDecisionOutcome(actionKind: string): { text: string; loyalty: number; motivation: number } {
  switch (actionKind) {
    case 'driver-demand': return { text: 'The driver felt ignored. Loyalty and motivation dropped, and the request was withdrawn.', loyalty: -5, motivation: -4 };
    case 'owner-money': return { text: 'You do not get the money, and the season objective stays the same.', loyalty: 0, motivation: 0 };
    case 'owner-sale': return { text: 'The owner decides about a sale without your opinion.', loyalty: 0, motivation: 0 };
    case 'owner-driver': return { text: 'The owner feels ignored and trusts you a little less.', loyalty: 0, motivation: 0 };
    case 'owner-cut': return { text: 'The owner takes the money out of the budget.', loyalty: 0, motivation: 0 };
    case 'owner-plan': return { text: 'There is no plan, and the owner pays for nothing.', loyalty: 0, motivation: 0 };
    case 'staff-offer': return { text: 'They take the offer and leave for the other team.', loyalty: 0, motivation: 0 };
    case 'staff-clash': return { text: 'They have to solve it without you, and that seldom works.', loyalty: 0, motivation: 0 };
    case 'staff-talent': return { text: 'They feel ignored and may leave for another team.', loyalty: 0, motivation: 0 };
    case 'staff-trial': return { text: 'The job goes back to the person who had it before the trial.', loyalty: 0, motivation: 0 };
    case 'staff-burnout': return { text: 'They have to go on without help, and that can go wrong.', loyalty: 0, motivation: 0 };
    case 'academy-seat': return { text: 'He feels ignored and may leave the academy.', loyalty: 0, motivation: 0 };
    case 'academy-agent': return { text: 'His agent may take him to another team.', loyalty: 0, motivation: 0 };
    case 'academy-rivals': return { text: 'They have to work it out alone, and it can get worse.', loyalty: 0, motivation: 0 };
    case 'rare-fire': return { text: 'You get the insurance money, and the building stays a level lower.', loyalty: 0, motivation: 0 };
    case 'rare-engine': return { text: 'You get the engine that nobody else wants, for a higher price.', loyalty: 0, motivation: 0 };
    case 'rare-takeover': return { text: 'The owner decides without your advice.', loyalty: 0, motivation: 0 };
    case 'rare-star': return { text: 'He looks for another team.', loyalty: 0, motivation: 0 };
    case 'sponsor-results': return { text: 'They feel ignored and may end the partnership.', loyalty: 0, motivation: 0 };
    case 'sponsor-driver': return { text: 'They withdraw the offer and are less happy with you.', loyalty: 0, motivation: 0 };
    case 'sponsor-scandal': return { text: 'Their logo stays on the car, and that can hurt the name of the team.', loyalty: 0, motivation: 0 };
    case 'sponsor-scandal-back': return { text: 'Their logo goes back on the car.', loyalty: 0, motivation: 0 };
    case 'sponsor-race': return { text: 'There is no bonus, and they are a little less happy with you.', loyalty: 0, motivation: 0 };
    case 'story': return { text: 'He takes your silence as an answer, and it counts against you.', loyalty: 0, motivation: 0 };
    case 'car-new-part': return { text: 'Neither car gets the new part before the race. After it both cars do.', loyalty: 0, motivation: 0 };
    case 'car-directions': return { text: 'Neither area gets extra preparation.', loyalty: 0, motivation: 0 };
    case 'car-flaw': return { text: 'The flaw stays in the car, and its reliability is a little lower until the winter.', loyalty: 0, motivation: 0 };
    case 'car-shortcut': return { text: 'The part goes through its normal test.', loyalty: 0, motivation: 0 };
    case 'car-copycat': return { text: 'The rival keeps the copy and comes a little closer.', loyalty: 0, motivation: 0 };
    case 'car-fia': return { text: 'The part is changed to satisfy the FIA, and it loses a little of its gain.', loyalty: 0, motivation: 0 };
    case 'driver-release-request': return { text: 'No answer was given, so the release request stands rejected. The driver is unhappy about the silence.', loyalty: -6, motivation: -3 };
    case 'rival-driver-approach': return { text: 'You did not respond, so the driver kept talking to the rival. Loyalty dropped.', loyalty: -4, motivation: -1 };
    case 'rival-driver-offer': return { text: 'The transfer offer lapsed without an answer. The driver stays, but noticed the silence.', loyalty: -2, motivation: 0 };
    case 'driver-media-response': case 'agent-media-response': return { text: 'The team stayed silent and the press filled the gap. The driver felt unsupported.', loyalty: -3, motivation: -2 };
    case 'driver-discipline': return { text: 'The case was dropped without action. The driver takes it as tolerance and motivation dips slightly.', loyalty: 0, motivation: -2 };
    case 'star-retention-choice': return { text: 'No budget decision was made, so neither the retention package nor the car investment went ahead.', loyalty: -4, motivation: -2 };
    case 'driver-contract-counteroffer': return { text: 'The counter-offer lapsed. Contract talks can be reopened from the driver screen.', loyalty: -2, motivation: 0 };
    case 'sponsor-sign': case 'sponsor-renewal': return { text: 'The sponsor moved on after hearing nothing back. Talks can still be opened from the sponsor screen while the deal is listed.', loyalty: 0, motivation: 0 };
    default: return { text: 'The opportunity lapsed without a decision.', loyalty: 0, motivation: 0 };
  }
}

/** Driver whose relationship is affected when a decision lapses. */
export function decisionAffectsDriver(actionKind: string): boolean {
  return ['driver-demand', 'driver-release-request', 'rival-driver-approach', 'rival-driver-offer', 'driver-media-response', 'agent-media-response', 'driver-discipline', 'star-retention-choice', 'driver-contract-counteroffer'].includes(actionKind);
}

export const INBOX_SEASON_LIMIT = 150;
export const INBOX_ARCHIVE_PER_SEASON = 60;
export const INBOX_ARCHIVE_SEASONS = 4;

type TrimmableMail = { seasonYear: number; action?: { resolved?: boolean } };

/**
 * Keeps every open decision and the current season's mail (newest first), plus a limited archive of earlier seasons.
 * Nothing that still needs an answer is ever dropped.
 */
export function trimCareerMail<T extends TrimmableMail>(mails: T[], currentYear: number): T[] {
  const perSeason = new Map<number, number>();
  return mails.filter(mail => {
    if (mail.action && !mail.action.resolved) return true;
    const used = perSeason.get(mail.seasonYear) ?? 0;
    const limit = mail.seasonYear >= currentYear ? INBOX_SEASON_LIMIT : currentYear - mail.seasonYear > INBOX_ARCHIVE_SEASONS ? 0 : INBOX_ARCHIVE_PER_SEASON;
    if (used >= limit) return false;
    perSeason.set(mail.seasonYear, used + 1);
    return true;
  });
}

/** In-game date label for a mail, e.g. "8 Mar 2026". */
export function careerMailDateLabel(iso: string): string {
  const date = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

/** Mail that reaches the inbox in one day after a race, unless the next race is too close. */
export const MAILS_PER_DAY = 2;

/**
 * The day each of `count` mails arrives, counted from the race (1 is the day after). With too few days for
 * `perDay` a day, the mails are shared evenly over the days there are.
 */
export function spreadArrivalDays(count: number, days: number, perDay = MAILS_PER_DAY): number[] {
  return Array.from({ length: count }, (_, index) => days <= 0 ? 0 : 1 + Math.floor(count <= perDay * days ? index / perDay : index * days / count));
}

/** Messages about the race and medical news come on race day, and answers with a deadline in days would lose time by waiting. */
export function arrivesAtOnce(mail: { category: string; sender: string; action?: { kind: string } }): boolean {
  return isNewsMail(mail) || mail.category === 'race' || mail.category === 'medical' || ['agent-reply', 'transfer-choice', 'required-briefing'].includes(mail.action?.kind ?? '');
}
