import type { AppComponent } from '../app.component';
import type { SponsorDeal, SponsorTarget } from '../app.models';
import { countWord } from '../domain/words';
import { stable } from './dock.feature';

export type SponsorTab = 'partners' | 'business';
export type SponsorPlace = { tier: 'title' | 'secondary'; deal: SponsorDeal | null };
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

  /** The price of an activation for one partner, or why it cannot be done now. */
  sponsorActivationButton(this: AppComponent, deal: SponsorDeal, kind: Activation): string {
    if (this.sponsorActivationActionsUsed.includes(this.sponsorActivationKey(deal, kind))) return 'Done';
    return this.shortMoney(this.sponsorActivationCost(kind));
  }

  /** One title sponsor and three partners; a place without a deal is free. */
  sponsorPlaces(this: AppComponent): SponsorPlace[] {
    const partners = this.sponsorContracts.filter(deal => deal.tier === 'secondary');
    return stable(this, 'sponsor-places', [
      { tier: 'title' as const, deal: this.sponsorContracts.find(deal => deal.tier === 'title') ?? null },
      ...[0, 1, 2].map(i => ({ tier: 'secondary' as const, deal: partners[i] ?? null })),
    ]);
  }

  /** The sponsor whose details are open: the one you picked, or the least happy one. */
  chosenSponsor(this: AppComponent): SponsorDeal | null {
    return this.sponsorContracts.find(deal => deal.id === this.sponsorChoice)
      ?? [...this.sponsorContracts].sort((a, b) => this.sponsorSatisfaction(a) - this.sponsorSatisfaction(b))[0] ?? null;
  }

  sponsorTargetShort(this: AppComponent, target: SponsorTarget): string {
    return target === 'points' ? 'Points' : target === 'top5' ? 'A top five' : 'A podium';
  }

  /** The state of a deal in a few words, for its card. */
  sponsorCardNote(this: AppComponent, deal: SponsorDeal): string {
    if (deal.remainingRaces <= 3) return 'Contract ending';
    const missed = deal.consecutiveMisses || 0;
    return deal.lastTargetMet === undefined ? 'No race yet' : deal.lastTargetMet ? 'Hit its last target' : missed > 1 ? `Missed ${countWord(missed)} targets in a row` : 'Missed its last target';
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
