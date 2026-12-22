import type { AppComponent } from '../app.component';
import { stable } from './dock.feature';

export type PageHero = { section: string; page: string; title: string; sub: string; race: boolean; green?: boolean };
export type HeroTone = 'good' | 'warn' | 'accent' | 'soft';
export type PageHeroItem = { kicker: string; title?: string; value: string; note: string; tone?: HeroTone };
export type PageHeroSide = { kind: 'tiles' | 'drivers' | 'staff' | 'countdown'; items: PageHeroItem[] };
export type RaceStep = { label: string; note: string; state: 'done' | 'now' | 'next' };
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
      const home = this.homeHeroTitle();
      return hero(this.seasonComplete ? 'Home' : `Round ${this.nextRound} of ${this.seasonRaceCount}`, this.seasonComplete ? team : `${this.nextRace.name} Grand Prix`, home.title, home.sub, true);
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
    if (tab === 'inbox') {
      const calls = this.actionableMailCount, brief = this.unresolvedPreRaceBriefings.length, unread = this.unreadMailCount;
      const parts = [brief ? `${brief} briefing${brief === 1 ? '' : 's'} to file` : '', calls - brief > 0 ? `${calls - brief} decision${calls - brief === 1 ? '' : 's'} to answer` : '', unread ? `${unread} unread` : ''].filter(Boolean);
      return hero('Inbox', 'Team office', calls ? `${calls} call${calls === 1 ? '' : 's'} to make` : 'All clear', parts.length ? parts.join(' · ') : 'Nothing waits for you. New mail arrives as the season goes on');
    }
    const race = this.raceHeroTitle();
    return { section: race.kicker, page: '', title: race.title, sub: race.sub, race: true, green: race.green };
  }


  /** What the header shows on its right: a few numbers, driver cards, the staff or contract countdowns. */
  pageHeroSide(this: AppComponent): PageHeroSide | null {
    return stable(this, 'page-hero-side', this.buildPageHeroSide());
  }

  buildPageHeroSide(this: AppComponent): PageHeroSide | null {
    const tab = this.activeTab, hq = this.careerHqTab, dock = this.activeDockSection;
    const tiles = (items: PageHeroItem[]): PageHeroSide => ({ kind: 'tiles', items });
    const n = (value: number) => String(Math.round(value));
    const toneOf = (value: number, good = 75, warn = 55): HeroTone => value >= good ? 'good' : value >= warn ? 'warn' : 'accent';
    const drivers = this.fantasyDriverAssets;
    const driverAverage = drivers.length ? drivers.reduce((sum, d) => sum + d.rating, 0) / drivers.length : 0;
    const staff = this.staffRoleCards.map(role => ({ role, member: this.staffRoster[role.key] }));
    const hired = staff.filter(item => item.member);
    const staffAverage = hired.length ? hired.reduce((sum, item) => sum + (item.member?.rating ?? 0), 0) / hired.length : 0;
    const own = this.championshipStandings.findIndex(row => row.fantasy);
    const points = own >= 0 ? this.championshipStandings[own].points : 0;
    const leader = this.championshipStandings[0]?.points ?? 0;
    const car: PageHeroItem = { kicker: 'Car', value: n(this.effectiveConstructorRating), note: this.homeDevelopmentNote(), tone: toneOf(this.effectiveConstructorRating) };
    const reliability: PageHeroItem = { kicker: 'Reliability', value: `${n(this.effectiveReliability)}%`, note: this.homeEngineNote() || 'Engines healthy', tone: toneOf(this.effectiveReliability, 85, 70) };
    if (tab === 'race') return null;
    if (tab === 'career' && hq === 'legacy') return tiles([
      { kicker: 'Board', value: n(this.boardConfidence), note: this.homeBoardMood(), tone: toneOf(this.boardConfidence, 60, 40) },
      { kicker: 'Job security', value: n(this.managerJobSecurityScore), note: 'Board, results and reputation', tone: toneOf(this.managerJobSecurityScore, 60, 40) },
      { kicker: 'Reputation', value: n(this.managerReputationScore), note: 'Across the paddock' },
    ]);
    if (tab === 'career' && hq === 'seasonFinance' || tab === 'history' && hq === 'seasonFinance') return tiles([
      { kicker: 'Seasons', value: String(this.careerSeasonHistory.length + 1), note: `In charge since ${this.seasonYear - this.careerSeasonHistory.length}` },
      { kicker: 'This season', value: own >= 0 ? `P${own + 1}` : '–', note: `${points} points` },
    ]);
    if (tab === 'career') return tiles([
      { kicker: 'Championship', value: own >= 0 && this.completedRaces.length ? `P${own + 1}` : '–', note: `${points} point${points === 1 ? '' : 's'}` },
      car,
      reliability,
    ]);
    if (tab === 'drivers') return { kind: 'drivers', items: drivers.map(driver => {
      const name = this.driverName(driver), role = this.contractState(driver).role, mood = this.driverMoraleValue(name);
      return { kicker: role === 'number-one' ? 'Lead driver' : role === 'number-two' ? 'Second driver' : 'Equal status', title: name, value: String(driver.rating), note: `Morale ${Math.round(mood)}`, tone: toneOf(mood, 70, 50) };
    }) };
    if (tab === 'staff') return { kind: 'staff', items: staff.map(({ role, member }) => member
      ? { kicker: role.title, title: member.name, value: String(member.rating), note: member.racesRemaining > 0 ? `${member.racesRemaining} races left` : 'Rolling contract', tone: member.racesRemaining > 0 && member.racesRemaining <= 6 ? 'accent' : 'good' }
      : { kicker: role.title, title: 'Vacant', value: '–', note: 'Hire someone for this role', tone: 'warn' }) };
    if (tab === 'team' && this.isContractsDestination()) {
      const rows: PageHeroItem[] = [
        ...drivers.filter(d => !this.driverReleased(d)).map(d => ({ kicker: 'Driver', title: this.driverName(d), value: String(this.contractState(d).racesRemaining), note: 'races left' })),
        ...hired.filter(item => (item.member?.racesRemaining ?? 0) > 0).map(item => ({ kicker: item.role.title, title: item.member!.name, value: String(item.member!.racesRemaining), note: 'races left' })),
      ].sort((a, b) => Number(a.value) - Number(b.value)).slice(0, 2).map(item => ({ ...item, tone: Number(item.value) <= this.seasonRaceCount ? 'warn' as HeroTone : 'good' as HeroTone }));
      return rows.length ? { kind: 'countdown', items: rows } : null;
    }
    if (tab === 'team' && dock === 'car') return tiles([car, reliability]);
    if (tab === 'team') return tiles([
      car,
      { kicker: 'Drivers', value: n(driverAverage), note: 'Average rating', tone: toneOf(driverAverage, 85, 75) },
      { kicker: 'Staff', value: hired.length ? n(staffAverage) : '–', note: `${hired.length} of ${staff.length} roles`, tone: hired.length === staff.length ? 'good' : 'warn' },
    ]);
    if (tab === 'market') return tiles([
      { kicker: 'Expiring', value: String(this.marketExpiringCount), note: 'Driver contracts this season', tone: this.marketExpiringCount ? 'warn' : 'good' },
      { kicker: 'Academy', value: String(this.academyReserveCount), note: 'Young drivers' },
      { kicker: 'Budget', value: this.shortMoney(this.careerBudget), note: 'For fees and wages' },
    ]);
    if (tab === 'development') return tiles([car, reliability, { kicker: 'New parts', value: String(this.developmentProjects.length), note: 'In development' }]);
    if (tab === 'history' && dock === 'season') return null;
    if (tab === 'history') {
      const net = this.careerTotalIncome - this.careerTotalExpenses;
      return tiles([
        { kicker: 'Cash', value: this.shortMoney(this.careerBudget), note: 'Available now' },
        { kicker: 'Earned', value: this.shortMoney(this.careerTotalIncome), note: 'This career' },
        { kicker: 'Net', value: `${net >= 0 ? '+' : ''}${this.shortMoney(net)}`, note: 'Income minus spending', tone: net >= 0 ? 'good' : 'accent' },
      ]);
    }
    if (tab === 'standings' || tab === 'analysis') return tiles([
      { kicker: 'Position', value: own >= 0 && this.completedRaces.length ? `P${own + 1}` : '–', note: 'Constructors' },
      { kicker: 'Points', value: String(points), note: `${this.completedRaces.length} of ${this.seasonRaceCount} races` },
      { kicker: 'To the leader', value: String(Math.max(0, leader - points)), note: 'Points behind', tone: leader - points <= 0 ? 'good' : 'soft' },
    ]);
    if (tab === 'calendar') return tiles([
      { kicker: 'Round', value: `${this.nextRound}`, note: `of ${this.seasonRaceCount}` },
      { kicker: 'Next race', value: this.seasonComplete ? '–' : String(this.calendarDaysUntilRaceWeekend), note: this.seasonComplete ? 'Season finished' : 'days to go' },
      { kicker: 'Races left', value: String(this.seasonRaceCount - this.completedRaces.length), note: 'This season' },
    ]);
    if (tab === 'inbox') return tiles([{ kicker: 'Waiting', value: String(this.actionableMailCount), note: 'Need a decision', tone: this.actionableMailCount ? 'warn' : 'good' }]);
    return null;
  }

  /** The race weekend from briefings to results, with where the player is now. */
  raceSteps(this: AppComponent): RaceStep[] {
    const briefed = !this.hasUnresolvedPreRaceBriefings;
    const qualified = this.qualifyingRound === this.nextRound && this.qualifyingResults.length > 0;
    const racing = this.liveRaceActive, results = this.showRaceSummary;
    const ownGrid = [...this.fantasyQualifyingResults, ...this.qualifyingResults].filter(row => row.fantasy).map(row => row.position);
    const bestGrid = ownGrid.length ? Math.min(...ownGrid) : 0;
    const at = results ? 4 : racing ? 3 : qualified ? 2 : briefed ? 1 : 0;
    const steps = [
      ['Briefings', briefed ? 'Read' : 'Read them first'],
      ['Qualifying', qualified ? (bestGrid ? `P${bestGrid} best` : 'Done') : this.qualifyingStage ? `Q${this.qualifyingStage} next` : 'Q1, Q2 and Q3'],
      ['Grid & race plan', this.strategyScreenOpen ? 'Plan open' : qualified ? 'Set your plan' : 'After qualifying'],
      ['Race', racing ? `Lap ${this.liveRaceLap}` : 'Sunday'],
      ['Results', results ? 'Done' : 'After the flag'],
    ];
    return stable(this, 'race-steps', steps.map(([label, note], index) => ({ label, note, state: index < at ? 'done' : index === at ? 'now' : 'next' } as RaceStep)));
  }

  /** How far a contract runs, as a share of the next three seasons. */
  contractTrackPercent(this: AppComponent, racesRemaining: number): number {
    return Math.max(8, Math.min(100, Math.round(racesRemaining / (this.seasonRaceCount * 3) * 100)));
  }

  pageHeroFacts(this: AppComponent): PageHeroFact[] {
    const own = this.championshipStandings.findIndex(row => row.fantasy);
    const points = own >= 0 ? this.championshipStandings[own].points : 0;
    const board = this.boardConfidence;
    return stable(this, 'page-hero-facts', [
      { label: 'Standing', value: own >= 0 && this.completedRaces.length ? `P${own + 1} · ${points}` : '—' },
      { label: 'Board', value: String(Math.round(board)), tone: board >= 60 ? 'good' : board >= 40 ? 'warn' : 'accent' },
    ] as PageHeroFact[]);
  }
}
