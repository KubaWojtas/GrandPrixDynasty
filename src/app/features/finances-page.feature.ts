import type { AppComponent } from '../app.component';
import { LEDGER_LIMIT, ledgerRounds, type LedgerRound } from '../domain/ledger';
import { capital, countWord } from '../domain/words';
import { stable } from './dock.feature';

export type LedgerFilter = 'all' | 'income' | 'expense';
export type MoneyPart = { label: string; amount: number; percent: number };
export type NextRaceMoney = { title: string; net: number; note: string; totalIn: number; totalOut: number; income: MoneyPart[]; costs: MoneyPart[] };
export type RaceMoney = { title: string; net: number; totalIn: number; totalOut: number; percentIn: number; percentOut: number };
export type FinanceWatchItem = { title: string; text: string; button: string };

/**
 * What the Finances pages show: the bank balance, the next race, the last races and what to watch.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class FinancesPageFeature {
  financeHeadline(this: AppComponent): { title: string; sub: string } {
    const net = this.projectedNextRaceNet;
    return { title: `${this.shortMoney(this.careerBudget)} in the bank`,
      sub: net >= 0 ? `You earn at least ${this.shortMoney(net)} at every race` : `You need ${this.shortMoney(-net)} more from your result at every race` };
  }

  /** An amount with a plus or a real minus sign. */
  signedMoney(this: AppComponent, amount: number): string {
    return (amount >= 0 ? '+' : '−') + this.shortMoney(Math.abs(amount));
  }

  /** The share of the bank balance that has to stay, for the bar in the header. */
  reservePercent(this: AppComponent): number {
    return Math.min(100, this.financeReserveTarget / Math.max(1, this.careerBudget) * 100);
  }

  seasonSharePercent(this: AppComponent, amount: number): number {
    return amount / Math.max(1, this.seasonIncome, this.seasonExpenses) * 100;
  }

  seasonOtherSpending(this: AppComponent): number {
    return Math.max(0, this.seasonExpenses - this.costCapSpent);
  }

  nextRaceMoney(this: AppComponent): NextRaceMoney {
    const drivers = this.fantasyDriverAssets.reduce((sum, driver) => sum + this.driverSalaryPerRace(driver), 0);
    const organisation = this.organisationCostSplit();
    const totalIn = this.projectedNextRaceKnownIncome, totalOut = this.projectedNextRaceKnownCosts, net = this.projectedNextRaceNet;
    const part = (label: string, amount: number): MoneyPart => ({ label, amount, percent: amount / Math.max(1, totalIn, totalOut) * 100 });
    return stable(this, 'next-race-money', {
      title: this.seasonComplete ? 'A normal race' : `Next race, ${this.nextRace.name} Grand Prix`,
      net, totalIn, totalOut,
      note: net >= 0 ? `At least ${this.shortMoney(net)}` : `You need ${this.shortMoney(-net)} more from your result`,
      income: [part('Prize money', this.projectedNextRacePrizeFloor), part('Sponsors', this.projectedNextRaceGuaranteedSponsorship), part('Merchandise', this.projectedNextRaceMerchandiseRevenue)],
      costs: [part('Running the race', this.projectedNextRaceOperatingCost), part('Drivers', drivers), part('Factory staff', organisation.people),
        part('Key staff', this.projectedNextRacePayroll - drivers), part('Buildings', organisation.buildings)],
    });
  }

  allLedgerRounds(this: AppComponent): (LedgerRound & { title: string })[] {
    return ledgerRounds(this.careerTransactions, LEDGER_LIMIT).map(group => {
      const next = this.calendar[group.round - 1]?.name;
      return { ...group, title: group.race ? `${group.race}, round ${group.round}` : next ? `Before ${next}, round ${group.round}` : 'After the season' };
    });
  }

  /** The payments of each race, with only the money in or out when the filter asks for it. */
  ledgerView(this: AppComponent): (LedgerRound & { title: string })[] {
    const filter = this.ledgerFilter;
    return stable(this, 'ledger', this.allLedgerRounds()
      .map(group => ({ ...group, income: filter === 'expense' ? [] : group.income, expense: filter === 'income' ? [] : group.expense }))
      .filter(group => group.income.length || group.expense.length));
  }

  /** The last two races, oldest first, drawn on one scale. */
  lastRacesMoney(this: AppComponent): RaceMoney[] {
    const races = this.allLedgerRounds().filter(group => group.race).slice(0, 2).reverse();
    const most = Math.max(1, ...races.flatMap(race => [race.totalIn, race.totalOut]));
    return stable(this, 'last-races-money', races.map(({ title, net, totalIn, totalOut }) =>
      ({ title, net, totalIn, totalOut, percentIn: totalIn / most * 100, percentOut: totalOut / most * 100 })));
  }

  financeWatch(this: AppComponent): FinanceWatchItem[] {
    const items: FinanceWatchItem[] = [], deals = this.sponsorContracts;
    if (this.careerBudget < this.financeReserveTarget) items.push({ title: 'Your cash is low', button: '',
      text: `You have less than the ${this.shortMoney(this.financeReserveTarget)} reserve. Pay wages and repairs first; new parts can wait.` });
    if (!deals.length) items.push({ title: 'You have no sponsors', text: 'Every sponsor pays at each race, plus a bonus when you hit its target.', button: 'Look for sponsors' });
    for (const deal of deals.filter(item => item.remainingRaces <= 3)) {
      const without = this.projectedNextRaceNet - deal.basePayment, left = deal.remainingRaces;
      items.push({ title: `${deals.length === 1 ? 'Your last sponsor' : deal.name} leaves in ${countWord(left)} race${left === 1 ? '' : 's'}`,
        text: `${deals.length === 1 ? deal.name : 'It'} pays ${this.shortMoney(deal.basePayment)} a race.${without < 0 ? ` Without it you need ${this.shortMoney(-without)} from your result to break even.` : ''}`,
        button: 'Look for sponsors' });
    }
    return stable(this, 'finance-watch', items);
  }

  sponsorHeadline(this: AppComponent): { title: string; sub: string } {
    const free = 4 - this.sponsorContracts.length, offers = this.sponsorOffers.length;
    const unhappy = this.sponsorContracts.filter(deal => this.sponsorSatisfaction(deal) < 40).map(deal => deal.name);
    const parts = [
      unhappy.length ? `${unhappy.join(' and ')} ${unhappy.length === 1 ? 'is' : 'are'} unhappy` : this.sponsorContracts.length ? 'Your sponsors are content' : '',
      offers ? `${capital(countWord(offers))} other sponsor${offers === 1 ? ' wants' : 's want'} to talk` : '',
    ].filter(Boolean);
    return { title: free > 0 ? `${capital(countWord(free))} free spot${free === 1 ? '' : 's'}` : 'Every spot filled', sub: parts.join('. ') };
  }
}
