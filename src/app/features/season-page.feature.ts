import type { AppComponent } from '../app.component';

export type HistoryTab = 'reputation' | 'story' | 'records';

/** Plain labels for the Season pages. The game rules stay in the existing features. */
export class SeasonPageFeature {
  /** A paddock politics programme: once a season, between weekends, if affordable. */
  paddockActionLabel(this: AppComponent, action: { id: string; cost: number }): string {
    if (this.paddockPoliticsUsed.includes(`${this.seasonYear}:${action.id}`)) return 'Done this season';
    if (!this.paddockActionsAvailable) return 'Between weekends';
    if (this.careerBudget < action.cost) return 'Not enough money';
    return 'Start, ' + this.shortMoney(action.cost);
  }

  /** Adapt the car to this year's rules. */
  regulationButtonLabel(this: AppComponent): string {
    const rule = this.currentRegulation;
    if (rule.year === this.startSeason) return 'Nothing to adapt';
    if (rule.adapted) return rule.major ? 'Rebuild done' : 'Adapted';
    return (rule.major ? 'Rebuild, ' : 'Adapt, ') + this.shortMoney(this.regulationAdaptationCost);
  }

  /** A rival's move in the order since last time. */
  rivalMoveLabel(this: AppComponent, change: number | null): string {
    if (change === null) return 'first look';
    if (change > 0) return `up ${change}`;
    if (change < 0) return `down ${-change}`;
    return 'same place';
  }
}
