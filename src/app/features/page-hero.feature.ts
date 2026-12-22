import type { AppComponent } from '../app.component';
import { stable } from './dock.feature';

export type PageHero = { section: string; page: string; title: string; sub: string; race: boolean };
export type PageHeroFact = { label: string; value: string; tone?: 'good' | 'warn' | 'accent' };

/**
 * The big header at the top of every page: section and page name, a large headline and the key facts.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class PageHeroFeature {
  pageHero(this: AppComponent): PageHero {
    return stable(this, 'page-hero', this.buildPageHero());
  }

  buildPageHero(this: AppComponent): PageHero {
    const tab = this.activeTab, hq = this.careerHqTab, dock = this.activeDockSection;
    const hero = (section: string, page: string, title: string, sub: string, race = false): PageHero => ({ section, page, title, sub, race });
    const team = this.selectedCareerConstructor?.name || this.teamName;
    if (tab === 'career') {
      if (hq === 'legacy') return hero('Season', 'Board & your job', 'Your job', 'What the board and the owner think of your work');
      if (hq === 'seasonFinance') return hero('Season', 'Career history', 'Career', 'Every season you have run this team');
      return hero('Home', team, this.seasonComplete ? 'Season done' : this.nextRace.name, this.nextRaceSentence(), true);
    }
    if (tab === 'team') {
      if (this.isContractsDestination()) return hero('Team', 'Contracts', 'Contracts', 'Who is signed, for how long and for how much');
      if (dock === 'car' && hq === 'team') return hero('Car', 'Facilities', 'Facilities', 'The factory, wind tunnel and simulator behind the car');
      return hero('Team', 'Team management', 'The team', 'Your drivers, key staff and academy at a glance');
    }
    if (tab === 'drivers') return hero('Team', 'Driver management', 'Drivers', 'Your race seats, their form, mood and how they get on');
    if (tab === 'staff') return hero('Team', 'Staff & career moves', 'Staff', 'The people behind the car. Keep your best and plan who takes over');
    if (tab === 'market') return hero('Team', 'Academy & market', 'The market', 'Sign, scout and grow drivers');
    if (tab === 'development') return hero('Car', 'Car development', 'The car', 'Specification, new parts and how you compare');
    if (tab === 'history') {
      if (dock === 'season') return hero('Season', 'Regulations & technical cycles', 'The rules', 'What changes and when');
      if (hq === 'sponsors') return hero('Business', 'Sponsors & partnerships', 'Sponsors', 'Who pays you and what they expect');
      if (hq === 'seasonFinance') return hero('Season', 'Career & season history', 'Career', 'Every season you have run this team');
      return hero('Business', 'Finances', 'The money', 'Budget, income and what you have promised to pay');
    }
    if (tab === 'standings') return hero('Season', 'Championship standings', 'Standings', 'Where every team and driver stands');
    if (tab === 'analysis') return hero('Season', 'Season performance analysis', 'Statistics', 'How the season has gone, race by race');
    if (tab === 'calendar') return hero('Season', 'Season calendar & travel', 'Calendar', this.nextRaceSentence());
    if (tab === 'inbox') return hero('Inbox', 'Team inbox', 'Inbox', 'Mail, offers and questions that wait for you');
    return hero('Race weekend', `Round ${this.nextRound} of ${this.seasonRaceCount}`, this.seasonComplete ? 'Season done' : this.nextRace.name, this.nextRaceSentence(), true);
  }

  pageHeroFacts(this: AppComponent): PageHeroFact[] {
    const own = this.championshipStandings.findIndex(row => row.fantasy);
    const points = own >= 0 ? this.championshipStandings[own].points : 0;
    const board = this.boardConfidence;
    return stable(this, 'page-hero-facts', [
      { label: 'Standing', value: own >= 0 ? `P${own + 1} · ${points}` : '—' },
      { label: 'Board', value: String(Math.round(board)), tone: board >= 60 ? 'good' : board >= 40 ? 'warn' : 'accent' },
    ] as PageHeroFact[]);
  }
}
