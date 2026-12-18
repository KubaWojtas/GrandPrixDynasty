import type { AppComponent } from '../app.component';
import type { SponsorDeal, SponsorTarget } from '../app.models';

export type SponsorTab = 'partners' | 'offers' | 'business';
type Activation = 'social' | 'hospitality' | 'appearance';

/** Plain button labels for the Sponsors page. The game rules stay in the existing features. */
export class SponsorsPageFeature {
  /** The bonus target in words that follow "when". */
  sponsorWhen(this: AppComponent, target: SponsorTarget): string {
    return target === 'points' ? 'a driver finishes in the top ten' : target === 'top5' ? 'a driver finishes in the top five' : 'a driver reaches the podium';
  }

  /** Survey the market or open exclusive talks: once per race window, between weekends, if affordable. */
  sponsorMarketActionLabel(this: AppComponent, action: 'market' | 'exclusive'): string {
    const cost = action === 'market' ? 50000 : 100000;
    if (!this.paddockActionsAvailable) return 'Between weekends';
    if (this.careerBudget < cost) return 'Not enough money';
    if (this.sponsorMarketActionsUsed.includes(`${this.seasonYear}:${this.nextRound}:${action}`)) return 'Done this window';
    return action === 'market' ? 'Survey, €50k' : 'Open talks, €100k';
  }

  /** Look for rivals trying to take your sponsors. */
  rivalSponsorCheckLabel(this: AppComponent): string {
    if (!this.paddockActionsAvailable) return 'Between weekends';
    if (this.sponsorMarketActionsUsed.includes(`${this.seasonYear}:${this.nextRound}:poach`)) return 'Checked this window';
    return 'Check for approaches';
  }

  /** Deliver an activation for one partner now. */
  sponsorActivationButton(this: AppComponent, deal: SponsorDeal, kind: Activation): string {
    const cost = { social: 25000, hospitality: 100000, appearance: 60000 }[kind];
    if (this.sponsorActivationActionsUsed.includes(this.sponsorActivationKey(deal, kind))) return 'Done this window';
    if (this.careerBudget < cost) return 'Not enough money';
    return { social: 'Social content, €25k', hospitality: 'Hospitality, €100k', appearance: 'Driver appearance, €60k' }[kind];
  }

  /** Hand a planned activation to the sporting director. */
  sponsorDelegateLabel(this: AppComponent, delegated: boolean): string {
    if (delegated) return 'Delegated';
    if (!this.staffRoster.sportingDirector) return 'Needs a sporting director';
    if (this.sponsorDelegationsUsed.includes(`${this.seasonYear}:${this.nextRound}:delegate`)) return 'Delegation used';
    return 'Delegate to staff';
  }

  /** Train the commercial side of the sporting director, once a season. */
  sponsorTrainingLabel(this: AppComponent): string {
    if (!this.staffRoster.sportingDirector) return 'Needs a sporting director';
    if (this.sponsorStaffTrainingUsedYears.includes(this.seasonYear)) return 'Trained this season';
    if (this.careerBudget < 125000) return 'Not enough money';
    if (!this.paddockActionsAvailable) return 'Between weekends';
    return 'Train, €125k';
  }

  /** What signing an offer needs first, or that it can be signed. */
  signSponsorLabel(this: AppComponent, offer: SponsorDeal): string {
    if (!offer.negotiated) return 'Negotiate first';
    if (this.canSignSponsor(offer)) return 'Sign';
    if (this.sponsorOfferBlockedByExclusivity(offer)) return 'Category is exclusive';
    return offer.tier === 'title' && this.hasTitleSponsor ? 'Title slot taken' : 'All slots taken';
  }

  /** The yearly performance review of a partner. */
  sponsorReviewLabel(this: AppComponent, deal: SponsorDeal): string {
    if (deal.performanceReviewYear === this.seasonYear) return 'Reviewed this year';
    return this.paddockActionsAvailable ? 'Yearly review' : 'Between weekends';
  }
}
