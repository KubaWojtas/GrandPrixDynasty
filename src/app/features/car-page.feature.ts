import type { AppComponent } from '../app.component';
import type { UpgradeKey } from '../app.models';

/** Helpers for the Car page: plain labels and the team colour for the car drawing. */
export class CarPageFeature {
  /** The team's colour, used to paint the car. */
  carColor(this: AppComponent): string {
    return this.selectedCareerConstructor?.color || '#e5303b';
  }

  /** What the button on an upgrade area says, in plain words. */
  upgradeButtonLabel(this: AppComponent, key: UpgradeKey): string {
    if (this.careerUpgrades[key] >= 5) return 'Max level';
    if (this.isDevelopmentDisciplineBusy(key) || this.isDevelopmentDisciplinePlanned(key)) return 'Part on its way';
    if (this.developmentProjects.length >= 3) return 'All groups busy';
    if (this.costCapLeft < this.upgradeCost(key)) return 'Over the cost cap';
    if (this.careerBudget < this.upgradeCost(key)) return 'Not enough money';
    return 'Start new part';
  }

  /** The car stat an upgrade area improves, or null for reliability (shown as its own stat). */
  upgradeCapability(this: AppComponent, key: UpgradeKey): number | null {
    const stat = key === 'aero' ? 'aero' : key === 'chassis' ? 'chassis' : key === 'engine' ? 'power' : null;
    return stat ? this.carPerformanceStats.find(item => item.key === stat)?.value ?? null : null;
  }
}
