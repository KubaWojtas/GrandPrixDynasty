import { careerSeedSuffix } from './domain/career-seed';
import { INBOX_CATEGORIES, isNewsMail } from './domain/career-inbox';
import { CommonModule } from '@angular/common';
import { Component, HostListener } from '@angular/core';
import { seasonScores } from './domain/season-scores';
import { podiumStory, type PodiumStory } from './domain/podium';
import { DriverNameLinksDirective, type DriverNameLinks } from './driver-name-links.directive';
import * as circuits from './domain/circuits';
import * as lapPace from './domain/lap-pace';
import * as finance from './domain/finance';
import * as pricing from './domain/pricing';
import { constructorsAward, mostRaceWins, standingsNote } from './domain/season-awards';
import { startingGridSnapshot } from './domain/starting-grid';
import { HttpClient } from '@angular/common/http';
import { LOCAL_BACKEND, hasLocalBackend } from './local-backend';
import { inject } from '@angular/core';
import type {
  Driver,
  Constructor,
  Result,
  ForecastDay,
  RaceLapSnapshot,
  RaceDecision,
  TeamRadioMessage,
  StrategyPlanOption,
  Race,
  PowerUnitState,
  QualifyingCandidate,
  FantasyAsset,
  HistoricalDriverVersion,
  HistoricalConstructorSeason,
  HistoricalPrincipalVersion,
  HistoricalEngineVersion,
  UpgradeKey,
  DevelopmentPackage,
  DevelopmentProject,
  FacilityTalk,
  DevelopmentReport,
  QueuedDevelopmentProject,
  FinanceTransaction,
  CareerChronicleEntry,
  CareerWorldEvent,
  CareerTeamIdentity,
  CareerRebuildPhilosophy,
  CareerRebuildPlanRecord,
  CareerDebriefChoice,
  CareerMediaPrompt,
  CareerJournalistProfile,
  CareerSeasonRecord,
  CareerUpgrades,
  RivalDevelopment,
  RivalTeamProfile,
  RivalPaddockCard,
  DriverContract,
  SponsorDeal,
  CareerMarketDriver,
  MarketCompetingOffer,
  PreContractAgreement,
  ContractCalendarEntry,
  FiveDayAgendaItem,
  CalendarDecisionType,
  CalendarDecisionRecord,
  CalendarDecisionEvent,
  DriverAgentProfile,
  DriverScoutReport,
  CareerScout,
  ScoutCandidate,
  DriverCareerProfile,
  DriverCareerMilestone,
  DriverRelationProfile,
  DriverCommitment,
  DriverMemoryEvent,
  DriverPersonalityState,
  DriverStaffChemistry,
  StaffTeamChemistry,
  DepartmentDispute,
  TeammateRelationship,
  PaddockDriverRelationship,
  DriverAttributeKey,
  DriverAttributeProfile,
  AcademyProspect,
  AcademyDriver,
  RivalAcademyProspect,
  RivalAcademyOffer,
  ReservePracticeRecord,
  RaceDaySubstitution,
  RivalEmergencyCoverRecord,
  ManagerJobOffer,
  PendingManagerTakeover,
  ManagerEmployerHistory,
  ManagerObjective,
  ManagerBoardPersonality,
  CareerMail,
  NegotiationFlow,
  ContractTalk,
  MarketNegotiationTalk,
  CalendarWindowActivity,
  RealWorldCalendarEvent,
  DriverHealthStatus, DriverInjuryRecord,
  AcademyNews,
  AcademyFocus,
  StaffRole,
  CommercialSpecialistRole,
  CommercialSpecialist,
  CommercialSpecialistOffer,
  CommercialStaffReview,
  CommercialStaffRivalOffer,
  CommercialStaffAmbition,
  CommercialSuccessionPlan,
  CommercialSuccessionHistory,
  CommercialDecisionAuthority,
  CommercialDirectorProfile,
  CommercialExecutiveState,
  CommercialLeadershipCandidate,
  CommercialRecruitmentInterview,
  CommercialDirectorObjectives,
  CommercialDirectorBoardReview,
  CommercialDirectorImprovementPlan,
  CommercialDirectorDismissalRecord,
  CommercialDirectorTransition,
  CommercialDirectorLegacyRecord,
  CommercialDirectorRivalApproach,
  CommercialLeadershipPipelineRecord,
  CommercialDirectorContract,
  CommercialDirectorResignation,
  TeamStaffOffer,
  RivalStaffTarget,
  RivalStaffNegotiation,
  TeamStaff,
  StaffRelationship,
  StaffCareerMove,
  StaffAmbition,
  StaffProtege,
  StaffScoutingReport,
  CommandPaletteItem,
  TechnicalRegulation,
} from './app.models';
import { NavigationFeature } from './features/navigation.feature';
import { DriverMarketFeature } from './features/driver-market.feature';
import { SponsorContractsFeature } from './features/sponsor-contracts.feature';
import { SponsorRelationsFeature } from './features/sponsor-relations.feature';
import { DriverDevelopmentFeature } from './features/driver-development.feature';
import { DriverRelationsFeature } from './features/driver-relations.feature';
import { CalendarFeature } from './features/calendar.feature';
import { CareerMailFeature } from './features/career-mail.feature';
import { PaddockRelationshipsFeature } from './features/paddock-relationships.feature';
import { CarDevelopmentFeature } from './features/car-development.feature';
import { RivalsAndLegacyFeature } from './features/rivals-and-legacy.feature';
import { CommercialDepartmentFeature } from './features/commercial-department.feature';
import { CommercialLeadershipFeature } from './features/commercial-leadership.feature';
import { StaffFeature } from './features/staff.feature';
import { ContractsAndFinanceFeature } from './features/contracts-and-finance.feature';
import { AcademyAndReservesFeature } from './features/academy-and-reserves.feature';
import { GameSetupFeature } from './features/game-setup.feature';
import { CloudSaveFeature } from './features/cloud-save.feature';
import { HistoricalDataFeature } from './features/historical-data.feature';
import { WeekendAndStatsFeature } from './features/weekend-and-stats.feature';
import { PowerUnitsFeature } from './features/power-units.feature';
import { RaceSimulationFeature } from './features/race-simulation.feature';
import { DriverMindsetFeature } from './features/driver-mindset.feature';
import { LiveRaceFeature } from './features/live-race.feature';
import { RaceFinishFeature } from './features/race-finish.feature';
import { CareerMediaFeature } from './features/career-media.feature';
import { QualifyingAndDraftFeature } from './features/qualifying-and-draft.feature';
import { SeasonRolloverFeature } from './features/season-rollover.feature';
import { BoardAndOwnershipFeature } from './features/board-and-ownership.feature';
import { PersistenceFeature } from './features/persistence.feature';
import { CircuitSetupFeature } from './features/circuit-setup.feature';
import { CarSeasonFeature } from './features/car-season.feature';
import * as carDamage from './domain/car-damage';
import * as carDesign from './domain/car-design';
import type { CarArea, CarDesign } from './domain/car-design';
import { ContractTalksFeature } from './features/contract-talks.feature';
import { AgentTalksFeature } from './features/agent-talks.feature';
import { CarStoriesFeature } from './features/car-stories.feature';
import { OwnerStoriesFeature } from './features/owner-stories.feature';
import { StaffStoriesFeature } from './features/staff-stories.feature';
import { SponsorStoriesFeature } from './features/sponsor-stories.feature';
import { AcademyStoriesFeature } from './features/academy-stories.feature';
import { RareStoriesFeature } from './features/rare-stories.feature';
import { DriverStoriesFeature } from './features/driver-stories.feature';
import { StorylinesFeature } from './features/storylines.feature';
import { emptyStorylines, type StorylineState } from './domain/storylines';
import { TransferRulesFeature } from './features/transfer-rules.feature';
import { FridayPracticeFeature } from './features/friday-practice.feature';
import { emptyFridayPractice, type FridayPracticeState } from './domain/friday-practice';
import { emptyTransferRules, type ContractOption, type MeetingPlace, type TransferRulesState } from './domain/transfer-rules';
import { emptyAgentTalks, type AgentTalksState, type AnswerBy } from './domain/agent-talks';
import { DockFeature, PRESSABLE } from './features/dock.feature';
import { RaceCommentaryFeature } from './features/race-commentary.feature';
import { WeekendGoalsFeature } from './features/weekend-goals.feature';
import { HomeFeature } from './features/home.feature';
import { NewsFeature } from './features/news.feature';
import { DriversPageFeature, type DriversTab } from './features/drivers-page.feature';
import { MarketPageFeature, type MarketTab } from './features/market-page.feature';
import { CarPageFeature } from './features/car-page.feature';
import { SponsorsPageFeature, type SponsorTab } from './features/sponsors-page.feature';
import { SeasonPageFeature, type HistoryTab } from './features/season-page.feature';
import { DriverProfileFeature } from './features/driver-profile.feature';
import { StaffProfileFeature } from './features/staff-profile.feature';
import { DriverRelationshipsFeature } from './features/driver-relationships.feature';
import { PageHeroFeature } from './features/page-hero.feature';
import { PitWallFeature } from './features/pit-wall.feature';
import type { WeekendGoalRecord } from './domain/weekend-goals';
import type { AiPowerUnit } from './domain/power-unit-allocation';
import * as teamCosts from './domain/team-costs';
import type { WingLevelChoice } from './features/circuit-setup.feature';
import * as circuitProfiles from './domain/circuit-profiles';
import * as startSeasons from './domain/start-seasons';
import type { StartSeasonYear } from './domain/start-seasons';
import type { CarCharacter, CircuitProfile, WingLevel } from './domain/circuit-profiles';
import { applyFeatures } from './features/apply-features';
import { PitWallPanelsComponent } from './pit-wall/pit-wall-panels.component';
import { StaffProfileComponent } from './profiles/staff-profile.component';
import { TeamProfileComponent } from './profiles/team-profile.component';
import { APP_PAGES } from './pages';
import { TeamProfileFeature } from './features/team-profile.feature';
import { SERIOUS_TENSION } from './domain/driver-relationships';
import { DockGliderDirective } from './dock/dock-glider.directive';

/** Playback speeds for the live race; 1× plays one lap every six seconds. */
export type RacePlaybackSpeed = 0.5 | 1 | 2 | 4 | 8;

@Component({
  selector: 'app-root', standalone: true, imports: [CommonModule, DriverNameLinksDirective, DockGliderDirective, PitWallPanelsComponent, StaffProfileComponent, TeamProfileComponent, ...APP_PAGES],
  templateUrl: './app.component.html'
})
export class AppComponent {
  readonly Math = Math;
  /** Display-only values used by the template; Angular templates do not support arrow callbacks. */
  get fantasyDriverAssetNames(): string {
    return this.fantasyDriverAssets.map(driver => driver.displayName || driver.name).join(' · ');
  }

  get urgentDriverRetentionCount(): number {
    return this.driverRetentionBattle.filter(item => item.status === 'URGENT').length;
  }

  get hasUrgentDriverRetention(): boolean {
    return this.driverRetentionBattle.some(item => item.status === 'URGENT');
  }
  dataCentreTab: 'overview' | 'drivers' | 'teams' | 'history' | 'technical' = 'overview';
  dataCentreDriverA = '';
  dataCentreDriverB = '';
  dataCentreTeamA = '';
  dataCentreTeamB = '';
  activeTab: 'career' | 'race' | 'standings' | 'analysis' | 'calendar' | 'inbox' | 'team' | 'drivers' | 'staff' | 'people' | 'development' | 'history' | 'database' | 'market' = 'career';
  expandedDockGroup: '' | 'team' | 'people' | 'championship' = '';
  activeDockSection: 'hq' | 'team' | 'car' | 'business' | 'season' | 'inbox' = 'hq';
  commandPaletteOpen = false;
  saveStatus = 'Autosaved locally';
  /** True while autosaves do not reach the browser storage; shows the warning bar. */
  saveFailing = false;
  notificationCenterOpen = false;
  profilePanelOpen = false;
  settingsPanelOpen = false;
  /** Set while the page reloads into a fresh career, so no autosave writes the old career back. */
  careerResetInProgress = false;
  /** The home screen covers the game until the player continues or starts a career. */
  homeScreenOpen = true;
  /** Picking a team for a career that will replace the stored one, which stays untouched until then. */
  replacingCareer = false;
  notificationCenterView: 'active' | 'history' = 'active';
  notificationPriorityFilter: 'all' | 'urgent' | 'warning' | 'info' = 'all';
  notificationCategoryFilter: 'all' | 'decision' | 'technical' | 'contracts' | 'sponsors' | 'messages' = 'all';
  notificationSnoozes: Record<string,{untilYear:number;untilRound:number}> = {};
  notificationSnoozedHistory: {id:string;title:string;detail:string;category:string;icon:string;priority:'urgent'|'warning'|'info';tab:string;mailId?:string;dateLabel:string;historyType:'snoozed'}[] = [];
  commandPaletteQuery = '';
  commandPaletteIndex = 0;
  careerHqTab: 'overview' | 'teamOverview' | 'team' | 'development' | 'seasonFinance' | 'world' | 'legacy' | 'finances' | 'cashFlow' | 'commitments' | 'sponsors' | 'transactions' | 'reports' | 'regulations' | 'drivers' | 'staff' | 'contracts' = 'overview';
  careerFocusMode = true;
  facilities: Record<'simulator'|'windTunnel'|'pitCrew', number> = {simulator:0, windTunnel:0, pitCrew:0};
  facilityCondition: Record<'simulator'|'windTunnel'|'pitCrew', number> = {simulator:100,windTunnel:100,pitCrew:100};
  facilityMaintenanceLastYear = 0;
  staffHiddenProfiles: Record<string,{trait:string;developmentModifier:number;mentoringModifier:number}> = {};
  facilityConstruction: Partial<Record<'simulator'|'windTunnel'|'pitCrew',{targetLevel:number;daysRemaining:number;startedOn:string}>> = {};
  facilityProposals: Partial<Record<'simulator'|'windTunnel'|'pitCrew',{targetLevel:number;cost:number;submittedOn:string;decisionDaysRemaining:number;status:'pending'|'approved'|'rejected'|'deferred';ownerNote:string}>> = {};
  facilityTalk: FacilityTalk | null = null;
  readonly partStageCards = [{key:'analysis',label:'ANALYSIS'},{key:'manufacturing',label:'FACTORY'},{key:'testing',label:'TEST'}] as const;
  facilityProposalHistory: {facility:string;targetLevel:number;cost:number;year:number;decision:'approved'|'rejected'|'deferred';note:string}[] = [];
  readonly facilitySteps = [1,2,3];
  readonly facilityCards: {key:'simulator'|'windTunnel'|'pitCrew';icon:string;department:string;name:string;description:string}[] = [
    {key:'simulator',icon:'◉',department:'DRIVER PERFORMANCE',name:'Driver-in-loop simulator',description:'Better correlation work and repeatable virtual laps help both drivers extract more pace.'},
    {key:'windTunnel',icon:'⌁',department:'AERODYNAMICS',name:'Wind tunnel & CFD lab',description:'More accurate development correlation narrows the range of outcomes from new car packages.'},
    {key:'pitCrew',icon:'⚡',department:'RACE OPERATIONS',name:'Pit crew training centre',description:'Repeated drills improve wheel-gun work, release timing and the team’s pit-stop execution.'}
  ];

  /** The button last pressed with the mouse. It keeps the focus, but Space still continues the career. */
  mousePressed: Element | null = null;
  @HostListener('window:pointerdown', ['$event'])
  rememberMousePress(event: Event): void { this.mousePressed = (event.target as HTMLElement | null)?.closest?.(PRESSABLE) ?? null; }

  /** True while a press of Space that was dealt with here is still held down. */
  spaceTaken = false;
  /** Some browsers press a focused button when Space is let go, so that is guarded here too. */
  @HostListener('window:keyup', ['$event'])
  handleContinueKeyUp(event: KeyboardEvent): void {
    if (event.key !== ' ') return;
    if (this.spaceTaken || this.onDockButton(event)) event.preventDefault();
    this.spaceTaken = false;
  }

  @HostListener('window:keydown', ['$event'])
  handleCommandPaletteShortcut(event: KeyboardEvent): void {
    // The game waits behind the home screen, so its shortcuts do too.
    if (this.homeScreenOpen && !this.settingsPanelOpen && !this.profilePanelOpen) return;
    if (this.handleContinueKey(event)) return;
    const target = event.target as HTMLElement | null;
    const typing = !!target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      this.commandPaletteOpen ? this.closeCommandPalette() : this.openCommandPalette();
      return;
    }
    if (event.key === 'Escape' && this.teamProfileName) {
      event.preventDefault();
      this.closeTeamProfile();
      return;
    }
    if (event.key === 'Escape' && this.staffProfileId) {
      event.preventDefault();
      this.closeStaffProfile();
      return;
    }
    if (event.key === 'Escape' && this.driverProfileName) {
      event.preventDefault();
      this.closeDriverProfile();
      return;
    }
    if (event.key === 'Escape' && this.settingsPanelOpen) {
      event.preventDefault();
      this.closeSettingsPanel();
      return;
    }
    if (event.key === 'Escape' && this.profilePanelOpen) {
      event.preventDefault();
      this.closeProfilePanel();
      return;
    }
    if (event.key === 'Escape' && this.notificationCenterOpen) {
      event.preventDefault();
      this.closeNotificationCenter();
      return;
    }
    if (event.key === 'Escape' && this.commandPaletteOpen) {
      event.preventDefault();
      this.closeCommandPalette();
      return;
    }
    if (event.key === 'Escape' && this.showRaceSummary) {
      event.preventDefault();
      this.dismissRaceSummary();
      return;
    }
    if (event.key === '/' && !typing && this.careerStarted && !this.commandPaletteOpen) {
      event.preventDefault();
      this.openCommandPalette();
    }
  }
  get filteredInboxAlertItems(): {id:string;title:string;detail:string;category:string;icon:string;priority:'urgent'|'warning'|'info';tab:string;mailId?:string;driverName?:string}[] {
    const query = this.mailSearchQuery.trim().toLocaleLowerCase();
    return this.notificationCenterItems.filter(item => !query || `${item.title} ${item.detail} ${item.category}`.toLocaleLowerCase().includes(query));
  }
  get notificationCenterItems(): {id:string;title:string;detail:string;category:string;icon:string;priority:'urgent'|'warning'|'info';tab:string;mailId?:string;driverName?:string}[] {
    const items:{id:string;title:string;detail:string;category:string;icon:string;priority:'urgent'|'warning'|'info';tab:string;mailId?:string;driverName?:string}[]=[];
    for (const mail of this.inboxMail) if (!mail.read || (mail.action && !mail.action.resolved)) { if(mail.action?.resolved)continue; if(!mail.action && mail.category!=='medical' && mail.category!=='race')continue; items.push({id:`mail-${mail.id}`,title:mail.subject,detail:`${mail.sender} · ${mail.seasonYear}${mail.round ? ` · Round ${mail.round}` : ''}${mail.action && !mail.action.resolved ? ' · Decision required' : ''}`,category:mail.action && !mail.action.resolved ? 'Decision' : mail.category==='medical' ? 'Medical' : mail.category==='race' ? 'Race report' : 'Message',icon:mail.category==='medical'?'✚':mail.category==='race'?'🏁':mail.action&&!mail.action.resolved?'⚑':'✉',priority:mail.action&&!mail.action.resolved ? 'urgent' : mail.category==='medical' ? 'warning' : 'info',tab:'inbox',mailId:mail.id}); }
    for (const driver of this.fantasyDriverAssets) { const name=driver.displayName||driver.name; const contract=this.contractState(driver); if (contract.racesRemaining>0 && contract.racesRemaining<=this.seasonRaceCount && !this.departureAccepted(driver)) items.push({id:`contract-${name}`,title:`Contract decision: ${name}`,detail:`${this.contractYearsRemaining(driver)} contracted season(s) remaining. Review renewal terms before the season ends.`,category:'Driver contract',icon:'↻',priority:contract.racesRemaining<=Math.max(2,Math.ceil(this.seasonRaceCount/4))?'urgent':'warning',tab:'team',driverName:name}); const state=this.powerUnitState(driver); if(state.engineBroken||state.engineWearPercent>=80)items.push({id:`power-${name}`,title:`Power unit: ${name}`,detail:state.engineBroken?'Engine failure recorded. A replacement may be required before the next race.':`Engine health is down to ${100 - Math.round(state.engineWearPercent)}%; review replacement risk before qualifying.`,category:'Technical warning',icon:'⚙',priority:state.engineBroken?'urgent':'warning',tab:'team',driverName:name}); }
    for (const move of this.staffCareerMoves) items.push({id:`staff-move-${move.id}`,title:`Outside offer: ${move.staffName}`,detail:`A rival is interested in your ${move.role==='technicalDirector'?'Technical Director':move.role==='raceEngineer'?'Race Engineer':'Sporting Director'}. Respond before round ${move.expiresRound}.`,category:'Staff retention',icon:'★',priority:move.expiresRound<=this.nextRound+1?'urgent':'warning',tab:'staff'});
    for (const deal of this.sponsorContracts) { if (deal.visibilityRequirement==='showcase' && deal.visibilityReviewYear!==this.seasonYear) items.push({id:`sponsor-${deal.id}`,title:`Sponsor commitment: ${deal.name}`,detail:'Annual visibility showcase is due before the commercial review.',category:'Sponsor deadline',icon:'◇',priority:'warning',tab:'team'}); else if ((deal.satisfaction??75)<=35) items.push({id:`sponsor-satisfaction-${deal.id}`,title:`Sponsor relationship at risk: ${deal.name}`,detail:`Partner satisfaction is ${deal.satisfaction}/100. Review commercial commitments.`,category:'Sponsor deadline',icon:'◇',priority:'urgent',tab:'team'}); }
    for (const project of this.developmentProjects) if (project.duration-project.progress<=1) items.push({id:`project-${project.id}`,title:`R&D delivery approaching`,detail:`${this.projectPackage(project)?.name ?? 'Development project'} is due within one completed race weekend.`,category:'Technical warning',icon:'⚙',priority:'warning',tab:'development'});
    const rank={urgent:0,warning:1,info:2}; return items.filter(item=>!this.isNotificationSnoozed(item.id)).sort((a,b)=>rank[a.priority]-rank[b.priority] || (a.mailId ? -1:0) - (b.mailId ? -1:0)).slice(0,40);
  }
  get filteredNotificationCenterItems(): any[] { return this.notificationCenterItems.filter(item=>(this.notificationPriorityFilter==='all'||item.priority===this.notificationPriorityFilter)&&(this.notificationCategoryFilter==='all'||this.notificationCategoryGroup(item.category)===this.notificationCategoryFilter)); }
  get notificationHistoryItems(): {id:string;title:string;detail:string;category:string;icon:string;priority:'urgent'|'warning'|'info';tab:string;mailId?:string;dateLabel:string;historyType:'resolved'|'snoozed'}[] {
    const resolved=this.inboxMail.filter(mail=>!!mail.action?.resolved).map(mail=>({id:`resolved-${mail.id}`,title:mail.subject,detail:mail.action?.result||`${mail.sender} · decision completed`,category:'Decision',icon:'✓',priority:'info' as const,tab:'inbox',mailId:mail.id,dateLabel:`${mail.seasonYear} · Round ${mail.round}`,historyType:'resolved' as const}));
    const all=[...resolved,...this.notificationSnoozedHistory]; return all.filter(item=>(this.notificationPriorityFilter==='all'||item.priority===this.notificationPriorityFilter)&&(this.notificationCategoryFilter==='all'||this.notificationCategoryGroup(item.category)===this.notificationCategoryFilter)).slice(0,80);
  }
  get filteredNotificationHistoryItems(): any[] { return this.notificationHistoryItems; }
  get notificationCount(): number { return this.notificationCenterItems.length; }
  get urgentNotificationCount(): number { return this.notificationCenterItems.filter(item=>item.priority==='urgent').length; }

  get commandPaletteItems(): CommandPaletteItem[] {
    const items: CommandPaletteItem[] = [
      {id:'hq',label:'Home',description:'Decisions, calendar, news and standings',category:'Screen',icon:'⌂',tab:'career',hqTab:'overview'},
      {id:'team',label:'Team management',description:'Drivers, staff, contracts and team operations',category:'Screen',icon:'♟',tab:'team',hqTab:'teamOverview'},
      {id:'facilities',label:'Facilities',description:'Factory, wind tunnel, simulator and owner investment proposals',category:'Screen',icon:'⌂',tab:'team',hqTab:'team'},
      {id:'development',label:'Car development',description:'Upgrade packages and active R&D projects',category:'Screen',icon:'⚙',tab:'development',hqTab:'development'},
      {id:'finance',label:'Finances overview',description:'Available cash, reserve health and financial summary',category:'Screen',icon:'€',tab:'history',hqTab:'finances'},
      {id:'finance-cashflow',label:'Cash-flow outlook',description:'Forecast next-race income and costs',category:'Screen',icon:'↗',tab:'history',hqTab:'cashFlow'},
      {id:'finance-commitments',label:'Financial commitments',description:'Upcoming operating costs and reserve target',category:'Screen',icon:'◷',tab:'history',hqTab:'commitments'},
      {id:'finance-transactions',label:'Transaction ledger',description:'Recent income and expenses',category:'Screen',icon:'▤',tab:'history',hqTab:'transactions'},
      {id:'finance-reports',label:'Financial reports',description:'Season and career financial performance',category:'Screen',icon:'▥',tab:'history',hqTab:'reports'},
      {id:'sponsors',label:'Sponsors & partnerships',description:'Partner contracts, offers, targets and commercial operations',category:'Screen',icon:'◎',tab:'history',hqTab:'sponsors'},
      {id:'world',label:'F1 World',description:'Media, paddock politics, rival teams and sponsor reactions',category:'Screen',icon:'🌐',tab:'career',hqTab:'seasonFinance'},
      {id:'career-legacy',label:'Board & your job',description:'Season goal, your contract, job offers and owners',category:'Screen',icon:'★',tab:'career',hqTab:'legacy'},
      {id:'regulations',label:'Regulations & technical cycles',description:'Season rule changes, adaptation and rival technical direction',category:'Screen',icon:'⚖',tab:'history',hqTab:'regulations'},
      {id:'drivers',label:'Drivers',description:'Morale, relationships, training and comparisons',category:'Screen',icon:'♙',tab:'team',hqTab:'team'},
      {id:'staff',label:'Staff & leadership',description:'Ambitions, retention, reviews and succession',category:'Screen',icon:'★',tab:'staff'},
      {id:'market',label:'Driver market',description:'Scout, negotiate and recruit drivers',category:'Screen',icon:'⇄',tab:'market'},
      {id:'standings',label:'Championship standings',description:'Driver and constructor tables',category:'Screen',icon:'🏆',tab:'standings'},
      {id:'analysis',label:'Season analysis',description:'Performance trends and season review',category:'Screen',icon:'▥',tab:'analysis'},
      {id:'calendar',label:'Season calendar',description:'Race dates, paddock agenda and operations',category:'Screen',icon:'▦',tab:'calendar'},
      {id:'inbox',label:'Team inbox',description:'Messages, offers and pending decisions',category:'Screen',icon:'✉',tab:'inbox'},
    ];
    // Every driver the team knows of opens their profile: your drivers, the market and the academy.
    for (const driver of this.driverComparisonOptions()) items.push({id:`driver-${driver.name}`,label:driver.name,description:`Driver profile · ${driver.rating} rating · ${driver.team}`,category:'Driver',icon:'♙',action:'driver-profile',driverName:driver.name});
    for (const role of ['technicalDirector','raceEngineer','sportingDirector'] as StaffRole[]) { const staff=this.staffRoster[role]; if(staff) items.push({id:`staff-${role}`,label:staff.name,description:`${this.staffRoleLabel(role)} · staff profile and career status`,category:'Staff',icon:'★',tab:'staff'}); }
    for (const project of this.developmentProjects) { const pack=this.projectPackage(project); if(pack) items.push({id:`upgrade-${project.id}`,label:pack.name,description:`Active ${project.category} project · ${project.progress}/${project.duration} progress`,category:'Upgrade',icon:'⚙',tab:'development',hqTab:'development'}); }
    if (!this.seasonComplete && !this.liveRaceActive && this.qualifyingRound !== this.nextRound && !this.qualifyingStage) items.push({id:'action-qualifying',label:'Run qualifying',description:'Start the next qualifying session',category:'Action',icon:'▶',action:'qualifying'});
    if (!this.seasonComplete && this.qualifyingRound === this.nextRound && this.qualifyingResults.length && !this.liveRaceActive) items.push({id:'action-strategy',label:'Open race strategy',description:'Review the grid and plan tyre stops',category:'Action',icon:'⚑',action:'strategy'});
    if (!this.seasonComplete && !this.liveRaceActive && this.qualifyingRound !== this.nextRound && !this.qualifyingStage) items.push({id:'action-simulate',label:'Simulate full season',description:'Run the season simulation to its conclusion',category:'Action',icon:'⏭',action:'simulate-season'});
    return items;
  }

  get filteredCommandItems(): CommandPaletteItem[] {
    const query=this.commandPaletteQuery.trim().toLocaleLowerCase();
    const items=this.commandPaletteItems.filter(item=>!query || `${item.label} ${item.description} ${item.category} ${item.id}`.toLocaleLowerCase().includes(query));
    return items.slice(0,12);
  }

  careerStarted = false;
  legacySaveAvailable = false;
  selectedCareerConstructorName = '';
  careerSaveId = '';
  seasonYear = 2026;
  careerSeasonHistory: CareerSeasonRecord[] = [];
  careerChronicle: CareerChronicleEntry[] = [];
  careerChronicleProcessedYears: number[] = [];
  careerWorldEvents: CareerWorldEvent[] = [];
  careerWorldPulseKeys: string[] = [];
  careerTeamIdentity: CareerTeamIdentity = {style:'underdog',signature:'Fighting beyond the numbers',reputation:50,pressure:25};
  careerRebuildPhilosophy: CareerRebuildPhilosophy = 'reliability';
  careerRebuildPhilosophyYear = 0;
  careerRebuildPlanHistory: CareerRebuildPlanRecord[] = [];
  careerRebuildPlanNotice = '';
  careerDebriefChoices: CareerDebriefChoice[] = [];
  careerMediaPrompts: CareerMediaPrompt[] = [];
  careerMediaReputation = 50;
  careerJournalistRelationships: Record<string,CareerJournalistProfile> = {};
  careerPressConferenceRounds: string[] = [];
  careerRivalMindGames: string[] = [];
  careerPoliticsTension = 20;
  careerPoliticsDecisionYears: number[] = [];
  careerPoliticsNews: string[] = [];
  selectedCareerMediaId = '';
  careerBudget = 20_000_000;
  careerTotalIncome = 0;
  careerTotalExpenses = 0;
  seasonIncome = 0;
  seasonExpenses = 0;
  seasonEndBonus = 0;
  seasonSettledYears: number[] = [];
  careerUpgrades: CareerUpgrades = {engine:0, aero:0, chassis:0, reliability:0};
  /** Each team's car design per area (see domain/car-design.ts). */
  carDesigns: Record<string, CarDesign> = {};
  readonly costCap = carDesign.COST_CAP;
  /** Development spending of this season that counts towards the cost cap. */
  costCapSpent = 0;
  careerPackages: Record<UpgradeKey,string> = {engine:'',aero:'',chassis:'',reliability:''};
  careerPackageQuality: Record<UpgradeKey,number> = {engine:1,aero:1,chassis:1,reliability:1};
  carViewTab: 'spec' | 'development' | 'history' | 'rivals' | 'regulations' = 'spec';
  developmentProjects: DevelopmentProject[] = [];
  developmentQueue: QueuedDevelopmentProject[] = [];
  developmentReports: DevelopmentReport[] = [];
  developmentProjectSequence = 0;
  // Legacy-compatible HQ type retained for existing template checks: careerHqTab: 'overview' | 'teamOverview' | 'team' | 'development' | 'seasonFinance' | 'finances' | 'cashFlow' | 'commitments' | 'sponsors' | 'transactions' | 'reports' | 'regulations' | 'drivers' | 'staff' | 'contracts' = 'overview';
  developmentPriority: UpgradeKey | 'balanced' = 'balanced';
  developmentPriorityYear = 0;
  readonly developmentPriorityOptions: {key: UpgradeKey | 'balanced'; label: string}[] = [{key:'balanced',label:'Balanced'},{key:'engine',label:'Power unit'},{key:'aero',label:'Aero'},{key:'chassis',label:'Chassis'},{key:'reliability',label:'Reliability'}];
  readonly developmentPackages: DevelopmentPackage[] = [
    {id:'low-drag',category:'aero',name:'Low-drag efficiency kit',description:'Trim drag for stronger straights and lower energy loss.',tradeoff:'Smaller overall gain, but slightly kinder tyre wear.',cost:4_200_000,lapGain:0.045,tyreWearMultiplier:0.97,reliabilityBonus:0},
    {id:'high-downforce',category:'aero',name:'High-downforce floor',description:'Generate more cornering grip through the floor and wings.',tradeoff:'Fast over a lap, but increases tyre wear by 8%.',cost:5_800_000,lapGain:0.075,tyreWearMultiplier:1.08,reliabilityBonus:0},
    {id:'active-aero',category:'aero',name:'Adaptive aero package',description:'A balanced aerodynamic update for mixed circuits.',tradeoff:'Moderate pace gain without a tyre-wear penalty.',cost:5_100_000,lapGain:0.058,tyreWearMultiplier:1,reliabilityBonus:0},
    {id:'lightweight',category:'chassis',name:'Lightweight suspension',description:'Reduce mass and sharpen direction changes.',tradeoff:'Good one-lap pace, but tyre wear rises by 10%.',cost:4_500_000,lapGain:0.05,tyreWearMultiplier:1.1,reliabilityBonus:0},
    {id:'tyre-friendly',category:'chassis',name:'Tyre-conserving suspension',description:'Protect the tyre surface over long stints.',tradeoff:'Smaller pace gain, with 12% less tyre wear.',cost:5_200_000,lapGain:0.028,tyreWearMultiplier:0.88,reliabilityBonus:0},
    {id:'stable-platform',category:'chassis',name:'Stable platform package',description:'Improve consistency under braking and through fast corners.',tradeoff:'Balanced gain with a small tyre-wear reduction.',cost:4_900_000,lapGain:0.04,tyreWearMultiplier:0.97,reliabilityBonus:0},
    {id:'energy-deployment',category:'engine',name:'Energy deployment software',description:'Use the battery better over a whole lap.',tradeoff:'Moderate power gain without any risk.',cost:4_700_000,lapGain:0.046,tyreWearMultiplier:1,reliabilityBonus:0},
    {id:'combustion',category:'engine',name:'High-output combustion',description:'Get more power from the combustion engine.',tradeoff:'The biggest power gain, but 2 points less reliable.',cost:5_600_000,lapGain:0.072,tyreWearMultiplier:1,reliabilityBonus:-2},
    {id:'reinforced',category:'reliability',name:'Reinforced components',description:'Strengthen vulnerable components to reduce mechanical risk.',tradeoff:'Reliability only; no direct lap-time improvement.',cost:3_900_000,lapGain:0,tyreWearMultiplier:1,reliabilityBonus:3},
    {id:'cooling',category:'reliability',name:'Cooling efficiency package',description:'Improve thermal control and protect the power unit.',tradeoff:'Small pace gain, with a modest reliability improvement.',cost:4_600_000,lapGain:0.018,tyreWearMultiplier:1,reliabilityBonus:1},
    {id:'race-distance',category:'reliability',name:'Race-distance durability',description:'Prioritise long-run consistency and component life.',tradeoff:'Less outright pace, but improved reliability and tyre preservation.',cost:5_000_000,lapGain:0.012,tyreWearMultiplier:0.95,reliabilityBonus:2}
  ];
  rivalCarDevelopment: RivalDevelopment = {};
  rivalTeamProfiles: Record<string, RivalTeamProfile> = {};
  rivalPaddockNews: string[] = [];
  careerTransactions: FinanceTransaction[] = [];
  driverContracts: Record<string, DriverContract> = {};
  preContractAgreements: PreContractAgreement[] = [];
  sponsorOffers: SponsorDeal[] = [];
  sponsorContracts: SponsorDeal[] = [];
  sponsorOfferSequence = 0;
  sponsorReputation = 50;
  sponsorLegalReputation = 50;
  sponsorLegalHistory: {year:number;round:number;event:string;delta:number;detail:string}[] = [];
  sponsorLegalInsurance: {tier:'essential'|'comprehensive'|'premium';coveragePct:number;premium:number;maxPerClaim:number;annualLimit:number;remainingLimit:number;year:number;effectiveRound:number;claimsPaid:number;active:boolean;insurerName?:string;deductible?:number;relationshipYears?:number;relationshipScore?:number;lastPolicyYear?:number}|null = null;
  sponsorInsuranceNegotiation:'balanced'|'lower-premium'|'broader-cover' = 'balanced';
  sponsorInsuranceHistory: {year:number;round:number;event:string;amount:number;detail:string}[] = [];
  sponsorInsuranceClaims: {id:string;disputeId:string;sponsorName:string;year:number;round:number;payment:number;reason:string;status:'draft'|'submitted'|'approved'|'partial'|'rejected'|'appeal-submitted'|'appeal-approved'|'appeal-partial'|'appeal-rejected';supportingDocuments:string[];evidenceScore:number;requestedAmount:number;approvedAmount:number;decisionNote:string;appealed:boolean;policyYear:number;coveragePct:number;maxPerClaim:number;reviewDueYear?:number;reviewDueRound?:number;reviewStage?:'initial'|'appeal';payoutDueYear?:number;payoutDueRound?:number;payoutReceived?:boolean;fraudRiskScore?:number;integrityStatus?:'clear'|'review'|'serious';investigationRequested?:boolean;investigationNote?:string;evidenceRequests?:string[];fraudFinding?:'none'|'substantiated'|'cleared';fraudFindingNote?:string;fraudPenaltyPaid?:number;fraudAppealSubmitted?:boolean;fraudAppealDueYear?:number;fraudAppealDueRound?:number;fraudAppealResolved?:boolean;fraudAppealOutcome?:string}[] = [];
  sponsorInsuranceBanUntilYear = 0;
  rivalInsuranceEnforcement: {year:number;team:string;event:string;outcome:string;severity:'warning'|'penalty'|'cancellation'}[] = [];
  rivalInsuranceEnforcementProcessedYears: number[] = [];
  sponsorInsuranceDeclinedYear = 0;
  commercialBoardReviewYear = 0;
  commercialBoardScore = 50;
  commercialBoardOutcome = 'The board has not yet completed a commercial performance review.';
  careerSponsorBrandImage = 50;
  titleSponsorId = '';
  titleSponsorActivationYears: number[] = [];
  titleSponsorHistory: {year:number;brand:string;team:string;event:'appointed'|'replaced'|'activation'}[] = [];
  sponsorBrandActionsUsed: string[] = [];
  sponsorBrandNews: string[] = [];
  commercialFanPopularity = 50;
  commercialMerchandiseLevel = 0;
  commercialCampaignsUsed: string[] = [];
  commercialBusinessNews: string[] = [];
  rivalSponsorMarket: {brand:string; rival:string; offer:number; interest:number; status:'watching'|'approached'|'lost'|'retained'; year:number; round:number; contractId?:string; rounds?:number}[] = [];
  rivalSponsorPortfolios: Record<string,{brand:string;annualValue:number; satisfaction:number; startYear:number; yearsRemaining:number; category:'title'|'technical'|'regional'}[]> = {};
  rivalSponsorReputation: Record<string,number> = {};
  rivalSponsorHistory: {team:string;brand:string;year:number;event:'signed'|'renewed'|'departed';annualValue:number}[] = [];
  sponsorMarketNews: string[] = [];
  sponsorMarketActionsUsed: string[] = [];
  sponsorEconomyCycle: 'growth'|'stable'|'recession' = 'stable';
  sponsorEconomyIndex = 100;
  sponsorEconomyProcessedYear = 0;
  sponsorCompanyHealth: Record<string,{stability:number;budgetIndex:number;lastEventYear:number}> = {};
  sponsorEconomicEvents: {id:string;year:number;brand:string;kind:'growth'|'restructuring'|'merger'|'withdrawal'|'bankruptcy'|'entrant';detail:string;impact:number}[] = [];
  sponsorEconomicEntrants: string[] = [];
  sponsorAcquisitionOpportunities: {id:string;brand:string;region:string;category:'technology'|'finance'|'energy'|'mobility'|'consumer'|'logistics';tier:'title'|'secondary';guaranteePerRace:number;bonusPerRace:number;competitorTeams:string[];rivalBidPerRace:number;status:'available'|'desk'|'declined'|'expired';createdYear:number;expiresYear:number;biddingRounds:number}[] = [];
  sponsorAcquisitionProcessedYears: number[] = [];
  sponsorAcquisitionNews: string[] = [];
  sponsorPortfolioStrategy: 'diversified'|'premium'|'performance' = 'diversified';
  sponsorExclusivityPremiumPct = 10;
  sponsorActivationActionsUsed: string[] = [];
  sponsorActivationNews: string[] = [];
  sponsorActivationPlans: {id:string;sponsorId:string;sponsorName:string;kind:'social'|'hospitality'|'appearance';year:number;round:number;status:'planned'|'delivered'|'missed';delegated?:boolean;requestId?:string;sponsorContributionPct?:number}[] = [];
  sponsorRequests: {id:string;sponsorId:string;sponsorName:string;kind:'social'|'hospitality'|'appearance';year:number;round:number;status:'pending'|'renegotiated'|'accepted'|'rejected'|'fulfilled'|'missed';contributionPct:number;requestedYear:number;requestedRound:number;message:string}[] = [];
  sponsorDisputes: {id:string;sponsorId:string;sponsorName:string;reason:string;claim:number;year:number;round:number;status:'open'|'settled'|'contested'|'arbitrated';outcome?:string;counsel?:'junior'|'senior'|'elite';counselCost?:number;evidenceScore?:number;evidenceSummary?:string;hearingScore?:number}[] = [];
  sponsorRequestGeneratedWindows: string[] = [];
  sponsorPerformanceReviews: {id:string;sponsorId:string;sponsorName:string;year:number;score:number;met:boolean;bonusPaid:number;detail:string}[] = [];
  sponsorSportingReviews: {id:string;sponsorId:string;sponsorName:string;year:number;clause:string;position:number;met:boolean;exceeded:boolean;bonusPaid:number;penaltyPaid:number;detail:string}[] = [];
  selectedSponsorSportingClauseId = '';
  sponsorSportingClauseDraft: SponsorDeal['sportingClause'] = 'constructors-top5';
  sponsorSportingBonusDraft = 500000;
  sponsorSportingPenaltyDraft = 0;
  sponsorFulfilmentPriorities: Record<string,'critical'|'standard'|'low'> = {};
  sponsorDelegationsUsed: string[] = [];
  sponsorStaffSkills: Record<string,number> = {};
  sponsorStaffTrainingUsedYears: number[] = [];
  commercialSpecialists: Partial<Record<CommercialSpecialistRole,CommercialSpecialist>> = {};
  commercialSuccessionCandidates: CommercialLeadershipCandidate[] = [];
  commercialTalentScoutingReports: {id:string;name:string;rating:number;potentialLow:number;potentialHigh:number;annualSalary:number;experienceYears:number;specialism:string;scoutingLevel:'initial'|'detailed';discoveredYear:number;fitScore:number}[] = [];
  commercialTalentScoutingBudget = 0;
  commercialTalentScoutingUsedYears: number[] = [];
  commercialRecruitmentInterviews: Record<string,CommercialRecruitmentInterview> = {};
  commercialBoardRecruitmentPreference: 'balanced'|'growth'|'cost-control' = 'balanced';
  commercialRecruitmentSalaryOffer = 500000;
  commercialRecruitmentNegotiations: Record<string,{years:2|3|4;signingBonusPct:5|10|15;status:'prepared'|'countered'|'accepted'|'rejected';counterSalary:number;rivalTeam:string|null;note:string}> = {};
  commercialRecruitmentContractYears: 2|3|4 = 3;
  commercialRecruitmentSigningBonusPct: 5|10|15 = 10;
  commercialExecutiveOfferDeadlines: Record<string,{deadlineRound:number;deadlineYear:number;rivalSalary:number|null;rivalBonus:number;status:'open'|'expired'|'withdrawn'}> = {};
  commercialDirectorObjectives: CommercialDirectorObjectives | null = null;
  commercialDirectorStrategy: {staffId:string;year:number;priority:'growth'|'relationships'|'activation'|'department';lastScore:number;lastOutcome:string;initiatives?:{type:'market-expansion'|'partner-retention'|'staff-development';cost:number;completedYear:number;note:string}[]} | null = null;
  commercialDepartmentExpansionRequest: {staffId:string;year:number;status:'pending'|'approved'|'declined';requestedCapacity:3;reason:string;decisionNote:string} | null = null;
  commercialStaffPortfolios: Partial<Record<CommercialSpecialistRole,'acquisition'|'retention'|'activation'|'market-intelligence'>> = {};
  commercialPortfolioPerformance: Partial<Record<CommercialSpecialistRole,{year:number;score:number;outcome:string;note:string}>> = {};
  commercialStaffDevelopment: Partial<Record<CommercialSpecialistRole,{year:number;focus:'negotiation'|'relationships'|'activation'|'leadership';completed:boolean;senior:boolean;trainingCount:number}>> = {};
  commercialDirectorBoardConfidence = 60;
  commercialDirectorBoardReview: CommercialDirectorBoardReview | null = null;
  commercialDirectorImprovementPlan: CommercialDirectorImprovementPlan | null = null;
  commercialDirectorDismissalRecord: CommercialDirectorDismissalRecord | null = null;
  commercialDirectorTransition: CommercialDirectorTransition | null = null;   commercialDirectorLegacy: CommercialDirectorLegacyRecord[] = []; commercialDirectorRivalApproach: CommercialDirectorRivalApproach | null = null;
  commercialLeadershipReputation = 55;
  commercialSuccessionNews: string[] = [];
  commercialInterimSinceYear = 0;
  commercialDirectorContract: CommercialDirectorContract = {staffId:'',startYear:2026,yearsRemaining:2,bonusPct:10,targetScore:65,targetStyle:'balanced',terminationClause:'standard',lastTargetNegotiationYear:0,lastReviewYear:0,lastBonusYear:0,lastOutcome:'Standard two-year executive contract awaiting review.',boardDemandStatus:'none',boardDemandYear:0,boardDemandType:null,boardProposedTarget:65,boardProposedBonusPct:10,boardDemandReason:''};
  commercialDirectorResignation: CommercialDirectorResignation|null = null;
  commercialDirectorRetentionRaisePct = 10;
  commercialBoardRetentionFunding = 0;
  commercialDirectorPackageYears = 3;
  commercialDirectorPackageRaisePct = 5;
  commercialDirectorPackageSigningBonusPct = 5;
  commercialDirectorCounterOffer: {staffId:string;years:number;raisePct:number;signingBonusPct:number;performanceBonusPct:number;targetScore:number;year:number}|null = null;
  commercialExecutiveSuccessionRole: CommercialSpecialistRole|null = null;
  commercialSpecialistOffers: CommercialSpecialistOffer[] = [];
  commercialSpecialistSequence = 0;
  commercialDepartmentStructure: 'lean'|'balanced'|'expanded' = 'balanced';
  commercialStaffNews: string[] = [];
  commercialStaffReviews: Partial<Record<CommercialSpecialistRole,CommercialStaffReview>> = {};
  commercialStaffMorale: Partial<Record<CommercialSpecialistRole,number>> = {};
  commercialStaffRivalOffers: Partial<Record<CommercialSpecialistRole,CommercialStaffRivalOffer>> = {};
  commercialStaffRivalryNews: string[] = [];
  commercialStaffAmbitions: Partial<Record<CommercialSpecialistRole,CommercialStaffAmbition>> = {};
  commercialStaffDevelopmentUsedYears: number[] = [];
  commercialLeadershipPipeline: Partial<Record<CommercialSpecialistRole,CommercialLeadershipPipelineRecord>> = {};
  commercialStaffSuccessionPlans: Partial<Record<CommercialSpecialistRole,CommercialSuccessionPlan>> = {};
  commercialStaffSuccessionHistory: CommercialSuccessionHistory[] = [];
  commercialDecisionAuthority: CommercialDecisionAuthority = { recruitment:'principal', sponsorNegotiations:'principal', activationBudgets:'principal' };
  commercialDirectorProfiles: Partial<Record<CommercialSpecialistRole,CommercialDirectorProfile>> = {};
  commercialExecutiveState: CommercialExecutiveState = {staffId:'',loyalty:65,conflictLevel:'none',lastReviewYear:0,interventionYear:0,lastDecision:'none',lastOutcome:'No executive review has taken place yet.',rivalOffer:null,boardDemand:'none',boardInterventionYear:0};
  readonly commercialSpecialistRoles: {key:CommercialSpecialistRole;title:string;description:string}[] = [
    {key:'partnershipsManager',title:'Partnerships Manager',description:'Improves sponsor negotiations and protects partner relationships.'},
    {key:'activationCoordinator',title:'Activation Coordinator',description:'Improves delegated delivery reliability and fulfilment planning.'},
    {key:'marketingSpecialist',title:'Marketing Specialist',description:'Builds commercial appeal and makes fan-facing activations more effective.'}
  ];
  commercialBiddingHeat = 0;
  sponsorNews: string[] = [];
  sponsorNegotiationHistory: {id:string;brand:string;year:number;round:number;kind:'new'|'renewal';outcome:'accepted'|'countered'|'rejected'|'compromised'|'declined';guarantee:number;bonus:number;note:string}[] = [];
  sponsorRelationshipEvents: {id:string;brand:string;year:number;round:number;kind:'meeting'|'hospitality'|'reassurance';outcome:string;trustChange:number;note:string}[] = [];
  sponsorRelationshipActionUsed: string[] = [];
  sponsorDynamicEvents: {id:string;brand:string;year:number;round:number;kind:'reassurance'|'exclusive'|'renewal';status:'pending'|'accepted'|'declined'|'delegated';title:string;detail:string;trustImpact:number;priority:'critical'|'high'|'normal'|'low'}[] = [];
  sponsorAutoDelegateRoutine = false;
  commercialDirectorDevelopmentFocus: 'negotiation'|'relationships'|'workload'|'strategy' = 'negotiation';
  commercialDirectorTrainingUsedYears: number[] = [];
  commercialDirectorDevelopmentHistory: string[] = [];
  commercialDirectorCareerHistory: string[] = [];
  sponsorDynamicEventKeys: string[] = [];

  selectedSponsorRelationshipAction: 'meeting'|'hospitality'|'reassurance' = 'meeting';
  sponsorContractHistory: {id:string;brand:string;year:number;round:number;event:'renegotiated'|'renegotiation-rejected'|'mutual-exit'|'early-termination'|'sporting-clause-agreed';guarantee:number;bonus:number;settlement:number;detail:string}[] = [];
  selectedSponsorRenegotiationId = '';
  sponsorRenegotiationGuarantee = 0;
  sponsorRenegotiationBonus = 0;
  teamReputation = 50;
  boardSeasonGoal: 'top10'|'top6'|'top3'|'title' = 'top10';
  boardConfidence = 70;
  boardPoorSeasons = 0;
  careerDismissed = false;
  boardLastReviewYear = 0;
  managerAnnualSalary = 1500000;
  managerContractYears = 3;
  managerContractStartYear = 2026;
  managerContractEndYear = 2028;
  managerMidseasonReviewYear = 0;
  managerJobOffers: ManagerJobOffer[] = [];
  pendingManagerTakeover: PendingManagerTakeover | null = null;
  managerEmployerHistory: ManagerEmployerHistory[] = [];
  managerEmployerStartYear = 2026;
  managerJobMarketCycle = 0;
  selectedManagerJobOfferId = '';
  managerOfferNegotiatedSalary = 0;
  managerOfferNegotiatedYears = 2;
  managerOfferNegotiatedObjective: ManagerObjective = 'top10';
  managerJobMarketNotice = '';
  managerContractNotice = '';
  managerBoardPersonality: ManagerBoardPersonality = 'patient';
  boardGovernanceStatus: 'none'|'pending'|'resolved' = 'none';
  boardGovernanceType: 'improvement-plan'|'formal-hearing'|null = null;
  boardGovernanceYear = 0;
  boardGovernanceReason = '';
  boardGovernanceOutcome = 'No formal board intervention is active.';
  managerImprovementPlanYear = 0;
  investorOwnershipModel: 'founder-led'|'strategic-investor'|'private-equity' = 'founder-led';
  investorName = 'Independent ownership group';
  investorPressure = 35;
  investorBriefingYear = 0;
  investorOfferStatus: 'none'|'pending'|'accepted'|'rejected' = 'none';
  investorOfferYear = 0;
  investorOfferCapital = 5000000;
  investorGovernanceOutcome = 'Ownership remains stable. No investor proposal is pending.';
  investorHistory: string[] = [];
  investorMandate: 'growth'|'profitability'|'rebuild' = 'rebuild';
  investorMandateStatus: 'active'|'met'|'missed' = 'active';
  investorMandateSetYear = 0;
  investorMandateDeadlineYear = 0;
  investorMandateLastEvaluationYear = 0;
  investorMandateSummary = 'No investor mandate has been agreed. Choose the ownership agenda that best fits your team.';
  ownershipTenureYears = 0;
  ownershipStartYear = 2026;
  ownershipSuccessionRisk = 18;
  ownershipSaleStatus: 'none'|'pending'|'rejected'|'completed' = 'none';
  ownershipSaleOffer = 0;
  ownershipSaleYear = 0;
  ownershipBuyerName = '';
  ownershipSuccessionSummary = 'Ownership is stable. You can explore a strategic sale when it benefits the team.';
  ownershipLastSuccessionCheckYear = 0;
  constructorEvolutionHistory: {year:number;team:string;type:'ownership'|'principal'|'technical';from:string;to:string;impact:string}[] = [];
  constructorEvolutionProcessedYears: number[] = [];
  investorSportingFactionSupport = 55;
  investorCommercialFactionSupport = 55;
  driverMorale: Record<string, number> = {};
  driverCareerProfiles: Record<string, DriverCareerProfile> = {};
  driverCareerTimeline: Record<string, DriverCareerMilestone[]> = {};
  driverRelations: Record<string, DriverRelationProfile> = {};
  driverCommitments: DriverCommitment[] = [];
  driverLoyaltyMemories: DriverMemoryEvent[] = [];
  driverMemorySequence = 0;
  driverPersonalityStates: Record<string,DriverPersonalityState> = {};
  teammateRelationships: Record<string,TeammateRelationship> = {};
  paddockDriverRelationships: Record<string,PaddockDriverRelationship> = {};
  driverContractPolitics: {favouredDriver:string;affectedDriver:string;createdYear:number;phase:'conflict'|'transfer-demand'|'resolved';cause:'number-one'|'upgrade-priority';lastOutcome:string} | null = null;
  paddockDramaNews: string[] = [];
  selectedPaddockRelationshipKey = '';
  driverCommitmentSequence = 0;
  selectedDriverRelationName = '';
  negotiationFlow: NegotiationFlow | null = null;
  contractTalk: ContractTalk | null = null;
  /** People who walked away from talks, keyed by talk, with the season and round they did it. */
  contractTalkCooldowns: Record<string,string> = {};
  /** Offers waiting for an agent's answer, rival deals, revealed wishes and teammate promises (GPD-23). */
  agentTalks: AgentTalksState = emptyAgentTalks();
  /** Conversations by mail that run now, and everything remembered from earlier ones. */
  storylines: StorylineState = emptyStorylines();
  /** The answer-by clause and the teammate promise chosen for the offer on the screen. */
  talkAnswerBy: AnswerBy = 'none';
  talkTeammatePromise = false;
  /** Set when an answer arrived today, so the calendar stops for it. */
  agentReplyArrived = false;
  /** The mail with the last answer from an agent. */
  agentReplyMailId = '';
  /** Why the calendar last stopped: what the Continue button opens. */
  calendarStop: { kind: 'dispute' } | { kind: 'mail'; mailId: string } | { kind: 'arrived' } | { kind: 'news'; note: string } | null = null;
  /** Gardening leave, announcements, rumours, choices by mail and the rookie rule (GPD-23). */
  transferRules: TransferRulesState = emptyTransferRules();
  /** This weekend's Friday practice: the plan per car and the engineer's report (GPD-38). */
  fridayPractice: FridayPracticeState = emptyFridayPractice();
  /** The driver the setup finder shows; not saved. */
  setupFinderDriverName = '';
  /** Before Q1 the setup shows small; the player can open the full setup finder. */
  setupFinderExpanded = false;
  /** Qualifying results show the top ten and your cars, or the whole field. */
  qualifyingShowAll = false;
  /** The round whose final qualifying order the player has seen; until then the screen shows it before the grid. */
  qualifyingResultSeenRound = 0;
  /** Clauses and the meeting place chosen for the offer on the screen. */
  talkOption: ContractOption = 'none';
  talkPerformanceClause = false;
  talkBuyout = false;
  talkMeeting: MeetingPlace = 'hotel';
  /** The season's named rival team and the year it was chosen for. */
  seasonRivalTeam = '';
  /** Engine and gearbox wear of every AI car, carried from race to race like the player's. */
  aiPowerUnits: Record<string, AiPowerUnit> = {};
  /** Size of your organisation on the car-rating scale; sets workforce and factory costs. 0 means not yet set. */
  teamOrganisationRating = 0;
  seasonRivalYear = 0;
  /** Outcome of every weekend goal, newest first. */
  weekendGoalLog: WeekendGoalRecord[] = [];
  pendingSponsorTerms: {baseFactor:number;bonusFactor:number;label:string;visibilityRequirement?:'standard'|'showcase'} | null = null;
  sponsorCounterofferActive = false;
  sponsorBidRejected = false;
  /** The driver whose release the player is about to confirm on the contracts page. */
  driverReleaseConfirm = '';
  /** The driver whose profile is open, or '' when it is closed. */
  /** Every driver and team name on the screen opens its profile, also inside mails and news. */
  readonly driverNameLinks: DriverNameLinks = { names: () => [...this.driverNamesInGame(), ...this.teamNamesInGame()], open: name => this.openNameLink(name) };
  driverProfileName = '';
  driverProfileTab: 'overview' | 'contract' | 'relationships' | 'career' | 'compare' = 'overview';
  /** The staff member whose profile is open, by id; empty when none is. */
  staffProfileId = '';
  staffProfileTab: 'overview' | 'contract' | 'history' = 'overview';
  /** The team whose profile is open; empty when none is. */
  teamProfileName = '';
  teamProfileTab: 'overview' | 'people' | 'money' | 'history' = 'overview';
  /** Which role the staff hire list shows. */
  staffHireRoleFilter: StaffRole | 'all' = 'all';
  /** Specialists for the chosen role, best rated first. */
  get filteredStaffOffers(): TeamStaffOffer[] { return this.staffOffers.filter(offer => this.staffHireRoleFilter === 'all' || offer.role === this.staffHireRoleFilter).sort((a, b) => b.rating - a.rating || a.annualSalary - b.annualSalary); }
  staffOfferCount(role: StaffRole): number { return this.staffOffers.filter(offer => offer.role === role).length; }
  /** Whether the player has promised a yearly sponsor showcase in the open sponsor talks. */
  sponsorShowcaseOffered = false;
  sponsorManualGuarantee = 0;
  sponsorManualBonus = 0;
  sponsorCommitmentYears = 1;
  sponsorCommitmentType: 'stability'|'flexible'|'performance' = 'stability';
  sponsorAnnualEscalationPct = 0;
  sponsorTerminationClause: 'flexible'|'standard'|'protected' = 'standard';
  sponsorPerformanceReviewClause: 'none'|'annual'|'underperformance' = 'annual';
  sponsorRenewalOption = true;
  sponsorCategoryExclusivity = false;
  pendingSponsorCounteroffer: {baseFactor:number;bonusFactor:number;label:string} | null = null;
  driverRelationsNews: string[] = [];
  driverDisciplinaryWarnings: Record<string,number> = {};
  driverAgentProfiles: Record<string, DriverAgentProfile> = {};
  driverAgentNews: string[] = [];
  readonly driverConversationTopics: {id:'future'|'support'|'contract'|'leadership'|'pressure';label:string;description:string}[] = [{id:'future',label:'Discuss their future',description:'Understand what is motivating them and what they want next.'},{id:'support',label:'Offer your support',description:'Reassure them that the team values their contribution.'},{id:'contract',label:'Discuss commitment',description:'Talk about a longer-term plan and contract security.'},{id:'leadership',label:'Explore a leadership role',description:'Discuss mentoring, a future ambassador role or life after racing.'},{id:'pressure',label:'Demand commitment',description:'Make clear that the team needs full commitment.'}];
  driverAttributeProfiles: Record<string, DriverAttributeProfile> = {};
  selectedComparisonDriverA = '';
  selectedComparisonDriverB = '';
  readonly driverAttributeDefinitions: {key:DriverAttributeKey;label:string}[] = [{key:'qualifying',label:'Qualifying'},{key:'racePace',label:'Race pace'},{key:'consistency',label:'Consistency'},{key:'racecraft',label:'Racecraft'},{key:'tyreManagement',label:'Tyre management'},{key:'wetWeather',label:'Wet-weather skill'},{key:'starts',label:'Starts'},{key:'defending',label:'Defending'},{key:'feedback',label:'Feedback'},{key:'composure',label:'Composure'}];
  readonly driverAttributeWeights: Record<DriverAttributeKey,number> = {qualifying:0.15,racePace:0.20,consistency:0.12,racecraft:0.12,tyreManagement:0.10,wetWeather:0.07,starts:0.06,defending:0.07,feedback:0.05,composure:0.06};
  driverDevelopmentNews: string[] = [];
  driverCareerLastProcessedYear = 0;
  driverMoraleNews: string[] = [];
  driverRivalry = 25;
  teamOrderPolicy: 'equal'|'driver1-priority'|'driver2-priority' = 'equal';
  paddockPoliticsUsed: string[] = [];
  paddockPoliticsNews: string[] = [];
  readonly paddockPoliticsActions = [
    {id:'fia-forum',title:'FIA technical forum',cost:450_000,summary:'Build credibility with the rule-makers and negotiate a practical adaptation path.',effect:'Team reputation +4; upcoming regulation adaptation costs €250K less.'},
    {id:'sponsor-showcase',title:'Commercial showcase',cost:250_000,summary:'Host a media event for partners and broadcast stakeholders.',effect:'Team reputation +2; sponsor satisfaction still depends on race targets.'},
    {id:'talent-summit',title:'Driver & staff networking',cost:350_000,summary:'Build relationships with agents, engineers and senior paddock figures.',effect:'Team reputation +3; driver-market signing bonuses reduced by 10% for this season.'}
  ];
  careerDriverMarket: CareerMarketDriver[] = [];
  careerScouts: CareerScout[] = [];
  selectedScoutingDriverId = '';
  readonly scoutFocusOptions: {value:CareerScout['focus'];label:string;description:string}[] = [
    {value:'all-rounder',label:'All-rounder',description:'Balanced market coverage'},
    {value:'young-talent',label:'Young talent',description:'Junior drivers and long-term upside'},
    {value:'free-agents',label:'Free agents',description:'Unattached drivers and contract value'},
    {value:'europe',label:'Europe',description:'European talent pool'},
    {value:'americas',label:'Americas',description:'Talent across North and South America'},
    {value:'asia',label:'Asia-Pacific',description:'Talent across Asia-Pacific'}
  ];
  readonly scoutCandidates: ScoutCandidate[] = [
    {id:'scout-candidate-ada',name:'Ada Moretti',rating:91,focus:'young-talent',annualSalary:520000,signingCost:180000,description:'Exceptional eye for junior potential, especially drivers under 24.'},
    {id:'scout-candidate-marc',name:'Marc Delacroix',rating:86,focus:'europe',annualSalary:410000,signingCost:130000,description:'Deep European junior-series network and reliable technical assessments.'},
    {id:'scout-candidate-jules',name:'Jules Carter',rating:82,focus:'free-agents',annualSalary:340000,signingCost:100000,description:'Strong at evaluating experienced drivers and market opportunities.'},
    {id:'scout-candidate-priya',name:'Priya Nair',rating:88,focus:'asia',annualSalary:450000,signingCost:150000,description:'International network and strong long-term trajectory analysis.'},
    {id:'scout-candidate-diego',name:'Diego Alvarez',rating:84,focus:'americas',annualSalary:380000,signingCost:115000,description:'Well connected across the Americas, with an eye for late bloomers.'},
    {id:'scout-candidate-sam',name:'Sam Okafor',rating:79,focus:'all-rounder',annualSalary:290000,signingCost:85000,description:'Affordable generalist who can cover any driver on the market.'}
  ];
  driverMarketNews: string[] = [];
  driverTransferHistory: {year:number;driver:string;from:string;to:string;rating:number;reason:string}[] = [];
  rivalScoutingNews: string[] = [];
  rivalScoutingProcessedYears: number[] = [];
  driverMarketSequence = 0;
  driverScoutReports: Record<string, DriverScoutReport> = {};
  driverScoutingNews: string[] = [];
  driverMarketFilter: 'all'|'free'|'expiring' = 'all';
  marketWorkspaceType: 'drivers'|'staff' = 'drivers';
  marketNegotiationDriverId = '';
  marketNegotiationStep: 'offer'|'counter'|'ready'|'rejected'|null = null;
  marketNegotiationOfferAnnual = 0;
  marketNegotiationYears = 2;
  marketNegotiationCounterAnnual = 0;
  marketNegotiationSeat: 0|1 = 0;
  marketNegotiationApproach: 'project'|'competitive'|'premium' = 'competitive';
  marketNegotiationRole: 'number-one'|'equal'|'number-two' = 'equal';
  marketNegotiationBonusPct = 10;
  marketNegotiationTarget: 'points'|'podium'|'championship' = 'podium';
  marketNegotiationDevelopmentPromise: 'none'|'aero'|'chassis'|'reliability' = 'none';
  marketNegotiationExitClause: 'none'|'missed-target'|'no-title' = 'none';
  marketNegotiationRaceStartGuarantee: 'none'|'full-season'|'minimum-75' = 'none';
  marketNegotiationUpgradePriority: 'shared'|'first-call' = 'shared';
  marketNegotiationNumberOnePath: 'none'|'performance-review' = 'none';
  marketNegotiationMessage = '';
  marketNegotiationCompetingOffers: MarketCompetingOffer[] = [];
  marketNegotiationExclusiveUntilRound = 0;
  marketNegotiationTalk: MarketNegotiationTalk | null = null;
  selectedDriverSeat: 0|1 = 0;
  academyProspects: AcademyProspect[] = [];
  academyRoster: AcademyDriver[] = [];
  rivalAcademyProspects: RivalAcademyProspect[] = [];
  rivalAcademyOffers: RivalAcademyOffer[] = [];
  rivalAcademyProcessedYears: number[] = [];
  academyNews: AcademyNews[] = [];
  academySequence = 0;
  selectedAcademySeat: 0|1 = 0;
  selectedReserveDriverId = '';
  selectedReservePracticeSeat: 0|1 = 0;
  reservePracticeRecords: Record<string, ReservePracticeRecord> = {};
  rivalReservePracticeLog: {year:number;round:number;team:string;reserveName:string;rating:number;paceDeltaSec:number;feedbackQuality:number}[] = [];
  raceDaySubstitution: RaceDaySubstitution | null = null;
  rivalEmergencyCoverLog: RivalEmergencyCoverRecord[] = [];
  driverHealthStatuses: Record<string, DriverHealthStatus> = {};
  driverHealthNews: string[] = [];
  driverInjuries: DriverInjuryRecord[] = [];
  fitnessProgramLevel = 0;
  driverConditioning: Record<string,number> = {};
  driverTrainingUsed: Record<string,string> = {};
  driverAttributeTrainingUsed: Record<string,string> = {};
  driverAttributeTrainingFocus: Record<string,DriverAttributeKey> = {};
  careerMail: CareerMail[] = [];
  mailSequence = 0;
  inboxView: 'inbox'|'news' = 'inbox';
  /** The newest story when the player last opened the News page. */
  newsSeenKey = '';
  mailFilter: 'all'|'unread'|'medical'|'opportunities'|'race'|'completed'|'awaiting' = 'all';
  selectedAgreementDetail: {kind:'driver'|'staff'|'sponsor';id:string}|null = null;
  contractSignatures: Record<string,string> = {};
  contractSignaturePath = '';
  contractSignatureDrawing = false;
  mailSearchQuery = '';
  mailSenderFilter = 'all';
  /** Dock section whose pages are shown in the pop-up menu above the dock. */
  dockFlyoutSection: '' | 'team' | 'car' | 'business' | 'season' = '';
  dockFlyoutX = 0;
  dockFlyoutTimer: ReturnType<typeof setTimeout> | null = null;
  /** Inbox season folder: 0 is the current season. */
  mailSeasonFilter = 0;
  mailCategoryFilter: 'all'|'race'|'medical'|'training'|'management' = 'all';
  expandedCareerMailId = ''; 
  calendarDatesByYear: Record<string,string[]> = {};
  calendarPlanNotice = '';
  careerCalendarDateIso = '2026-03-02';
  careerCalendarNews: {date:string;title:string;detail:string;kind:'news'|'development'|'market'|'event'}[] = [];
  offseasonActive = false;
  offseasonDaysRemaining = 0;
  calendarAdvanceNotice = '';
  calendarMonthOffset = 0;

  get calendarMonthLabel(): string {
    const base = new Date(`${this.careerCalendarDateIso}T12:00:00Z`);
    base.setUTCDate(1); base.setUTCMonth(base.getUTCMonth() + this.calendarMonthOffset);
    return base.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  }
  get calendarMonthCells(): { dateIso: string; day: number; inMonth: boolean; today: boolean; events: { label: string; kind: string }[] }[] {
    const base = new Date(`${this.careerCalendarDateIso}T12:00:00Z`);
    base.setUTCDate(1); base.setUTCMonth(base.getUTCMonth() + this.calendarMonthOffset);
    const year = base.getUTCFullYear(), month = base.getUTCMonth();
    const first = new Date(Date.UTC(year, month, 1));
    const mondayOffset = (first.getUTCDay() + 6) % 7;
    const start = new Date(Date.UTC(year, month, 1 - mondayOffset));
    const raceEvents = this.calendar.map((race, index) => ({ date: this.calendarDateIsoForRound(index + 1, year), label: `${race.name} GP`, kind: 'race' })).filter((e): e is {date:string;label:string;kind:string} => !!e.date);
    const milestones = this.importantCalendarEvents.map(e => ({ date: e.dateIso, label: e.title, kind: e.kind }));
    const news = [...this.careerCalendarNews.map(e => ({ date: e.date, label: e.title, kind: e.kind as string })), ...this.agentTalkCalendarEvents().map(e => ({ date: e.date, label: e.title, kind: 'contract' }))];
    return Array.from({ length: 42 }, (_, i) => {
      const date = new Date(start); date.setUTCDate(start.getUTCDate() + i);
      const iso = date.toISOString().slice(0, 10);
      return { dateIso: iso, day: date.getUTCDate(), inMonth: date.getUTCMonth() === month, today: iso === this.careerCalendarDateIso,
        events: [...raceEvents, ...milestones, ...news].filter(e => e.date === iso).slice(0, 3).map(e => ({ label: e.label, kind: e.kind })) };
    });
  }
  get nextSevenDayAgenda(): { dateIso: string; dayLabel: string; dateLabel: string; title: string; detail: string; kind: string }[] {
    const start = new Date(`${this.careerCalendarDateIso}T12:00:00Z`);
    const agenda = this.fiveDayAgenda;
    const events: {dateIso:string;dayLabel:string;dateLabel:string;title:string;detail:string;kind:string}[] = [];
    for (let i = 0; i < 7; i++) {
      const date = new Date(start); date.setUTCDate(start.getUTCDate() + i);
      const iso = date.toISOString().slice(0, 10);
      const race = this.calendar.map((item, index) => ({ item, date: this.calendarDateIsoForRound(index + 1) })).find(e => e.date === iso);
      const planned = agenda.find(e => e.dateIso === iso);
      const milestone = this.importantCalendarEvents.find(e => e.dateIso === iso);
      const news = this.careerCalendarNews.find(e => e.date === iso);
      const chosen = race ? { title: `${race.item.name} Grand Prix`, detail: 'Grand Prix race day and championship operations.', kind: 'race' } : planned ? { title: planned.title, detail: planned.detail, kind: planned.kind } : milestone ? { title: milestone.title, detail: milestone.detail, kind: milestone.kind } : news ? { title: news.title, detail: news.detail, kind: news.kind } : { title: 'Factory & team operations', detail: 'Available for training, engineering work, meetings and preparation.', kind: 'operations' };
      events.push({ dateIso: iso, dayLabel: date.toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' }), dateLabel: date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }), ...chosen });
    }
    return events;
  }

  calendarWindowActivities: Record<string,CalendarWindowActivity> = {};
  calendarAgendaActions: Record<string,string> = {};
  calendarEventDecisions: Record<string,CalendarDecisionRecord> = {};
  selectedAgendaAction: FiveDayAgendaItem | null = null;
  agendaActionNotice = '';
  /** The real-world calendar of the start season, with races dropped from it. Filled by `applyStartSeason`. */
  readonly realWorldCalendar: RealWorldCalendarEvent[] = startSeasons.realWorldCalendar(startSeasons.startSeason(startSeasons.LEGACY_START_SEASON));
  selectedReserveSubstitutionSeat = 0;
  selectedReserveSubstitutionId = '';
  driverUnavailableConfirmed = false;
  readonly academyFocusOptions: {value:AcademyFocus;label:string;description:string}[] = [
    {value:'pace',label:'One-lap pace',description:'Qualifying and outright speed'},
    {value:'consistency',label:'Consistency',description:'Reduce performance variation'},
    {value:'racecraft',label:'Racecraft',description:'Overtaking and wheel-to-wheel decisions'},
    {value:'wetWeather',label:'Wet-weather driving',description:'More confidence in changing conditions'}
  ];
  staffRoster: Partial<Record<StaffRole, TeamStaff>> = {};
  staffOffers: TeamStaffOffer[] = [];
  staffSequence = 0;
  staffNews: string[] = [];
  rivalStaffTargets: RivalStaffTarget[] = [];
  rivalStaffOfferSalaries: Record<string,number> = {};
  rivalStaffSigningBonuses: Record<string,number> = {};
  rivalStaffContractYears: Record<string,number> = {};
  rivalStaffNegotiations: Record<string,RivalStaffNegotiation> = {};
  staffCareerRecords: {id:string;name:string;role:StaffRole;team:string;startYear:number;endYear:number|null;peakRating:number;reputation:number;achievements:string[];playerEmployee:boolean}[] = [];
  paddockStaffMovements: {id:string;year:number;role:StaffRole;name:string;fromTeam:string;toTeam:string;rating:number}[] = [];
  staffPaddockProcessedYears: number[] = [];
  staffRelationships: Partial<Record<StaffRole, StaffRelationship>> = {};
  driverStaffChemistry: Record<string,DriverStaffChemistry> = {};
  staffTeamChemistry: Record<string,StaffTeamChemistry> = {};
  departmentDisputes: DepartmentDispute[] = [];
  departmentDisputeDates: string[] = [];
  staffCareerMoves: StaffCareerMove[] = [];
  staffCareerMoveHistory: string[] = [];
  staffLongTermContracts: Partial<Record<StaffRole,{staffId:string;yearsRemaining:number;loyalty:number;yearsAtTeam:number;lastReviewYear:number;renewalRequested:boolean;history:string[]}>> = {}; 
  staffAmbitions: Partial<Record<StaffRole, StaffAmbition>> = {};
  staffProteges: StaffProtege[] = [];
  staffScoutingReports: Record<string, StaffScoutingReport> = {};
  currentRegulation: TechnicalRegulation = {id:'baseline-2026',year:2026,title:'Stable technical baseline',description:'The opening season starts under the baseline technical framework. A future technical change has been announced for next year.',category:'aero',efficiency:1,adaptationCost:0,adapted:true};
  upcomingRegulation: TechnicalRegulation = {id:'reg-2027-aero',year:2027,title:'Floor and aero efficiency review',description:'Aerodynamic development is expected to face tighter efficiency limits.',category:'aero',efficiency:0.82,adaptationCost:2_400_000,adapted:false};
  readonly staffRoleCards: {key:StaffRole;icon:string;department:string;title:string;description:string}[] = [
    {key:'technicalDirector',icon:'⌁',department:'CAR DEVELOPMENT',title:'Technical Director',description:'Leads engineering priorities and improves the consistency of R&D outcomes.'},
    {key:'raceEngineer',icon:'◉',department:'RACE OPERATIONS',title:'Race Engineer',description:'Turns setup data and driver feedback into better qualifying and race pace.'},
    {key:'sportingDirector',icon:'⚖',department:'SPORTING OPERATIONS',title:'Sporting Director',description:'Controls operating discipline and reduces the cost of running the team.'}
  ];
  careerSettledRaceKeys: string[] = [];
  readonly upgradeSteps = [1,2,3,4,5];
  readonly upgradeCards: {key:UpgradeKey; icon:string; title:string; description:string; nextEffect:string}[] = [
    {key:'engine',icon:'ϟ',title:'Power unit',description:'More power and a higher top speed.',nextEffect:'+0.9 car rating when the part is fitted'},
    {key:'aero',icon:'↗',title:'Aerodynamics',description:'More downforce and better cornering performance.',nextEffect:'+1.1 car rating when the part is fitted'},
    {key:'chassis',icon:'◈',title:'Chassis & suspension',description:'Improve platform stability and tyre performance.',nextEffect:'+0.8 car rating when the part is fitted'},
    {key:'reliability',icon:'⚙',title:'Power-unit reliability',description:'Reduce mechanical risk across both cars.',nextEffect:'+2 reliability points when the part is fitted'}
  ];
  readonly sponsorNamePool = ['Apex Dynamics','Helix Technologies','Northstar Energy','VoltEdge','Stratos Cloud','Veloce Mobility','Pinnacle Finance','BluePeak Systems','Vertex Logistics','Nova Performance','Titan Materials','Orbit Communications'];
  get driverMarketCandidates(): CareerMarketDriver[] {
    const userNames = new Set(this.fantasyDriverAssets.map(driver => driver.displayName || driver.name));
    return this.careerDriverMarket.filter(driver => !userNames.has(driver.name) && driver.currentTeam !== this.selectedCareerConstructorName && (this.driverMarketFilter === 'all' || (this.driverMarketFilter === 'free' ? driver.currentTeam === 'Free Agent' : driver.currentTeam !== 'Free Agent' && driver.racesRemaining <= this.seasonRaceCount))).sort((a,b) => Number(b.currentTeam === 'Free Agent') - Number(a.currentTeam === 'Free Agent') || Number(a.racesRemaining <= this.seasonRaceCount) - Number(b.racesRemaining <= 6) || b.rating - a.rating || a.name.localeCompare(b.name));
  }
  get marketExpiringCount():number { return this.fantasyDriverAssets.filter(driver=>this.contractState(driver).racesRemaining<=this.seasonRaceCount).length; }
  get marketRivalInterestCount():number { return this.fantasyDriverAssets.filter(driver=>this.driverAgentProfile(driver.displayName||driver.name).rivalInterest>=25).length; }
  get marketNegotiationDriver():CareerMarketDriver|null { return this.careerDriverMarket.find(driver=>driver.id===this.marketNegotiationDriverId)||null; }
  get offseasonTransferFreeAgents():CareerMarketDriver[] { return this.careerDriverMarket.filter(driver=>driver.currentTeam==='Free Agent'&&!this.driverCareerProfile(driver.name).retired&&!this.driverAlreadyOnMyTeam(driver)).sort((a,b)=>b.rating-a.rating).slice(0,5); }
  get offseasonTransferExpiringDrivers():CareerMarketDriver[] { return this.careerDriverMarket.filter(driver=>driver.currentTeam!=='Free Agent'&&driver.racesRemaining>0&&driver.racesRemaining<=this.seasonRaceCount&&!this.driverAlreadyOnMyTeam(driver)).sort((a,b)=>b.rating-a.rating).slice(0,5); }
  get offseasonTransferWindowSummary():string { const free=this.careerDriverMarket.filter(driver=>driver.currentTeam==='Free Agent'&&!this.driverCareerProfile(driver.name).retired&&!this.driverAlreadyOnMyTeam(driver)).length;const expiring=this.careerDriverMarket.filter(driver=>driver.currentTeam!=='Free Agent'&&driver.racesRemaining>0&&driver.racesRemaining<=this.seasonRaceCount&&!this.driverAlreadyOnMyTeam(driver)).length;return `${free} free agent(s) available · ${expiring} contracts entering their final season`; }
  get rivalTransferWindowNews():string[] { return this.driverMarketNews.filter(item=>item.includes('Rival transfer window:')).slice(0,5); }
  get selectedScoutingDriver():CareerMarketDriver|null { return this.careerDriverMarket.find(driver=>driver.id===this.selectedScoutingDriverId)||null; }
  get driverScoutReportCount(): number { return Object.keys(this.driverScoutReports).length; }
  get commercialAppeal(): number { const partnership=this.commercialSpecialists?.partnershipsManager;const marketing=this.commercialSpecialists?.marketingSpecialist;return Math.max(0,Math.min(100,Math.round(this.commercialFanPopularity*0.35+this.careerSponsorBrandImage*0.25+this.teamReputation*0.2+this.sponsorReputation*0.2+(this.sponsorLegalReputation-50)*0.08+(partnership?Math.max(0,partnership.rating-60)*0.08:0)+(marketing?Math.max(0,marketing.rating-60)*0.05:0)))); }
  get sponsorMarketOutlook(): string { return this.sponsorLegalReputation < 35 ? 'Brands are cautious about contractual risk after recent legal setbacks; stronger safeguards and reliable delivery will matter.' : this.sponsorLegalReputation >= 70 && this.commercialAppeal >= 70 ? 'Premium brands value your reliable commercial record and disciplined contract management.' : this.commercialAppeal >= 50 ? 'Brands are interested, but performance clauses and contractual reliability will matter.' : 'Commercial partners are cautious; protect cash flow and rebuild trust.'; }
  get exclusiveSponsorCount():number { return this.sponsorContracts.filter(deal=>deal.categoryExclusivity).length; }
  get sponsorPerformanceTargetsMetCount():number { return this.sponsorPerformanceTargetRows.filter(row=>row.completed).length; }
  get sponsorPerformanceTargetRows():any[] {
    return this.sponsorContracts.map(deal=>{
      const title=deal.tier==='title';
      const adjustment=deal.activationTargetAdjustment??'standard';const targets={social:adjustment==='reduced'?1:adjustment==='stretch'?(title?3:2):(title?2:1),hospitality:adjustment==='reduced'?0:adjustment==='stretch'?(title?2:1):(title?1:0),appearance:adjustment==='reduced'?0:1};
      const delivered=this.sponsorActivationPlans.filter(plan=>plan.sponsorId===deal.id&&plan.year===this.seasonYear&&plan.status==='delivered');
      const counts={social:delivered.filter(plan=>plan.kind==='social').length,hospitality:delivered.filter(plan=>plan.kind==='hospitality').length,appearance:delivered.filter(plan=>plan.kind==='appearance').length};
      const completed=counts.social>=targets.social&&counts.hospitality>=targets.hospitality&&counts.appearance>=targets.appearance;
      const totalTarget=targets.social+targets.hospitality+targets.appearance;
      const totalDone=Math.min(counts.social,targets.social)+Math.min(counts.hospitality,targets.hospitality)+Math.min(counts.appearance,targets.appearance);
      const bonusFactor=adjustment==='reduced'?0.65:adjustment==='stretch'?1.35:1;const bonus=Math.max(100_000,Math.round(deal.basePayment*this.seasonRaceCount*(title ? 0.12 : 0.08)*bonusFactor/25_000)*25_000);
      const review=this.sponsorPerformanceReviews.find(item=>item.sponsorId===deal.id&&item.year===this.seasonYear);
      return {id:deal.id,name:deal.name,tier:deal.tier,targets,counts,completed,totalTarget,totalDone,progress:Math.round(totalDone/totalTarget*100),bonus,review};
    });
  }
  get activeSponsorSportingClauseCount():number { return this.sponsorContracts.filter(deal=>!!deal.sportingClause&&deal.sportingClause!=='none').length; }
  get pendingSponsorRequests():any[] { return this.sponsorRequests.filter(request=>request.status==='pending'||request.status==='renegotiated'); }

  get sponsorWorkloadForWindow():number { const plans=this.sponsorActivationPlans.filter(p=>p.year===this.seasonYear&&p.round===this.nextRound&&p.status==='planned');const raw=plans.reduce((sum,p)=>sum+(p.kind==='social'?1:2),0);return Math.max(0,raw-plans.filter(p=>p.delegated).length); }
  get sponsorDriverLoadForWindow():number { return this.sponsorActivationPlans.filter(p=>p.year===this.seasonYear&&p.round===this.nextRound&&p.status==='planned'&&p.kind==='appearance').length; }
  get sponsorPortfolioAssessment():{score:number;concentration:number;uniqueCategories:number;annualGuaranteed:number;annualBonus:number;fitLabel:string;riskLabel:string;sectorRows:{category:string;count:number;share:number}[]} {
    const deals=this.sponsorContracts;const totals=new Map<string,number>();for(const deal of deals){const key=this.sponsorCategory(deal);totals.set(key,(totals.get(key)||0)+Math.max(0,deal.basePayment));}
    const total=Array.from(totals.values()).reduce((sum,value)=>sum+value,0);const largest=total?Math.max(...Array.from(totals.values()))/total:0;const unique=totals.size;const averageSatisfaction=deals.length?deals.reduce((sum,deal)=>sum+this.sponsorSatisfaction(deal),0)/deals.length:50;
    const titleShare=total?deals.filter(deal=>deal.tier==='title').reduce((sum,deal)=>sum+deal.basePayment,0)/total:0;const targetDelivery=deals.length?deals.filter(deal=>deal.lastTargetMet===true).length/deals.length:0.5;
    const strategyFit=this.sponsorPortfolioStrategy==='diversified'?unique*17+(1-largest)*25:this.sponsorPortfolioStrategy==='premium'?titleShare*45+averageSatisfaction*.35+Math.min(20,total/150000):targetDelivery*45+averageSatisfaction*.35+Math.min(20,deals.length*5);
    const score=Math.max(0,Math.min(100,Math.round(strategyFit)));const sectors=Array.from(totals.entries()).map(([category,value])=>({category,count:deals.filter(deal=>this.sponsorCategory(deal)===category).length,share:total?Math.round(value/total*100):0})).sort((a,b)=>b.share-a.share);
    return {score,concentration:Math.round(largest*100),uniqueCategories:unique,annualGuaranteed:deals.reduce((sum,deal)=>sum+deal.basePayment*24,0),annualBonus:deals.reduce((sum,deal)=>sum+deal.performanceBonus*24,0),fitLabel:score>=75?'Strong strategic fit':score>=50?'Balanced portfolio fit':'Portfolio needs attention',riskLabel:largest>=.65?'High concentration':largest>=.4?'Moderate concentration':'Well diversified',sectorRows:sectors};
  }
  get sponsorPortfolioOfferMultiplier():number { return Math.max(.94,Math.min(1.06,1+(this.sponsorPortfolioAssessment.score-50)/850)); }
  get sponsorMarketRivals(): {name:string; strength:number; note:string}[] { const names=['Apex Energy','Velocity Mobile','Northstar Finance','Pulse Technology','Vertex Logistics']; return names.map((name,i)=>{const strength=Math.max(20,Math.min(95,Math.round(42+i*8+(this.commercialBiddingHeat/5)+(this.teamReputation-50)*.18)));return {name,strength,note:strength>=75?'Aggressively pursuing premium partnerships':strength>=55?'Competing for performance-led deals':'Focusing on value and emerging teams'};}).sort((a,b)=>b.strength-a.strength); }
  get activeRivalSponsorApproaches(): {brand:string;rival:string;offer:number;interest:number;status:'watching'|'approached'|'lost'|'retained';year:number;round:number;contractId?:string;rounds?:number}[] { return this.rivalSponsorMarket.filter(item=>item.status==='approached'); }
  get hasTitleSponsor(): boolean { return this.sponsorContracts.some(deal => deal.tier === 'title'); }
  selectedSponsorRenewalId = '';
  sponsorRenewalTerm = 12;
  sponsorRenewalGuaranteePct = 5;
  sponsorRenewalBonusPct = 0;
  sponsorRenewalExclusive = false;
  get sponsorInsuranceIndustryOutlook():{cycle:'soft'|'balanced'|'tight';index:number;label:string;detail:string;capacity:number} {
    const claimsPressure=this.rivalInsuranceEnforcement.filter(e=>e.year>=this.seasonYear-1&&e.severity!=='warning').length;
    const index=Math.max(0,Math.min(100,Math.round(42+((this.seasonYear*17)%29)-14+claimsPressure*7+(this.commercialBiddingHeat-50)*.12)));
    const cycle=index>=65?'tight':index<=35?'soft':'balanced';
    return {cycle,index,label:cycle==='tight'?'Hard insurance market':cycle==='soft'?'Soft insurance market':'Balanced insurance market',capacity:cycle==='tight'?62:cycle==='soft'?94:80,detail:cycle==='tight'?'Paddock-wide claims and limited underwriting capacity are pushing premiums up. Insurers are prioritising established relationships.':cycle==='soft'?'More underwriting capacity is available. New entrants are competing aggressively for reliable teams.':'Insurers are balancing capacity and price. A strong claims record and a long relationship improve terms.'};
  }
  get sponsorAlternativeInsurers():{id:string;name:string;rating:string;riskAppetite:number;factor:number;deductible:number;available:boolean;premium:number;coveragePct:number;maxPerClaim:number;annualLimit:number;note:string;relationshipYears:number;relationshipDiscount:number;marketCapacity:number}[] {
    const risk=this.sponsorInsuranceRiskScore, market=this.sponsorInsuranceIndustryOutlook, previous=this.sponsorLegalInsurance;
    const profiles=[
      {id:'apex-mutual',name:'Apex Mutual',rating:'A-rated',riskAppetite:55,factor:1.02,deductible:50000,note:'Conservative underwriter; rewards predictable claims and long-standing clients.',capacity:market.cycle==='tight'?48:market.cycle==='soft'?82:65},
      {id:'paddock-assurance',name:'Paddock Assurance',rating:'A-rated',riskAppetite:78,factor:1.18,deductible:100000,note:'Flexible underwriter with moderate excess requirements and balanced capacity.',capacity:market.cycle==='tight'?72:market.cycle==='soft'?95:84},
      {id:'frontier-specialty',name:'Frontier Specialty',rating:'Specialist',riskAppetite:100,factor:1.48,deductible:250000,note:'Specialist capacity for difficult risks, priced at a substantial premium.',capacity:100},
      ...(this.seasonYear%3===0?[{id:'continental-risk',name:'Continental Risk Partners',rating:'New entrant',riskAppetite:68,factor:1.12,deductible:125000,note:'New market entrant offering introductory terms while building its paddock portfolio.',capacity:market.cycle==='tight'?58:96}]:[])
    ];
    const adjustment=this.sponsorInsuranceNegotiation==='lower-premium'?0.92:this.sponsorInsuranceNegotiation==='broader-cover'?1.16:1;
    return profiles.map(p=>{const base=this.sponsorInsuranceQuote('comprehensive');const sameInsurer=previous?.insurerName===p.name;const relationshipYears=sameInsurer?Math.max(1,Math.min(8,Number(previous?.relationshipYears)||1)):0;const relationshipDiscount=sameInsurer?Math.min(0.12,relationshipYears*.025+(previous?.claimsPaid===0?.025:0)):0;const capacitySurcharge=market.cycle==='tight'?(p.id==='frontier-specialty'?0.08:0.18):market.cycle==='soft'?-0.08:0;const available=risk<=p.riskAppetite&&p.capacity>=risk*.72;const premium=Math.max(50000,Math.round(base.premium*p.factor*(1+capacitySurcharge)*(1-relationshipDiscount)*adjustment/10000)*10000);const coveragePct=this.sponsorInsuranceNegotiation==='broader-cover'?Math.min(85,base.coveragePct+5):this.sponsorInsuranceNegotiation==='lower-premium'?Math.max(60,base.coveragePct-5):base.coveragePct;const annualLimit=this.sponsorInsuranceNegotiation==='broader-cover'?9_000_000:7_500_000;const maxPerClaim=this.sponsorInsuranceNegotiation==='broader-cover'?5_000_000:4_000_000;const deductible=this.sponsorInsuranceNegotiation==='lower-premium'?p.deductible+50000:this.sponsorInsuranceNegotiation==='broader-cover'?Math.max(25000,p.deductible-25000):p.deductible;return {...p,available,premium,coveragePct,annualLimit,maxPerClaim,deductible,relationshipYears,relationshipDiscount,marketCapacity:p.capacity};});
  }
  get sponsorInsuranceRelationshipSummary():string { const policy=this.sponsorLegalInsurance;if(!policy)return 'No established insurer relationship yet. A reliable first policy can unlock better renewal terms.';const years=Math.max(1,Number(policy.relationshipYears)||1);const score=Math.max(0,Math.min(100,Math.round(Number(policy.relationshipScore)||60)));return `${policy.insurerName||'Your insurer'} · ${years} consecutive policy year(s) · relationship score ${score}/100. ${score>=80?'The insurer considers the team a preferred long-term client.':score>=60?'The relationship is stable; clean renewals can improve terms.':'The relationship needs attention after claims or compliance concerns.'}`; }
  get sponsorInsuranceActive():boolean { return !!this.sponsorLegalInsurance?.active&&this.sponsorLegalInsurance.year===this.seasonYear; }
  get sponsorInsuranceRenewalDue():boolean { return !!this.sponsorLegalInsurance&&this.sponsorLegalInsurance.year<this.seasonYear; }
  get sponsorInsuranceRiskScore():number { const previous=this.sponsorInsuranceRenewalDue?this.sponsorLegalInsurance:null;if(!previous)return Math.max(0,Math.min(100,Math.round((100-this.sponsorLegalReputation)*0.45+this.sponsorDisputes.filter(d=>d.status==='open').length*5)));const used=previous.annualLimit>0?Math.max(0,Math.min(1,1-previous.remainingLimit/previous.annualLimit)):0;return Math.max(0,Math.min(100,Math.round((100-this.sponsorLegalReputation)*0.45+previous.claimsPaid*14+used*25+this.sponsorDisputes.filter(d=>d.status==='open').length*5))); }
  get sponsorInsuranceRiskBand():string { const score=this.sponsorInsuranceRiskScore;return score>=82?'Critical':score>=60?'High':score>=35?'Moderate':'Low'; }
  get sponsorInsuranceRenewalRefused():boolean { return this.sponsorInsuranceRenewalDue&&this.sponsorInsuranceRiskScore>=82; }
  get sponsorInsuranceMarketDecision():string { if(this.sponsorInsuranceBanUntilYear>=this.seasonYear)return `All participating insurers have suspended cover until the end of ${this.sponsorInsuranceBanUntilYear} following a substantiated fraud finding. A successful appeal can overturn the sanction.`;if(this.sponsorInsuranceRenewalRefused)return 'The insurer has declined renewal because the team exceeds its risk appetite. Improve legal standing and reduce unresolved disputes before approaching the market again.';if(this.sponsorInsuranceRenewalDue&&this.sponsorInsuranceRiskScore>=60)return 'Renewal remains available, but insurers classify the team as high risk and apply a substantial premium.';if(this.sponsorInsuranceRenewalDue&&this.sponsorInsuranceRiskScore<35)return 'The team qualifies for favourable renewal consideration based on its claims and legal record.';return 'Insurers will price cover using legal standing, previous claims and annual policy utilisation.'; }
  get sponsorInsuranceRiskReview():string { const previous=this.sponsorLegalInsurance;if(!previous||previous.year>=this.seasonYear)return 'No previous policy is available for a renewal review.';const used=previous.annualLimit>0?Math.round((1-previous.remainingLimit/previous.annualLimit)*100):0;const claims=previous.claimsPaid;return `${previous.year} claims review: ${claims} paid claim(s), ${used}% of annual cover used. ${claims>=3?'Frequent claims have increased insurer pricing.':claims>0?'Your claims record carries a renewal surcharge.':'No claims were paid; a clean-record discount may apply.'} Current legal standing is ${this.sponsorLegalReputation}/100.`; }
  get sponsorInsuranceRenewalDelta():number|null { if(!this.sponsorInsuranceRenewalDue||!this.sponsorLegalInsurance)return null;const quote=this.sponsorInsuranceQuote(this.sponsorLegalInsurance.tier);return Math.round((quote.premium/Math.max(1,this.sponsorLegalInsurance.premium)-1)*100); }
  get openSponsorInsuranceClaims():any[] { return this.sponsorInsuranceClaims.filter(c=>['draft','submitted','appeal-submitted'].includes(c.status)); }
  get sponsorInsuranceFraudAppeals():any[] { return this.sponsorInsuranceClaims.filter(c=>c.fraudFinding==='substantiated'&&!c.fraudAppealResolved); }
  get openSponsorDisputes(): any[] { return this.sponsorDisputes.filter(item=>item.status==='open'); }
  get selectedSponsorRenegotiation():SponsorDeal|undefined { return this.sponsorContracts.find(item=>item.id===this.selectedSponsorRenegotiationId); }
  get selectedSponsorRenewal():SponsorDeal|undefined { return this.sponsorContracts.find(deal=>deal.id===this.selectedSponsorRenewalId); }
  get sponsorGuaranteedIncome(): number { return finance.totalBasePayments(this.sponsorContracts); }
  get sponsorBonusOpportunity(): number { return finance.totalPerformanceBonuses(this.sponsorContracts); }
  get sponsorEconomyLabel():string { return this.sponsorEconomyCycle==='growth'?'Expanding sponsorship budgets':this.sponsorEconomyCycle==='recession'?'Constrained sponsorship budgets':'Stable sponsorship market'; }
  get sponsorEconomyDescription():string { return this.sponsorEconomyCycle==='growth'?'Corporate marketing budgets are expanding. New brands are entering the paddock and established partners are more willing to increase investment.':this.sponsorEconomyCycle==='recession'?'Companies are protecting cash flow. New deals are harder to secure and some partners are reviewing their F1 commitments.':'Marketing budgets are broadly steady. Teams with strong results and reliable delivery remain best placed to attract partners.'; }
  get availableSponsorAcquisitionOpportunities(){return this.sponsorAcquisitionOpportunities.filter(item=>item.status==='available'&&item.expiresYear>=this.seasonYear);}
  get activeSponsorNegotiationTarget():SponsorDeal|null { const flow=this.negotiationFlow;if(!flow||flow.kind!=='sponsor')return null;return flow.isRenewal?this.sponsorContracts.find(item=>item.name===flow.target)||null:this.sponsorOffers.find(item=>item.name===flow.target)||null; }
  get activeTitleSponsor(): SponsorDeal | null { return this.sponsorContracts.find(deal => deal.id === this.titleSponsorId && deal.tier === 'title') || null; }
  get publicTeamName(): string { const sponsor=this.activeTitleSponsor; return sponsor ? `${sponsor.name} ${this.teamName}` : this.teamName; }
  get titleSponsorActivationUsedThisYear(): boolean { return this.titleSponsorActivationYears.includes(this.seasonYear); }
  get paddockActionsAvailable(): boolean { return this.careerStarted && !this.seasonComplete && !this.liveRaceActive && !this.pendingRace && this.qualifyingRound !== this.nextRound && !this.qualifyingStage; }
  get canManageTeamOrders(): boolean { return this.careerStarted && !this.seasonComplete && !this.liveRaceActive && !this.pendingRace && this.qualifyingRound !== this.nextRound && !this.qualifyingStage; }
  get retiredDriverLegends(): DriverCareerProfile[] { return Object.values(this.driverCareerProfiles).filter(profile=>profile.retired).sort((a,b)=>(b.legacyTrust??0)-(a.legacyTrust??0)||b.seasons-a.seasons).slice(0,8); }
  get regularRaceSeatAssets(): FantasyAsset[] { const assets=[...this.fantasyDriverAssets]; const cover=this.raceDaySubstitution; if(cover && cover.seat>=0 && cover.seat<2) assets[cover.seat]=cover.originalAsset; return assets.slice(0,2); }
  get activeDriverHealthStatuses(): DriverHealthStatus[] { return this.regularRaceSeatAssets.map(asset=>this.driverHealthStatus(asset.displayName||asset.name)).filter((status):status is DriverHealthStatus=>!!status); }
  get canUpgradeFitnessProgram(): boolean { const cost=this.fitnessProgramLevel===0?1_250_000:2_000_000; return this.careerStarted && !this.seasonComplete && !this.liveRaceActive && !this.pendingRace && this.qualifyingRound!==this.nextRound && !this.qualifyingStage && this.fitnessProgramLevel<2 && this.careerBudget>=cost; }
  /** What the player sees in the inbox: no mail that is still on its way, and no paddock stories (those are on the News page). */
  get inboxMail(): CareerMail[] { return this.careerMail.filter(mail=>!mail.arrivesIso&&!isNewsMail(mail)); }
  /** True when a story came in since the player last opened the News page. */
  get hasFreshNews(): boolean { const newest=this.paddockNews()[0]; return !!newest&&newest.key!==this.newsSeenKey; }
  get selectedCareerMail(): CareerMail | null { return this.filteredCareerMail.find(mail => mail.id === this.expandedCareerMailId) || this.filteredCareerMail[0] || null; }
  /** Open decisions in the current inbox view, pinned above the other mail. */
  get inboxDecisionMail(): CareerMail[] { return this.filteredCareerMail.filter(mail=>!!mail.action&&!mail.action.resolved); }
  /** Everything else in the current inbox view. */
  get inboxUpdateMail(): CareerMail[] { return this.filteredCareerMail.filter(mail=>!mail.action||!!mail.action.resolved); }
  /** Seasons with filed correspondence, newest first. */
  get inboxSeasons(): number[] { return [...new Set(this.inboxMail.map(mail=>mail.seasonYear))].filter(year=>year!==this.seasonYear).sort((a,b)=>b-a); }
  /** Plain description of any active inbox filter, empty when everything is shown. */
  get inboxFilterSummary(): string {
    const parts:string[]=[];
    const quick:Record<string,string>={unread:'unread messages',medical:'medical messages',race:'race messages',opportunities:'open decisions',completed:'completed decisions',awaiting:'decisions waiting on a race'};
    if(this.mailFilter!=='all')parts.push(quick[this.mailFilter]??this.mailFilter);
    if(this.mailCategoryFilter!=='all')parts.push(this.inboxCategoryLabel(this.mailCategoryFilter).toLowerCase());
    if(this.mailSenderFilter!=='all')parts.push(`from ${this.mailSenderFilter}`);
    if(this.mailSeasonFilter)parts.push(`${this.mailSeasonFilter} archive`);
    if(this.mailSearchQuery.trim())parts.push(`matching "${this.mailSearchQuery.trim()}"`);
    return parts.join(' · ');
  }
  inboxCategoryLabel(key:string): string { return INBOX_CATEGORIES.find(item=>item.key===key)?.label ?? 'Team office'; }
  inboxCategoryIcon(mail:CareerMail): string { if(mail.digestItems&&mail.digestItems.length>1)return '☰'; return INBOX_CATEGORIES.find(item=>item.key===mail.category)?.icon ?? '✉'; }
  readonly inboxCategories = INBOX_CATEGORIES;
  get unreadMailCount(): number { return this.inboxMail.filter(mail=>!mail.read).length; }
  /** Decisions you have not opened yet. */
  get actionableMailCount(): number { return this.inboxMail.filter(mail=>!!mail.action&&!mail.action.resolved&&!mail.read).length; }
  mailWasRead(mailId: string): boolean { return !!this.careerMail.find(mail => mail.id === mailId)?.read; }
  get inboxSenders(): string[] { return [...new Set(this.inboxMail.map(mail=>mail.sender).filter(Boolean))].sort((a,b)=>a.localeCompare(b)); }
  get filteredCareerMail(): CareerMail[] { const query=this.mailSearchQuery.trim().toLocaleLowerCase(); return this.inboxMail.filter(mail=>{ const openDecision=!!mail.action&&!mail.action.resolved; if(this.mailSeasonFilter===0?(mail.seasonYear!==this.seasonYear&&!openDecision):mail.seasonYear!==this.mailSeasonFilter)return false; const quick=this.mailFilter==='all'||(this.mailFilter==='unread'?!mail.read:this.mailFilter==='medical'?mail.category==='medical':this.mailFilter==='race'?mail.category==='race':this.mailFilter==='completed'?(!!mail.action&&!!mail.action.resolved):this.mailFilter==='awaiting'?(!!mail.action&&!mail.action.resolved&&mail.action.driverResponse==='waiting'):!!mail.action&&!mail.action.resolved); if(!quick)return false; if(this.mailSenderFilter!=='all'&&mail.sender!==this.mailSenderFilter)return false; if(this.mailCategoryFilter!=='all'&&mail.category!==this.mailCategoryFilter)return false; if(!query)return true; const haystack=[mail.sender,mail.subject,mail.body,mail.category,mail.action?.label,mail.action?.result,mail.reportText,...(mail.digestItems??[]).map(item=>`${item.sender} ${item.subject} ${item.body}`)].filter(Boolean).join(' ').toLocaleLowerCase(); return haystack.includes(query); }); }
  /** The Sunday of each race weekend in the start season. Later seasons move each date to the nearest Sunday. */
  readonly raceWeekendDates: string[] = startSeasons.startSeason(startSeasons.LEGACY_START_SEASON).races.map(race => race.dateIso);
  /** A typical air temperature for each round of the start season, in °C. */
  readonly raceTemperatures: number[] = startSeasons.startSeason(startSeasons.LEGACY_START_SEASON).races.map(race => race.temperature);
  get calendarPlanGapsValid(): boolean { const dates=this.calendar.map((_,index)=>this.calendarDateIsoForRound(index+1,this.seasonYear+1)).filter((value):value is string=>!!value); return dates.length===this.calendar.length&&dates.every((date,index)=>index===0||new Date(date+'T12:00:00Z').getTime()-new Date(dates[index-1]+'T12:00:00Z').getTime()>=7*86400000); }
  get contractCalendarEntries(): ContractCalendarEntry[] {
    const entries: ContractCalendarEntry[]=[];
    for(const asset of this.fantasyDriverAssets){
      const name=asset.displayName||asset.name;const contract=this.contractState(asset);const endYear=contract.contractEndYear||this.seasonYear;
      const dateIso=this.calendarDateIsoForRound(this.seasonRaceCount,endYear)||`${endYear}-12-31`;
      entries.push({dateIso,dateLabel:this.calendarDateForRound(this.seasonRaceCount,endYear),driverName:name,title:`${name} · contract expiry`,detail:endYear<this.seasonYear?'Contract year has passed':endYear===this.seasonYear?'Renewal or departure decision due this season':`${Math.max(0,endYear-this.seasonYear)} season(s) secured`,status:endYear<=this.seasonYear?'deadline':'secured'});
    }
    for(const driver of this.careerDriverMarket.filter(item=>item.currentTeam!=='Free Agent'&&item.racesRemaining>0&&!this.fantasyDriverAssets.some(asset=>(asset.displayName||asset.name)===item.name)).slice(0,30)){
      const seasonsLeft=Math.max(1,Math.ceil(driver.racesRemaining/Math.max(1,this.seasonRaceCount)));const deadlineYear=this.seasonYear+seasonsLeft-1;const dateIso=this.calendarDateIsoForRound(this.seasonRaceCount,deadlineYear)||`${deadlineYear}-12-31`;const isWindow=driver.racesRemaining<=this.seasonRaceCount;
      entries.push({dateIso,dateLabel:this.calendarDateForRound(this.seasonRaceCount,deadlineYear),driverName:driver.name,title:`${driver.name} · ${isWindow?'pre-contract window':'transfer deadline'}`,detail:isWindow?`Final contracted season at ${driver.currentTeam}. Agree a pre-contract now for arrival next season; window closes at season rollover.`:`${driver.currentTeam} contract has approximately ${seasonsLeft} season(s) remaining. Monitor renewal timing and rival interest.`,status:isWindow?'deadline':'secured'});
    }
    for(const agreement of this.preContractAgreements){
      const dateIso=this.calendarDateIsoForRound(1,agreement.effectiveYear)||`${agreement.effectiveYear}-03-01`;
      entries.push({dateIso,dateLabel:this.calendarDateForRound(1,agreement.effectiveYear),driverName:agreement.driverName,title:`${agreement.driverName} · pre-contract`,detail:agreement.result||`Agreed to join in ${agreement.effectiveYear}; salary €${agreement.annualSalary.toLocaleString('en-GB')}/year`,status:agreement.status==='pending'?'pre-contract':agreement.status});
    }
    return entries.sort((a,b)=>a.dateIso.localeCompare(b.dateIso)).slice(0,32);
  }
  get fiveDayAgenda(): FiveDayAgendaItem[] {
    const raceIso=this.calendarDateIsoForRound(this.nextRound)||`${this.seasonYear}-12-06`;
    const sponsorEventDue=this.sponsorContracts.length>0 && this.nextRound%3===0;
    const engineeringDay: [FiveDayAgendaItem['kind'],string,string]=sponsorEventDue
      ? ['sponsor','Sponsor media & hospitality','A contracted partner expects a team appearance this weekend. Attend the event to protect partner confidence and avoid a satisfaction penalty.']
      : ['engineering','Engineering day & driver debriefs','Review setup feedback, simulator work, fitness and any open technical concerns.'];
    const templates:[FiveDayAgendaItem['kind'],string,string][]=[
      ['travel','Freight arrival & travel checks','Confirm garage access, parts delivery and driver travel before the next Grand Prix.'],
      engineeringDay,
      ['paddock',this.driverRivalry>=60?'Garage tension & teammate conflict watch':'Paddock meetings & driver relations',this.driverRivalry>=60?'The rivalry is elevated. Review team orders and speak to both drivers before it spills into public criticism.':'Review agent messages, driver morale, sponsor commitments and any unresolved paddock decisions.'],
      ['qualifying','Setup lock & qualifying preparation','Finalise the weekend setup, tyre plan and qualifying priorities before the competitive sessions.'],
      ['race',`${this.nextRace.name} Grand Prix · race day`,'Race-day operations, strategy calls, team orders, incidents and post-race debrief.']
    ];
    return templates.map((item,index)=>{const date=new Date(`${raceIso}T12:00:00Z`);date.setUTCDate(date.getUTCDate()-(4-index));const iso=`${date.getUTCFullYear()}-${String(date.getUTCMonth()+1).padStart(2,'0')}-${String(date.getUTCDate()).padStart(2,'0')}`;return {dateIso:iso,dayLabel:date.toLocaleDateString('en-GB',{weekday:'long',timeZone:'UTC'}),dateLabel:date.toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'}),kind:item[0],title:item[1],detail:item[2]};});
  }
  get careerCalendarDateLabel(): string { const date=new Date(`${this.careerCalendarDateIso}T12:00:00Z`); return date.toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}); }
  get nextCalendarRaceStartIso(): string { const race=this.calendarDateIsoForRound(this.nextRound); if(!race)return this.careerCalendarDateIso; const date=new Date(`${race}T12:00:00Z`);date.setUTCDate(date.getUTCDate()-2);return date.toISOString().slice(0,10); }
  get calendarDaysUntilRaceWeekend(): number { return Math.max(0,Math.round((new Date(`${this.nextCalendarRaceStartIso}T12:00:00Z`).getTime()-new Date(`${this.careerCalendarDateIso}T12:00:00Z`).getTime())/86400000)); }
  /** The calendar has reached the next Grand Prix's race day: time waits until that race has been run. */
  get calendarRaceDayReached(): boolean { if(this.seasonComplete)return false; const raceDay=this.calendarDateIsoForRound(this.nextRound); return !!raceDay && this.careerCalendarDateIso>=raceDay; }
  get calendarCanAdvance(): boolean { const decision=this.activeCalendarDecisionEvent; return !this.calendarRaceDayReached && !this.pendingDepartmentDispute && this.careerStarted && !this.liveRaceActive && !this.pendingRace && !this.qualifyingStage && this.qualifyingRound!==this.nextRound && (!decision || decision.resolved) && (this.seasonComplete ? this.offseasonActive : true); }
  get calendarCurrentPhaseLabel(): string { if(this.seasonComplete)return this.offseasonActive?'Off-season':'Season finale'; if(this.qualifyingRound===this.nextRound)return 'Race weekend ready'; if(this.calendarRaceDayReached)return 'Race day'; if(this.calendarDaysUntilRaceWeekend===0)return 'Race weekend'; return `${this.calendarDaysUntilRaceWeekend} days to race weekend`; }
  get importantCalendarEvents(): {dateIso:string;dateLabel:string;title:string;detail:string;kind:'development'|'contract'|'facility'|'milestone';daysAway:number}[] {
    const today=new Date(`${this.careerCalendarDateIso}T12:00:00Z`);const events:{dateIso:string;dateLabel:string;title:string;detail:string;kind:'development'|'contract'|'facility'|'milestone';daysAway:number}[]=[];
    const add=(dateIso:string,title:string,detail:string,kind:'development'|'contract'|'facility'|'milestone')=>{const date=new Date(`${dateIso}T12:00:00Z`);if(Number.isNaN(date.getTime()))return;const daysAway=Math.round((date.getTime()-today.getTime())/86400000);if(daysAway < -1 || daysAway > 730)return;events.push({dateIso,dateLabel:date.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}),title,detail,kind,daysAway});};
    for(const project of this.developmentProjects){const packageName=this.projectPackage(project)?.name||'Car upgrade';const daysUntilDelivery=this.developmentDaysRemaining(project);const due=new Date(today);due.setUTCDate(due.getUTCDate()+daysUntilDelivery);add(due.toISOString().slice(0,10),`${packageName} · R&D delivery`,`Estimated completion in ${daysUntilDelivery} days. The part goes on the car when it passes its test.`,'development');}
    for(const asset of this.fantasyDriverAssets){const name=asset.displayName||asset.name;const contract=this.contractState(asset);const endYear=contract.contractEndYear||this.seasonYear;const dateIso=this.calendarDateIsoForRound(this.seasonRaceCount,endYear)||`${endYear}-12-31`;add(dateIso,`${name} · contract expires`,endYear<=this.seasonYear?'Contract renewal or departure decision is due by the end of this season.':`Contract currently runs through the ${endYear} season.`,'contract');}
    if(this.managerContractEndYear>=this.seasonYear){add(`${this.managerContractEndYear}-12-31`,'Your management contract ends',`Your current team principal agreement runs through ${this.managerContractEndYear}. Review your objectives and future terms before expiry.`,'contract');}
    for(const key of ['simulator','windTunnel','pitCrew'] as const){const project=this.facilityConstruction[key];if(project){const due=new Date(today);due.setUTCDate(due.getUTCDate()+project.daysRemaining);const facility=this.facilityCards.find(item=>item.key===key)!;add(due.toISOString().slice(0,10),`${facility.name} · construction complete`,`Level ${project.targetLevel} facility is expected to be ready in ${project.daysRemaining} days.`,'facility');}}for(const key of ['simulator','windTunnel','pitCrew'] as const){const proposal=this.facilityProposals[key];if(proposal?.status==='pending'){const due=new Date(today);due.setUTCDate(due.getUTCDate()+(proposal.decisionDaysRemaining??3));const facility=this.facilityCards.find(item=>item.key===key)!;add(due.toISOString().slice(0,10),`Owner decision · ${facility.name}`,`The owner is expected to decide on the level ${proposal.targetLevel} investment proposal.`,'facility');}}
    for(const report of this.developmentReports.slice(0,3)){const dateIso=this.calendarDateIsoForRound(report.round,report.year);if(dateIso&&dateIso<=this.careerCalendarDateIso)add(dateIso,`${report.packageName} · upgrade installed`,`Completed technical upgrade. ${report.statLabel} changed from ${(report.beforeStat??0).toFixed(1)} to ${(report.afterStat??0).toFixed(1)}.`,'development');}
    for(const item of this.agentTalkCalendarEvents())add(item.date,item.title,item.detail,'contract');
    return events.sort((a,b)=>a.dateIso.localeCompare(b.dateIso)||a.title.localeCompare(b.title)).slice(0,10);
  }
  get settledDepartmentDisputes(): DepartmentDispute[] { return this.departmentDisputes.filter(item=>item.resolved).slice(0,3); }
  get pendingDepartmentDispute(): DepartmentDispute | null { return this.departmentDisputes.find(item=>!item.resolved) || null; }
  get activeCalendarDecisionEvent():CalendarDecisionEvent|null {
    // These decisions belong to a race weekend. After the last race nobody can answer them, and an open one would stop the winter.
    if(this.seasonComplete)return null;
    const key=this.calendarDecisionKey();
    const saved=this.calendarEventDecisions[key];
    let type:CalendarDecisionType|null=saved?.type??null;
    if(!type){
      // Each dilemma comes up at most once a season: once decided, it stays decided until next year.
      const decidedRecently=(candidate:CalendarDecisionType)=>Object.entries(this.calendarEventDecisions).some(([decisionKey,record])=>{const [year,round]=decisionKey.split(':').map(Number);return record.type===candidate&&year===this.seasonYear&&round<this.nextRound;});
      if(this.nextRound%3===1&&this.driverRivalry>=45&&!decidedRecently('driver-conflict'))type='driver-conflict';
      else if(this.nextRound%3===2&&this.sponsorContracts.length>0&&Math.min(...this.sponsorContracts.map(deal=>deal.satisfaction??75))<70&&!decidedRecently('sponsor-pressure'))type='sponsor-pressure';
      else if(this.nextRound%3===0&&this.developmentProjects.some(project=>!project.tested)&&!decidedRecently('technical-correlation'))type='technical-correlation';
    }
    if(!type)return null;
    if(type==='driver-conflict')return {type,title:'Team orders divide the garage',detail:'Both drivers want clarity on status. Your response will shape morale, rivalry and how the team is perceived.',choiceA:'back-lead',labelA:'Back the points leader',choiceB:'equal-status',labelB:'Reaffirm equal status',resolved:!!saved,result:saved?.result||''};
    if(type==='sponsor-pressure')return {type,title:'Sponsor questions its visibility',detail:'A partner is concerned that recent results and appearances have not delivered enough visibility. You can invest in the relationship or protect the budget.',choiceA:'invest-partner',labelA:'Fund a partner activation · €250k',choiceB:'defer-partner',labelB:'Defer and protect the budget',resolved:!!saved,result:saved?.result||''};
    return {type,title:'Engineering correlation concern',detail:'The design office is uncertain whether the latest development estimate matches track behaviour. A deeper review costs money; deferring risks a weaker upgrade estimate.',choiceA:'deep-review',labelA:'Commission a technical review · €300k',choiceB:'defer-review',labelB:'Defer review and accept uncertainty',resolved:!!saved,result:saved?.result||''};
  }
  get paddockWatchItems(): {title:string;detail:string;kind:string}[] {
    const items:{title:string;detail:string;kind:string}[]=[];
    for(const mail of this.inboxMail.filter(m=>m.action&&!m.action.resolved).slice(0,4))items.push({title:mail.subject,detail:mail.body,kind:mail.action?.kind==='rival-driver-approach'||mail.action?.kind==='rival-driver-offer'?'TRANSFER BATTLE':'DECISION'});
    if(this.driverRivalry>=45)items.push({title:'Teammate rivalry',detail:`Garage rivalry is ${this.driverRivalry}/100. ${this.driverRivalry>=70?'High tension: consider a team-order policy or a driver conversation.':'Keep an eye on qualifying gaps and team-order expectations.'}`,kind:'GARAGE TENSION'});
    for(const entry of this.contractCalendarEntries.filter(e=>e.status==='deadline').slice(0,2))items.push({title:entry.title,detail:entry.detail,kind:'CONTRACT DEADLINE'});
    for(const agreement of this.preContractAgreements.filter(a=>a.status==='pending').slice(0,2))items.push({title:`Pre-contract: ${agreement.driverName}`,detail:`Joining in ${agreement.effectiveYear} · ${agreement.years}-year term · ${agreement.annualSalary.toLocaleString('en-GB')} EUR/year`,kind:'SIGNED FOR NEXT SEASON'});
    return items.slice(0,8);
  }
  get travelDaysRequired(): number { if(this.nextRound<=1)return 4; const previous=this.calendar[this.nextRound-2]; const next=this.calendar[this.nextRound-1]; if(!previous||!next)return 4; return this.raceRegion(previous.country)===this.raceRegion(next.country)?1:4; }
  get calendarTrainingDays(): number { const next=this.calendarDateIsoForRound(this.nextRound); const previous=this.calendarDateIsoForRound(this.nextRound-1); if(!next)return this.nextRound===1?24:0; if(!previous)return Math.max(0,28-this.travelDaysRequired); const days=Math.round((new Date(next+'T12:00:00Z').getTime()-new Date(previous+'T12:00:00Z').getTime())/86400000); return Math.max(0,days-3-this.travelDaysRequired); }
  get calendarTrainingWindowLabel(): string { return this.calendarTrainingDays<7?'Travel and recovery take priority':this.calendarTrainingDays>=21?'Extended break · ideal for conditioning':'Standard between-race window'; }
  get travelRestrictionLabel(): string { return this.nextRound<=1?'Pre-season travel and car preparation':this.travelDaysRequired>=4?'Intercontinental freight & travel buffer · 4 days':'Regional travel & freight buffer · 1 day'; }
  get teamOverviewDriverNames(): string { return this.fantasyDriverAssets.map(driver => driver.displayName || driver.name).join(' · '); }
  get teamOverviewPrincipalName(): string { return this.fantasyRoster.find(asset => asset.type === 'TEAM PRINCIPAL')?.name || 'Team Principal'; }
  get teamOverviewStaffCount(): number { return Object.keys(this.staffRoster).length; }
  get expiringTeamContractCount(): number { return this.fantasyDriverAssets.filter(driver => this.contractState(driver).racesRemaining <= this.seasonRaceCount).length + this.staffRoleCards.filter(role => { const staff=this.staffRoster[role.key]; return !!staff && staff.racesRemaining <= 6; }).length; }
  get currentRivalEmergencyCovers():RivalEmergencyCoverRecord[]{return this.rivalEmergencyCoverLog.filter(item=>item.year===this.seasonYear&&item.roundsRemaining>0);}
  get paddockDriverRivalries():PaddockDriverRelationship[] { return Object.values(this.paddockDriverRelationships).filter(pair=>pair.tension>=SERIOUS_TENSION||(pair.alliance??'neutral')!=='neutral').sort((a,b)=>b.tension-a.tension||b.battles-a.battles||b.events-a.events).slice(0,8); }
  get facilityTalkCard() { return this.facilityCards.find(card => card.key === this.facilityTalk?.key); }
  get totalFacilityLevels(): number { return this.facilities.simulator + this.facilities.windTunnel + this.facilities.pitCrew; }

  get totalUpgradeLevels(): number { return this.careerUpgrades.engine + this.careerUpgrades.aero + this.careerUpgrades.chassis + this.careerUpgrades.reliability; }
  /** Live car profile derived from installed upgrades and R&D packages. */
  get carPerformanceStats(): {key:string;label:string;value:number;detail:string}[] {
    const points = this.installedPackagePoints();
    const clamp = (value:number) => Math.max(35,Math.min(99,Math.round(value)));
    const area = (key:CarArea) => clamp(carDesign.areaStrength(this.carDesignOf(this.selectedCareerConstructorName),this.careerUpgrades,key,this.regulationEfficiency(key))+points[key]/carDesign.AREA_WEIGHT[key]);
    const detail = (key:CarArea, baseline:string) => `Level ${this.careerUpgrades[key]}/5 · ${this.selectedDevelopmentPackage(key)?.name ?? baseline}`;
    return [
      {key:'aero',label:'Aerodynamics',value:area('aero'),detail:detail('aero','Baseline aero package')},
      {key:'chassis',label:'Chassis & grip',value:area('chassis'),detail:detail('chassis','Baseline chassis')},
      {key:'power',label:'Power unit',value:area('engine'),detail:detail('engine','Baseline engine')},
      {key:'tyres',label:'Tyre management',value:clamp(area('chassis')+(1-this.developmentPackageWearMultiplier)*35+this.facilities.simulator),detail:`${Math.round((this.developmentPackageWearMultiplier-1)*100)}% tyre wear package effect`},
      {key:'reliability',label:'Reliability',value:clamp(this.effectiveReliability),detail:`Reliability programme level ${this.careerUpgrades.reliability}/5`}
    ];
  }
  /** The car-rating points of this season's upgrades and packages. */
  get seasonCarGain(): number { return this.effectiveConstructorRating - carDesign.carRating(this.carDesignOf(this.selectedCareerConstructorName), carDesign.noLevels()); }
  get developmentPackagePoints(): number { const points = this.installedPackagePoints(); return points.engine + points.aero + points.chassis; }
  get costCapLeft(): number { return Math.max(0, this.costCap - this.carLimitCut() - this.costCapSpent); }
  get costCapPercent(): number { return Math.min(100, this.costCapSpent / (this.costCap - this.carLimitCut()) * 100); }
  get developmentPackageWearMultiplier(): number { return (Object.keys(this.careerPackages) as UpgradeKey[]).reduce((multiplier,key) => multiplier * (this.selectedDevelopmentPackage(key)?.tyreWearMultiplier ?? 1), 1); }
  get developmentPackageReliabilityBonus(): number { return (Object.keys(this.careerPackages) as UpgradeKey[]).reduce((sum,key) => sum + (this.selectedDevelopmentPackage(key)?.reliabilityBonus ?? 0) * (this.careerPackageQuality[key] ?? 1) * this.regulationEfficiency(key), 0); }
  get queuedDevelopmentCommitment(): number { return this.developmentQueue.reduce((sum, queued) => sum + (this.developmentPackages.find(item => item.id === queued.packageId)?.cost ?? 0), 0); }
  get canChooseCareerRebuildPhilosophy(): boolean { return this.canManageTeamOrders && this.careerRebuildPhilosophyYear !== this.seasonYear; }
  get canSetDevelopmentPriority(): boolean { return this.careerStarted && !this.seasonComplete && this.developmentPriorityYear !== this.seasonYear && this.paddockActionsAvailable && this.careerBudget >= 500_000; }
  get managedCarLapTimeGain(): number { return this.facilities.simulator * 0.008 * ((this.facilityCondition.simulator??100)/100) + Math.max(0,this.staffEffectiveRating('raceEngineer')-60)*0.0006; }
  get totalRivalDevelopment(): number { return this.rivalPaddockCards.reduce((sum, team) => sum + team.development, 0); }
  /** The rival car bars zoom in on the range the grid actually covers, so a one-point gap is visible. */
  get rivalBarRange(): { min: number; max: number } { const ratings = [...this.rivalPaddockCards.map(rival => rival.rating), this.effectiveConstructorRating]; return { min: Math.floor(Math.min(...ratings) - 2), max: Math.ceil(Math.max(...ratings) + 0.5) }; }
  rivalBarPercent(rating: number): number { const range = this.rivalBarRange; return Math.max(0, Math.min(100, (rating - range.min) / Math.max(1, range.max - range.min) * 100)); }
  rivalGapLabel(rating: number): string { const gap = Math.round((rating - this.effectiveConstructorRating) * 10) / 10; return gap === 0 ? 'level with you' : gap > 0 ? `${gap.toFixed(1)} ahead of you` : `${Math.abs(gap).toFixed(1)} behind you`; }
  get rivalPaddockCards(): RivalPaddockCard[] {
    return this.constructors.filter(team => team.name !== this.selectedCareerConstructorName).map(team => {
      const profile = this.rivalTeamProfiles[team.name] ?? this.defaultRivalProfile(team.name, this.seasonYear);
      const focusLevel = profile[profile.focus];
      const regulationStatus = this.currentRegulation.year <= this.startSeason || profile.adaptedYear === this.currentRegulation.year ? 'Adapted' : 'Studying new rules';
      return {name:team.name,color:team.color,rating:this.rivalRating(team.name,team.rating),development:this.rivalRating(team.name,team.rating)-carDesign.carRating(this.carDesignOf(team.name),carDesign.noLevels()),focus:profile.focus,focusLevel,regulationStatus,budget:profile.budget,lastDecision:profile.lastDecision};
    }).sort((a,b)=>b.rating-a.rating || a.name.localeCompare(b.name));
  }
  get rivalTeamIntelligence(): {name:string;color:string;rating:number;development:number;developmentLabel:string;focus:UpgradeKey;focusLevel:number;regulationStatus:string;budget:number;lastDecision:string;drivers:string[];championshipPosition:number|null;points:number;previousPosition:number|null;boardStyle:string;boardExpectation:string;opportunity:string;risk:string}[] {
    const previous=this.careerSeasonHistory.slice().sort((a,b)=>b.year-a.year)[0];
    const standings=this.constructorStandings.slice().sort((a,b)=>b.points-a.points);
    return this.rivalPaddockCards.map(team=>{
      const constructor=this.constructors.find(item=>item.name===team.name);
      const standingIndex=standings.findIndex(item=>item.name===team.name);
      const priorIndex=(previous?.constructorStandings??[]).slice().sort((a,b)=>b.points-a.points).findIndex(item=>item.name===team.name);
      const profile=this.rivalTeamProfiles[team.name]??this.defaultRivalProfile(team.name,this.seasonYear);
      const boardSeed=this.hash(`${this.careerSaveId}|${team.name}|board-personality`)%3;
      const boardStyle=['Patient builder','Demanding board','Commercial first'][boardSeed];
      const boardExpectation:ManagerObjective=team.rating>=90?'title':team.rating>=84?'top3':team.rating>=76?'top6':'top10';
      const development=Number((team.development||0).toFixed(1));
      const developmentLabel=development>=6?'Aggressive upgrades':development>=3?'Steady investment':development>0?'Early development':'Limited visible progress';
      const gap=team.rating-this.effectiveConstructorRating;
      const opportunity=team.budget>=18_000_000&&team.rating<86?'Strong resource base with room to turn investment into results.':gap>=5?'A faster car gives you a credible platform to fight near the front.':development>=4?'An active development trajectory could reward a long-term rebuild.':team.rating>=this.effectiveConstructorRating-3?'A competitive move with limited immediate performance risk.':'A rebuilding opportunity that may need patience and technical investment.';
      const risk=boardStyle==='Demanding board'&&team.rating<88?'High expectations may leave little time for a rebuild.':team.regulationStatus==='Studying new rules'?'Regulation adaptation is still in progress; early-season pace may be uncertain.':team.budget<10_000_000?'A comparatively tight development budget could restrict upgrades.':boardStyle==='Commercial first'?'Commercial stability may matter as much as pure championship results.':'Check whether the sporting objective matches the current car and resources.';
      return {name:team.name,color:team.color,rating:team.rating,development,developmentLabel,focus:team.focus,focusLevel:team.focusLevel,regulationStatus:team.regulationStatus,budget:team.budget,lastDecision:team.lastDecision,drivers:(constructor?.drivers??[]).map(driver=>driver.name),championshipPosition:standingIndex>=0?standingIndex+1:null,points:standingIndex>=0?standings[standingIndex].points:0,previousPosition:priorIndex>=0?priorIndex+1:null,boardStyle,boardExpectation:this.managerObjectiveLabel(boardExpectation),opportunity,risk};
    }).sort((a,b)=>(a.championshipPosition??99)-(b.championshipPosition??99)||b.rating-a.rating||a.name.localeCompare(b.name));
  }
  get rivalCompetitiveOrder(): {rank:number;name:string;color:string;rating:number;focus:string;regulationStatus:string;momentum:string;budget:number;lastDecision:string;positionChange:number|null}[] {
    const prior=this.careerSeasonHistory.slice().sort((a,b)=>b.year-a.year)[0];
    const priorRows=(prior?.constructorStandings??[]).slice().sort((a,b)=>b.points-a.points);
    const currentRows=this.constructorStandings.slice().sort((a,b)=>b.points-a.points);
    const order=this.rivalPaddockCards.slice().sort((a,b)=>{const ai=currentRows.findIndex(row=>row.name===a.name),bi=currentRows.findIndex(row=>row.name===b.name);if(ai>=0&&bi>=0)return ai-bi;if(ai>=0)return -1;if(bi>=0)return 1;return b.rating-a.rating||a.name.localeCompare(b.name);});
    return order.map((team,index)=>{
      const oldIndex=priorRows.findIndex(row=>row.name===team.name);
      const currentIndex=currentRows.findIndex(row=>row.name===team.name);
      const profile=this.rivalTeamProfiles[team.name]??this.defaultRivalProfile(team.name,this.seasonYear);
      const priorRating=this.constructors.find(item=>item.name===team.name)?.rating??team.rating;
      const delta=team.rating-priorRating;
      const momentum=delta>=1.25?'Gaining ground':delta<=-0.5?'Losing ground':'Holding position';
      return {rank:index+1,name:team.name,color:team.color,rating:Math.round(team.rating*10)/10,focus:this.packageCategoryLabel(team.focus),regulationStatus:team.regulationStatus,momentum,budget:team.budget,lastDecision:team.lastDecision,positionChange:oldIndex>=0&&currentIndex>=0?oldIndex-currentIndex:null};
    });
  }

  get driverRetentionBattle(): {name:string;rating:number;salary:number;yearsLeft:number;trust:number;morale:number;rivalInterest:number;risk:number;status:'URGENT'|'ACTIVE'|'SECURE';reason:string}[] {
    return this.fantasyDriverAssets.map(driver=>{
      const name=driver.displayName||driver.name, contract=this.contractState(driver), relation=this.driverRelation(name), agent=this.driverAgentProfile(name);
      const yearsLeft=Math.max(0,Math.ceil(contract.racesRemaining/this.seasonRaceCount));
      const contractRisk=yearsLeft===0?35:yearsLeft===1?26:yearsLeft===2?12:0;
      const trustRisk=relation.loyalty<35?18:relation.loyalty<50?10:0;
      const moraleRisk=this.driverMoraleValue(name)<35?18:this.driverMoraleValue(name)<50?9:0;
      const interestRisk=Math.round(agent.rivalInterest*.28);
      const ambitionRisk=relation.ambition==='championship'&&this.teamReputation<55?10:0;
      const memoryRisk=this.driverMemoryBalance(name);const trustHistory=this.driverTrustHistory(name);const historyRisk=trustHistory.score<35?8:trustHistory.score>=80?-5:0;
      const risk=Math.max(0,Math.min(100,contractRisk+trustRisk+moraleRisk+interestRisk+ambitionRisk+agent.brokenPromises*3+memoryRisk+historyRisk));
      const status: 'URGENT'|'ACTIVE'|'SECURE'=risk>=55?'URGENT':risk>=28?'ACTIVE':'SECURE';
      const reason=memoryRisk>=6?'Past broken promises are still weighing on the relationship.':memoryRisk<=-4?'A history of follow-through is helping keep the driver committed.':yearsLeft===0?'Contract expired: immediate renewal or market action is needed.':yearsLeft===1?'Final contracted season leaves the driver open to competing offers.':agent.rivalInterest>=35?'Rival teams are monitoring the driver and their agent has leverage.':relation.loyalty<40?'Low trust makes a better rival package more tempting.':this.driverMoraleValue(name)<40?'Low morale makes retention harder.':risk>=28?'Several smaller concerns are combining into meaningful retention pressure.':'Contract security and current relationships are relatively stable.';
      return {name,rating:driver.rating,salary:contract.annualSalary,yearsLeft,trust:relation.loyalty,morale:this.driverMoraleValue(name),rivalInterest:agent.rivalInterest,risk,status,reason};
    }).sort((a,b)=>b.risk-a.risk||b.rating-a.rating);
  }
  get rivalDriverRecruitmentWatch(): {team:string;driver:string;rating:number;age:number;morale:number;contractRaces:number;status:'HOT'|'WATCH'|'STABLE';risk:number;reason:string}[] {
    const standings=this.constructorStandings.slice().sort((a,b)=>b.points-a.points);
    const positionByTeam=new Map(standings.map((row,index)=>[row.name,index+1]));
    const rows:{team:string;driver:string;rating:number;age:number;morale:number;contractRaces:number;status:'HOT'|'WATCH'|'STABLE';risk:number;reason:string}[]=[];
    for(const team of this.constructors){
      if(team.name===this.selectedCareerConstructorName)continue;
      const average=team.drivers.reduce((sum,driver)=>sum+driver.rating,0)/Math.max(1,team.drivers.length);
      const teamPosition=positionByTeam.get(team.name)??10;
      for(const driver of team.drivers){
        const profile=this.driverCareerProfile(driver.name);
        if(profile.retired)continue;
        const market=this.careerDriverMarket.find(item=>item.name===driver.name&&item.currentTeam===team.name);
        const contract=this.driverContracts[driver.name];
        const contractRaces=Math.max(0,market?.racesRemaining??contract?.racesRemaining??0);
        const morale=Math.max(0,Math.min(100,this.driverMorale[driver.name]??65));
        const contractPressure=contractRaces===0?30:contractRaces<=this.seasonRaceCount?24:contractRaces<=this.seasonRaceCount*2?12:0;
        const agePressure=profile.age>=38?24:profile.age>=35?17:profile.age>=32?8:0;
        const performancePressure=driver.rating<average-3?12:driver.rating<average?6:0;
        const resultPressure=teamPosition>=8?12:teamPosition>=6?6:0;
        const moralePressure=morale<35?18:morale<50?11:morale<60?5:0;
        const risk=Math.min(100,contractPressure+agePressure+performancePressure+resultPressure+moralePressure);
        const reason=contractRaces===0?'Contract has expired; a renewal or replacement decision is due.':contractRaces<=this.seasonRaceCount?'Contract ends this season, so negotiations may decide the seat.':morale<40?'Low morale could make the driver receptive to a fresh project.':profile.age>=35?'The team may consider succession planning for an experienced driver.':teamPosition>=8&&driver.rating<average?'Poor team results and a weaker seat make this line-up worth monitoring.':'No immediate trigger; this is a longer-term paddock watch.';
        rows.push({team:team.name,driver:driver.name,rating:driver.rating,age:profile.age,morale,contractRaces,status:risk>=45?'HOT':risk>=22?'WATCH':'STABLE',risk,reason});
      }
    }
    return rows.sort((a,b)=>b.risk-a.risk||a.contractRaces-b.contractRaces||a.driver.localeCompare(b.driver)).slice(0,10);
  }
  get rivalDriverMarketFreeAgents(): {name:string;rating:number;age:number;potentialLabel:string;salary:number;signingBonus:number;score:number}[] {
    return this.careerDriverMarket.filter(driver=>driver.currentTeam==='Free Agent'&&!this.driverCareerProfile(driver.name).retired&&!this.driverAlreadyOnMyTeam(driver))
      .map(driver=>{const profile=this.driverCareerProfile(driver.name);const score=this.aiDriverMarketScore(driver);return {name:driver.name,rating:driver.rating,age:profile.age,potentialLabel:profile.age<=24?'Young upside · scout first':profile.age>=35?'Experienced option':'Established market option',salary:driver.annualSalary,signingBonus:driver.signingBonus,score};})
      .sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name)).slice(0,5);
  }
  get recentRivalDriverMarketStories(): string[] {
    return this.driverMarketNews.filter(item=>/signed|silly season|moves to|moves to free agency|contract has expired|agreed to stay|retired|rival|line-up|lineup/i.test(item)).slice(0,5);
  }
  get careerIntegrityAudit(): {label:string;ok:boolean;detail:string}[] {
    const archivedYears=this.careerSeasonHistory.map(season=>season.year);
    const uniqueArchivedYears=new Set(archivedYears);
    const duplicateYears=archivedYears.length-uniqueArchivedYears.size;
    const archiveShapeIssues=this.careerSeasonHistory.filter(season=>Array.isArray(season.raceResults)&&season.racesCompleted>0&&season.raceResults.length!==season.racesCompleted).length;
    const duplicateArchivedRounds=this.careerSeasonHistory.reduce((sum,season)=>{
      const rounds=(season.raceResults??[]).map(race=>race.round);
      return sum+rounds.length-new Set(rounds).size;
    },0);
    const standingsIssues=this.careerSeasonHistory.reduce((sum,season)=>{
      const constructors=season.constructorStandings??[];
      const drivers=season.driverStandings??[];
      const invalid=[...constructors,...drivers].some(row=>!Number.isFinite(row.points)||row.points<0);
      const unsorted=(rows:{points:number}[])=>rows.some((row,index)=>index>0&&rows[index-1].points<row.points);
      return sum+(invalid||unsorted(constructors)||unsorted(drivers)?1:0);
    },0);
    const liveRounds=this.completedRaces.map(race=>race.round);
    const duplicateLiveRounds=liveRounds.length-new Set(liveRounds).size;
    const lineupIssues=this.constructors.filter(team=>team.drivers.length!==2||new Set(team.drivers.map(driver=>driver.name)).size!==team.drivers.length).length;
    const checks=[
      {label:'Season archive uniqueness',ok:duplicateYears===0,detail:duplicateYears===0?`${uniqueArchivedYears.size} archived season(s), no duplicate years`:`${duplicateYears} duplicate season-year entry/entries`},
      {label:'Archived race coverage',ok:archiveShapeIssues===0&&duplicateArchivedRounds===0,detail:archiveShapeIssues+duplicateArchivedRounds===0?'Archived race counts and round IDs are consistent':`${archiveShapeIssues} race-count mismatch(es), ${duplicateArchivedRounds} duplicate round(s)`},
      {label:'Championship tables',ok:standingsIssues===0,detail:standingsIssues===0?'Archived points are valid and standings are ordered':'Invalid points or out-of-order standings found'},
      {label:'Current season rounds',ok:duplicateLiveRounds===0,detail:duplicateLiveRounds===0?`${this.completedRaces.length} completed race(s), no duplicate rounds`:`${duplicateLiveRounds} duplicate current-season round(s)`},
      {label:'Rival seat coverage',ok:lineupIssues===0,detail:lineupIssues===0?`${this.constructors.length} constructors have two distinct drivers`:`${lineupIssues} constructor lineup(s) need review`},
      {label:'Team finances',ok:Number.isFinite(this.careerBudget)&&this.careerBudget>=0&&Number.isFinite(this.careerTotalIncome)&&Number.isFinite(this.careerTotalExpenses),detail:Number.isFinite(this.careerBudget)&&this.careerBudget>=0?'Budget and career totals are finite; budget is non-negative':'Budget or career totals are invalid'}
    ];
    return checks;
  }
  get careerIntegrityPassCount(): number { return this.careerIntegrityAudit.filter(check=>check.ok).length; }

  get hallOfFameSeasons(): CareerSeasonRecord[] {
    const archived=this.careerSeasonHistory.filter(record=>record&&Number.isFinite(record.year));
    if(this.completedRaces.length && this.seasonComplete && !archived.some(record=>record.year===this.seasonYear)) archived.push({year:this.seasonYear,racesCompleted:this.completedRaces.length,teamPoints:this.fantasyTotal,budgetAtFinish:this.careerBudget,finalPosition:this.finalFantasyStanding?.position??null,constructorStandings:this.championshipStandings.map(row=>({name:row.name,points:row.points})),driverStandings:this.driverStandings.map(row=>({name:row.name,team:row.team,points:row.points})),raceResults:this.completedRaces.map(race=>({round:race.round,name:race.name,winner:race.winner,winnerTeam:[...(race.results??[]),...(race.fantasyResults??[])].find(result=>result.name===race.winner)?.team,teamPoints:race.fantasyPoints,fastestLapDriver:[...(race.results??[]),...(race.fantasyResults??[])].find(result=>result.fastestLap)?.name,qualifyingResults:[...(race.qualifying??[]),...(race.fantasyQualifying??[])].map(result=>({name:result.name,position:result.position})),driverResults:[...(race.results??[]),...(race.fantasyResults??[])].map(result=>({name:result.name,position:result.position,points:result.points,status:result.status,fastestLap:!!result.fastestLap}))}))});
    return archived.sort((a,b)=>a.year-b.year);
  }
  get hallOfFameConstructorChampions(): {name:string;titles:number;years:number[]}[] { return this.tallyChampions(season=>season.constructorStandings); }
  get hallOfFameDriverChampions(): {name:string;titles:number;years:number[]}[] { return this.tallyChampions(season=>season.driverStandings); }
  get hallOfFameRaceWinners(): {name:string;wins:number;lastWinYear:number}[] {
    const counts=new Map<string,{name:string;wins:number;lastWinYear:number}>();
    const seasons=this.hallOfFameSeasons;
    for(const season of seasons){for(const race of season.raceResults??[]){const name=(race.winner??'').replace(/\s*\(Your Team\)$/,'').trim();if(!name||name==='—')continue;const entry=counts.get(name)??{name,wins:0,lastWinYear:season.year};entry.wins++;entry.lastWinYear=Math.max(entry.lastWinYear,season.year);counts.set(name,entry);}}
    if(!seasons.some(season=>season.year===this.seasonYear)){for(const race of this.completedRaces){const name=(race.winner??'').replace(/\s*\(Your Team\)$/,'').trim();if(!name||name==='—')continue;const entry=counts.get(name)??{name,wins:0,lastWinYear:this.seasonYear};entry.wins++;entry.lastWinYear=Math.max(entry.lastWinYear,this.seasonYear);counts.set(name,entry);}}
    return [...counts.values()].sort((a,b)=>b.wins-a.wins||b.lastWinYear-a.lastWinYear||a.name.localeCompare(b.name));
  }
  get hallOfFameDriverPodiums(): {name:string;podiums:number}[] {
    const counts=new Map<string,number>();
    for(const season of this.hallOfFameSeasons) for(const race of season.raceResults??[]) for(const result of race.driverResults??[]) if(result.position>=1&&result.position<=3) counts.set(result.name,(counts.get(result.name)??0)+1);
    return [...counts.entries()].map(([name,podiums])=>({name,podiums})).sort((a,b)=>b.podiums-a.podiums||a.name.localeCompare(b.name));
  }
  get hallOfFamePoles(): {name:string;poles:number}[] {
    const counts=new Map<string,number>();
    for(const season of this.hallOfFameSeasons) for(const race of season.raceResults??[]) { const pole=race.qualifyingResults?.find(result=>result.position===1); if(pole?.name) counts.set(pole.name,(counts.get(pole.name)??0)+1); }
    return [...counts.entries()].map(([name,poles])=>({name,poles})).sort((a,b)=>b.poles-a.poles||a.name.localeCompare(b.name));
  }
  get hallOfFameFastestLaps(): {name:string;fastestLaps:number}[] {
    const counts=new Map<string,number>();
    for(const season of this.hallOfFameSeasons) for(const race of season.raceResults??[]) { const name=race.fastestLapDriver??race.driverResults?.find(result=>result.fastestLap)?.name; if(name) counts.set(name,(counts.get(name)??0)+1); }
    return [...counts.entries()].map(([name,fastestLaps])=>({name,fastestLaps})).sort((a,b)=>b.fastestLaps-a.fastestLaps||a.name.localeCompare(b.name));
  }
  get hallOfFameConstructorWins(): {name:string;wins:number}[] {
    const counts=new Map<string,number>();
    for(const season of this.hallOfFameSeasons) for(const race of season.raceResults??[]) { const team=race.winnerTeam; if(team) counts.set(team,(counts.get(team)??0)+1); }
    return [...counts.entries()].map(([name,wins])=>({name,wins})).sort((a,b)=>b.wins-a.wins||a.name.localeCompare(b.name));
  }
  get hallOfFameDriverLegends(): {name:string;legacyScore:number;titles:number;wins:number;podiums:number;poles:number;seasons:number;teams:string[];peakRating:number;latestYear:number;achievements:string[]}[] {
    const names=new Set<string>();
    for(const season of this.hallOfFameSeasons) for(const standing of season.driverStandings??[]) if(standing.name) names.add(standing.name);
    for(const name of Object.keys(this.driverCareerTimeline)) names.add(name);
    for(const name of Object.keys(this.driverCareerProfiles)) names.add(name);
    const titles=new Map(this.hallOfFameDriverChampions.map(item=>[item.name,item.titles]));
    const wins=new Map(this.hallOfFameRaceWinners.map(item=>[item.name,item.wins]));
    const podiums=new Map(this.hallOfFameDriverPodiums.map(item=>[item.name,item.podiums]));
    const poles=new Map(this.hallOfFamePoles.map(item=>[item.name,item.poles]));
    return [...names].map(name=>{
      const timeline=this.driverCareerMilestones(name); const seasons=new Set<number>();
      for(const season of this.hallOfFameSeasons) if(season.driverStandings?.some(row=>row.name===name)) seasons.add(season.year);
      for(const item of timeline) if(item.event==='season-review') seasons.add(item.year);
      const teams=[...new Set(timeline.map(item=>item.team).filter(team=>team&&team!=='Free Agent'&&team!=='Retired'))];
      const titleCount=titles.get(name)??0, winCount=wins.get(name)??0, podiumCount=podiums.get(name)??0, poleCount=poles.get(name)??0;
      const peakRating=Math.max(0,...timeline.map(item=>item.rating));
      const achievements=timeline.filter(item=>item.event==='achievement').map(item=>item.achievement||item.summary).filter(Boolean);
      const legacyScore=titleCount*100+winCount*8+podiumCount*3+poleCount*2+Math.max(0,seasons.size-1)*2+Math.max(0,teams.length-1);
      return {name,legacyScore,titles:titleCount,wins:winCount,podiums:podiumCount,poles:poleCount,seasons:seasons.size,teams,peakRating,latestYear:Math.max(0,...timeline.map(item=>item.year)),achievements:[...new Set(achievements)].slice(0,4)};
    }).filter(item=>item.legacyScore>0||item.seasons>0||item.peakRating>0).sort((a,b)=>b.legacyScore-a.legacyScore||b.titles-a.titles||b.wins-a.wins||a.name.localeCompare(b.name));
  }
  get hallOfFameConstructorDynasties(): {name:string;titles:number;years:number[];streak:number;bestStreak:number;raceWins:number;podiums:number}[] {
    const seasons=this.hallOfFameSeasons;
    const stats=new Map<string,{name:string;titles:number;years:number[];streak:number;bestStreak:number;raceWins:number;podiums:number;lastTitleYear:number}>();
    for(const season of seasons){
      const rows=season.constructorStandings||[];
      const champion=rows.slice().sort((a,b)=>b.points-a.points)[0];
      for(const row of rows){if(!row.name)continue;const item=stats.get(row.name)||{name:row.name,titles:0,years:[],streak:0,bestStreak:0,raceWins:0,podiums:0,lastTitleYear:0};
        if(champion?.name===row.name){item.titles++;item.years.push(season.year);item.streak=item.lastTitleYear===season.year-1?item.streak+1:1;item.bestStreak=Math.max(item.bestStreak,item.streak);item.lastTitleYear=season.year;}else item.streak=0;
        stats.set(row.name,item);
      }
      for(const race of season.raceResults||[]){if(race.winnerTeam){const item=stats.get(race.winnerTeam)||{name:race.winnerTeam,titles:0,years:[],streak:0,bestStreak:0,raceWins:0,podiums:0,lastTitleYear:0};item.raceWins++;stats.set(race.winnerTeam,item);}for(const result of race.driverResults||[]){if(result.position<1||result.position>3)continue;const team=season.driverStandings?.find(row=>row.name===result.name)?.team;if(!team)continue;const item=stats.get(team)||{name:team,titles:0,years:[],streak:0,bestStreak:0,raceWins:0,podiums:0,lastTitleYear:0};item.podiums++;stats.set(team,item);}}
    }
    return [...stats.values()].map(({lastTitleYear,...item})=>item).filter(item=>item.titles||item.raceWins||item.podiums).sort((a,b)=>b.titles-a.titles||b.raceWins-a.raceWins||b.podiums-a.podiums||a.name.localeCompare(b.name));
  }
  get hallOfFameConstructorEras(): {name:string;from:number;to:number;seasons:number;titles:number;points:number;wins:number}[] {
    const seasons=this.hallOfFameSeasons;const rows:{name:string;from:number;to:number;seasons:number;titles:number;points:number;wins:number}[]=[];
    for(const season of seasons){const ordered=(season.constructorStandings||[]).slice().sort((a,b)=>b.points-a.points);const top=ordered.slice(0,3);for(const row of top){let era=rows.find(item=>item.name===row.name&&item.to===season.year-1);if(!era){era={name:row.name,from:season.year,to:season.year,seasons:0,titles:0,points:0,wins:0};rows.push(era);}era.to=season.year;era.seasons++;era.points+=row.points;if(ordered[0]?.name===row.name)era.titles++;era.wins+=(season.raceResults||[]).filter(race=>race.winnerTeam===row.name).length;}}
    return rows.filter(item=>item.seasons>=2||item.titles>0||item.wins>=3).sort((a,b)=>b.titles-a.titles||b.wins-a.wins||b.points-a.points).slice(0,8);
  }
  get constructorEvolutionProfiles():{name:string;owner:string;principal:string;technical:string;events:number;latest:string}[]{
    const names=new Set(this.constructors.map(team=>team.name));
    return [...names].map(name=>{const events=this.constructorEvolutionHistory.filter(item=>item.team===name).sort((a,b)=>a.year-b.year);const latest=(type:'ownership'|'principal'|'technical')=>events.filter(item=>item.type===type).slice(-1)[0]?.to|| (type==='ownership'?'Original ownership group':type==='principal'?'Leadership record unavailable':'Technical leadership record unavailable');return{name,owner:latest('ownership'),principal:latest('principal'),technical:latest('technical'),events:events.length,latest:events.length?`${events[events.length-1].year} · ${events[events.length-1].impact}`:'No recorded organisational changes'};}).sort((a,b)=>b.events-a.events||a.name.localeCompare(b.name));
  }
  get constructorIdentityProfiles(): {name:string;seasons:number;titles:number;wins:number;topThree:number;identity:string;principals:string[];enginePartners:string[];pairings:string[];firstYear:number;lastYear:number}[] {
    const seasons=this.hallOfFameSeasons; const names=new Set<string>();
    for(const season of seasons) for(const row of season.constructorStandings||[]) if(row.name) names.add(row.name);
    for(const row of this.historicalConstructorSeasons) names.add(row.name);
    return [...names].map(name=>{const archived=seasons.filter(season=>(season.constructorStandings||[]).some(row=>row.name===name));
      const titles=archived.filter(season=>season.constructorStandings?.slice().sort((a,b)=>b.points-a.points)[0]?.name===name).length;
      const wins=seasons.reduce((n,season)=>n+(season.raceResults||[]).filter(race=>race.winnerTeam===name).length,0);
      const topThree=archived.filter(season=>(season.constructorStandings||[]).slice().sort((a,b)=>b.points-a.points).slice(0,3).some(row=>row.name===name)).length;
      const history=this.historicalConstructorSeasons.filter(row=>row.name===name).sort((a,b)=>a.season-b.season);
      const principals=[...new Set(history.map(row=>row.teamPrincipal).filter(Boolean))]; const enginePartners=[...new Set(history.map(row=>row.engineSupplier).filter(Boolean))];
      const pairs=new Map<string,number>(); for(const season of archived){const drivers=(season.driverStandings||[]).filter(row=>row.team===name).sort((a,b)=>b.points-a.points).slice(0,2).map(row=>row.name);if(drivers.length===2){const key=drivers.join(' / ');pairs.set(key,(pairs.get(key)||0)+1);}}
      const pairings=[...pairs.entries()].sort((a,b)=>b[1]-a[1]).slice(0,2).map(([pair,count])=>`${pair} · ${count} ${count===1?'season':'seasons'}`);
      const years=archived.map(row=>row.year).concat(history.map(row=>row.season));
      const identity=titles>=3?'Championship dynasty':titles>0?'Title-winning heritage':wins>=10?'Race-winning tradition':topThree>=3?'Consistent front-runner':'Building its history';
      return {name,seasons:archived.length,titles,wins,topThree,identity,principals,enginePartners,pairings,firstYear:years.length?Math.min(...years):0,lastYear:years.length?Math.max(...years):0};
    }).filter(row=>row.seasons||row.principals.length).sort((a,b)=>b.titles-a.titles||b.wins-a.wins||b.topThree-a.topThree||a.name.localeCompare(b.name)).slice(0,12);
  }
  get hallOfFameDriverRivalries(): {driverA:string;driverB:string;score:number;battles:number;events:number;tension:number;respect:number;teams:string;latestStory:string;years:number[]}[] {
    return Object.values(this.paddockDriverRelationships).map(pair => {
      const history=pair.history||[];
      const years=[...new Set(history.map(item=>item.year))].sort((a,b)=>a-b);
      const score=Math.round(pair.battles*5+pair.events*2+pair.tension*0.35+pair.respect*0.15);
      return {driverA:pair.driverA,driverB:pair.driverB,score,battles:pair.battles,events:pair.events,tension:pair.tension,respect:pair.respect,teams:`${pair.teamA} / ${pair.teamB}`,latestStory:pair.latestStory,years};
    }).filter(pair=>pair.battles>=2||pair.events>=3).sort((a,b)=>b.score-a.score||b.battles-a.battles).slice(0,8);
  }
  get hallOfFameBestTeamSeason(): {year:number;points:number;positionLabel:string}|null {
    const best=this.hallOfFameSeasons.filter(record=>record.racesCompleted>0).sort((a,b)=>b.teamPoints-a.teamPoints||a.year-b.year)[0];
    return best?{year:best.year,points:best.teamPoints,positionLabel:best.finalPosition?`P${best.finalPosition}`:'unclassified'}:null;
  }
  get rivalTeamStrategyProfiles(): {name:string;philosophy:string;technicalPlan:string;financialApproach:string;driverApproach:string;academyApproach:string;reaction:string;commercialReputation:number;sponsorPortfolio:string;sponsorValue:number}[] {
    return this.constructors.filter(team=>team.name!==this.selectedCareerConstructorName).map(team=>{
      const philosophy=this.rivalTeamPhilosophy(team.name);
      const profile=this.rivalTeamProfiles[team.name]??this.defaultRivalProfile(team.name,this.seasonYear);
      const previous=this.careerSeasonHistory.filter(season=>season.year<this.seasonYear).sort((a,b)=>b.year-a.year)[0];
      const position=(previous?.constructorStandings??[]).sort((a,b)=>b.points-a.points).findIndex(row=>row.name===team.name)+1;
      const plans:Record<string,{technicalPlan:string;financialApproach:string;driverApproach:string;academyApproach:string}>={
        'Aggressive developer':{technicalPlan:'High-upside aero and chassis packages',financialApproach:'Spend assertively to chase performance',driverApproach:'Attract proven pace and accept higher salary risk',academyApproach:'Promote only when a prospect is immediately competitive'},
        'Reliability-first operation':{technicalPlan:'Durability, mechanical consistency and low failure risk',financialApproach:'Protect resources for dependable operations',driverApproach:'Prefer consistent, low-error drivers',academyApproach:'Develop prospects gradually through reserve roles'},
        'Regulation specialist':{technicalPlan:'Prepare early for major technical rule changes',financialApproach:'Reserve capital for adaptation windows',driverApproach:'Prioritise feedback and technical understanding',academyApproach:'Use academy talent when it fits the new technical era'},
        'Driver-led team':{technicalPlan:'Shape chassis direction around driver feedback',financialApproach:'Invest where it improves driver confidence and performance',driverApproach:'Build around a clear lead driver',academyApproach:'Develop a long-term successor for the lead seat'},
        'Budget-conscious builder':{technicalPlan:'Target efficient upgrades with measurable returns',financialApproach:'Preserve cash and avoid expensive development races',driverApproach:'Seek value contracts and emerging talent',academyApproach:'Give academy graduates a realistic route to the grid'}
      };
      const plan=plans[philosophy];
      const reaction=position===0?'No archived championship position yet':position<=3?'Defend a front-running position':position>=7?'Board expects a recovery campaign':'Maintain steady progress';
      const sponsors=this.rivalSponsorPortfolios[team.name]??[];const commercialReputation=this.rivalSponsorReputation[team.name]??50;return {name:team.name,philosophy,technicalPlan:plan.technicalPlan,financialApproach:plan.financialApproach,driverApproach:plan.driverApproach,academyApproach:plan.academyApproach,reaction:`${reaction} · Current R&D focus: ${this.packageCategoryLabel(profile.focus)}`,commercialReputation,sponsorPortfolio:sponsors.map(deal=>`${deal.brand} (${deal.category})`).join(' · ')||'No active commercial partners',sponsorValue:sponsors.reduce((sum,deal)=>sum+deal.annualValue,0)};
    }).sort((a,b)=>a.name.localeCompare(b.name));
  }
  /** Context-aware team-principal insights: derived only from current career state, never mutating it. */
  get teamPrincipalBriefings(): {id:string;category:string;title:string;body:string;impact:string;actionLabel:string;tab:string;hqTab?:'overview'|'team'|'development'|'seasonFinance';severity:'urgent'|'watch'|'opportunity'}[] {
    const items: {id:string;category:string;title:string;body:string;impact:string;actionLabel:string;tab:string;hqTab?:'overview'|'team'|'development'|'seasonFinance';severity:'urgent'|'watch'|'opportunity'}[] = [];
    const add=(item:typeof items[number])=>items.push(item);
    if(this.powerUnitNeedsAttention) add({id:'power-unit',category:'RELIABILITY',title:'A power-unit decision could cost grid positions',body:'At least one car has a failed engine or a component at 20% health or below.',impact:'A failure or late replacement can compromise the weekend and trigger a grid penalty.',actionLabel:'Inspect garage',tab:'career',hqTab:'team',severity:'urgent'});
    if(this.careerOverviewAverageMorale < 50 && this.fantasyDriverAssets.length) add({id:'driver-confidence',category:'DRIVER RELATIONS',title:'Confidence in the garage is slipping',body:`Average driver morale is ${this.careerOverviewAverageMorale}/100 (${this.careerOverviewMoraleLabel.toLowerCase()}). Review the individual drivers before the next major decision.`,impact:'Low morale can affect pace and make team-order or contract conversations harder.',actionLabel:'Review drivers',tab:'drivers',severity:this.careerOverviewAverageMorale < 35 ? 'urgent':'watch'});
    if(this.hasExpiringDriverContracts) add({id:'contracts',category:'CONTRACTS',title:'A driver contract is approaching its decision point',body:'At least one of your race-seat contracts is in its final season.',impact:'Waiting can reduce your options if rival interest or salary expectations rise.',actionLabel:'Review contracts',tab:'career',hqTab:'team',severity:'watch'});
    if(this.staffCareerMoves.length) add({id:'staff-market',category:'STAFF MARKET',title:'Another team is making a move for your staff',body:`${this.staffCareerMoves.length} outside staff offer(s) need your attention.`,impact:'Losing an experienced leader can unsettle departments and disrupt long-term plans.',actionLabel:'Review staff',tab:'staff',severity:this.staffCareerMoves.length>1?'urgent':'watch'});
    if(this.careerOverviewStaffIssues > this.staffCareerMoves.length) add({id:'staff-relations',category:'TEAM CULTURE',title:'Leadership relationships need attention',body:'At least one key staff relationship shows low confidence or elevated friction.',impact:'Unresolved tension can weaken team cohesion when results or development plans come under pressure.',actionLabel:'Open leadership',tab:'staff',severity:'watch'});
    if(this.developmentProjects.length) { const project=this.developmentProjects[0]; add({id:'development',category:'CAR DEVELOPMENT',title:`${this.developmentProjects.length} development project(s) are in flight`,body:`${this.projectPackage(project)?.name || 'Your next upgrade'} is the next scheduled delivery, with ${Math.max(0,project.duration-project.progress)} weekend(s) remaining.`,impact:'A timely upgrade can help close the performance gap; budget and project slots remain limited.',actionLabel:'Review R&D',tab:'career',hqTab:'development',severity:'opportunity'}); }
    if(this.careerBudget < 2000000) add({id:'budget',category:'FINANCIAL CONTROL',title:'The operating budget is tight',body:`Available funds are ${this.careerBudget.toLocaleString('en-GB',{style:'currency',currency:'EUR',maximumFractionDigits:0})}.`,impact:'Large investments or signing bonuses may leave too little room for unexpected repair and operating costs.',actionLabel:'Review finances',tab:'career',hqTab:'seasonFinance',severity:'urgent'});
    if(this.careerTeamIdentity.pressure >= 70) add({id:'board-pressure',category:'BOARD & MEDIA',title:'Pressure around the team is escalating',body:`Team pressure is at ${this.careerTeamIdentity.pressure}/100. The board and garage are watching the next decisions closely.`,impact:'Further setbacks may make it harder to maintain confidence across the organisation.',actionLabel:'Review season',tab:'analysis',severity:'urgent'});
    if(this.careerPhaseKey === 'race-live') add({id:'live-race',category:'RACE CONTROL',title:'The race is live — protect your strategic options',body:'Keep race control and the action centre close for changing conditions, damage and pit windows.',impact:'A timely response can matter more than a small pre-race pace gain.',actionLabel:'Open race control',tab:'race',severity:'watch'});
    else if(this.careerPhaseKey === 'race-weekend') add({id:'weekend-prep',category:'GRAND PRIX',title:`Qualifying and race preparation at ${this.nextRace.name}`,body:'Check component health and the current development picture before locking in your weekend decisions.',impact:'Grid penalties and reliability risks are easier to manage before the race begins.',actionLabel:'Open weekend',tab:'race',severity:'opportunity'});
    else if(this.careerPhaseKey === 'off-season') add({id:'season-reset',category:'OFF-SEASON',title:'Use the break to shape next season',body:'Review the final championship picture, then align contracts, staffing and development priorities.',impact:'The strongest off-season plan balances immediate performance with multi-season stability.',actionLabel:'Season review',tab:'analysis',severity:'opportunity'});
    else if(this.careerPhaseKey === 'between-races' && this.completedRaces.length) add({id:'debrief',category:'POST-RACE',title:'Turn the latest result into a concrete next step',body:'Review the last race and decide whether reliability, driver confidence or development deserves priority.',impact:'Small corrections between rounds can prevent one setback from becoming a pattern.',actionLabel:'Open debrief',tab:'history',severity:'opportunity'});
    const order={urgent:0,watch:1,opportunity:2};
    return items.sort((a,b)=>order[a.severity]-order[b.severity]).slice(0,6);
  }
  get hasUrgentTeamPrincipalBriefing(): boolean { return this.teamPrincipalBriefings.some(item => item.severity === 'urgent'); }
  get careerOverviewAverageMorale(): number { const names=this.fantasyDriverAssets.map(driver=>driver.displayName||driver.name); return names.length ? Math.round(names.reduce((total,name)=>total+this.driverMoraleValue(name),0)/names.length) : 0; }
  get careerOverviewMoraleLabel(): string { return this.careerOverviewAverageMorale < 40 ? 'Low' : this.careerOverviewAverageMorale < 55 ? 'Uneasy' : this.careerOverviewAverageMorale < 75 ? 'Stable' : 'High'; }
  get careerOverviewStaffIssues(): number { let issues=this.staffCareerMoves.length; for(const role of ['technicalDirector','raceEngineer','sportingDirector'] as StaffRole[]){ const relation=this.staffRelationships[role]; if(this.staffRoster[role] && relation && (relation.confidence<45 || relation.friction>=65)) issues++; } return issues; }
  /** The HQ briefing adapts to the current career lifecycle without changing simulation state. */
  get careerPhaseKey(): 'off-season'|'race-live'|'race-weekend'|'between-races'|'season-opening' {
    if (this.seasonComplete) return 'off-season';
    if (this.liveRaceActive) return 'race-live';
    if (this.qualifyingRound === this.nextRound || !!this.qualifyingStage) return 'race-weekend';
    return this.completedRaces.length ? 'between-races' : 'season-opening';
  }
  get hasExpiringDriverContracts(): boolean { return this.fantasyDriverAssets.some(driver => this.contractState(driver).racesRemaining <= this.seasonRaceCount && !this.departureAccepted(driver)); }
  get latestFantasyResult(): Result | undefined { return this.latestRace?.fantasyResults?.filter(result => result.position > 0).sort((a,b) => a.position - b.position)[0]; }
  get financeNetChange(): number { return finance.netChange(this.careerTotalIncome,this.careerTotalExpenses); }
  readonly financeReserveTarget = 5_000_000;
  get sponsorSeasonForecast(): { guaranteed: number; conditional: number; renewals: number; atRisk: number; deals: { name: string; guaranteed: number; conditional: number; races: number; renewal: string }[] } {
    const racesLeft = Math.max(0, this.seasonRaceCount - this.nextRound + 1);
    const deals = (this.sponsorContracts || []).map(deal => {
      const races = Math.max(0, Math.min(racesLeft, Number(deal.remainingRaces) || 0));
      const guaranteed = Math.max(0, Number(deal.basePayment) || 0) * races;
      const conditional = Math.max(0, Number(deal.performanceBonus) || 0) * races;
      const renewal = deal.remainingRaces <= 0 ? 'Expired' : deal.remainingRaces <= 3 ? 'Renewal due soon' : deal.satisfaction !== undefined && deal.satisfaction < 40 ? 'At risk' : 'On track';
      return { name: deal.name, guaranteed, conditional, races, renewal };
    });
    return { guaranteed: deals.reduce((sum, deal) => sum + deal.guaranteed, 0), conditional: deals.reduce((sum, deal) => sum + deal.conditional, 0), renewals: deals.filter(deal => deal.renewal === 'Renewal due soon').length, atRisk: deals.filter(deal => deal.renewal === 'At risk').length, deals };
  }
  get projectedSponsorRenewalExposure(): number { return this.sponsorSeasonForecast.deals.filter(deal => deal.renewal === 'Renewal due soon' || deal.renewal === 'At risk').reduce((sum, deal) => sum + deal.guaranteed, 0); }
  get sponsorReplacementPlan(): { name: string; currentPerRace: number; marketValue: number; difference: number; remainingRaces: number; status: string; alternatives: { name: string; perRace: number; difference: number }[] }[] {
    const offers = (this.sponsorOffers || []).filter(offer => !this.sponsorContracts.some(active => active.name === offer.name));
    return (this.sponsorContracts || []).map(deal => {
      const satisfaction = this.sponsorSatisfaction(deal);
      const fit = Number.isFinite(deal.marketFit) ? Number(deal.marketFit) : 50;
      const reputationFactor = 0.88 + this.sponsorReputation / 500;
      const satisfactionFactor = 0.82 + satisfaction / 300;
      const marketValue = Math.max(0, Math.round(deal.basePayment * (0.78 + fit / 250) * reputationFactor * satisfactionFactor / 10000) * 10000);
      const alternatives = offers.map(offer => ({ name: offer.name, perRace: Math.max(0, Number(offer.basePayment) || 0), difference: (Math.max(0, Number(offer.basePayment) || 0) - deal.basePayment) })).sort((a,b) => b.perRace-a.perRace).slice(0,3);
      const bestAlternative = alternatives[0];
      const status = deal.remainingRaces <= 3 ? 'Plan replacement' : satisfaction < 40 ? 'Renegotiate urgently' : bestAlternative && bestAlternative.perRace > deal.basePayment * 1.15 ? 'Market offers more' : 'Retain or review';
      return { name: deal.name, currentPerRace: deal.basePayment, marketValue, difference: marketValue - deal.basePayment, remainingRaces: Math.max(0, Number(deal.remainingRaces)||0), status, alternatives };
    });
  }
  get sponsorReplacementIncomeGap(): number { return this.sponsorReplacementPlan.reduce((sum, deal) => sum + Math.max(0, deal.marketValue - deal.currentPerRace) * Math.max(0, Math.min(deal.remainingRaces, this.seasonRaceCount - this.nextRound + 1)), 0); }
  get projectedNextRacePrizeFloor(): number { return finance.PRIZE_FLOOR_PER_RACE; }
  get projectedNextRaceOperatingCost(): number { return finance.operatingCostPerRace(this.staffEffectiveRating('sportingDirector')); }
  get projectedNextRacePayroll(): number {
    const drivers=this.fantasyDriverAssets.reduce((sum,driver)=>sum+this.driverSalaryPerRace(driver),0);
    const staff=this.staffRoleCards.reduce((sum,role)=>{const person=this.staffRoster[role.key];return sum+(person?this.staffSalaryPerRace(person):0);},0);
    const commercial=this.commercialSpecialistRoles.reduce((sum,role)=>{const person=this.commercialSpecialists[role.key];return sum+(person?finance.salaryPerRace(person.annualSalary,this.seasonRaceCount):0);},0);
    const scouts=this.careerScouts.reduce((sum,scout)=>sum+finance.salaryPerRace(scout.annualSalary,this.seasonRaceCount),0);
    return drivers+staff+commercial+scouts;
  }
  get projectedNextRaceGuaranteedSponsorship(): number { return finance.projectedGuaranteedSponsorship(this.sponsorContracts); }
  get projectedNextRaceMerchandiseRevenue(): number { return finance.merchandiseRevenue({fanPopularity:this.commercialFanPopularity,sponsorBrandImage:this.careerSponsorBrandImage,merchandiseLevel:this.commercialMerchandiseLevel,appeal:this.commercialAppeal,teamReputation:this.teamReputation}); }
  get projectedNextRaceKnownIncome(): number { return this.projectedNextRacePrizeFloor+this.projectedNextRaceGuaranteedSponsorship+this.projectedNextRaceMerchandiseRevenue; }
  get projectedNextRaceKnownCosts(): number { return this.projectedNextRaceOperatingCost+this.projectedNextRacePayroll; }
  get projectedNextRaceNet(): number { return finance.netChange(this.projectedNextRaceKnownIncome,this.projectedNextRaceKnownCosts); }
  get discretionaryInvestmentHeadroom(): number { return Math.max(0,this.careerBudget-this.financeReserveTarget); }
  get effectiveReliability(): number { return this.managedTeamReliability(this.selectedCareerConstructor?.reliability ?? 0); }
  get effectiveConstructorRating(): number { return this.managedTeamRating(this.selectedCareerConstructor?.rating ?? 0); }
  get commercialSpecialistCount():number { return this.commercialSpecialistRoles.filter(role=>!!this.commercialSpecialists[role.key]).length; }
  get commercialDepartmentCapacity():number { return this.commercialDepartmentStructure==='lean'?1:this.commercialDepartmentStructure==='expanded'?3:2; }
  get commercialSpecialistAnnualPayroll():number { return this.commercialSpecialistRoles.reduce((sum,role)=>sum+(this.commercialSpecialists[role.key]?.annualSalary||0),0); }
  get commercialDepartmentCoverage():string { const roles=this.commercialSpecialistRoles.filter(role=>!!this.commercialSpecialists[role.key]).map(role=>role.title);return roles.length?roles.join(' · '):'No dedicated coverage'; }
  get hasTitleSponsorContract():boolean { return this.sponsorContracts.some(deal=>deal.tier==='title'); }
  commercialDirectorPackagePerformanceBonusPct = 10;
  commercialDirectorPackageTargetScore = 65;
  get staffFilledSlots(): number { return this.staffRoleCards.filter(role => !!this.staffRoster[role.key]).length; }
  get staffAnnualPayroll(): number { return this.staffRoleCards.reduce((sum,role) => sum + (this.staffRoster[role.key]?.annualSalary ?? 0),0); }
  get staffRacePayroll(): number { return this.staffRoleCards.reduce((sum,role) => { const staff = this.staffRoster[role.key]; return sum + (staff ? this.staffSalaryPerRace(staff) : 0); },0); }
  get seasonNetChange(): number { return this.seasonIncome - this.seasonExpenses; }
  get selectedCareerConstructor(): Constructor | undefined { return this.constructors.find(team => team.name === this.selectedCareerConstructorName); }
  get careerCalendarPreview(): {name:string;country:string;circuit:string}[] { return this.calendar.slice(Math.max(0, this.completedRaces.length - 1), Math.min(this.seasonRaceCount, this.completedRaces.length + 4)); }
  get pendingRivalAcademyOffers(): RivalAcademyOffer[] { return this.rivalAcademyOffers.filter(offer=>offer.status==='pending'); }
  get academyReserveCount(): number { return this.academyRoster.filter(driver => driver.role === 'reserve').length; }
  get academyHighestPotential(): number { return this.academyRoster.length ? Math.max(...this.academyRoster.map(driver => driver.potential)) : 0; }
  get academyProgrammeCostPerRace(): number { return finance.academyProgrammeCost(this.academyRoster); }
  get canScoutAcademy(): boolean { return this.canScoutOrManageAcademy && this.careerBudget >= 250_000; }
  get canScoutOrManageAcademy(): boolean { return this.careerStarted && !this.seasonComplete && !this.liveRaceActive && !this.pendingRace && this.qualifyingRound !== this.nextRound && !this.qualifyingStage; }
  get reserveDrivers(): AcademyDriver[] { return this.academyRoster.filter(driver => driver.role === 'reserve'); }
  get selectedReserveTrackKnowledge():number { const reserve=this.reserveDriverById(this.selectedReserveDriverId||this.reserveDrivers[0]?.id||'');return reserve?this.reserveTrackKnowledge(reserve):0; }
  get currentRivalReservePractice():{year:number;round:number;team:string;reserveName:string;rating:number;paceDeltaSec:number;feedbackQuality:number}[] { return this.rivalReservePracticeLog.filter(item=>item.year===this.seasonYear&&item.round===this.nextRound); }
  get currentReservePracticeKey(): string { return `${this.seasonYear}:${this.nextRound}`; }
  get currentReservePractice(): ReservePracticeRecord | null { const record = this.reservePracticeRecords[this.currentReservePracticeKey]; return record && record.year === this.seasonYear && record.round === this.nextRound ? record : null; }
  get canRunReservePractice(): boolean { return this.careerStarted && !this.seasonComplete && !this.liveRaceActive && !this.pendingRace && this.qualifyingRound !== this.nextRound && !this.qualifyingStage && this.reserveDrivers.length > 0 && !this.currentReservePractice && !this.raceDaySubstitution && this.fantasyDriverAssets.length >= 2; }
  get eligibleEmergencyReserves():AcademyDriver[] { return this.reserveDrivers.filter(reserve=>this.reserveHasSuperLicence(reserve)); }
  get selectedEmergencyReserve():AcademyDriver|null { return this.reserveDrivers.find(driver=>driver.id===this.selectedReserveSubstitutionId)??(this.selectedReserveSubstitutionId.startsWith('market:')?null:this.eligibleEmergencyReserves[0]??null); }
  get eligibleEmergencyFreeAgents():CareerMarketDriver[] { const seats=this.raceSeats();return this.careerDriverMarket.filter(driver=>driver.currentTeam==='Free Agent'&&!seats.has(driver.name)&&!this.isDriverMedicallyUnavailable(driver.name)&&driver.rating>=60&&!this.driverCareerProfile(driver.name).retired&&this.driverCareerProfile(driver.name).age>=18).sort((a,b)=>b.rating-a.rating).slice(0,6); }
  get selectedEmergencyFreeAgent():CareerMarketDriver|null { return this.selectedReserveSubstitutionId.startsWith('market:')?this.eligibleEmergencyFreeAgents.find(driver=>driver.id===this.selectedReserveSubstitutionId.slice(7))??null:!this.selectedReserveSubstitutionId&&!this.eligibleEmergencyReserves.length?this.eligibleEmergencyFreeAgents[0]??null:null; }
  get canSubstituteReserve(): boolean { return this.careerStarted && !this.seasonComplete && !this.liveRaceActive && !this.pendingRace && this.qualifyingRound !== this.nextRound && !this.qualifyingStage && !this.raceDaySubstitution && (this.reserveDrivers.length > 0 || this.eligibleEmergencyFreeAgents.length > 0) && (this.eligibleEmergencyReserves.length > 0 || this.eligibleEmergencyFreeAgents.length > 0) && this.fantasyDriverAssets.length >= 2 && (this.selectedReserveSubstitutionSeat === 0 || this.selectedReserveSubstitutionSeat === 1) && !!(this.reserveDrivers.find(driver => driver.id === this.selectedReserveSubstitutionId && this.reserveHasSuperLicence(driver)) ?? this.selectedEmergencyFreeAgent ?? this.eligibleEmergencyReserves[0]) && this.driverUnavailableConfirmed; }
  gameMode: 'casual' | 'realistic' = 'realistic';
  gameModeChosen = false;
  private toastText = '';
  private toastTimer?: ReturnType<typeof setTimeout>;
  /** The short message on screen. It goes away by itself; a long one stays longer. */
  get toast(): string { return this.toastText; }
  set toast(text: string) {
    clearTimeout(this.toastTimer);
    this.toastText = text;
    if (text) this.toastTimer = setTimeout(() => this.toastText = '', Math.min(10_000, 3500 + text.length * 35));
  }
  teamName = 'My Fantasy Team';
  showSeasonSummary = false;
  showRaceSummary = false;
  raceSummaryView: 'results' | 'debrief' = 'results';
  strategyScreenOpen = false;
  lastRaceSummary: Race | null = null;
  completedRaces: Race[] = [];
  pendingRace: Race | null = null;
  fantasyStrategyChoices: Record<string, string> = {};
  fantasyStartingTyres: Record<string, string> = {};
  teamOrderDecisionMade = false;
  strategyPromptMade = false;
  liveRaceActive = false;
  liveRaceLap = 0;
  liveRaceView: 'race' | 'pitwall' | 'telemetry' = 'race';
  pendingRaceDecision: RaceDecision | null = null;
  racePaceMode: 'push' | 'balanced' | 'conserve' = 'balanced';
  raceBattleMode: 'attack' | 'balanced' | 'defend' = 'balanced';
  /** Live race: pace chosen for one of your drivers; falls back to racePaceMode. */
  racePaceByDriver: Record<string, 'push' | 'balanced' | 'conserve'> = {};
  /** Live race: fights mode chosen for one of your drivers; falls back to raceBattleMode. */
  raceBattleByDriver: Record<string, 'attack' | 'balanced' | 'defend'> = {};
  /** Race mode chosen on the race plan screen; the race starts in it. */
  plannedPaceMode: 'push' | 'balanced' | 'conserve' = 'balanced';
  plannedBattleMode: 'attack' | 'balanced' | 'defend' = 'balanced';
  /** The player's wing level for the current weekend; 'auto' follows the engineer. Resets after each race. */
  wingLevelChoice: WingLevelChoice = 'auto';
  /** Which collapsible sections are open; view state only, not saved. */
  openSections: Record<string, boolean> = {};
  homeStandingsView: 'teams' | 'drivers' = 'teams';
  driversTab: DriversTab = 'overview';
  marketTab: MarketTab = 'drivers';
  staffTab: 'staff' | 'hire' | 'commercial' = 'staff';
  sponsorTab: SponsorTab = 'partners';
  historyTab: HistoryTab = 'reputation';
  teamRadioMessages: TeamRadioMessage[] = [];
  strategyPlannerOpen = false;
  selectedStrategyDriver = '';
  strategyChartStartingTyre: 'Soft' | 'Medium' | 'Hard' = 'Soft';
  private chosenStops: 'one' | 'two' = 'one';
  /** The number of stops in our plan. Where one stop is not allowed it is always two; your own choice returns at the next race. */
  get strategyChartFocus(): 'one' | 'two' { return this.oneStopAllowed ? this.chosenStops : 'two'; }
  set strategyChartFocus(stops: 'one' | 'two') { this.chosenStops = stops; }
  customStrategyPitLapOne = 0;
  customStrategyPitLapTwoA = 0;
  customStrategyPitLapTwoB = 0;
  /** The tyres after each stop in the one-stop and two-stop plans; the first tyre is strategyChartStartingTyre. */
  strategyLaterTyres: { one: lapPace.DryCompound[]; two: lapPace.DryCompound[] } = { one: ['Hard'], two: ['Medium', 'Hard'] };
  /** Grid page: the full qualifying table is shown only when the player asks for it. */
  pwFullGrid = false;
  /** Live race: how many cars the timing panel lists before your own cars. */
  pwTimingRows = 10;
  /** Live race: true while the pit pop-up holds a race that was playing. */
  pwPitPaused = false;
  /** The round the custom pit laps and tyres were set for. At any other race the plan starts from the defaults. */
  strategyPlanRound = 0;
  readonly dryTyres: lapPace.DryCompound[] = ['Soft', 'Medium', 'Hard'];
  handledRaceDecisionKeys: string[] = [];
  autoRaceHandle: ReturnType<typeof setInterval> | null = null;
  /** How many of the five red start lights are on. */
  startLights = 0;
  /** Playback speed of the race: 1 is about a second per lap. */
  racePlaybackSpeed: RacePlaybackSpeed = 1;
  readonly racePlaybackSpeeds = [0.5, 1, 2, 4, 8] as const;
  /** Whether the race carries on by itself after the decision that stopped it. */
  racePlaybackResumes = true;
  /** True while laps are played in one go; the race is saved once at the end instead of after every lap. */
  raceFastForwarding = false;
  selectedHistoryRace: Race | null = null;
  qualifyingResults: Result[] = [];
  fantasyQualifyingResults: Result[] = [];
  qualifyingRound = 0;
  qualifyingStage = 0;
  qualifyingPool: QualifyingCandidate[] = [];
  qualifyingSessionResults: Result[] = [];
  q1Results: Result[] = []; q2Results: Result[] = []; q3Results: Result[] = [];
  draftStep = 0;
  offeredTeam: Constructor | null = null;
  draftMessage = '';
  historicalCatalogLoaded = false;
  historicalCatalogLoading = false;
  historicalCatalogMessage = '';
  selectedHistoricalSeason = 2022;
  selectedHistoricalConstructorName = 'Mercedes';
  selectedPrincipalSeason = 2022;
  selectedEngineSeason = 2022;
  currentDriverOffer: HistoricalConstructorSeason | null = null;
  draftSpinActive = false;
  driverOfferRerollsLeft = 1;
  principalDraftOptions: HistoricalPrincipalVersion[] = [];
  engineDraftOptions: HistoricalEngineVersion[] = [];
  readonly historicalSeasons = Array.from({length: 27}, (_, index) => 2026 - index);
  fantasyRoster: FantasyAsset[] = [];
  powerUnitStates: Record<string, PowerUnitState> = {};
  appliedGridPenaltyEvents: string[] = [];
  historicalDriverVersions: HistoricalDriverVersion[] = [
    {id:'hamilton-2008',name:'Lewis Hamilton',season:2008,rating:94,constructorName:'McLaren',label:'2008 season'},
    {id:'hamilton-2020',name:'Lewis Hamilton',season:2020,rating:99,constructorName:'Mercedes',label:'Prime season'},
    {id:'hamilton-custom-97',name:'Lewis Hamilton',season:2012,rating:97,constructorName:'Mercedes',label:'Custom crossover rating · 97'},
    {id:'hamilton-2022',name:'Lewis Hamilton',season:2022,rating:91,constructorName:'Mercedes',label:'2022 season'},
    {id:'russell-2022',name:'George Russell',season:2022,rating:89,constructorName:'Mercedes',label:'2022 season'},
    {id:'schumacher-2006',name:'Michael Schumacher',season:2006,rating:97,constructorName:'Ferrari',label:'2006 season'},
    {id:'massa-2006',name:'Felipe Massa',season:2006,rating:88,constructorName:'Ferrari',label:'2006 season'},
    {id:'schumacher-2004',name:'Michael Schumacher',season:2004,rating:98,constructorName:'Ferrari',label:'Prime season'},
    {id:'alonso-2006',name:'Fernando Alonso',season:2006,rating:96,constructorName:'Renault',label:'Championship season'},
    {id:'vettel-2013',name:'Sebastian Vettel',season:2013,rating:97,constructorName:'Red Bull Racing',label:'Prime season'}
  ];
  historicalConstructorSeasons: HistoricalConstructorSeason[] = [
    {id:'mercedes-2012',name:'Mercedes',season:2012,rating:82,reliability:84,color:'#00a19b',engineSupplier:'Mercedes',teamPrincipal:'Ross Brawn'},
    {id:'mercedes-2026',name:'Mercedes',season:2026,rating:90,reliability:91,color:'#27f4d2',engineSupplier:'Mercedes',teamPrincipal:'Toto Wolff'},
    {id:'mercedes-2022',name:'Mercedes',season:2022,rating:94,reliability:93,color:'#00d2be',engineSupplier:'Mercedes',teamPrincipal:'Toto Wolff'},
    {id:'ferrari-2006',name:'Ferrari',season:2006,rating:96,reliability:89,color:'#e8002d',engineSupplier:'Ferrari',teamPrincipal:'Jean Todt'},
    {id:'mclaren-2008',name:'McLaren',season:2008,rating:94,reliability:88,color:'#ff8700',engineSupplier:'Mercedes',teamPrincipal:'Ron Dennis'},
    {id:'ferrari-2004',name:'Ferrari',season:2004,rating:98,reliability:94,color:'#e8002d',engineSupplier:'Ferrari',teamPrincipal:'Jean Todt'},
    {id:'redbull-2013',name:'Red Bull Racing',season:2013,rating:98,reliability:90,color:'#3671c6',engineSupplier:'Renault',teamPrincipal:'Christian Horner'}
  ];
  historicalPrincipalVersions: HistoricalPrincipalVersion[] = [
    {id:'ross-brawn-2012',name:'Ross Brawn',season:2012,rating:94,constructorName:'Mercedes'},
    {id:'jean-todt-2004',name:'Jean Todt',season:2004,rating:97,constructorName:'Ferrari'},
    {id:'ron-dennis-2008',name:'Ron Dennis',season:2008,rating:92,constructorName:'McLaren'},
    {id:'toto-wolff-2026',name:'Toto Wolff',season:2026,rating:94,constructorName:'Mercedes'},
    {id:'toto-wolff-2022',name:'Toto Wolff',season:2022,rating:94,constructorName:'Mercedes'},
    {id:'jean-todt-2006',name:'Jean Todt',season:2006,rating:97,constructorName:'Ferrari'}
  ];
  historicalEngineVersions: HistoricalEngineVersion[] = [
    {id:'mercedes-v8-2012',name:'Mercedes V8',season:2012,rating:86,constructorName:'Mercedes'},
    {id:'mercedes-pu-2026',name:'Mercedes PU',season:2026,rating:92,constructorName:'Mercedes'},
    {id:'ferrari-v10-2004',name:'Ferrari V10',season:2004,rating:96,constructorName:'Ferrari'},
    {id:'renault-v8-2013',name:'Renault V8',season:2013,rating:93,constructorName:'Red Bull Racing'},
    {id:'mercedes-hybrid-2022',name:'Mercedes V6 Turbo Hybrid',season:2022,rating:94,constructorName:'Mercedes'},
    {id:'ferrari-v8-2006',name:'Ferrari V8',season:2006,rating:91,constructorName:'Ferrari'}
  ];
  newDriverName = 'Lewis Hamilton'; newDriverSeason = 2026; newDriverRating = 97; newDriverConstructor = 'Custom era'; newDriverLabel = 'Custom rating';
  newPrincipalName='Ross Brawn'; newPrincipalSeason=2012; newPrincipalRating=94; newPrincipalConstructor='Mercedes';
  newHistoricalEngineName='Mercedes V8'; newHistoricalEngineSeason=2012; newHistoricalEngineRating=86; newHistoricalEngineConstructor='Mercedes';
  newConstructorName = 'Mercedes'; newConstructorSeason = 2012; newConstructorRating = 82; newConstructorReliability = 84; newConstructorColor = '#00a19b'; newEngineSupplier = 'Mercedes'; newTeamPrincipal = 'Ross Brawn';
  readonly principals = [{name:'Andrea Stella',rating:92,team:'McLaren'},{name:'Fred Vasseur',rating:88,team:'Ferrari'},{name:'Laurent Mekies',rating:86,team:'Red Bull Racing'},{name:'Toto Wolff',rating:94,team:'Mercedes'},{name:'James Vowles',rating:87,team:'Williams'},{name:'Ayao Komatsu',rating:82,team:'Haas'},{name:'Mike Krack',rating:82,team:'Aston Martin'},{name:'Alan Permane',rating:80,team:'Racing Bulls'},{name:'Flavio Briatore',rating:84,team:'Alpine'},{name:'Jonathan Wheatley',rating:85,team:'Audi'},{name:'Graeme Lowdon',rating:80,team:'Cadillac'}];
  readonly engines = [{name:'Mercedes Power Unit',rating:92,team:'Mercedes'},{name:'Ferrari Power Unit',rating:90,team:'Ferrari'},{name:'Red Bull Ford Powertrains',rating:88,team:'Red Bull Racing'},{name:'McLaren Customer Unit',rating:91,team:'McLaren'},{name:'Audi Power Unit',rating:82,team:'Audi'}];
  /** The rounds of a season, the same every year. Filled by `applyStartSeason`. */
  readonly calendar: {name:string;country:string;circuit:string}[] = startSeasons.startSeason(startSeasons.LEGACY_START_SEASON).races.map(race => ({name:race.name,country:race.country,circuit:race.circuit}));
  /** The grid. `applyStartSeason` sets each team's ratings and drivers for the start season. */
  readonly constructors: Constructor[] = startSeasons.startSeason(startSeasons.LEGACY_START_SEASON).teams.map(team => this.team(team.name,team.color,team.rating,team.reliability,team.drivers[0],team.drivers[1]));
  /** The real season the career started in. Saves from before this was saved started in 2026. */
  startSeason: StartSeasonYear = startSeasons.DEFAULT_START_SEASON;
  readonly startSeasonYears = startSeasons.START_SEASON_YEARS;
  originalConstructorLineups: Record<string,[Driver,Driver]> = {};
  readonly http = inject(HttpClient);
  readonly historicalApi = `${LOCAL_BACKEND}/api/historical`;
  readonly cloudApi = `${LOCAL_BACKEND}/api`;
  /** Accounts and cloud saves are hidden on the public site, which has no backend yet. */
  readonly accountsAvailable = hasLocalBackend(globalThis.location?.hostname ?? '');
  cloudAuthMode: 'login' | 'register' = 'login';
  cloudEmail = '';
  cloudPassword = '';
  cloudDisplayName = '';
  cloudToken = '';
  cloudAccount: {id:string;email:string;displayName:string;role:string} | null = null;
  cloudSaves: {id:string;name:string;seasonYear:number|null;currentRound:number|null;revision:number;updatedAt:string}[] = [];
  cloudSelectedSaveId = '';
  cloudSaveName = '';
  cloudBusy = false;
  cloudMessage = '';
  cloudRevision = 0;
  /** Angular calls this on every check: during a race weekend the app stays on the weekend screen. */
  ngDoCheck(): void { this.holdWeekendScreen(); }
  constructor() { this.restoreCloudSession(); this.applyStartSeason(this.startSeason); this.load(); this.syncHistoricalDataFromApi(); if (this.draftStep < 2 && !this.currentDriverOffer) this.generateRandomDriverOffer(); if (this.draftStep === 2 && !this.principalDraftOptions.length) this.generatePrincipalOptions(); if (this.draftStep === 3 && !this.engineDraftOptions.length) this.generateEngineOptions(); }
  get historicalConstructorsForSelectedSeason(): HistoricalConstructorSeason[] {
    return this.historicalConstructorSeasons.filter(team => team.season === this.selectedHistoricalSeason).sort((a,b) => a.name.localeCompare(b.name));
  }
  get historicalDriversForSelectedConstructor(): HistoricalDriverVersion[] {
    return this.historicalDriverVersions.filter(driver => driver.season === this.selectedHistoricalSeason && driver.constructorName === this.selectedHistoricalConstructorName).sort((a,b) => b.rating-a.rating || a.name.localeCompare(b.name));
  }
  get historicalPrincipalOptions(): HistoricalPrincipalVersion[] {
    return this.historicalPrincipalVersions.filter(item => item.season === this.selectedPrincipalSeason).sort((a,b) => b.rating-a.rating || a.name.localeCompare(b.name));
  }
  get historicalEngineOptions(): HistoricalEngineVersion[] {
    return this.historicalEngineVersions.filter(item => item.season === this.selectedEngineSeason).sort((a,b) => b.rating-a.rating || a.name.localeCompare(b.name));
  }
  /**
   * Added to race-weekend random seeds (weather, qualifying, race) so each season has its own weather and race luck.
   * Empty in 2026, the first career season, so races already run there keep their seeds.
   */
  get raceSeasonSeedSuffix(): string { return `${careerSeedSuffix(this.careerSaveId)}${this.seasonYear > 2026 ? `-${this.seasonYear}` : ''}`; }
  /** What the next circuit rewards: top speed, downforce, tyre wear, overtaking, Safety Car risk. */
  get nextCircuitProfile(): CircuitProfile { return this.circuitProfileForRace(this.nextRace); }
  get nextCircuitTraits(): string[] { return circuitProfiles.circuitTraits(this.nextCircuitProfile); }
  /** Meter values (0–100) and words for the circuit profile panel. */
  get nextCircuitMeters(): {label:string; value:number; text:string}[] {
    const p = this.nextCircuitProfile;
    const level = (value: number) => value >= 67 ? 'High' : value >= 34 ? 'Medium' : 'Low';
    const scale = (value: number, min: number, max: number) => Math.round(Math.max(4, Math.min(100, ((value - min) / (max - min)) * 100)));
    const wear = scale(p.tyreWear, 0.6, 1.9), passing = scale(p.overtaking, 0.2, 1.4), safetyCar = scale(p.safetyCar, 0.6, 1.9);
    return [
      {label:'Top speed', value:Math.max(4, p.power), text:level(p.power)},
      {label:'Downforce', value:Math.max(4, p.downforce), text:level(p.downforce)},
      {label:'Tyre wear', value:wear, text:level(wear)},
      {label:'Overtaking', value:passing, text:passing >= 67 ? 'Easy' : passing >= 34 ? 'Average' : 'Hard'},
      {label:'Safety Car risk', value:safetyCar, text:level(safetyCar)},
    ];
  }
  /** The team whose car the player's drivers race. */
  get playerCarTeamName(): string { return this.careerStarted ? this.selectedCareerConstructorName : (this.fantasyDriverAssets[0]?.constructorName ?? ''); }
  get playerCarCharacter(): CarCharacter { return this.teamCarCharacter(this.playerCarTeamName); }
  get recommendedPlayerWingLevel(): WingLevel { return circuitProfiles.recommendedWingLevel(this.playerCarCharacter, this.nextCircuitProfile, this.weekendForecast[2]?.rainChance ?? 0); }
  get effectiveWingLevel(): WingLevel { return this.wingLevelChoice === 'auto' ? this.recommendedPlayerWingLevel : this.wingLevelChoice; }
  /** Parc fermé: the wing level is fixed from the start of qualifying until the race is over. */
  get wingLevelLocked(): boolean { return this.liveRaceActive || this.qualifyingStage > 0 || this.qualifyingRound === this.nextRound; }
  get playerTrackFitSeconds(): number { return circuitProfiles.trackFitSeconds(this.playerCarCharacter, this.nextCircuitProfile, this.effectiveWingLevel); }
  get playerCarFitSummary(): string {
    const car = this.playerCarCharacter;
    const engine = car.engineSupplier ? `${car.engineSupplier} power unit` : 'Power unit';
    return `${engine}: ${this.carEdgeWord(car.powerEdge)} top speed. Aero: ${this.carEdgeWord(car.downforceEdge)} downforce.${this.nextEngineNote()}`;
  }
  /** The rival car that suits this circuit best with its engineer's wing level. */
  get bestSuitedRivalCar(): {team:string; fit:number} | null {
    const rivals = this.constructors.filter(team => !(this.careerStarted && team.name === this.selectedCareerConstructorName));
    return rivals.map(team => ({team:team.name, fit:this.trackFitFor(team.name, false)})).sort((a,b) => a.fit - b.fit)[0] ?? null;
  }
  /** Wing-level buttons, each with its expected lap-time effect against medium downforce. */
  get wingLevelOptions(): {key:WingLevelChoice; label:string; detail:string}[] {
    const car = this.playerCarCharacter, profile = this.nextCircuitProfile, rain = this.weekendForecast[2]?.rainChance ?? 0;
    const medium = circuitProfiles.wingLevelCost(car, profile, 'medium', rain);
    const recommended = this.recommendedPlayerWingLevel;
    const option = (key: WingLevel) => ({key, label:circuitProfiles.WING_SETUPS[key].label, detail:key === 'medium' ? 'Reference' : this.formatLapDelta(circuitProfiles.wingLevelCost(car, profile, key, rain) - medium) + ' vs medium'});
    return [{key:'auto', label:'Engineer’s choice', detail:circuitProfiles.WING_SETUPS[recommended].label}, option('low'), option('medium'), option('high')];
  }
  get wingLevelSummary(): string {
    const setup = circuitProfiles.WING_SETUPS[this.effectiveWingLevel];
    return `${setup.label}: ${setup.summary}`;
  }
  /**
   * The forecast as the team knows it today. The real chance of rain (trueWeekendForecast) decides each session;
   * the forecast for a later day is off by up to 9 points for every day still to come, so it firms up through the
   * weekend.
   */
  get weekendForecast(): ForecastDay[] {
    const now = this.weekendDayNow();
    return this.trueWeekendForecast.map((day, index) => {
      const ahead = index - now;
      if (ahead <= 0) return day;
      const random = this.hashRandom(`forecast-${this.seasonYear}-${this.nextRound}-${index}-${now}`);
      const rainChance = Math.max(0, Math.min(95, Math.round(day.rainChance + (random() * 2 - 1) * ahead * 9)));
      const condition = rainChance >= 55 ? 'Rain showers' : rainChance >= 32 ? 'Partly cloudy' : rainChance >= 17 ? 'Cloudy' : 'Sunny';
      const icon = rainChance >= 55 ? '🌧️' : rainChance >= 32 ? '⛅' : rainChance >= 17 ? '☁️' : '☀️';
      return { ...day, rainChance, condition, icon };
    });
  }
  /** The day of the race weekend the team is on: -1 before race week, 0 Friday, 1 Saturday, 2 Sunday. */
  weekendDayNow(): number {
    if (this.liveRaceActive || this.pendingRace || (this.qualifyingRound === this.nextRound && this.qualifyingResults.length)) return 2;
    if (this.qualifyingStage > 0) return 1;
    if (this.calendarDaysUntilRaceWeekend > 0) return -1;
    const practice = this.fridayPractice;
    return practice.year === this.seasonYear && practice.round === this.nextRound && practice.session >= 2 ? 1 : 0;
  }
  /** Whether a session is wet: rolled once per session from the real chance of rain that day. */
  sessionWet(session: 'fp1' | 'fp2' | 'fp3' | 'q'): boolean {
    const day = session === 'fp1' || session === 'fp2' ? 0 : 1;
    const chance = this.trueWeekendForecast[day]?.rainChance ?? 0;
    return this.hashRandom(`session-weather-${this.seasonYear}-${this.nextRound}-${session}`)() < chance / 100;
  }
  /** The real weather of the weekend: the chance of rain each day. */
  get trueWeekendForecast(): ForecastDay[] {
    // A repeatable in-game forecast for this round. The calendar has no exact race dates,
    // so this intentionally avoids presenting the values as a live real-world forecast.
    const base = this.raceTemperatures[Math.max(0, Math.min(this.nextRound - 1, this.raceTemperatures.length - 1))] ?? 24;
    const random = this.hashRandom(`weather-${this.nextRound}-${this.nextRace.name}-f1draft${this.raceSeasonSeedSuffix}`);
    const dayNames = ['Friday', 'Saturday', 'Sunday'];
    return dayNames.map((day, index) => {
      const rainChance = Math.round(random() * 75);
      const temperature = base + Math.round((random() - 0.5) * 6) - (rainChance >= 55 ? 2 : 0);
      const condition = rainChance >= 55 ? 'Rain showers' : rainChance >= 32 ? 'Partly cloudy' : rainChance >= 17 ? 'Cloudy' : 'Sunny';
      const icon = rainChance >= 55 ? '🌧️' : rainChance >= 32 ? '⛅' : rainChance >= 17 ? '☁️' : '☀️';
      return {day, icon, condition, temperature, rainChance};
    });
  }
  get briefingWeatherTitle(): string {
    const sunday = this.weekendForecast.find(day => day.day === 'Sunday');
    if (!sunday) return 'Forecast unavailable';
    return sunday.rainChance >= 55 ? 'Rain is a real possibility' : sunday.rainChance >= 32 ? 'Changeable conditions' : 'Mostly dry conditions';
  }
  get briefingWeatherAdvice(): string {
    const sunday = this.weekendForecast.find(day => day.day === 'Sunday');
    if (!sunday) return 'Keep an eye on the forecast before choosing tyres.';
    return sunday.rainChance >= 55 ? `Rain chance ${sunday.rainChance}%. Be ready to switch to intermediates or wets if the track changes.` : sunday.rainChance >= 32 ? `Rain chance ${sunday.rainChance}%. A flexible tyre plan may pay off.` : `Rain chance ${sunday.rainChance}%. Prioritise tyre life and a clean stint unless conditions change.`;
  }
  get briefingStrategyTitle(): string { return this.nextRound % 3 === 0 ? 'Protect tyre life' : this.nextRound % 3 === 1 ? 'Track position matters' : 'Watch the pit window'; }
  get briefingStrategyAdvice(): string { return this.nextRound % 3 === 0 ? 'Avoid spending all your tyre performance early. A late-race attack needs grip left.' : this.nextRound % 3 === 1 ? 'A clean qualifying lap and a strong launch can save time that is hard to recover on track.' : 'If you catch traffic or see a neutralisation, compare the pit-loss estimate before committing.'; }
  get showWeekendOverview(): boolean { return !this.liveRaceActive && this.qualifyingStage === 0; }
  get briefingRivalName(): string { return this.seasonRivalTeam || this.rivalConstructor?.name || 'Championship field'; }
  get briefingRivalAdvice(): string {
    const rival = this.seasonRivalTeam;
    if (!rival) return 'Complete a race to establish your first points benchmark.';
    const h2h = this.rivalHeadToHeadNow();
    const rivalPoints = this.constructorStandings.find(row => row.name === rival)?.points ?? 0;
    const gap = this.fantasyTotal - rivalPoints;
    const score = h2h.wins + h2h.losses ? `Head-to-head ${h2h.wins}–${h2h.losses}. ` : '';
    return `${score}${gap >= 0 ? `${gap} points ahead of ${rival}.` : `${-gap} points behind ${rival}.`}${h2h.streakOwner === 'rival' && h2h.streak >= 2 ? ` They have beaten you ${h2h.streak} races running.` : h2h.streakOwner === 'you' && h2h.streak >= 2 ? ` You have beaten them ${h2h.streak} races running.` : ''}`;
  }

  get rivalConstructor(): {name:string;points:number} | null {
    const rows = this.constructorStandings;
    if (!rows.length) return null;
    return [...rows].sort((a,b) => Math.abs(a.points - this.fantasyTotal) - Math.abs(b.points - this.fantasyTotal))[0] ?? null;
  }
  get seasonObjectiveTitle(): string { return this.currentWeekendGoal()?.title ?? 'Score your first points'; }
  get seasonObjectiveAdvice(): string { const goal = this.currentWeekendGoal(); return goal ? `${goal.detail} Reward: ${this.formatGoalReward(goal)}.` : 'Score at least one point to get the season started.'; }

  get seasonRaceCount(): number { return this.calendar.length; }
  /** Organisation size used for running costs; older saves fall back to the team's car rating. */
  get organisationRating(): number { return this.teamOrganisationRating || this.selectedCareerConstructor?.rating || 80; }
  get organisationAnnualCost(): number { return teamCosts.annualOrganisationCost(this.organisationRating); }
  get organisationHeadcount(): number { return teamCosts.headcount(this.organisationRating); }
  get nextRound(): number { return Math.min(this.completedRaces.length + 1, this.seasonRaceCount); }
  get seasonComplete(): boolean { return this.completedRaces.length >= this.seasonRaceCount; }
  get draftComplete(): boolean { return this.fantasyRoster.length === 4; }
  get championshipStandings(): {name:string;points:number;fantasy?:boolean}[] { const constructors = this.careerStarted && this.selectedCareerConstructorName ? this.constructorStandings.filter(row => row.name !== this.selectedCareerConstructorName) : this.constructorStandings; return [...constructors, {name:this.teamName || 'My Team',points:this.fantasyTotal,fantasy:true}].sort((a,b)=>b.points-a.points || a.name.localeCompare(b.name)); }
  get finalFantasyStanding(): {position:number; points:number} | null { const standing = this.championshipStandings.findIndex(item => item.fantasy); return standing < 0 ? null : {position:standing + 1, points:this.fantasyTotal}; }
  get raceSummaryTopThree(): Result[] {
    if (!this.lastRaceSummary) return [];
    return [...(this.lastRaceSummary.results ?? []), ...(this.lastRaceSummary.fantasyResults ?? [])]
      .filter(result => result.position > 0 && !/retired|dnf|disqualified/i.test(result.status ?? ''))
      .sort((a, b) => a.position - b.position).slice(0, 3);
  }
  get racePodiumStory(): PodiumStory | null { const race = this.lastRaceSummary; return race ? podiumStory(race.name, [...(race.results ?? []), ...(race.fantasyResults ?? [])], name => this.driverVoice(name)) : null; }
  get racePodiumPenalties(): string[] { return (this.lastRaceSummary?.raceEvents ?? []).filter(event => event.startsWith('STEWARDS: ')).map(event => event.slice(10)); }
  get strategyRaceLaps(): number { return this.circuitRaceLaps(this.nextRace.name); }
  get strategyPitLapOne(): number {
    // Unless the player sets a lap, stop on the quickest lap for this circuit, forecast and wing level.
    const startTyre = ['Soft','Medium','Hard'].includes(this.strategyChartStartingTyre) ? this.strategyChartStartingTyre as lapPace.DryCompound : undefined;
    const fallback = lapPace.bestOneStopLap(this.strategyRaceLaps, this.strategyWearFactor, startTyre);
    return this.clampStrategyLap(this.strategyCustomLap(this.customStrategyPitLapOne) || fallback, 2, Math.max(2, this.strategyRaceLaps - 2));
  }
  set strategyPitLapOne(value: number) { this.claimStrategyPlan(); this.customStrategyPitLapOne = this.clampStrategyLap(Number(value) || 2, 2, Math.max(2, this.strategyRaceLaps - 2)); }
  get strategyPitLapTwoA(): number {
    const fallback = Math.round(this.strategyRaceLaps * 0.29);
    return this.clampStrategyLap(this.strategyCustomLap(this.customStrategyPitLapTwoA) || fallback, Math.max(2, this.strategyRaceLaps - 2 * this.strategyMaxStint), Math.min(this.strategyMaxStint, Math.max(2, this.strategyRaceLaps - 4)));
  }
  /** The most laps one set of tyres may do in the next race; no limit at most circuits. */
  get strategyMaxStint(): number { return this.nextCircuitProfile.maxStint ?? Number.POSITIVE_INFINITY; }
  set strategyPitLapTwoA(value: number) {
    this.claimStrategyPlan();
    this.customStrategyPitLapTwoA = this.clampStrategyLap(Number(value) || 2, 2, Math.max(2, this.strategyRaceLaps - 4));
    if (this.customStrategyPitLapTwoB && this.customStrategyPitLapTwoB < this.customStrategyPitLapTwoA + 2) this.customStrategyPitLapTwoB = Math.min(this.strategyRaceLaps - 1, this.customStrategyPitLapTwoA + 2);
  }
  get strategyPitLapTwoB(): number {
    const fallback = Math.round(this.strategyRaceLaps * 0.65);
    const min = Math.max(this.strategyRaceLaps - this.strategyMaxStint, Math.min(this.strategyRaceLaps - 1, this.strategyPitLapTwoA + 2));
    return this.clampStrategyLap(this.strategyCustomLap(this.customStrategyPitLapTwoB) || fallback, min, Math.max(min, Math.min(this.strategyPitLapTwoA + this.strategyMaxStint, this.strategyRaceLaps - 1)));
  }
  set strategyPitLapTwoB(value: number) {
    this.claimStrategyPlan();
    const min = Math.min(this.strategyRaceLaps - 1, this.strategyPitLapTwoA + 2);
    this.customStrategyPitLapTwoB = this.clampStrategyLap(Number(value) || min, min, Math.max(min, this.strategyRaceLaps - 1));
  }
  /** Seconds between the one-stop and the two-stop plan. */
  get strategyPlanGap(): number { return Math.abs(this.strategyOneStopTotal - this.strategyTwoStopTotal); }
  get strategyOneStopTitle(): string { return `${this.strategyPlanTyres('one').join(' → ')} · pit lap ${this.strategyPitLapOne}`; }
  get strategyTwoStopTitle(): string { return `${this.strategyPlanTyres('two').join(' → ')} · laps ${this.strategyPitLapTwoA} & ${this.strategyPitLapTwoB}`; }
  get strategyOneStopSummary(): string { const [first, second] = this.strategyPlanTyres('one'); return `One pit stop on lap ${this.strategyPitLapOne}: ${first.toLowerCase()} tyres to the stop, then ${second.toLowerCase()} to the finish.`; }
  get strategyTwoStopSummary(): string { return `Two stops on laps ${this.strategyPitLapTwoA} and ${this.strategyPitLapTwoB}: three shorter stints on younger tyres, for one extra trip through the pit lane.`; }
  /** How fast tyres age in the strategy planner: forecast temperature, circuit and the weekend wing level. */
  /** Tyre wear the race plan works with. Without long runs on Friday it is the team's guess, a few per cent off. */
  get strategyWearFactor(): number { return lapPace.trackTemperatureFactor(this.weekendForecast[2]?.temperature ?? 25) * this.nextCircuitProfile.tyreWear * circuitProfiles.WING_SETUPS[this.effectiveWingLevel].tyreWear * this.tyreReadError(); }
  get strategyOneStopTotal(): number { return this.strategyTotalLoss('one'); }
  get strategyTwoStopTotal(): number { return this.strategyTotalLoss('two'); }
  get weekendDebrief(): {good:string[]; bad:string[]; tip:string} {
    const race=this.lastRaceSummary; if(!race) return {good:[],bad:[],tip:'Review the strategy and look for a chance to improve next weekend.'};
    const all=[...(race.fantasyResults??[])]; const good:string[]=[]; const bad:string[]=[];
    for(const d of all){ const q=(race.qualifying??[]).find(x=>x.name===d.name); if(q && d.position<q.position) good.push(`${d.name} gained ${q.position-d.position} position${q.position-d.position===1?'':'s'} compared with qualifying.`); else if(q && d.position>q.position) bad.push(`${d.name} lost ${d.position-q.position} position${d.position-q.position===1?'':'s'} from the starting grid.`); if((d.pitStops??0)>=2) good.push(`${d.name} completed ${d.pitStops} pit stops; check the pace benefit against pit-lane time.`); }
    const events=race.raceEvents??[]; if(events.some(e=>/safety car|virtual safety car|VSC/i.test(e))) good.push('A Safety Car or VSC affected the strategy window; review the race-control log for the decision.');
    if(events.some(e=>/slow pit|pit stop.*lost|pit lane/i.test(e))) bad.push('A pit-stop or pit-lane event may have cost time; review the race-control log.');
    if(events.some(e=>/completes an aggressive overtake/i.test(e))) good.push('Race pace translated into at least one completed overtake; the race log records the move.'); if(events.some(e=>/locks up/i.test(e))) bad.push('A lock-up was recorded; the affected lap lost time in the simulation.'); if(!good.length) good.push(`Your team scored ${race.fantasyPoints} team points this weekend.`); if(!bad.length) bad.push('No clear strategy or execution mistake was recorded by the simulation.');
    // How the car and wing level suited the circuit comes first: it explains much of the weekend's pace.
    const setupEvent=events.find(e=>e.startsWith('SETUP: ')); const setupText=setupEvent?.replace(/^SETUP: /,'');
    if(setupText&&/does not suit/.test(setupText)) bad.unshift(setupText); else if(setupText&&/ suits /.test(setupText)) good.unshift(setupText);
    return {good:[...new Set(good)].slice(0,2),bad:[...new Set(bad)].slice(0,2),tip:bad.some(x=>/position/.test(x))?'Compare predicted pace and pit-stop timing before choosing next weekend’s strategy.':'Keep reviewing stint pace and Safety Car opportunities; avoid changing strategy without a clear time gain.'};
  }
  get seasonAwards(): {icon:string; title:string; winner:string; detail:string}[] {
    if (!this.completedRaces.length) return [];
    const driverStats = this.fantasyDriverAssets.map(asset => ({asset, stats:this.seasonDriverStats(asset)}));
    const bestDriver = [...driverStats].sort((a,b) => b.stats.points-a.stats.points || b.stats.wins-a.stats.wins)[0];
    const mostWins = mostRaceWins(this.completedRaces);
    const bestWeekend = this.analysisBestRace;
    const allFantasyResults = this.completedRaces.flatMap(race => race.fantasyResults ?? []);
    const podiumCount = allFantasyResults.filter(result => result.position > 0 && result.position <= 3).length;
    const raceCount = this.completedRaces.length;
    return [
      constructorsAward(this.championshipStandings, this.teamName || 'My Team', raceCount, this.seasonRaceCount, this.seasonComplete),
      {icon:'🏎️', title:'Top team driver', winner:bestDriver ? (bestDriver.asset.displayName || bestDriver.asset.name) : 'Awaiting results', detail:bestDriver ? `${bestDriver.stats.points} points · ${bestDriver.stats.wins} win${bestDriver.stats.wins===1?'':'s'}` : 'Race results will decide this award'},
      {icon:'🥇', title:'Most race wins', winner:mostWins ? mostWins.names.join(' & ') : 'Awaiting results', detail:mostWins ? `${mostWins.wins} win${mostWins.wins===1?'':'s'}${mostWins.names.length>1?' each':''}${mostWins.teams.length ? ` · ${mostWins.teams.join(' & ')}` : ''}` : 'Race results will decide this award'},
      {icon:'📈', title:'Best team weekend', winner:bestWeekend ? bestWeekend.name : 'No race completed', detail:bestWeekend ? `${bestWeekend.fantasyPoints} team points · Round ${bestWeekend.round}` : 'Your strongest round will appear here'},
      {icon:'🌟', title:'Team podiums', winner:`${podiumCount} podium${podiumCount===1?'':'s'}`, detail:`Top-three finishes by your drivers across ${raceCount} rounds`}
    ];
  }
  /** The next Grand Prix; once the season is complete, the final one (so screens never read an empty slot). */
  get nextRace(): {name:string;country:string;circuit:string} { return this.calendar[Math.max(0,Math.min(this.completedRaces.length,this.calendar.length-1))]; }
  get latestRace(): Race | undefined { return this.completedRaces[this.completedRaces.length - 1]; }
  // Merge real and fantasy entries into one visible table and give every displayed row
  // a unique rank. The source positions/points remain independent for their respective
  // championships; the displayed rank is the row's order in this combined view.
  get latestRaceDisplayResults(): Result[] {
    if (!this.latestRace) return [];
    return [...this.latestRace.results, ...(this.latestRace.fantasyResults ?? [])].sort((a, b) => a.position - b.position);
  }
  get qualifyingStageLabel(): string { return ['Not started', 'Q1', 'Q2', 'Q3'][this.qualifyingStage] ?? 'Complete'; }
  get currentQualifyingSessionResults(): Result[] { return [...this.qualifyingSessionResults].sort((a,b)=>a.position-b.position); }
  get qualifyingFantasyDisplayResults(): Result[] { return this.qualifyingDisplayResults.filter(result => result.fantasy); }
  get qualifyingDisplayResults(): Result[] {
    return this.mergeQualifyingResults(this.qualifyingResults, this.fantasyQualifyingResults);
  }
  get fantasyDriverAssets(): FantasyAsset[] { return this.fantasyRoster.filter(asset => asset.type.startsWith('DRIVER')); }
  get fantasyTotal(): number { return this.completedRaces.reduce((sum, race) => sum + race.fantasyPoints, 0); }
  get bestFantasyFinish(): {position:number; driverName:string; raceName:string; round:number} | null {
    const finishes = this.completedRaces.flatMap(race => (race.fantasyResults ?? []).map(result => ({position:result.position, driverName:result.name, raceName:race.name.replace(/ Grand Prix$/, ''), round:race.round}))).filter(result => result.position > 0);
    return finishes.sort((a,b) => a.position-b.position || a.round-b.round)[0] ?? null;
  }
  get analysisAveragePoints(): number { return this.completedRaces.length ? this.fantasyTotal / this.completedRaces.length : 0; }
  get analysisPodiums(): number { return this.completedRaces.reduce((sum, race) => sum + (race.fantasyResults ?? []).filter(result => result.position > 0 && result.position <= 3 && !/DNF|retired/i.test(result.status || '')).length, 0); }
  get analysisPodiumRate(): number { const entries = this.completedRaces.reduce((sum, race) => sum + (race.fantasyResults ?? []).length, 0); return entries ? this.analysisPodiums / entries * 100 : 0; }
  get analysisTotalOvertakes(): number { return this.completedRaces.reduce((sum, race) => sum + (race.overtakes ?? 0), 0); }
  get analysisRaceControlEvents(): number { return this.completedRaces.reduce((sum, race) => sum + (race.raceEvents?.length ?? 0), 0); }
  get analysisBestRace(): Race | null { return this.completedRaces.length ? this.completedRaces.reduce((best, race) => race.fantasyPoints > best.fantasyPoints ? race : best) : null; }
  get analysisWorstRace(): Race | null { return this.completedRaces.length ? this.completedRaces.reduce((worst, race) => race.fantasyPoints < worst.fantasyPoints ? race : worst) : null; }
  get historicalRaceDisplayResults(): Result[] {
    if (!this.selectedHistoryRace) return [];
    return [...this.selectedHistoryRace.results, ...(this.selectedHistoryRace.fantasyResults ?? [])].sort((a,b) => a.position-b.position);
  }
  get historicalQualifyingDisplayResults(): Result[] {
    if (!this.selectedHistoryRace) return [];
    return this.mergeQualifyingResults(this.selectedHistoryRace.qualifying ?? [], this.selectedHistoryRace.fantasyQualifying ?? []);
  }
  get constructorStandings(): {name:string;points:number}[] {
    const totals = this.constructors.map(team => ({name:team.name, points:this.completedRaces.reduce((sum,race) => sum + race.results.filter(r => r.team === team.name).reduce((p,r) => p + r.points,0),0)}));
    return totals.sort((a,b) => b.points-a.points || a.name.localeCompare(b.name));
  }
  get driverStandings(): {name:string;team:string;points:number;fantasy?:boolean;note?:string}[] {
    // In a career a driver takes their points along: to another team, to yours, and while somebody else has the seat.
    const scores = seasonScores(this.completedRaces, this.careerStarted);
    const fantasyDrivers = this.fantasyDriverAssets.map(asset => ({name:asset.displayName ?? asset.name,team:this.teamName || 'My Fantasy Team',fantasy:true,points:(this.careerStarted ? scores.get(asset.displayName ?? asset.name)?.points : this.fantasyDriverPoints(asset.displayName ?? asset.name)) ?? 0}));
    // A drafted real-world driver is represented by their fantasy-seat entry in this table,
    // rather than appearing a second time under their original constructor. This keeps the
    // displayed championship at the real grid size while preserving independent fantasy scoring.
    const fantasyNames = new Set(this.fantasyDriverAssets.flatMap(asset => [asset.name, asset.displayName || asset.name]).map(name => name.trim().toLocaleLowerCase()));
    // Winter moves belong to the next season: a finished season keeps the team a driver last raced for.
    const teamInTable = (name: string, now: string): string => { const last = scores.get(name); return this.careerStarted && this.seasonComplete && last && !last.own ? last.team : now; };
    const realDrivers = this.constructors.flatMap(team => team.drivers.filter(driver => !fantasyNames.has(driver.name.trim().toLocaleLowerCase())).map(driver => ({name:driver.name,team:teamInTable(driver.name, team.name),fantasy:false,points:scores.get(driver.name)?.points ?? 0})));
    const listed = new Set([...realDrivers, ...fantasyDrivers].map(row => row.name.trim().toLocaleLowerCase()));
    const withoutSeat = this.careerStarted ? [...scores].filter(([name]) => !listed.has(name.trim().toLocaleLowerCase())).map(([name,score]) => ({name,team:score.own ? this.teamName || 'My Team' : score.team,fantasy:false,points:score.points,note:standingsNote(name, this.completedRaces)})) : [];
    return [...realDrivers, ...fantasyDrivers, ...withoutSeat].sort((a,b) => b.points-a.points || a.name.localeCompare(b.name) || Number(!!a.fantasy)-Number(!!b.fantasy));
  }
  get dataCentreDriverOptions(): {name:string;team:string;rating:number;fantasy:boolean}[] {
    const fantasyNames=new Set(this.fantasyDriverAssets.flatMap(asset=>[asset.name,asset.displayName||asset.name]).map(name=>name.trim().toLowerCase()));
    const real=this.constructors.flatMap(team=>team.drivers.filter(driver=>!fantasyNames.has(driver.name.trim().toLowerCase())).map(driver=>({name:driver.name,team:team.name,rating:driver.rating,fantasy:false})));
    const fantasy=this.fantasyDriverAssets.map(asset=>({name:asset.displayName||asset.name,team:this.teamName||'My Team',rating:asset.rating,fantasy:true}));
    return [...fantasy,...real];
  }
  get dataCentreSelectedDrivers(): {name:string;team:string;rating:number;fantasy:boolean;points:number;wins:number;podiums:number;attributes:Record<string,number>}[] {
    const options=this.dataCentreDriverOptions;
    const a=options.find(item=>item.name===this.dataCentreDriverA)||options[0];
    const b=options.find(item=>item.name===this.dataCentreDriverB)||options.find(item=>item.name!==a?.name)||options[1];
    return [a,b].filter((item,index,all):item is NonNullable<typeof item>=>!!item&&all.findIndex(other=>other?.name===item.name)===index).map(item=>{
      const rows=this.driverStandings.filter(row=>row.name===item.name);
      const fantasy=item.fantasy;
      const raceResults=this.completedRaces.flatMap(race=>[...(race.results||[]),...(race.fantasyResults||[])]).filter(result=>result.name===item.name);
      return { ...item, points:rows.reduce((sum,row)=>sum+row.points,0), wins:raceResults.filter(result=>result.position===1).length, podiums:raceResults.filter(result=>result.position<=3&&result.position>0).length, attributes:{qualifying:this.driverAttributeValue(item.name,'qualifying',item.rating),racePace:this.driverAttributeValue(item.name,'racePace',item.rating),consistency:this.driverAttributeValue(item.name,'consistency',item.rating),racecraft:this.driverAttributeValue(item.name,'racecraft',item.rating),tyreManagement:this.driverAttributeValue(item.name,'tyreManagement',item.rating),wetWeather:this.driverAttributeValue(item.name,'wetWeather',item.rating)} };
    });
  }
  get dataCentreSelectedTeams(): Constructor[] {
    const a=this.constructors.find(team=>team.name===this.dataCentreTeamA)||this.constructors[0];
    const b=this.constructors.find(team=>team.name===this.dataCentreTeamB)||this.constructors.find(team=>team.name!==a?.name)||this.constructors[1];
    return [a,b].filter((team,index,all):team is Constructor=>!!team&&all.findIndex(other=>other?.name===team.name)===index);
  }
  /** The top of the final table, and always your own team with its real position. */
  get finalConstructorRows(): {position:number;name:string;points:number;fantasy?:boolean}[] { return this.championshipStandings.map((row,index)=>({...row,position:index+1})).filter(row=>row.position<=5||row.fantasy); }
  get careerHqDriverLeaderboard(): {position:number;name:string;team:string;points:number;fantasy?:boolean;note?:string}[] {
    const rows=this.driverStandings;
    const selected=[...rows.slice(0,6),...rows.filter(row=>row.fantasy)];
    const unique=Array.from(new Map(selected.map(row=>[`${row.name}|${row.team}`,row])).values());
    return unique.sort((a,b)=>b.points-a.points||a.name.localeCompare(b.name)).map(row=>({...row,position:rows.findIndex(item=>item.name===row.name&&item.team===row.team)+1}));
  }
  /** The managed team's row in the constructors' leaderboard. */
  get playerConstructorStanding() { return this.careerHqConstructorLeaderboard.find(standing => standing.fantasy) ?? null; }
  get careerHqConstructorLeaderboard(): {position:number;name:string;points:number;fantasy?:boolean}[] {
    const rows=this.championshipStandings;
    const selected=[...rows.slice(0,5),...rows.filter(row=>row.fantasy)];
    const unique=Array.from(new Map(selected.map(row=>[row.name,row])).values());
    return unique.sort((a,b)=>b.points-a.points||a.name.localeCompare(b.name)).map(row=>({...row,position:rows.findIndex(item=>item.name===row.name)+1}));
  }
  get careerHqNewsFeed(): {kind:'development'|'confirmed'|'rumour';tag:string;headline:string;detail:string;source:string;when:string}[] {
    const items:{kind:'development'|'confirmed'|'rumour';tag:string;headline:string;detail:string;source:string;when:string;order:number}[]=[];
    for(const project of this.developmentProjects){
      const pack=this.projectPackage(project);if(!pack)continue;
      items.push({kind:'development',tag:'R&D UPDATE',headline:`${pack.name}: ${Math.round(this.projectProgressPercent(project))}% complete`,detail:`${this.partStatus(project)}. ${project.onlyOne ? 'Both cars have it after the next race.' : `The part can be on the car in about ${this.developmentDaysRemaining(project)} days if it passes its test.`}`,source:'Team engineering',when:`${this.seasonYear} · Round ${this.nextRound}`,order:1000+project.progress});
    }
    for(const report of this.developmentReports.slice(0,2))items.push({kind:'development',tag:'UPGRADE INSTALLED',headline:`${report.packageName} reaches the car`,detail:`${report.statLabel||'Car capability'} changed from ${Math.round(report.beforeStat??0)} to ${Math.round(report.afterStat??0)}. ${report.replacedPackage?`It replaces ${report.replacedPackage}.`:'A new technical package has been installed.'}`,source:'Technical department',when:`${report.year} · Round ${report.round}`,order:900+report.year*30+report.round});
    for(const news of this.academyNews.slice(0,2))items.push({kind:'confirmed',tag:'DRIVER ACADEMY',headline:news.message,detail:'An update from the junior and reserve driver programme.',source:'Academy desk',when:`${news.year} · Round ${news.round}`,order:800+news.year*30+news.round});
    for(const story of this.driverMarketNews.slice(0,2))items.push({kind:'confirmed',tag:'DRIVER MARKET',headline:story,detail:'A confirmed development in the simulated driver market.',source:'Paddock wire',when:`${this.seasonYear} · Round ${this.nextRound}`,order:700});
    const teams=this.constructors.filter(team=>team.name!==this.selectedCareerConstructorName);
    const prospects=[...this.academyProspects,...this.academyRoster,...this.careerDriverMarket.filter(driver=>driver.currentTeam==='Free Agent').map(driver=>({name:driver.name})),...this.constructors.flatMap(team=>team.drivers).filter(driver=>!this.fantasyDriverAssets.some(asset=>(asset.displayName||asset.name)===driver.name)).map(driver=>({name:driver.name}))];
    if(teams.length&&prospects.length){
      const seed=this.hash(`${this.careerSaveId}|hq-press-rumour|${this.seasonYear}|${this.nextRound}`);
      const team=teams[seed%teams.length];const prospect=prospects[Math.floor(seed/Math.max(1,teams.length))%prospects.length];
      items.push({kind:'rumour',tag:'JOURNALIST RUMOUR',headline:`${team.name} linked with ${prospect.name} in youth-driver move`,detail:`Paddock reporters believe ${team.name} could be monitoring the young driver’s progress. There is no confirmed agreement, and this story does not change any contract or team roster.`,source:'The Paddock Ledger · speculative',when:`${this.seasonYear} · Round ${this.nextRound}`,order:600});
    }
    if(teams.length){
      const seed=this.hash(`${this.careerSaveId}|hq-media-rival|${this.seasonYear}|${this.nextRound}`);const rival=teams[(seed>>>3)%teams.length];
      const profile=this.rivalTeamProfiles[rival.name]??this.defaultRivalProfile(rival.name,this.seasonYear);
      items.push({kind:'rumour',tag:'MEDIA SPECULATION',headline:`Questions raised over ${rival.name}’s next upgrade direction`,detail:`Journalists are debating whether the team will prioritise ${profile.focus==='aero'?'aerodynamics':profile.focus==='chassis'?'chassis performance':profile.focus==='engine'?'engine power':'reliability'} before the next development cycle. This is paddock speculation, not an official team announcement.`,source:'Grand Prix Journal · opinion',when:`${this.seasonYear} · Round ${this.nextRound}`,order:500});
    }
    return items.sort((a,b)=>b.order-a.order).slice(0,6).map(({order,...item})=>item);
  }
  get leader(): string { return this.constructorStandings[0]?.points ? this.constructorStandings[0].name : '—'; }
  get powerUnitNeedsAttention(): boolean { return this.fantasyDriverAssets.some(asset => { const state = this.powerUnitState(asset); return state.engineBroken || state.engineWearPercent >= 80; }); }
  get strategyPlannerDrivers(): RaceLapSnapshot['entries'] {
    return (this.liveRaceLapSnapshot?.entries ?? []).filter(entry => entry.fantasy && entry.status !== 'DNF').sort((a, b) => a.position - b.position);
  }
  get selectedStrategyEntry(): RaceLapSnapshot['entries'][number] | undefined {
    const drivers = this.strategyPlannerDrivers;
    return drivers.find(entry => entry.name === this.selectedStrategyDriver) ?? drivers[0];
  }
  get strategyLapsRemaining(): number { return Math.max(0, (this.pendingRace?.totalLaps ?? this.liveRaceLap) - this.liveRaceLap); }
  get strategyPlannerOptions(): StrategyPlanOption[] {
    const car = this.selectedStrategyEntry;
    if (!car || !this.pendingRace) return [];
    const remaining = this.strategyLapsRemaining;
    const snapshot = this.liveRaceLapSnapshot;
    const events = snapshot?.events.join(' ') ?? '';
    const neutralisation = this.neutralisationOnLap(this.pendingRace, this.liveRaceLap);
    const neutralised = !!neutralisation;
    const wet = this.rainOnLap(this.pendingRace, this.liveRaceLap);
    const pitLoss = neutralised ? (neutralisation === 'SAFETY CAR' ? 13.5 : 16) : 22.8;
    const tyreGainPerLap = Math.max(0, Math.min(1.05, (car.tyreAge - 3) * 0.075 + Math.min(0.5, carDamage.repairablePace(car.damage))));
    const benefit = tyreGainPerLap * remaining;
    const rival = snapshot?.entries.find(entry => entry.position === car.position - 1 && entry.status !== 'DNF');
    const gap = rival ? this.gapSeconds(rival.gap, car.gap) : 0;
    const undercutChance = car.tyreAge >= 5 && remaining >= 4;
    const pitNet = pitLoss - benefit;
    const pitDelta = pitNet < -4 ? 1 : pitNet > 12 ? -1 : 0;
    const options: StrategyPlanOption[] = [
      { key:'pit', title:'Pit now', subtitle:`Estimated pit loss ${pitLoss.toFixed(1)}s`, netSeconds:pitNet, positionDelta:pitDelta, risk:neutralised ? 'Low' : pitNet < 0 ? 'Medium' : 'High', reason:carDamage.repairablePace(car.damage) ? 'A new front wing makes this stop worth more than fresh tyres alone.' : benefit > pitLoss ? 'Fresh tyres may repay the pit loss over the remaining laps.' : 'The remaining distance may be too short to recover the full pit-lane loss.', actionLabel:'BOX THIS LAP' },
      { key:'stay', title:'Stay out', subtitle:'Keep current track position', netSeconds:Math.max(0, tyreGainPerLap * Math.min(3, remaining)), positionDelta:0, risk:car.tyreAge >= 9 || car.damage?.length ? 'High' : 'Low', reason:car.tyreAge >= 8 ? 'Avoid the immediate stop, but degradation could grow if the stint is stretched.' : 'Preserves track position and delays the pit loss; reassess after another lap.', actionLabel:'STAY OUT' },
      { key:'undercut', title:'Try the undercut', subtitle:'Pit now and attack on fresh tyres', netSeconds:pitNet - (undercutChance ? Math.min(2.5, remaining * 0.45) : 0), positionDelta:undercutChance && gap < 3 ? 1 : pitDelta, risk:undercutChance && gap < 3 ? 'Medium' : 'High', reason:undercutChance ? 'Tyre age and the gap to the car ahead create a possible undercut window.' : 'The tyre-age or race-distance window is weak, so the undercut is speculative.', actionLabel:'ATTEMPT UNDERCUT' },
      { key:'overcut', title:'Try the overcut', subtitle:'Stay out and push before stopping', netSeconds:Math.max(-1.5, tyreGainPerLap * Math.min(2, remaining) - (car.tyreAge >= 9 ? 2.5 : 0)), positionDelta:car.tyreAge < 8 && remaining > 3 ? 1 : 0, risk:car.tyreAge >= 9 ? 'High' : 'Medium', reason:'Works best if the current tyres still have pace and you can run in clear air while the rival pits.', actionLabel:'ATTEMPT OVERCUT' }
    ];
    if (wet) options.push({ key:'weather-pit', title:'Switch to intermediates', subtitle:'Weather-driven stop', netSeconds:pitLoss - (remaining > 3 ? 5 : 1), positionDelta:remaining > 3 ? 0 : -1, risk:/heavy rain|storm/i.test(events) ? 'Low' : 'Medium', reason:'The conditions suggest slicks may lose grip. The benefit depends on how wet the circuit becomes.', actionLabel:'BOX FOR INTERS' });
    return options;
  }
  get strategyImpactComparison(): { baselineTitle: string; bestTitle: string; bestNet: number; difference: number; explanation: string } | null {
    const options = this.strategyPlannerOptions;
    const stay = options.find(option => option.key === 'stay');
    if (!stay || options.length < 2) return null;
    const baselineSeconds = this.projectRemainingRaceSeconds('stay');
    const projections = options.map(option => ({ option, seconds: this.projectRemainingRaceSeconds(option.key) }));
    const ranked = projections.sort((a, b) => a.seconds - b.seconds);
    const best = ranked[0];
    if (!best) return null;
    const difference = best.seconds - baselineSeconds;
    const explanation = best.option.key === 'stay'
      ? 'The lap-by-lap projection favours staying out under the current snapshot. This is not a full race replay and cannot guarantee finishing positions. Reassess after another lap or if weather or neutralisation changes.'
      : difference < 0
        ? `${best.option.title} projects ${Math.abs(difference).toFixed(1)} seconds faster than staying out over the remaining laps, while accounting for likely rival pit windows and rejoin traffic.`
        : `${best.option.title} is the fastest projected alternative after modelling tyre wear, pit loss, rival pit windows and rejoin traffic, but it does not beat staying out in this snapshot.`;
    return { baselineTitle: stay.title, bestTitle: best.option.title, bestNet: best.seconds - baselineSeconds, difference, explanation };
  }

  /** Compare every car on a common race-time baseline with per-car tyre wear and likely stops. */
  get projectedFinishingOrder(): { name: string; currentPosition: number; projectedPosition: number; change: number; projectedGap: number; isSelected: boolean }[] {
    const snapshot = this.liveRaceLapSnapshot;
    const selected = this.selectedStrategyEntry;
    if (!snapshot?.entries?.length || !selected) return [];
    const laps = Math.max(0, this.strategyLapsRemaining);
    const neutralisation = this.pendingRace ? this.neutralisationOnLap(this.pendingRace, this.liveRaceLap) : '';
    const neutralised = !!neutralisation;
    const wet = !!this.pendingRace && this.rainOnLap(this.pendingRace, this.liveRaceLap);
    const selectedOption = this.strategyImpactComparison
      ? this.strategyPlannerOptions.find(option => option.title === this.strategyImpactComparison?.bestTitle)?.key ?? 'stay'
      : 'stay';
    const pitLoss = neutralised ? (neutralisation === 'SAFETY CAR' ? 13.5 : 16) : 22.8;
    const rows = snapshot.entries.filter(entry => entry.status !== 'DNF').map(entry => {
      const isSelected = entry.name === selected.name;
      const baseLap = Math.max(70, entry.baseLapSeconds ?? entry.lapSeconds ?? 90);
      let age = Math.max(0, entry.tyreAge ?? 0);
      let condition = Math.max(0, Math.min(100, entry.tyreConditionPercent ?? (100 - age * 5)));
      let total = Math.max(0, this.gapSeconds('0', entry.gap));
      let pitStops = Math.max(0, entry.pitStops ?? 0);
      const targetStops = laps >= 10 && pitStops === 0 ? 1 : pitStops;
      for (let lap = 1; lap <= laps; lap++) {
        const selectedPit = isSelected && ['pit', 'undercut', 'weather-pit'].includes(selectedOption) && lap === 1;
        const selectedOvercut = isSelected && selectedOption === 'overcut' && lap === Math.min(2, laps);
        // Rivals with old tyres and sufficient distance remaining are assigned a plausible single stop.
        const rivalLikelyPit = !isSelected && pitStops < targetStops && age + 1 >= 8 && laps - lap >= 3;
        const shouldPit = selectedPit || selectedOvercut || rivalLikelyPit;
        if (shouldPit) {
          total += pitLoss;
          pitStops += 1;
          age = 0;
          condition = 100;
        }
        const wearRate = wet ? 3.8 : 2.8;
        const adjustedWearRate = wearRate * (entry.fantasy && this.careerStarted ? this.developmentPackageWearMultiplier : 1);
        const degradation = Math.max(0, 100 - condition) * 0.025 + age * 0.045;
        const warmup = shouldPit ? 0.28 : 0;
        // Traffic is estimated from current proximity; it is deliberately bounded to avoid fake precision.
        const nearestPositionGap = Math.min(...snapshot.entries.filter(other => other.name !== entry.name && other.status !== 'DNF').map(other => Math.abs(other.position - entry.position)), 99);
        const traffic = nearestPositionGap <= 1 ? 0.18 : nearestPositionGap === 2 ? 0.07 : 0;
        const cleanAir = isSelected && selectedOption === 'overcut' && lap === 1 ? -0.2 : 0;
        total += baseLap + degradation + warmup + traffic + cleanAir;
        age += 1;
        condition = Math.max(0, condition - adjustedWearRate);
      }
      return { name: entry.name, currentPosition: entry.position, projectedTime: total, isSelected };
    }).sort((a, b) => a.projectedTime - b.projectedTime || a.currentPosition - b.currentPosition);
    const leaderTime = rows[0]?.projectedTime ?? 0;
    return rows.map((row, index) => ({
      name: row.name,
      currentPosition: row.currentPosition,
      projectedPosition: index + 1,
      change: row.currentPosition - (index + 1),
      projectedGap: Math.max(0, row.projectedTime - leaderTime),
      isSelected: row.isSelected
    }));
  }

  get recommendedStrategyKey(): StrategyPlanOption['key'] {
    const options = this.strategyPlannerOptions;
    if (!options.length) return 'stay';
    return [...options].sort((a, b) => (a.netSeconds + (a.risk === 'High' ? 2 : a.risk === 'Medium' ? 0.5 : 0)) - (b.netSeconds + (b.risk === 'High' ? 2 : b.risk === 'Medium' ? 0.5 : 0)))[0]?.key ?? 'stay';
  }

  get circuitPoints(): number[][] {
    const name = this.nextRace.name.toLowerCase();
    const layouts: { [key: string]: number[][] } = {
      'monaco': [[110,85],[180,75],[245,80],[300,105],[350,95],[390,120],[420,165],[390,190],[430,225],[470,220],[500,250],[470,285],[410,300],[350,280],[330,240],[280,225],[250,190],[210,200],[180,245],[130,250],[100,215],[115,170],[95,130]],
      'belgian': [[100,120],[155,95],[220,65],[290,75],[350,110],[400,145],[460,130],[510,155],[520,205],[470,235],[410,220],[360,245],[300,300],[230,315],[170,280],[135,230],[90,190],[120,155]],
      'italian': [[100,100],[220,100],[340,100],[450,100],[500,125],[500,165],[440,175],[390,165],[350,190],[390,220],[450,225],[500,250],[500,290],[450,315],[330,315],[210,315],[130,290],[110,250],[150,220],[220,220],[250,190],[220,160],[150,160],[100,140]],
      'japanese': [[120,90],[210,70],[300,95],[350,140],[320,175],[370,205],[450,185],[500,220],[470,270],[400,290],[350,265],[300,300],[230,290],[190,250],[220,205],[180,170],[130,185],[100,150]],
      'austrian': [[120,280],[180,230],[220,150],[300,85],[390,100],[480,150],[500,210],[440,250],[350,270],[260,300],[180,310]],
      'british': [[110,130],[160,80],[240,75],[280,110],[340,85],[400,105],[450,80],[510,110],[530,160],[490,195],[520,240],[480,285],[410,300],[350,275],[300,300],[240,270],[200,225],[150,230],[100,190]],
      'singapore': [[100,100],[220,100],[300,120],[400,100],[500,130],[520,180],[470,200],[490,250],[440,280],[350,270],[300,240],[230,260],[150,240],[100,200],[130,160],[100,130]],
      'bahrain': [[100,280],[130,220],[180,180],[160,120],[220,80],[300,90],[360,130],[430,110],[500,150],[510,210],[460,240],[400,220],[340,250],[270,260],[200,290],[140,310]],
      'saudi arabian': [[100,280],[130,220],[110,160],[150,110],[230,90],[300,110],[370,80],[440,100],[510,130],[500,170],[440,190],[470,230],[430,270],[350,250],[300,280],[230,260],[180,300]],
      'las vegas': [[100,110],[240,110],[420,110],[510,140],[510,190],[420,190],[330,190],[330,240],[450,240],[500,280],[420,310],[250,310],[140,280],[100,230],[180,230],[180,170],[100,170]],
      'miami': [[100,120],[220,90],[350,100],[480,90],[520,140],[490,190],[520,240],[470,290],[360,300],[270,270],[180,290],[110,250],[140,200],[100,160]],
      'canadian': [[100,100],[250,100],[400,100],[500,130],[500,190],[450,210],[380,200],[320,220],[270,200],[220,220],[150,220],[100,190],[130,150]],
      'dutch': [[150,100],[240,70],[330,100],[420,80],[490,130],[470,180],[510,220],[460,280],[380,300],[300,270],[230,300],[160,260],[110,200],[130,150]],
      'spanish': [[100,120],[180,80],[270,90],[330,120],[400,90],[490,120],[510,180],[470,230],[400,240],[350,210],[300,240],[240,230],[190,270],[120,240],[100,180]],
      'azerbaijan': [[100,120],[200,120],[300,120],[420,120],[500,150],[500,210],[430,220],[360,200],[300,220],[240,200],[180,220],[120,200],[100,160]],
      'qatar': [[100,110],[220,90],[340,100],[470,110],[510,160],[480,210],[500,260],[420,290],[320,280],[240,300],[150,270],[110,220],[140,170]],
      'abu dhabi': [[100,130],[200,100],[300,110],[390,90],[480,120],[510,170],[470,210],[420,230],[450,270],[400,300],[310,280],[250,250],[180,270],[120,230],[150,180]],
      'united states': [[100,120],[180,80],[260,100],[300,150],[350,100],[430,110],[500,150],[490,200],[430,230],[460,280],[390,300],[320,270],[260,300],[190,260],[130,220],[150,170]],
      'mexico city': [[110,100],[220,100],[330,100],[450,100],[500,140],[470,180],[400,190],[350,220],[400,250],[470,250],[500,290],[420,310],[320,300],[240,280],[180,300],[120,250],[150,200],[110,150]],
      'são paulo': [[100,110],[180,90],[260,110],[330,90],[410,120],[480,150],[500,210],[450,250],[390,220],[330,250],[260,230],[200,270],[130,250],[100,200],[150,170],[220,180],[260,150]],
      'chinese': [[100,120],[180,100],[260,120],[330,100],[420,110],[500,150],[500,210],[440,230],[380,210],[320,240],[250,220],[180,250],[120,220],[100,170]],
      'australian': [[120,100],[220,90],[320,100],[420,90],[500,130],[510,190],[470,230],[420,210],[370,240],[300,250],[240,220],[180,250],[120,210],[100,150]],
      'hungarian': [[120,120],[220,90],[320,110],[400,90],[480,130],[500,190],[450,240],[380,250],[330,220],[270,250],[210,230],[150,260],[110,210],[140,160]],
      'barcelona-catalunya': [[100,130],[190,90],[290,100],[370,80],[470,110],[510,160],[470,210],[410,200],[360,230],[290,220],[240,260],[170,250],[120,210],[140,170]]
    };
    const key = Object.keys(layouts).find(k => name.includes(k));
    return layouts[key ?? 'british'];
  }
  get circuitTrackPath(): string {
    const points = this.circuitPoints;
    return points.map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1]}`).join(' ') + ' Z';
  }
  get circuitStartLinePath(): string {
    const p = this.circuitPoints[0];
    return `M${p[0]-6} ${p[1]-12} L${p[0]+6} ${p[1]+12}`;
  }

  /** The lap being shown; before lights out, the starting grid. */
  get liveRaceLapSnapshot(): RaceLapSnapshot | undefined {
    const firstLap = this.pendingRace?.liveSnapshots?.[0];
    if (this.liveRaceLap < 1) return firstLap && startingGridSnapshot(firstLap);
    return this.pendingRace?.liveSnapshots?.[this.liveRaceLap - 1];
  }
  get liveRaceProgress(): number { return this.pendingRace?.totalLaps ? this.liveRaceLap / this.pendingRace.totalLaps * 100 : 0; }
  get livePitWallBrief(): { title: string; detail: string } {
    const cars = this.strategyPlannerDrivers;
    const car = cars.find(entry => entry.name === this.selectedStrategyDriver) ?? cars[0];
    if (!car) return { title: 'No active fantasy cars', detail: 'Your engineer will provide a strategy read when a drafted driver is running.' };
    const remaining = this.strategyLapsRemaining;
    if (this.pendingRace && this.liveRaceLap > 0 && !remaining) return { title: 'Chequered flag', detail: 'The race is over. Confirm the results to continue.' };
    const options = this.strategyPlannerOptions;
    const best = [...options].sort((a,b) => (a.netSeconds + (a.risk === 'High' ? 2 : a.risk === 'Medium' ? 0.5 : 0)) - (b.netSeconds + (b.risk === 'High' ? 2 : b.risk === 'Medium' ? 0.5 : 0)))[0];
    const tyreState = car.tyreConditionPercent == null ? `${car.tyreAge}-lap-old ${car.tyre} tyres` : `${Math.round(car.tyreConditionPercent)}% estimated tyre condition on ${car.tyre}`;
    if (this.pendingRaceDecision) return { title: `${this.pendingRaceDecision.title} · decision required`, detail: `${tyreState}. Resolve the race-control prompt before advancing to the next lap.` };
    if (remaining <= 3 && best?.key !== 'weather-pit') return { title: `${car.name}: bring it home`, detail: `${tyreState}. ${remaining} lap${remaining === 1 ? '' : 's'} to go: a stop no longer pays off.` };
    if (best && best.key !== 'stay') return { title: `${car.name}: ${best.title}`, detail: `${tyreState}. Engineer estimate: ${best.netSeconds > 0 ? '+' : ''}${best.netSeconds.toFixed(1)}s net time impact, ${best.risk.toLowerCase()} risk. Open pit options to compare alternatives.` };
    return { title: `${car.name}: stay out for now`, detail: `${tyreState}. Current estimates favour preserving track position; reassess if tyre wear, weather or a Safety Car changes.` };
  }
  get liveEngineerRecommendation(): { level: 'urgent' | 'opportunity' | 'monitor'; title: string; detail: string; action: string } | null {
    const snapshot = this.liveRaceLapSnapshot;
    if (!snapshot || this.liveRaceLap < 2) return null;
    const cars = snapshot.entries.filter(entry => entry.fantasy && entry.status !== 'DNF');
    if (this.pendingRace && this.neutralisationOnLap(this.pendingRace, snapshot.lap)) {
      return { level: 'opportunity', title: 'Safety Car: pit window open', detail: 'The pit-stop time loss is usually lower under neutralisation. Compare a stop now against staying out before committing.', action: 'COMPARE PIT OPTIONS' };
    }
    if (this.pendingRace && this.rainOnLap(this.pendingRace, snapshot.lap) && cars.some(car => car.tyre !== 'Intermediate' && car.tyre !== 'Wet')) {
      return { level: 'urgent', title: 'Weather watch: review tyre choice', detail: 'Conditions may be changing. Check the forecast and compare an immediate switch to intermediates or wets with staying on slicks.', action: 'REVIEW STRATEGY' };
    }
    const worn = cars.find(car => (car.tyreConditionPercent ?? 100) <= 42 && (this.pendingRace?.totalLaps ?? 0) - snapshot.lap >= 3);
    if (worn) {
      return { level: 'urgent', title: `${worn.name}: tyre degradation warning`, detail: `Tyre condition is down to ${Math.round(worn.tyreConditionPercent ?? 0)}% with ${Math.max(0, (this.pendingRace?.totalLaps ?? snapshot.lap) - snapshot.lap)} laps remaining. A stop may prevent further pace loss; check traffic and pit loss.`, action: 'COMPARE PIT OPTIONS' };
    }
    const undercut = snapshot.entries.filter(car => car.fantasy && car.status !== 'DNF' && car.position > 1 && car.tyreAge >= 5).find(car => {
      const ahead = snapshot.entries.find(entry => entry.status !== 'DNF' && entry.position === car.position - 1);
      return !!ahead && car.elapsedSeconds != null && ahead.elapsedSeconds != null && car.elapsedSeconds - ahead.elapsedSeconds >= 0 && car.elapsedSeconds - ahead.elapsedSeconds <= 2.5 && ahead.tyreAge >= car.tyreAge - 3;
    });
    if (undercut) {
      const ahead = snapshot.entries.find(entry => entry.status !== 'DNF' && entry.position === undercut.position - 1)!;
      const gap = (undercut.elapsedSeconds ?? 0) - (ahead.elapsedSeconds ?? 0);
      return { level: 'opportunity', title: `${undercut.name}: undercut opportunity`, detail: `${ahead.name} is only ${gap.toFixed(1)}s ahead and your tyres are ${undercut.tyreAge} laps old. Pitting now could gain time on fresh tyres, but traffic on rejoin is the key risk.`, action: 'COMPARE UNDERCUT' };
    }
    return { level: 'monitor', title: 'No clear strategic advantage yet', detail: 'The engineer is monitoring tyre life, gaps, weather and neutralisations. Reassess next lap as the picture changes.', action: 'REVIEW PIT OPTIONS' };
  }
  /** The last lap is done and the result waits to be saved. */
  get liveRaceOver(): boolean {
    if (!this.liveRaceActive || !this.pendingRace) return false;
    // Older saved races have no lap count: fall back to the circuit, never to zero.
    const totalLaps = this.pendingRace.totalLaps || this.circuitRaceLaps(this.pendingRace.name);
    return totalLaps > 0 && this.liveRaceLap >= totalLaps;
  }
  get liveFantasyPositions(): string {
    const entries = this.liveRaceLapSnapshot?.entries.filter(entry => entry.fantasy) ?? [];
    return entries.length ? entries.map(entry => `P${entry.position}`).join(' · ') : '—';
  }
  get autoRaceHandleActive(): boolean { return this.autoRaceHandle !== null; }
  /** Why a playing race is waiting, or '' when it is not. It never runs on while you are looking at something else. */
  get racePlaybackHold(): string {
    if (this.activeTab !== 'race') return 'The race waits while you are on another page.';
    if (this.strategyPlannerOpen) return 'The race waits while you review your pit options.';
    if (this.settingsPanelOpen || this.profilePanelOpen || this.notificationCenterOpen || this.commandPaletteOpen) return 'The race waits while a panel is open.';
    return typeof document !== 'undefined' && document.hidden ? 'The race waits until you come back.' : '';
  }
  /** The weather right now. Rain that is still to come is only shown as the forecast chance, never as a lap. */
  get liveWeatherLabel(): string {
    const race = this.pendingRace;
    if (!race) return 'Dry';
    if (this.rainOnLap(race, Math.max(1, this.liveRaceLap))) return /heavy/i.test(race.weather ?? '') ? 'Heavy rain' : 'Rain';
    return `Dry · ${race.forecastUsed?.[2]?.rainChance ?? 0}% chance of rain`;
  }
  get racePlaybackStatus(): string {
    if (this.pendingRaceDecision) return 'Your decision is needed.';
    if (this.liveRaceLap >= (this.pendingRace?.totalLaps ?? 0)) return '';
    if (!this.autoRaceHandleActive) return this.liveRaceLap === 0 ? 'Ready for lights out.' : 'Paused.';
    if (this.liveRaceLap === 0 && !this.racePlaybackHold) return 'The start lights are coming on.';
    return this.racePlaybackHold || 'Racing. The race stops when you have a decision to make.';
  }
  /** Overtakes completed up to the lap being shown, so the live header never reveals the final count. */
  /** Your own cars in the current live lap, shown above the timing tower so they never scroll out of view. */
  get liveOwnCars() { return (this.liveRaceLapSnapshot?.entries ?? []).filter(entry => entry.fantasy); }
  get liveOvertakesSoFar(): number { return (this.liveRaceLapSnapshot?.events ?? []).filter(event => /completes an aggressive overtake|overtakes .+ on lap \d+ after gaining time/i.test(event)).length; }
  get liveRaceEvents(): string[] {
    // The newest race event should be visible immediately without scrolling.
    return [...(this.liveRaceLapSnapshot?.events ?? [])].reverse();
  }
  get liveRaceControlEvent(): string | null {
    const events = this.liveRaceLapSnapshot?.events ?? [];
    const important = events.filter(event => /red flag|safety car|virtual safety car|\bvsc\b|yellow flag|yellow flags|rain starts|rain arrives|track clear|weather|intermediate tyres|wet conditions/i.test(event));
    return important.length ? important[important.length - 1] : null;
  }

  get careerWorldBriefingFeed(): {id:string;category:string;headline:string;detail:string}[] {
    const feed:{id:string;category:string;headline:string;detail:string}[]=[];
    this.careerWorldEvents.slice(0,8).forEach(event=>feed.push({id:event.id,category:event.kind.toUpperCase(),headline:event.title,detail:event.body}));
    this.sponsorMarketNews.slice(0,3).forEach((detail,index)=>feed.push({id:`sponsor-market-${index}-${detail.slice(0,24)}`,category:'SPONSOR MARKET',headline:'Commercial market update',detail}));
    this.sponsorNews.slice(0,3).forEach((detail,index)=>feed.push({id:`sponsor-news-${index}-${detail.slice(0,24)}`,category:'PARTNERS',headline:'Sponsor relationship update',detail}));
    this.paddockStaffMovements.slice(0,3).forEach((move,index)=>feed.push({id:`staff-move-${move.id||index}`,category:'PADDOCK MOVEMENT',headline:`${move.name} · ${move.toTeam}`,detail:`Moved from ${move.fromTeam} to ${move.toTeam} as ${this.staffRoleLabel(move.role)}.`}));
    this.careerRivalMindGames.slice(0,3).forEach((detail,index)=>feed.push({id:`rival-mindgame-${index}-${detail.slice(0,24)}`,category:'RIVAL TEAMS',headline:'Rival paddock statement',detail}));
    return feed.slice(0,16);
  }

  get activeCareerMediaPrompt(): CareerMediaPrompt | null { return this.careerMediaPrompts.find(prompt => prompt.id === this.selectedCareerMediaId) ?? this.careerMediaPrompts.find(prompt => !prompt.resolved) ?? this.careerMediaPrompts[0] ?? null; }
  get careerPoliticsUsedThisSeason(): boolean { return this.careerPoliticsDecisionYears.includes(this.seasonYear); }
  get careerJournalistProfiles():CareerJournalistProfile[] { return Object.values(this.careerJournalistRelationships).sort((a,b)=>b.interviews-a.interviews||a.name.localeCompare(b.name)); }
  get careerPressConferenceUsedThisRound():boolean { return this.careerPressConferenceRounds.includes(`${this.seasonYear}:${this.nextRound}`); }
  get historicalDriversForOffer(): HistoricalDriverVersion[] {
    if (!this.currentDriverOffer) return [];
    const picked = new Set(this.fantasyRoster.filter(asset => asset.type.startsWith('DRIVER')).map(asset => `${asset.name}|${asset.season}|${asset.constructorName}`));
    return this.historicalDriverVersions
      .filter(driver => driver.season === this.currentDriverOffer!.season && driver.constructorName === this.currentDriverOffer!.name && !picked.has(`${driver.name}|${driver.season}|${driver.constructorName}`))
      .sort((a,b) => b.rating-a.rating || a.name.localeCompare(b.name))
      .slice(0, 2);
  }
  /** Three seasons of strategic choices build technical expertise instead of resetting every January. */
  get regulationCycleForecast(): {year:number;title:string;category:UpgradeKey;description:string;status:'current'|'announced'|'projected';efficiency:number;major:boolean}[] {
    const current={...this.currentRegulation};
    const upcoming={...this.upcomingRegulation};
    const projectedA=this.generateRegulation(this.seasonYear+2,upcoming.title);
    const projectedB=this.generateRegulation(this.seasonYear+3,projectedA.title);
    return [current,upcoming,projectedA,projectedB].map((rule,index)=>({year:rule.year,title:rule.title,category:rule.category,description:rule.description,status:(index===0?'current':index===1?'announced':'projected') as 'current'|'announced'|'projected',efficiency:rule.efficiency,major:!!rule.major}));
  }
  get regulationAdaptationCost(): number {
    const facilitiesExpertise=this.recentTechnicalPlanCount('facilities');
    const disciplineExpertise=this.currentRegulation.category==='reliability'?this.recentTechnicalPlanCount('reliability'):this.currentRegulation.category==='aero'||this.currentRegulation.category==='chassis'?this.recentTechnicalPlanCount('performance'):0;
    const discount=Math.min(0.24,facilitiesExpertise*0.06+disciplineExpertise*0.04);
    // A team that buys its engine pays less for new engine rules than the manufacturer.
    const share=this.currentRegulation.major?carDesign.rebuildCost(this.selectedCareerConstructorName,this.currentRegulation.category as CarArea,this.engineSupplierOf(this.selectedCareerConstructorName))/carDesign.REBUILD_COST:1;
    return Math.round(this.currentRegulation.adaptationCost*share*(1-discount)/50_000)*50_000;
  }
  get regulationExpertiseSummary(): string {
    const facilities=this.recentTechnicalPlanCount('facilities');
    const discipline=this.currentRegulation.category==='reliability'?this.recentTechnicalPlanCount('reliability'):this.recentTechnicalPlanCount('performance');
    if(!facilities&&!discipline)return 'No recent technical-cycle investment is carrying over. Choose a rebuilding philosophy to build expertise for future rule changes.';
    const parts:string[]=[];
    if(facilities)parts.push(`Facilities expertise from ${facilities} recent season(s)`);
    if(discipline)parts.push(`${this.currentRegulation.category==='reliability'?'Reliability':'Performance'} expertise from ${discipline} recent season(s)`);
    return `${parts.join(' and ')} reduces this adaptation bill to ${this.regulationAdaptationCost.toLocaleString('en-GB')} EUR.`;
  }
  get canAdaptCurrentRegulation(): boolean { return this.careerStarted && this.currentRegulation.year > this.startSeason && !this.currentRegulation.adapted && !this.seasonComplete && !this.liveRaceActive && !this.pendingRace && this.qualifyingRound !== this.nextRound && !this.qualifyingStage && this.careerBudget >= this.regulationAdaptationCost && this.costCapLeft >= this.regulationAdaptationCost; }
  get managerJobSecurityScore(): number { return Math.max(0,Math.min(100,Math.round(this.boardConfidence*0.65+this.managerReputationScore*0.25+Math.max(0,10-this.boardPoorSeasons*5)))); }
  get managerJobSecurityLabel(): string { return this.careerDismissed?'Contract terminated':this.managerJobSecurityScore>=75?'Secure · board support strong':this.managerJobSecurityScore>=55?'Stable · results matter':this.managerJobSecurityScore>=35?'Under scrutiny · improve soon':'Critical · board intervention likely'; }
  get canResolveBoardGovernance(): boolean { return this.boardGovernanceStatus==='pending'&&!this.careerDismissed&&this.boardGovernanceYear===this.seasonYear; }
  get investorMandateLabel(): string { return ({growth:'Sporting growth',profitability:'Profitability first',rebuild:'Long-term rebuild'} as const)[this.investorMandate]; }
  get investorMandateStatusLabel(): string { return ({active:'In progress',met:'Met',missed:'Missed'} as const)[this.investorMandateStatus]; }
  get canHoldInvestorBriefing(): boolean { return this.careerStarted && !this.careerDismissed && !this.seasonComplete && this.completedRaces.length===0 && this.investorBriefingYear!==this.seasonYear && this.investorOfferStatus!=='pending' && this.ownershipSaleStatus!=='pending'; }
  get canOpenOwnershipSaleNegotiations(): boolean { return this.careerStarted && !this.careerDismissed && !this.seasonComplete && this.completedRaces.length===0 && this.ownershipSaleStatus!=='pending' && this.ownershipSaleStatus!=='completed' && this.investorOfferStatus!=='pending'; }
  get managerMidseasonReviewRound(): number { return Math.ceil(this.seasonRaceCount / 2); }
  get managerReputationScore(): number { const finishes=this.careerSeasonHistory.slice(-3).map(item=>item.finalPosition).filter((value):value is number=>typeof value==='number'); const finishScore=finishes.length?Math.round(finishes.reduce((sum,pos)=>sum+Math.max(0,100-(pos-1)*6),0)/finishes.length):50; return Math.max(0,Math.min(100,Math.round(this.boardConfidence*0.55+finishScore*0.3+this.teamReputation*0.15))); }
  get managerBoardPersonalityLabel(): string { return ({patient:'Patient builder',demanding:'Win-at-all-costs',commercial:'Commercial first'} as const)[this.managerBoardPersonality]; }
  get managerBoardPersonalityDescription(): string { return ({patient:'Rewards steady progress and gives a rebuilding project more time to mature.',demanding:'Expects immediate results. Missed targets hurt confidence more, but exceptional results earn greater praise.',commercial:'Balances results with financial stability. Running out of money weighs heavily on confidence.'} as const)[this.managerBoardPersonality]; }
  get managerReputationLabel(): string { return this.managerReputationScore>=80?'Elite paddock reputation':this.managerReputationScore>=65?'Highly regarded':this.managerReputationScore>=45?'Building credibility':'Needs a results turnaround'; }
  get commercialBoardAssessment(): {score:number;satisfaction:number;delivery:number;reputation:number;target:number;status:string} {
    const deals=this.sponsorContracts||[];
    const satisfaction=deals.length?Math.round(deals.reduce((sum,deal)=>sum+this.sponsorSatisfaction(deal),0)/deals.length):50;
    const plans=(this.sponsorActivationPlans||[]).filter(plan=>plan.year===this.seasonYear&&plan.status!=='planned');
    const delivery=plans.length?Math.round(plans.filter(plan=>plan.status==='delivered').length/plans.length*100):50;
    const reputation=Math.max(0,Math.min(100,Math.round(this.sponsorReputation||0)));
    const score=Math.max(0,Math.min(100,Math.round(satisfaction*.55+reputation*.25+delivery*.2)));
    return {score,satisfaction,delivery,reputation,target:65,status:score>=75?'Exceeding expectations':score>=55?'On track':'Commercial pressure'};
  }
  get boardGoalDescription(): string { return ({top10:"Finish in the top ten to meet the board's minimum sporting expectation.",top6:'Finish in the top six to demonstrate meaningful progress.',top3:'Finish in the top three to deliver a podium-level campaign.',title:"Win the constructors' championship. Anything less will put serious pressure on leadership."} as const)[this.boardSeasonGoal]; }

}

// The component's methods live in feature classes under ./features, grouped by area of the game.
// Their methods are copied onto AppComponent.prototype, and this declaration makes them part of its type.
export interface AppComponent extends
  NavigationFeature,
  DriverMarketFeature,
  SponsorContractsFeature,
  SponsorRelationsFeature,
  DriverDevelopmentFeature,
  DriverRelationsFeature,
  CalendarFeature,
  CareerMailFeature,
  PaddockRelationshipsFeature,
  CarDevelopmentFeature,
  RivalsAndLegacyFeature,
  CommercialDepartmentFeature,
  CommercialLeadershipFeature,
  StaffFeature,
  ContractsAndFinanceFeature,
  AcademyAndReservesFeature,
  GameSetupFeature,
  CloudSaveFeature,
  HistoricalDataFeature,
  WeekendAndStatsFeature,
  PowerUnitsFeature,
  RaceSimulationFeature,
  LiveRaceFeature,
  DriverMindsetFeature,
  RaceFinishFeature,
  CareerMediaFeature,
  QualifyingAndDraftFeature,
  SeasonRolloverFeature,
  BoardAndOwnershipFeature,
  PersistenceFeature,
  CircuitSetupFeature,
  CarSeasonFeature,
  ContractTalksFeature,
  AgentTalksFeature,
  CarStoriesFeature,
  OwnerStoriesFeature,
  StaffStoriesFeature,
  SponsorStoriesFeature,
  AcademyStoriesFeature,
  RareStoriesFeature,
  DriverStoriesFeature,
  StorylinesFeature,
  TransferRulesFeature,
  FridayPracticeFeature,
  DockFeature,
  RaceCommentaryFeature,
  WeekendGoalsFeature,
  HomeFeature,
  NewsFeature,
  PageHeroFeature,
  PitWallFeature,
  DriversPageFeature,
  MarketPageFeature,
  CarPageFeature,
  SponsorsPageFeature,
  SeasonPageFeature,
  DriverProfileFeature,
  StaffProfileFeature,
  TeamProfileFeature,
  DriverRelationshipsFeature {}

applyFeatures(AppComponent, [
  NavigationFeature,
  DriverMarketFeature,
  SponsorContractsFeature,
  SponsorRelationsFeature,
  DriverDevelopmentFeature,
  DriverRelationsFeature,
  CalendarFeature,
  CareerMailFeature,
  PaddockRelationshipsFeature,
  CarDevelopmentFeature,
  RivalsAndLegacyFeature,
  CommercialDepartmentFeature,
  CommercialLeadershipFeature,
  StaffFeature,
  ContractsAndFinanceFeature,
  AcademyAndReservesFeature,
  GameSetupFeature,
  CloudSaveFeature,
  HistoricalDataFeature,
  WeekendAndStatsFeature,
  PowerUnitsFeature,
  RaceSimulationFeature,
  LiveRaceFeature,
  DriverMindsetFeature,
  RaceFinishFeature,
  CareerMediaFeature,
  QualifyingAndDraftFeature,
  SeasonRolloverFeature,
  BoardAndOwnershipFeature,
  PersistenceFeature,
  CircuitSetupFeature,
  CarSeasonFeature,
  ContractTalksFeature,
  AgentTalksFeature,
  CarStoriesFeature,
  OwnerStoriesFeature,
  StaffStoriesFeature,
  SponsorStoriesFeature,
  AcademyStoriesFeature,
  RareStoriesFeature,
  DriverStoriesFeature,
  StorylinesFeature,
  TransferRulesFeature,
  FridayPracticeFeature,
  DockFeature,
  RaceCommentaryFeature,
  WeekendGoalsFeature,
  HomeFeature,
  NewsFeature,
  PageHeroFeature,
  PitWallFeature,
  DriversPageFeature,
  MarketPageFeature,
  CarPageFeature,
  SponsorsPageFeature,
  SeasonPageFeature,
  DriverProfileFeature,
  StaffProfileFeature,
  TeamProfileFeature,
  DriverRelationshipsFeature,
]);
