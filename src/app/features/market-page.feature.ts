import type { AppComponent } from '../app.component';
import type { CareerMarketDriver } from '../app.models';

export type MarketTab = 'drivers' | 'academy' | 'scouts';

/**
 * The Academy & Market page: drivers to sign, the academy, and the scouts.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class MarketPageFeature {
  /** "Albon", or "seat 2" when the seat is empty. */
  seatSurname(this: AppComponent, seat: number): string {
    const driver = this.fantasyDriverAssets[seat];
    return driver ? this.driverName(driver).split(' ').slice(-1)[0] : `seat ${seat + 1}`;
  }

  /** Opens talks and brings the talks card, at the top of the page, into view. */
  openMarketTalks(this: AppComponent, driver: CareerMarketDriver): void {
    this.startMarketNegotiation(driver);
    if (this.marketNegotiationStep && typeof document !== 'undefined') setTimeout(() => document.querySelector('.market-talks')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }

  marketDriverStatus(this: AppComponent, driver: CareerMarketDriver): string {
    if (driver.currentTeam === 'Free Agent') return 'Free agent';
    return `${driver.currentTeam}, ${driver.racesRemaining <= this.seasonRaceCount ? 'contract ending' : 'under contract'}`;
  }
}
