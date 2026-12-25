import type { AppComponent } from '../app.component';
import { stable } from './dock.feature';

export type HomePlace = { section: 'hq' | 'inbox' | 'team' | 'car' | 'business' | 'season'; tab: string; mailId?: string; scrollTo?: string };
export type HomeDecision = { key: string; title: string; detail: string; action: string; urgent: boolean; place: HomePlace };
export type HomeNews = { key: string; title: string; detail: string; when: string };
export type HomeTeamRow = { position: number; name: string; points: number; fantasy?: boolean };

/** Where an alert without a page of its own sends the player. */
const ALERT_PLACES: Record<string, HomePlace> = {
  inbox: { section: 'inbox', tab: 'inbox' }, staff: { section: 'team', tab: 'staff' }, drivers: { section: 'team', tab: 'drivers' },
  market: { section: 'team', tab: 'market' }, development: { section: 'car', tab: 'development' }, history: { section: 'business', tab: 'finances' },
};

/**
 * The Home page: what needs a decision, how the team stands, the calendar and the news.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class HomeFeature {
  /** €11.5m, €850k: short enough to read at a glance. */
  shortMoney(this: AppComponent, amount: number): string {
    const size = Math.abs(amount), sign = amount < 0 ? '-' : '';
    if (size >= 999_500) return `${sign}€${(size / 1e6).toFixed(1)}m`;
    return size >= 1000 ? `${sign}€${Math.round(size / 1000)}k` : `${sign}€${Math.round(size)}`;
  }

  shortDate(this: AppComponent, iso: string, withYear = false): string {
    return new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(withYear ? { year: 'numeric' as const } : {}), timeZone: 'UTC' });
  }

  /** The next race as the header shows it: "Qatar GP, 5 days". */
  nextRaceLabel(this: AppComponent): string {
    if (this.offseasonActive) return `${this.seasonYear + 1} season, ${this.offseasonDaysRemaining} day${this.offseasonDaysRemaining === 1 ? '' : 's'}`;
    if (this.seasonComplete) return 'Season finished';
    const days = this.calendarDaysUntilRaceWeekend;
    return `${this.nextRace.name} GP, ${days === 0 ? 'this weekend' : `${days} day${days === 1 ? '' : 's'}`}`;
  }

  nextRaceSentence(this: AppComponent): string {
    if (this.seasonComplete && !this.offseasonActive) return 'The season is finished';
    const days = this.offseasonActive ? this.offseasonDaysRemaining : this.calendarDaysUntilRaceWeekend;
    const what = this.offseasonActive ? `The ${this.seasonYear + 1} season starts` : `${this.nextRace.name} Grand Prix`;
    return `${what} ${days === 0 ? (this.offseasonActive ? 'today' : 'this weekend') : `in ${days} day${days === 1 ? '' : 's'}`}`;
  }

  /** Dates still to come: what ended yesterday needs no reminder here. */
  homeDates(this: AppComponent) { return stable(this, 'home-dates', this.importantCalendarEvents.filter(event => event.daysAway >= 0)); }

  /** Everything that waits for the player, with what blocks the career first. */
  homeDecisions(this: AppComponent): HomeDecision[] { return stable(this, 'home-decisions', this.buildHomeDecisions()); }

  buildHomeDecisions(this: AppComponent): HomeDecision[] {
    const list: HomeDecision[] = [];
    const add = (key: string, title: string, detail: string, action: string, urgent: boolean, place: HomePlace) => list.push({ key, title, detail, action, urgent, place });
    const board: HomePlace = { section: 'season', tab: 'careerLegacy' };
    if (this.careerDismissed) {
      const offers = this.managerJobOffers.length;
      add('job', 'You need a new team', offers ? `${offers} team${offers === 1 ? ' wants' : 's want'} to talk to you` : 'Look for a new opening', 'See offers', true, board);
      return list;
    }
    if (this.hasUnresolvedPreRaceBriefings) {
      const briefings = this.unresolvedPreRaceBriefings;
      add('briefings', `${briefings.length} briefing${briefings.length === 1 ? '' : 's'} to read`, `Needed before qualifying for the ${this.nextRace.name} Grand Prix`, 'Read', true, { section: 'inbox', tab: 'inbox', mailId: briefings[0]?.id });
    }
    if (this.pendingDepartmentDispute) add('dispute', this.pendingDepartmentDispute.title, 'The calendar waits until you choose', 'Decide', true, { section: 'team', tab: 'staff', scrollTo: '.department-dispute-panel' });
    const injured = this.driverNeedingCover();
    if (injured) add('cover', `${injured} cannot race at the ${this.nextRace.name} Grand Prix`, 'Choose a reserve before qualifying', 'Find cover', this.calendarDaysUntilRaceWeekend === 0, { section: 'season', tab: 'race', scrollTo: '.reserve-substitution-controls' });
    const event = this.activeCalendarDecisionEvent;
    if (event && !event.resolved) add('calendar', event.title, 'The calendar waits until you choose', 'Decide', true, { section: 'season', tab: 'calendar' });
    if (this.canResolveBoardGovernance) add('hearing', this.boardGovernanceType === 'formal-hearing' ? 'The board calls you to a hearing' : 'The board wants an improvement plan', this.boardGovernanceReason, 'Respond', true, board);
    for (const driver of this.undecidedDriverContracts()) {
      const races = this.racesLeftThisSeason();
      add(`leaving-${driver.name}`, `${driver.displayName || driver.name}'s contract is ending`, races === 1 ? 'Last chance: one race left this season' : `${races} races left to renew or let them go`, 'Open talks', races === 1, { section: 'team', tab: 'contracts' });
    }
    if (!this.seasonComplete) for (const driver of this.fantasyDriverAssets) {
      const name = driver.displayName || driver.name, state = this.powerUnitState(driver);
      const part = state.engineBroken || this.engineChangeAdvised(driver) ? 'engine' : this.gearboxChangeAdvised(driver) ? 'gearbox' : '';
      if (!part) continue;
      const health = 100 - Math.round(part === 'engine' ? state.engineWearPercent : state.gearboxWearPercent);
      const penalty = part === 'engine' ? this.enginePenaltyLabel(driver) : this.gearboxPenaltyLabel(driver);
      add(`part-${name}`, state.engineBroken ? `${name}'s engine has failed` : `${name}'s ${part} is worn (${health}% health)`, penalty === 'NO PENALTY' ? 'A fresh one is free, with no grid penalty' : `A fresh one costs ${parseInt(penalty.slice(1), 10)} places on the grid`, 'Check car', state.engineBroken, { section: 'car', tab: 'development', scrollTo: '.race-units' });
    }
    if (this.investorOfferStatus === 'pending') add('investor', `${this.investorName} wants to buy in`, `${this.shortMoney(this.investorOfferCapital)} for a majority of the team`, 'Respond', false, board);
    if (this.managerJobOffers.length) add('offers', `${this.managerJobOffers.length} team${this.managerJobOffers.length === 1 ? ' wants' : 's want'} to hire you`, this.managerJobOffers.map(offer => offer.team).join(', '), 'See offers', false, board);
    const briefingIds = new Set(this.unresolvedPreRaceBriefings.map(mail => `mail-${mail.id}`));
    for (const item of this.notificationCenterItems) {
      // Contracts and car parts have their own rows above; a part that is nearly finished is in the list of dates.
      if (item.priority === 'info' || briefingIds.has(item.id) || /^(contract|power|project)-/.test(item.id)) continue;
      const place = item.id.startsWith('sponsor-') ? { section: 'business' as const, tab: 'sponsors' } : ALERT_PLACES[item.tab] ?? { section: 'team' as const, tab: 'team' };
      const mail = item.mailId ? this.careerMail.find(entry => entry.id === item.mailId) : undefined;
      const detail = mail ? `${mail.sender}${mail.respondByRound ? `, answer before round ${mail.respondByRound}` : mail.round ? `, round ${mail.round}` : ''}` : item.detail;
      add(item.id, item.title, detail, 'Open', item.priority === 'urgent' && !item.mailId, item.mailId ? { ...place, mailId: item.mailId } : place);
    }
    return list.sort((a, b) => Number(b.urgent) - Number(a.urgent));
  }

  openHomePlace(this: AppComponent, place: HomePlace): void {
    if (place.scrollTo === '.race-units') { this.openCarParts(); return; }
    this.navigateDock(place.section, place.tab);
    if (place.scrollTo === '.reserve-substitution-controls') this.selectInjuredSeat();
    if (place.mailId) { this.clearInboxFilters(); this.openCareerMail(place.mailId); }
    if (typeof window === 'undefined') return;
    if (place.scrollTo) setTimeout(() => document.querySelector(place.scrollTo!)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
    else window.scrollTo?.({ top: 0, behavior: 'smooth' });
  }

  /** A race driver who is too ill or injured for the next race, while nobody covers the seat. */
  driverNeedingCover(this: AppComponent): string {
    if (this.seasonComplete || this.raceDaySubstitution) return '';
    return this.fantasyDriverAssets.map(asset => asset.displayName || asset.name).find(name => this.isDriverMedicallyUnavailable(name)) ?? '';
  }

  selectInjuredSeat(this: AppComponent): void {
    const seat = this.fantasyDriverAssets.findIndex(asset => (asset.displayName || asset.name) === this.driverNeedingCover());
    if (seat >= 0) this.selectedReserveSubstitutionSeat = seat;
  }

  openDriverFromHome(this: AppComponent, name: string): void { this.selectedDriverRelationName = name; this.openDriverProfile(name); }

  /** Why the days do not pass right now, or nothing when they can. */
  calendarWaitReason(this: AppComponent): string {
    if (this.calendarCanAdvance) return '';
    const decision = this.activeCalendarDecisionEvent;
    if (this.seasonComplete) return this.careerDismissed ? 'Choose a new team first.' : 'See the season awards first. The winter starts after that.';
    if (this.liveRaceActive || this.pendingRace) return 'The race is on. Finish it first.';
    if (this.pendingDepartmentDispute) return 'Your department heads disagree. Make a choice first.';
    if (decision && !decision.resolved) return `Waiting for your decision: ${decision.title.charAt(0).toLowerCase()}${decision.title.slice(1)}.`;
    if (this.qualifyingStage) return 'Qualifying is not finished yet.';
    if (this.qualifyingRound === this.nextRound) return 'Qualifying is done. Run the race first.';
    return 'It is race day. Run qualifying and the race first.';
  }

  /** Six teams with yours in the middle where possible. */
  homeTeamRows(this: AppComponent): HomeTeamRow[] {
    const rows = this.championshipStandings.map((row, index) => ({ position: index + 1, name: row.name, points: row.points, fantasy: row.fantasy }));
    const own = rows.findIndex(row => row.fantasy);
    const start = Math.max(0, Math.min(rows.length - 6, own - 3));
    return stable(this, 'home-teams', rows.slice(start, start + 6));
  }

  homeBoardMood(this: AppComponent): string {
    return this.boardConfidence >= 75 ? 'Fully behind you' : this.boardConfidence >= 50 ? 'Being patient' : this.boardConfidence >= 30 ? 'Losing patience' : 'Your job is at risk';
  }

  /** The most worn engine of the team, as the small line under reliability. */
  homeEngineNote(this: AppComponent): string {
    if (this.seasonComplete) return 'New engines next season';
    const engines = this.fantasyDriverAssets.map(driver => ({ name: (driver.displayName || driver.name).split(' ').slice(-1)[0], state: this.powerUnitState(driver) }));
    const broken = engines.find(item => item.state.engineBroken);
    if (broken) return `${broken.name}'s engine failed`;
    const worst = engines.sort((a, b) => b.state.engineWearPercent - a.state.engineWearPercent)[0];
    return worst ? `Engine health down to ${100 - Math.round(worst.state.engineWearPercent)}%` : '';
  }

  homeDevelopmentNote(this: AppComponent): string {
    const count = this.developmentProjects.length;
    return count ? `${count} new part${count === 1 ? '' : 's'}, next in ${Math.min(...this.developmentProjects.map(project => this.developmentDaysRemaining(project)))} days` : 'No new part on the way';
  }

  /** Your own race results and paddock events by date, then the wider paddock stories. */
  homeNews(this: AppComponent): HomeNews[] { return stable(this, 'home-news', this.buildHomeNews()); }

  buildHomeNews(this: AppComponent): HomeNews[] {
    const dated: (HomeNews & { iso: string })[] = [];
    for (const race of this.completedRaces.slice(-3)) {
      const own = race.fantasyResults ?? race.results.filter(result => result.fantasy);
      const iso = this.calendarDateIsoForRound(race.round);
      if (!own.length || !iso) continue;
      const places = [...own].sort((a, b) => (a.position || 99) - (b.position || 99)).map(result => `${result.name.split(' ').slice(-1)[0]} ${result.position > 0 && result.status !== 'DNF' ? `P${result.position}` : 'out'}`).join(', ');
      const points = race.fantasyPoints ?? 0;
      dated.push({ key: `race-${race.round}`, title: `${race.name}: ${places}`, detail: `${points ? `${points} point${points === 1 ? '' : 's'}` : 'No points'}. ${race.winner} won.`, when: this.shortDate(iso), iso });
    }
    // The twice-monthly "Paddock briefing" only repeats which race is next.
    for (const item of this.careerCalendarNews.filter(entry => entry.title !== 'Paddock briefing').slice(0, 6)) dated.push({ key: `day-${item.date}-${item.title}`, title: item.title, detail: item.detail, when: this.shortDate(item.date), iso: item.date });
    const stories = this.careerHqNewsFeed.map(item => ({ key: `story-${item.headline}`, title: item.headline, detail: item.detail, when: item.kind === 'rumour' ? 'Rumour' : item.kind === 'development' ? 'Your car' : 'Paddock' }));
    return [...dated.sort((a, b) => b.iso.localeCompare(a.iso)).map(({ iso, ...item }) => item), ...stories];
  }

  trackHomeKey(this: AppComponent, _index: number, item: { key: string }): string { return item.key; }
}
