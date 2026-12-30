/**
 * Every payment, grouped by race. Salaries of the same kind become one row, so a race fits on one card.
 * The kind of a payment is read from its label, so payments in older saves are grouped too.
 */
export type LedgerPayment = { round: number; label: string; amount: number; type: 'income' | 'expense' };
export type LedgerRow = { label: string; detail: string; amount: number };
export type LedgerRound = { round: number; race: string; income: LedgerRow[]; expense: LedgerRow[]; totalIn: number; totalOut: number; net: number };

/** How many payments a career keeps: about three races, also for a team with every job filled. */
export const LEDGER_LIMIT = 80;

const RACE_PRIZE = /^(.*?)(?: Grand Prix)* prize money$/;
const euros = (amount: number): string => '€' + amount.toLocaleString('en-GB');
const surname = (name: string): string => name.split(' ').slice(-1)[0];

const KINDS: { match: RegExp; label: string | ((who: string) => string); detail?: 'names' | 'amounts' }[] = [
  { match: RACE_PRIZE, label: 'Prize money' },
  { match: /^(.*) merchandise & fan revenue$/, label: 'Merchandise and fans' },
  { match: /^(.*) · guaranteed sponsorship$/, label: who => who },
  { match: /^(.*) operating costs$/, label: 'Running the race' },
  { match: /^(.*) annual salary instalment(?: · unavailable)?$/, label: 'Drivers', detail: 'amounts' },
  { match: /^(.*) workforce salaries$/, label: 'Factory staff' },
  { match: /^(.*?)(?: staff salary(?: · rolling contract)?| · commercial department salary)$/, label: 'Key staff', detail: 'names' },
  { match: /^(.*) · scouting salary$/, label: 'Scouts', detail: 'names' },
  { match: /^(.*) factory & buildings$/, label: 'Factory and buildings' },
];

function addRow(rows: LedgerRow[], payment: LedgerPayment): void {
  const kind = KINDS.find(item => item.match.test(payment.label));
  const who = kind?.match.exec(payment.label)?.[1] ?? '';
  const label = !kind ? payment.label : typeof kind.label === 'string' ? kind.label : kind.label(who);
  const detail = !kind?.detail ? '' : kind.detail === 'names' ? surname(who) : `${surname(who)} ${euros(payment.amount)}`;
  const same = kind?.detail && rows.find(row => row.label === label);
  if (!same) { rows.push({ label, detail, amount: payment.amount }); return; }
  same.amount += payment.amount;
  same.detail += `, ${detail}`;
}

/** The newest race first. `payments` is newest first too, and holds at most `limit` of them. */
export function ledgerRounds(payments: readonly LedgerPayment[], limit: number): LedgerRound[] {
  const groups: { round: number; payments: LedgerPayment[] }[] = [];
  for (const payment of payments) {
    // Some payments for a race are booked just after the first ones of the next round.
    const group = groups.slice(-2).find(item => item.round === payment.round);
    if (group) group.payments.unshift(payment); else groups.push({ round: payment.round, payments: [payment] });
  }
  // With a full list the oldest race has lost payments, so its total would be wrong.
  if (payments.length >= limit && groups.length > 1) groups.pop();
  return groups.map(group => {
    const income: LedgerRow[] = [], expense: LedgerRow[] = [];
    let race = '';
    for (const payment of group.payments) {
      race ||= RACE_PRIZE.exec(payment.label)?.[1] ?? '';
      addRow(payment.type === 'income' ? income : expense, payment);
    }
    const total = (rows: LedgerRow[]) => rows.reduce((sum, row) => sum + row.amount, 0);
    const totalIn = total(income), totalOut = total(expense);
    return { round: group.round, race, income, expense, totalIn, totalOut, net: totalIn - totalOut };
  });
}
