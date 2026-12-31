import * as mindset from '../domain/driver-mindset';
import type { AppComponent } from '../app.component';
import type { FantasyAsset } from '../app.models';

export type DriversTab = 'overview' | 'talks' | 'training' | 'compare' | 'history';

/**
 * The Drivers page: a list of your race drivers beside one driver at a time, in tabs.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class DriversPageFeature {
  driverName(this: AppComponent, driver: FantasyAsset): string { return driver.displayName || driver.name; }

  /** Game text written as a fragment ("few mistakes and little contact"), started as a sentence. */
  sentence(this: AppComponent, text: string): string { return text ? text[0].toUpperCase() + text.slice(1) : text; }

  /** The driver the page shows: the one picked last, or the first seat. */
  driversPageDriver(this: AppComponent): FantasyAsset | undefined {
    const picked = this.fantasyDriverAssets.find(driver => this.driverName(driver) === this.selectedDriverRelationName);
    return picked ?? this.fantasyDriverAssets[0];
  }

  openDriverPage(this: AppComponent, name: string): void { this.selectedDriverRelationName = name; }

  /** One line under a name in the list: the most pressing thing about that driver. */
  driverListNote(this: AppComponent, driver: FantasyAsset): string {
    const name = this.driverName(driver), health = this.driverHealthStatus(name);
    if (health && health.roundsRemaining > 0) return `${health.condition === 'illness' ? 'Ill' : 'Injured'}, out ${health.roundsRemaining} race${health.roundsRemaining === 1 ? '' : 's'}`;
    const years = this.contractYearsRemaining(driver);
    if (years <= 1) return years === 0 ? 'Contract has ended' : 'Contract ends this season';
    return `Morale ${this.driverMoraleValue(name)}, ${this.driverMoraleLabel(name).toLowerCase()}`;
  }

  driverRetentionFor(this: AppComponent, name: string): AppComponent['driverRetentionBattle'][number] | undefined {
    return this.driverRetentionBattle.find(item => item.name === name);
  }

  driverPromisesFor(this: AppComponent, name: string): AppComponent['driverCommitments'] {
    return this.driverCommitments.filter(item => item.driverName === name).reverse();
  }

  /** Reports from the garage, talks and development that name this driver, newest first. */
  driverReportsFor(this: AppComponent, name: string): string[] {
    const surname = name.split(' ').slice(-1)[0];
    return [...this.driverMoraleNews, ...this.driverRelationsNews, ...this.driverDevelopmentNews].filter(item => item.includes(surname)).slice(0, 8);
  }

  /** The other driver in the Compare tab: the last pick, unless that is the driver on the page. */
  driverCompareTarget(this: AppComponent, name: string): string {
    const pick = this.driverComparisonName(1);
    if (pick && pick !== name) return pick;
    return this.driverComparisonOptions().find(item => item.name !== name)?.name ?? '';
  }

  driverMemoryTitle(this: AppComponent, kind: string): string {
    const titles: Record<string, string> = { 'promise-kept': 'Promise kept', 'promise-broken': 'Promise broken', 'contract-renewed': 'Contract agreed', 'team-orders': 'Team orders', 'driver-backed': 'Backed in public', meeting: 'Private meeting' };
    return titles[kind] ?? 'In the paddock';
  }

  teamOrderNote(this: AppComponent): string {
    if (this.teamOrderPolicy === 'equal') return 'Both drivers race freely. Close fights between them can build a rivalry.';
    const lead = this.fantasyDriverAssets[this.teamOrderPolicy === 'driver1-priority' ? 0 : 1];
    const support = this.fantasyDriverAssets[this.teamOrderPolicy === 'driver1-priority' ? 1 : 0], name = support ? this.driverName(support) : 'The other driver';
    const ignores = support && mindset.defiesOrder(this.driverPersonality(name), this.garageFriction(...this.ownDriverPair()));
    return `${lead ? this.driverName(lead) : 'The lead driver'} comes first. ${ignores ? `With this much friction ${name} will ignore the order on track.` : `${name} may resent giving way.`}`;
  }
}
