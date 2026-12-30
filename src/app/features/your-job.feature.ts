import type { AppComponent } from '../app.component';
import type { CareerRebuildPhilosophy } from '../app.models';
import type { HistoryTab } from './season-page.feature';

export type JobView = 'you' | 'board' | HistoryTab;
export type SeasonPlan = { key: CareerRebuildPhilosophy; name: string; text: string; cost: number; chosen: boolean; open: boolean; note: string };

/** The last place that still meets each target, and how the board would say it. */
export const TARGET_PLACES = {
  top10: { last: 10, text: 'a place in the top ten' },
  top6: { last: 6, text: 'a place in the top six' },
  top3: { last: 3, text: 'a place in the top three' },
  title: { last: 1, text: 'the championship' }
} as const;

const PLANS: { key: CareerRebuildPhilosophy; name: string; text: string; cost: number }[] = [
  { key: 'facilities', name: 'Facilities', text: 'Better tools and quicker development.', cost: 2_500_000 },
  { key: 'academy', name: 'Young drivers', text: 'More loyal, motivated drivers and better academy talent.', cost: 1_200_000 },
  { key: 'reliability', name: 'Reliability first', text: 'Less wear and fewer breakdowns.', cost: 2_000_000 },
  { key: 'performance', name: 'Speed now', text: 'A new aero or chassis part at once, but more pressure.', cost: 3_000_000 }
];

/** The Your job tab in Team: the board, your reputation, the story and the records. */
export class YourJobFeature {
  /** The open view of the tab, or null on any other page. */
  jobView(this: AppComponent): JobView | null {
    if (this.activeTab !== 'career') return null;
    return this.careerHqTab === 'legacy' ? this.jobTab : this.careerHqTab === 'seasonFinance' ? this.historyTab : null;
  }

  openJobView(this: AppComponent, view: JobView): void {
    if (view === 'you' || view === 'board') { this.navigateDock('team', 'careerLegacy'); this.jobTab = view; return; }
    this.navigateDock('team', 'careerHistory');
    this.historyTab = view;
  }

  /** The headline of the board view: the mood, what was asked and where you are. */
  boardHeadline(this: AppComponent): { title: string; sub: string } {
    if (this.careerDismissed) return { title: 'You need a new team', sub: 'The board let you go. Choose one of the open jobs below.' };
    const confidence = this.boardConfidence, place = this.boardPlaces().find(item => item.own)?.place;
    return {
      title: confidence >= 75 ? 'The board is happy' : confidence >= 50 ? 'The board is patient' : confidence >= 30 ? 'The board has doubts' : 'Your job is at risk',
      sub: `They asked for ${TARGET_PLACES[this.boardSeasonGoal].text}${place ? `, and you are P${place}` : ''}.`
    };
  }

  /** Every place in the championship: does it meet the target, and is it yours now? */
  boardPlaces(this: AppComponent): { place: number; meets: boolean; own: boolean }[] {
    const own = this.completedRaces.length ? this.finalFantasyStanding?.position : undefined;
    return this.constructors.map((_, index) => ({ place: index + 1, meets: index < TARGET_PLACES[this.boardSeasonGoal].last, own: index + 1 === own }));
  }

  boardPlacesNote(this: AppComponent): string {
    const own = this.boardPlaces().find(item => item.own);
    const review = this.managerMidseasonReviewYear === this.seasonYear ? 'The mid-season review is done, the verdict is in your inbox.' : `The mid-season review comes after round ${this.managerMidseasonReviewRound}.`;
    return `${own ? `You are P${own.place}. ` : ''}Green places meet the target. ${review}`;
  }

  /** The four plans. You choose one a season. */
  seasonPlans(this: AppComponent): SeasonPlan[] {
    const chosenNow = this.careerRebuildPhilosophyYear === this.seasonYear;
    return PLANS.map(plan => {
      const chosen = chosenNow && this.careerRebuildPhilosophy === plan.key;
      const note = chosen ? 'Your plan'
        : chosenNow ? 'Next season'
        : !this.canChooseCareerRebuildPhilosophy ? 'Between races'
        : this.careerBudget < plan.cost ? 'Not enough money'
        : plan.key === 'facilities' && this.everyBuildingDone ? 'Nothing left to build'
        : (plan.key === 'performance' || plan.key === 'reliability') && this.costCapLeft < plan.cost ? 'Over the cost cap'
        : plan.key === 'performance' && !this.partForArea('aero', plan.cost) && !this.partForArea('chassis', plan.cost) ? 'No room for a part'
        : '';
      return { ...plan, chosen, open: !note, note };
    });
  }

  /** The plans of earlier seasons, newest first. */
  earlierSeasonPlans(this: AppComponent) {
    return this.careerRebuildPlanHistory.filter(plan => plan.year < this.seasonYear).slice(-4).reverse();
  }

  /** Every season of your contract. */
  contractYears(this: AppComponent): { year: number; now: boolean }[] {
    const count = Math.max(1, this.managerContractEndYear - this.managerContractStartYear + 1);
    return Array.from({ length: count }, (_, index) => ({ year: this.managerContractStartYear + index, now: this.managerContractStartYear + index === this.seasonYear }));
  }
}
