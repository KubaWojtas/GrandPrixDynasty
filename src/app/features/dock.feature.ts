import { contractDecisionStage } from '../domain/contract-expiry';
import type { AppComponent } from '../app.component';
import type { FantasyAsset } from '../app.models';

export type DockSection = 'team' | 'car' | 'business' | 'season';
export type DockSubPage = { section: DockSection; tab: string; carView?: string; label: string; icon: string; badge: number; note: string; active: boolean };
export type DockNextStep = { label: string; hint: string; icon: string; urgent: boolean; key: string };

/** Returns the previous value when nothing changed, so the template sees a stable object between checks. */
const stableCache = new WeakMap<object, Map<string, { json: string; value: unknown }>>();
export function stable<T>(owner: object, key: string, value: T): T {
  let cache = stableCache.get(owner);
  if (!cache) { cache = new Map(); stableCache.set(owner, cache); }
  const json = JSON.stringify(value);
  const previous = cache.get(key);
  if (previous && previous.json === json) return previous.value as T;
  cache.set(key, { json, value });
  return value;
}

/** The most days one press of Continue lets pass. */
const QUIET_DAYS = 7;

/** Everything a press of Space activates in the browser. */
export const PRESSABLE = 'a,button,summary,[role="button"]';

const SECTION_TITLES: Record<DockSection, string> = { team: 'Team & personnel', car: 'Car', business: 'Finances', season: 'Season' };

/**
 * The bottom dock: a pop-up menu of each section's pages with live badges, and the "Next step" button
 * that always runs the next sensible action of the career.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class DockFeature {
  /** Alerts from the notification centre, counted per dock page. Inbox mail has its own badge. */
  dockAlertCounts(this: AppComponent): Record<string, number> {
    const counts: Record<string, number> = {};
    const bump = (key: string) => counts[key] = (counts[key] ?? 0) + 1;
    for (const item of this.notificationCenterItems) {
      if (item.mailId || item.id.startsWith('mail-')) continue;
      if (item.id.startsWith('contract-')) bump('team:contracts');
      else if (item.id.startsWith('staff-move-')) bump('team:staff');
      else if (item.id.startsWith('sponsor-')) bump('business:sponsors');
      else if (item.id.startsWith('project-')) bump('car:development');
      else if (item.tab === 'drivers') bump('team:drivers');
      else if (item.tab === 'staff') bump('team:staff');
      else if (item.tab === 'market') bump('team:market');
      else if (item.tab === 'academy') bump('team:academy');
      else if (item.tab === 'development') bump('car:development');
    }
    return counts;
  }

  /** Every page of a dock section, with a badge and a one-line note when something there needs attention. */
  dockSubPages(this: AppComponent, section: DockSection): DockSubPage[] { return stable(this, `pages:${section}`, this.buildDockSubPages(section)); }

  buildDockSubPages(this: AppComponent, section: DockSection): DockSubPage[] {
    if (this.lowerLeague) return this.leagueDockPages(section);
    const alerts = this.dockAlertCounts();
    const count = (key: string) => alerts[key] ?? 0;
    const page = (tab: string, label: string, icon: string, badge: number, note: string, active: boolean, carView?: string): DockSubPage => ({ section, tab, carView, label, icon, badge, note, active });
    const boardCalls = Number(this.canResolveBoardGovernance) + Number(this.investorOfferStatus === 'pending') + Number(this.managerJobOffers.length > 0);
    if (section === 'team') return [
      page('team', 'Overview', '▦', 0, 'Line-up, leadership and board confidence', this.activeTab === 'team' && this.careerHqTab === 'teamOverview'),
      page('drivers', 'Drivers', '♙', count('team:drivers'), count('team:drivers') ? 'A driver needs your attention' : 'Morale, form and relationships', this.activeTab === 'drivers'),
      page('staff', 'Staff', '★', count('team:staff'), this.staffCareerMoves.length ? `${this.staffCareerMoves.length} outside offer${this.staffCareerMoves.length === 1 ? '' : 's'} for your staff` : 'Key personnel and succession', this.activeTab === 'staff'),
      page('market', 'Transfers', '⇄', count('team:market'), this.marketNegotiationTalk ? 'Transfer talks in progress' : 'Drivers to sign and next season\'s grid', this.activeTab === 'market'),
      page('academy', 'Academy', '✧', count('team:academy') + this.pendingRivalAcademyOffers.length, this.pendingRivalAcademyOffers.length ? 'Another team wants one of your juniors' : 'Juniors, reserves and scouts', this.activeTab === 'academy'),
      page('contracts', 'Contracts', '▤', this.expiringTeamContractCount, this.expiringTeamContractCount ? `${this.expiringTeamContractCount} contract${this.expiringTeamContractCount === 1 ? '' : 's'} expiring` : 'All agreements secured', this.activeTab === 'team' && this.isContractsDestination()),
      page('careerLegacy', 'Your job', '♜', boardCalls, boardCalls ? 'The board or another team waits for an answer' : 'Season goal, contract, reputation and records', this.jobView() !== null),
    ];
    if (section === 'car') {
      const onCar = this.activeTab === 'development';
      return [
        page('development', 'Car', '▣', 0, 'Lap time by area, engines and gearboxes', onCar && this.carViewTab === 'spec', 'spec'),
        page('development', 'Development', '⚙', count('car:development'), count('car:development') ? 'An upgrade is about to be delivered' : `${this.developmentProjects.length} active project${this.developmentProjects.length === 1 ? '' : 's'}`, onCar && this.carViewTab === 'development', 'development'),
        page('development', 'Rivals', '◎', 0, 'Every car in seconds a lap', onCar && this.carViewTab === 'rivals', 'rivals'),
        page('development', 'Rules', '§', 0, 'Current and upcoming rules', onCar && this.carViewTab === 'regulations', 'regulations'),
        page('team', 'Facilities', '⌂', 0, 'Factory and infrastructure', this.activeTab === 'team' && this.careerHqTab === 'team'),
      ];
    }
    if (section === 'business') {
      const sponsorAlerts = count('business:sponsors');
      return [
        page('finances', 'Overview', '€', 0, `Budget ${Math.round(this.careerBudget / 1e6)}M`, this.careerHqTab === 'finances'),
        page('sponsors', 'Sponsors', '◎', sponsorAlerts, sponsorAlerts ? `${sponsorAlerts} sponsor${sponsorAlerts === 1 ? '' : 's'} need attention` : `${this.sponsorContracts.length} active deal${this.sponsorContracts.length === 1 ? '' : 's'}`, this.careerHqTab === 'sponsors'),
        page('fans', 'Fans', '♥', 0, `${this.commercialFanPopularity} out of 100`, this.careerHqTab === 'fans'),
        page('transactions', 'Transactions', '▤', 0, 'Every payment in and out', this.careerHqTab === 'transactions'),
      ];
    }
    const decision = this.activeCalendarDecisionEvent;
    // The race weekend is not listed: it opens by itself in race week.
    return [
      page('calendar', 'Calendar', '▦', decision && !decision.resolved ? 1 : 0, decision && !decision.resolved ? 'A calendar decision is waiting' : this.seasonComplete ? 'Season finished' : this.calendarDaysUntilRaceWeekend === 0 ? `${this.nextRace.name} GP · race week now` : `${this.nextRace.name} GP in ${this.calendarDaysUntilRaceWeekend} day${this.calendarDaysUntilRaceWeekend === 1 ? '' : 's'}`, this.activeTab === 'calendar'),
      page('standings', 'Standings', '🏆', 0, this.playerConstructorStanding ? `P${this.playerConstructorStanding.position} · ${this.playerConstructorStanding.points} pts` : 'Tables and statistics', this.activeTab === 'standings'),
      page('principals', 'Rival principals', '☎', this.openRivalCall() ? 1 : 0, this.openRivalCall() ? `${this.openRivalCall()!.team} called` : 'What they think of you', this.principalsPageOpen()),
      ...(this.parkedLeagues ? [page('world', 'Other leagues', '◎', 0, 'Results of the leagues below F1', this.leagueView() === 'world')] : []),
    ];
  }

  /** Total badge for a dock icon. */
  dockSectionBadge(this: AppComponent, section: DockSection): number {
    return this.dockSubPages(section).reduce((sum, page) => sum + page.badge, 0);
  }

  dockSectionTitle(this: AppComponent, section: DockSection): string { return SECTION_TITLES[section]; }

  /** Opens the pop-up menu above the hovered dock icon. */
  onDockHover(this: AppComponent, event: Event): void {
    if (this.dockTouchMode()) return;
    const target = event.target as HTMLElement | null;
    const host = target?.closest?.('[data-dock-section]') as HTMLElement | null;
    const section = host?.getAttribute('data-dock-section') as DockSection | '' | null;
    if (!host || !section) { this.scheduleDockFlyoutClose(); return; }
    this.cancelDockFlyoutClose();
    if (this.dockFlyoutSection === section) return;
    const button = host.querySelector('.dock-item') as HTMLElement | null;
    this.dockFlyoutX = this.clampDockFlyoutX(button ?? host);
    this.dockFlyoutSection = section;
  }

  clampDockFlyoutX(this: AppComponent, element: HTMLElement): number {
    const rect = element.getBoundingClientRect();
    const width = typeof window === 'undefined' ? 1280 : window.innerWidth;
    return Math.max(150, Math.min(width - 150, rect.left + rect.width / 2));
  }

  scheduleDockFlyoutClose(this: AppComponent): void {
    this.cancelDockFlyoutClose();
    this.dockFlyoutTimer = setTimeout(() => { this.dockFlyoutSection = ''; this.dockFlyoutTimer = null; }, 220);
  }

  cancelDockFlyoutClose(this: AppComponent): void { if (this.dockFlyoutTimer) { clearTimeout(this.dockFlyoutTimer); this.dockFlyoutTimer = null; } }

  closeDockFlyout(this: AppComponent): void { this.cancelDockFlyoutClose(); this.dockFlyoutSection = ''; }

  /** Touch screens have no hover: a tap opens the section and shows its pages. */
  dockTouchMode(this: AppComponent): boolean { return typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(hover: none)').matches; }

  /** Dock icon tap or click: go to the section, and on touch screens also show its pages. */
  selectDockSection(this: AppComponent, section: DockSection | 'hq' | 'inbox', tab: string): void {
    const wasOpen = this.dockFlyoutSection === section;
    this.navigateDock(section, tab);
    if (section !== 'hq' && section !== 'inbox' && this.dockTouchMode()) {
      const host = typeof document === 'undefined' ? null : document.querySelector(`[data-dock-section="${section}"]`) as HTMLElement | null;
      if (host) this.dockFlyoutX = this.clampDockFlyoutX(host.querySelector('.dock-item') as HTMLElement ?? host);
      this.dockFlyoutSection = wasOpen ? '' : section;
    } else this.closeDockFlyout();
  }

  openDockSubPage(this: AppComponent, page: DockSubPage): void {
    this.navigateDock(page.section, page.tab);
    if (page.carView) this.carViewTab = page.carView as typeof this.carViewTab;
    this.closeDockFlyout();
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /** The single most useful next action for the career right now. */
  dockNextStep(this: AppComponent): DockNextStep | null { return stable(this, 'next-step', this.buildDockNextStep()); }

  buildDockNextStep(this: AppComponent): DockNextStep | null {
    if (!this.careerStarted) return null;
    if (this.careerDismissed) return { key: 'job-offers', label: 'Find a new team', hint: `${this.managerJobOffers.length} job offer${this.managerJobOffers.length === 1 ? '' : 's'}`, icon: '♜', urgent: true };
    if (this.liveRaceOver) return { key: 'race-results', label: 'See the results', hint: 'Chequered flag · save the points', icon: '🏁', urgent: true };
    if (this.liveRaceActive && this.activeTab === 'race') return null;
    if (this.liveRaceActive) return { key: 'live-race', label: 'Back to the race', hint: `${this.raceLabel()} is live`, icon: '🏁', urgent: true };
    if (this.seasonComplete) {
      const offer = this.leagueOfferStep();
      if (offer && this.offseasonActive) return offer;
      if (this.offseasonActive) return { key: 'offseason', label: 'Continue', hint: `${this.offseasonDaysRemaining} days to the new season`, icon: '▶', urgent: false };
      return { key: 'awards', label: 'Season awards', hint: 'Review the season and start the next year', icon: '🏆', urgent: true };
    }
    const weekend = this.weekendMode();
    if (!weekend && this.pendingDepartmentDispute) return { key: 'dispute', label: 'Settle dispute', hint: 'A department dispute blocks the calendar', icon: '⚑', urgent: true };
    const decision = this.activeCalendarDecisionEvent;
    if (!weekend && decision && !decision.resolved) return { key: 'calendar-decision', label: 'Make decision', hint: 'The calendar waits for your call', icon: '⚑', urgent: true };
    if (!weekend && this.rivalCallWaits()) return { key: 'rival-call', label: 'Answer the call', hint: `${this.openRivalCall()!.team} on the phone`, icon: '☎', urgent: false };
    const answer = this.agentAnswerWaiting();
    const choice = this.transferChoiceWaiting();
    // Once you have opened the mail you may leave it unanswered, and Continue comes back.
    if (!weekend && choice?.mailId && !this.mailWasRead(choice.mailId)) return { key: 'transfer-choice', label: 'Decide', hint: choice.subject, icon: '✉', urgent: false };
    if (!weekend && answer && !this.mailWasRead(answer.mailId) && this.canManageTeamOrders) return { key: 'agent-answer', label: answer.kind === 'match' ? 'Match an offer?' : 'Answer an offer', hint: answer.kind === 'match' ? `A rival wants ${answer.target}` : `${answer.target} is waiting for your answer`, icon: '✉', urgent: false };
    if (this.canManageTeamOrders) {
      const lastChance = contractDecisionStage(this.racesLeftThisSeason()) === 'must-decide';
      // Before the last race it waits for an answer. Earlier it is a reminder: it steps aside on the contracts page
      // and while an agent refuses to talk. It also steps aside on the car page: the car wear reminder leads
      // there, and the two would otherwise send the player back and forth.
      const onContracts = this.activeTab === 'race' || this.activeTab === 'development' || (this.activeTab === 'team' && this.isContractsDestination());
      const undecided = this.undecidedDriverContracts().filter(driver => lastChance || !weekend && (!onContracts && !this.contractTalkOnCooldown({ kind: 'driver-contract', target: driver.displayName || driver.name })));
      if (undecided.length) return { key: 'driver-contracts', label: undecided.length > 1 ? 'Drivers leaving' : 'Driver leaving', hint: `Renew or release ${undecided.map(driver => (driver.displayName || driver.name).split(' ').slice(-1)[0]).join(' and ')}`, icon: '⚠', urgent: true };
    }
    const injured = this.driverNeedingCover();
    if (injured && this.calendarDaysUntilRaceWeekend === 0 && this.qualifyingRound !== this.nextRound) return { key: 'cover', label: 'Choose a reserve', hint: `${injured} cannot race`, icon: '⚠', urgent: true };
    const league = this.lowerLeague ? this.leagueNextStep() : null;
    if (league) return league;
    if (this.sprintPending() && this.qualifyingRound === this.nextRound) {
      if (this.qualifyingResultPending()) return { key: 'to-grid', label: 'Go to the sprint', hint: `First on the grid: ${this.qualifyingDisplayResults[0]?.name ?? '—'}`, icon: '🏁', urgent: false };
      return { key: 'start-race', label: 'Start the sprint', hint: `${this.sprintLaps()} laps, live`, icon: '🏁', urgent: true };
    }
    if (this.qualifyingRound === this.nextRound) {
      if (this.qualifyingResultPending()) return { key: 'to-grid', label: 'Go to the grid', hint: `Pole: ${this.qualifyingDisplayResults[0]?.name ?? '—'}`, icon: '🏁', urgent: false };
      if (!this.strategyScreenOpen || this.activeTab !== 'race') return { key: 'strategy', label: 'Set strategy', hint: `Tyres and pit stops for ${this.raceLabel()}`, icon: '◐', urgent: false };
      return { key: 'start-race', label: 'Start race', hint: `${this.raceLabel()} · lights out`, icon: '🏁', urgent: true };
    }
    const brokenEngine = this.fantasyDriverAssets.find(asset => this.powerUnitState(asset).engineBroken && (weekend || !this.carPartMailRead(asset, 'engine')));
    if (brokenEngine) return { key: 'engine', label: 'Replace engine', hint: `${brokenEngine.displayName || brokenEngine.name}'s engine failed · ${this.enginePenaltyLabel(brokenEngine).toLowerCase()}`, icon: '⚙', urgent: true };
    // A gentle reminder before qualifying: a worn part can still be swapped for free within the season allocation.
    // It points to the car page once; there, or after you read the mail about it, the flow moves on, so stretching a part stays a choice.
    if (!weekend && this.activeTab !== 'development' && !this.qualifyingStage) {
      const freeEngine = (asset: FantasyAsset) => this.engineChangeAdvised(asset) && !this.carPartMailRead(asset, 'engine') && this.canReplaceEngine(asset) && this.enginePenaltyLabel(asset) === 'NO PENALTY';
      const freeGearbox = (asset: FantasyAsset) => this.gearboxChangeAdvised(asset) && !this.carPartMailRead(asset, 'gearbox') && this.canReplaceGearbox(asset) && this.gearboxPenaltyLabel(asset) === 'NO PENALTY';
      const worn = this.fantasyDriverAssets.find(asset => freeEngine(asset) || freeGearbox(asset));
      // Name the part that can be swapped for free, not just the most worn one.
      if (worn) { const state = this.powerUnitState(worn); const part = freeEngine(worn) ? `engine health ${100 - Math.round(state.engineWearPercent)}%` : `gearbox health ${100 - Math.round(state.gearboxWearPercent)}%`; return { key: 'service', label: 'Check car wear', hint: `${worn.displayName || worn.name}: ${part} · a fresh one is free`, icon: '⚙', urgent: false }; }
    }
    if (this.qualifyingStage) return { key: 'q-session', label: `Start ${this.sprintPending() ? 'SQ' : 'Q'}${this.qualifyingStage}`, hint: this.sprintPending() ? `${this.raceLabel()} · sprint qualifying` : `${this.raceLabel()} · one session at a time`, icon: '⏱', urgent: false };
    if (this.calendarDaysUntilRaceWeekend > 0 && this.calendarCanAdvance) return { key: 'travel', label: 'Continue', hint: `${this.raceLabel()} in ${this.calendarDaysUntilRaceWeekend} day${this.calendarDaysUntilRaceWeekend === 1 ? '' : 's'}`, icon: '▶', urgent: false };
    if (this.gameMode !== 'casual' && this.canRunFridayPractice()) return { key: 'practice', label: `Run ${this.nextPracticeSession().short}`, hint: `${this.raceLabel()} · ${this.nextPracticeSession().day}`, icon: '⏱', urgent: false };
    if (this.gameMode === 'casual') return { key: 'casual-race', label: 'Race weekend', hint: `Simulate the ${this.raceLabel()}`, icon: '🏁', urgent: false };
    if (this.gameMode === 'realistic') return { key: 'q-session', label: this.sprintPending() ? 'Start SQ1' : 'Start Q1', hint: this.sprintPending() ? `${this.raceLabel()} · sprint qualifying` : this.sprintRaced() ? 'Sets the grid for Sunday' : `${this.raceLabel()} · Q1, Q2 and Q3`, icon: '⏱', urgent: false };
    return { key: 'qualifying', label: 'Run qualifying', hint: `${this.raceLabel()} · Q1 to Q3`, icon: '⏱', urgent: false };
  }

  openDepartmentDispute(this: AppComponent): void {
    this.navigateDock('team', 'staff');
    setTimeout(() => document.querySelector('.department-dispute-panel')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
  }

  /** Moves time to the next day on which something happens, at most a week. Opens what needs you; otherwise you stay on the page you are on. */
  continueCareer(this: AppComponent): void {
    const from = this.careerCalendarDateIso;
    this.advanceCareerDays(QUIET_DAYS, true);
    const stop = this.calendarStop;
    const days = Math.round((Date.parse(this.careerCalendarDateIso) - Date.parse(from)) / 86400000);
    if (days > 0) this.showContinueNote(`${days === 1 ? '1 day' : days === 7 ? 'A week' : `${days} days`} later. ${stop?.kind === 'news' ? stop.note : stop ? this.calendarAdvanceNotice : 'Nothing needed you.'}`);
    // An open dispute also holds time still, so it opens again on the next press.
    if (this.pendingDepartmentDispute) { this.openDepartmentDispute(); return; }
    if (stop?.kind === 'mail') { this.navigateDock('inbox', 'inbox'); this.clearInboxFilters(); this.openCareerMail(stop.mailId); }
    else if (stop?.kind === 'call') { this.openPrincipalsPage(); return; }
    else if (stop?.kind === 'arrived') this.navigateDock('season', 'calendar');
    if (stop && stop.kind !== 'news' && typeof window !== 'undefined') window.scrollTo?.({ top: 0, behavior: 'smooth' });
  }

  showContinueNote(this: AppComponent, note: string): void {
    this.toast = note;
    setTimeout(() => { if (this.toast === note) this.toast = ''; }, 3500);
  }

  /** Continue is the only next step that moves time, and the only one Space may press. */
  continuesTime(this: AppComponent, step: DockNextStep | null): boolean { return step?.key === 'travel' || step?.key === 'offseason'; }

  dialogOpen(this: AppComponent): boolean { return typeof document !== 'undefined' && !!document.querySelector('[aria-modal="true"]'); }

  canContinueWithSpace(this: AppComponent): boolean {
    // An open dock menu does not count: it opens by itself while the mouse rests on the dock.
    if (this.commandPaletteOpen || this.notificationCenterOpen || this.profilePanelOpen || this.settingsPanelOpen || this.showRaceSummary || this.dialogOpen()) return false;
    return this.continuesTime(this.dockNextStep());
  }

  onDockButton(this: AppComponent, event: KeyboardEvent): boolean { return !!(event.target as HTMLElement | null)?.closest?.('.dock-next-step'); }

  /** Space presses Continue. Returns true when the key was dealt with here. */
  handleContinueKey(this: AppComponent, event: KeyboardEvent): boolean {
    if (event.key !== ' ') { this.mousePressed = null; return false; }
    if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return false;
    const onDock = this.onDockButton(event), target = event.target as HTMLElement | null;
    if (target?.closest?.('input,textarea,select,[contenteditable]')) return false;
    // A button keeps the focus after a mouse click. Only a button reached with the keyboard keeps Space for itself.
    const control = target?.closest?.(PRESSABLE);
    if (!onDock && control && control !== this.mousePressed) return false;
    const ready = this.canContinueWithSpace();
    if (!onDock && !ready) return false;
    // The dock button may have become "Start race" since the last click, so Space never presses it directly.
    event.preventDefault();
    this.spaceTaken = true;
    if (ready && !event.repeat) { this.closeDockFlyout(); this.continueCareer(); }
    return true;
  }

  runDockNextStep(this: AppComponent): void {
    const step = this.dockNextStep();
    this.closeDockFlyout();
    if (!step) return;
    switch (step.key) {
      case 'live-race': this.navigateDock('season', 'race'); break;
      case 'race-results': this.finishRace(); break;
      case 'awards': this.navigateDock('hq', 'career'); this.openSeasonAwardsBeforeRollover(); break;
      case 'cover': this.openHomePlace({ section: 'season', tab: 'race', scrollTo: '.reserve-substitution-controls' }); return;
      case 'service':
      case 'engine': this.openCarParts(); return;
      case 'driver-contracts': this.navigateDock('team', 'contracts'); break;
      case 'transfer-choice': { const choice = this.transferChoiceWaiting(); this.navigateDock('inbox', 'inbox'); this.clearInboxFilters(); if (choice?.mailId) this.openCareerMail(choice.mailId); break; }
      case 'agent-answer': { const answer = this.agentAnswerWaiting(); this.navigateDock('inbox', 'inbox'); this.clearInboxFilters(); if (answer) this.openCareerMail(answer.mailId); break; }
      case 'dispute': this.openDepartmentDispute(); return;
      case 'rival-call': this.openPrincipalsPage(); return;
      case 'league-offer': this.openLeaguePage('offer'); break;
      case 'league-seat': this.openLeaguePage('winter'); break;
      case 'job-offers': this.openJobView('board'); setTimeout(() => document.querySelector('.board-offers')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60); return;
      case 'calendar-decision': this.navigateDock('season', 'calendar'); break;
      case 'to-grid': this.navigateDock('season', 'race'); this.showGridAfterQualifying(); break;
      case 'strategy': this.navigateDock('season', 'race'); this.openStrategyScreen(); break;
      case 'start-race': this.navigateDock('season', 'race'); this.strategyScreenOpen = false; this.simulateRace(); break;
      case 'offseason':
      case 'travel': this.continueCareer(); return;
      case 'casual-race': this.navigateDock('season', 'race'); this.playCasualRace(); break;
      case 'practice': this.navigateDock('season', 'race'); this.runPracticeSession(); break;
      case 'q-session': this.navigateDock('season', 'race'); this.runQualifyingSession(); break;
      default: this.navigateDock('season', 'race'); this.runFullQualifying();
    }
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
