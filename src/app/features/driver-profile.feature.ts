import type { AppComponent } from '../app.component';
import type { CareerMarketDriver, DriverCareerMilestone } from '../app.models';
import { driverSeasonStats, estimatedAttribute, type DriverSeasonStats } from '../domain/driver-profile';

export type DriverProfileView = {
  name: string; team: string; age: number; rating: number; potential: string; type: string; typeSummary: string;
  own: boolean; exact: boolean;
  attributes: { label: string; value: number }[];
  season: DriverSeasonStats;
  seasons: number; experience: number; milestones: DriverCareerMilestone[];
  contract: string[]; health: string;
  market: CareerMarketDriver | null;
};

/**
 * A profile for any driver on the grid, in the market or in the academy, opened by clicking a name or from search.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class DriverProfileFeature {
  openDriverProfile(this: AppComponent, name: string): void { if (!name) return; this.driverProfileName = name; this.commandPaletteOpen = false; }
  closeDriverProfile(this: AppComponent): void { this.driverProfileName = ''; }

  driverProfileView(this: AppComponent): DriverProfileView | null {
    const name = this.driverProfileName;
    if (!name) return null;
    const own = this.fantasyDriverAssets.find(asset => (asset.displayName || asset.name) === name) ?? null;
    const info = this.driverComparisonInfo(name);
    const market = this.careerDriverMarket.find(driver => driver.name === name) ?? null;
    const standing = this.driverStandings.find(row => row.name === name);
    const rating = own?.rating ?? info?.rating ?? market?.rating ?? 60;
    const team = own ? this.selectedCareerConstructorName : info?.team ?? market?.currentTeam ?? standing?.team ?? 'Unknown';
    const career = this.driverCareerProfile(name);
    const profile = this.driverAttributeProfile(name, rating, market?.potential);
    const report = market ? this.driverScoutReports[market.id] : undefined;
    // Your own drivers and your academy are measured every day; anyone else is exact only after a full scout report.
    const measured = !!own || team === 'Academy' || (report?.level === 'full' && !!report.attributeRatings);
    const attributes = this.driverAttributeDefinitions.map(stat => {
      const value = report?.attributeRatings?.[stat.key] ?? profile.attributes[stat.key];
      return { label: stat.label, value: measured ? Math.round(value) : estimatedAttribute(value) };
    });
    const contract: string[] = [];
    if (own) {
      const state = this.contractState(own); const years = this.contractYearsRemaining(own);
      contract.push(`${this.shortMoney(state.annualSalary)} a year`, years <= 1 ? 'Contract ends this season' : `Contract for ${years} more seasons`, state.role === 'number-one' ? 'Number one driver' : state.role === 'number-two' ? 'Support driver' : 'Equal status');
      if (this.departureAccepted(own)) contract.push('Leaves after the season');
    } else if (market) {
      const seasons = Math.ceil(Math.max(0, market.racesRemaining) / Math.max(1, this.seasonRaceCount));
      contract.push(market.currentTeam === 'Free Agent' ? 'Free agent' : `Under contract at ${market.currentTeam}`);
      if (market.currentTeam !== 'Free Agent') contract.push(seasons <= 1 ? 'Contract ends this season' : `Contract for ${seasons} more seasons`);
      contract.push(`Earns about ${this.shortMoney(market.annualSalary)} a year`);
    }
    const health = this.driverHealthStatus(name);
    return {
      name, team, age: info?.age ?? career.age, rating,
      potential: own || team === 'Academy' ? String(profile.potential) : this.driverComparisonPotentialLabel(name),
      type: this.driverTypeLabel(name), typeSummary: this.driverTypeSummary(name),
      own: !!own, exact: measured, attributes,
      season: driverSeasonStats(name, this.completedRaces),
      seasons: career.seasons, experience: career.experience, milestones: this.driverCareerMilestones(name).slice(0, 6),
      contract, health: health ? `${health.condition === 'illness' ? 'Ill' : 'Injured'}, out ${health.roundsRemaining} race${health.roundsRemaining === 1 ? '' : 's'}` : '',
      market: !own && market && market.currentTeam !== 'Retired' ? market : null,
    };
  }

  manageDriverFromProfile(this: AppComponent, name: string): void { this.closeDriverProfile(); this.navigateDock('team', 'drivers'); this.openDriverPage(name); }
  talkToDriverFromProfile(this: AppComponent, driver: CareerMarketDriver): void { this.closeDriverProfile(); this.navigateDock('team', 'market'); this.startMarketNegotiation(driver); }
}
