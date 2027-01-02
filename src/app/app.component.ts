import { BUILDINGS, newConditions, noBuildings, type BuildingKey } from './domain/buildings';
import { INBOX_CATEGORIES } from './domain/career-inbox';
import { CommonModule } from '@angular/common';
import { Component, HostListener, NgZone } from '@angular/core';
import { DriverNameLinksDirective, type DriverNameLinks } from './driver-name-links.directive';
import * as lapPace from './domain/lap-pace';
import { STAFF_JOBS } from './domain/staff-roles';
import { carSeconds, signedSeconds } from './domain/car-seconds';
import { LOCAL_BACKEND } from './local-backend';
import { HttpClient } from '@angular/common/http';
import { inject } from '@angular/core';
import type {
  Driver,
  Constructor,
  Result,
  RaceDecision,
  TeamRadioMessage,
  Race,
  PowerUnitState,
  QualifyingCandidate,
  FantasyAsset,
  HistoricalDriverVersion,
  HistoricalConstructorSeason,
  HistoricalPrincipalVersion,
  HistoricalEngineVersion,
  UpgradeKey,
  DevelopmentProject,
  FacilityTalk,
  DevelopmentReport,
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
  RivalTeamProfile,
  DriverContract,
  SponsorDeal,
  CareerMarketDriver,
  MarketCompetingOffer,
  PreContractAgreement,
  FiveDayAgendaItem,
  CalendarDecisionRecord,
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
  TechnicalRegulation } from './app.models';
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
import { HistoricalDataFeature } from './features/historical-data.feature';
import { WeekendAndStatsFeature } from './features/weekend-and-stats.feature';
import { PowerUnitsFeature } from './features/power-units.feature';
import { RaceSimulationFeature } from './features/race-simulation.feature';
import { DriverMindsetFeature } from './features/driver-mindset.feature';
import { DriverTraitsFeature } from './features/driver-traits.feature';
import { RaceHighlightsFeature } from './features/race-highlights.feature';
import { RaceMemoriesFeature } from './features/race-memories.feature';
import { RaceSoundFeature, savedSound } from './features/race-sound.feature';
import type { RaceMoment } from './domain/race-sounds';
import { LiveRaceFeature } from './features/live-race.feature';
import { RaceFinishFeature } from './features/race-finish.feature';
import { CareerMediaFeature } from './features/career-media.feature';
import { QualifyingAndDraftFeature } from './features/qualifying-and-draft.feature';
import { SeasonRolloverFeature } from './features/season-rollover.feature';
import { BoardAndOwnershipFeature } from './features/board-and-ownership.feature';
import { PersistenceFeature } from './features/persistence.feature';
import { CareersFeature } from './features/careers.feature';
import { browserShelf } from './domain/career-shelf';
import type { CareerShelf } from './domain/careers';
import { CircuitSetupFeature } from './features/circuit-setup.feature';
import { CarSeasonFeature } from './features/car-season.feature';
import * as carDesign from './domain/car-design';
import type { CarDesign } from './domain/car-design';
import type { FittedPart, PartChoice } from './domain/car-parts';
import { newWorkPlan, type WorkPlan } from './domain/next-car';
import { ContractTalksFeature } from './features/contract-talks.feature';
import { AgentTalksFeature } from './features/agent-talks.feature';
import { AwardsEveningFeature } from './features/awards-evening.feature';
import { FlightFeature, type Flight } from './features/flight.feature';
import { FilmsFeature, type Film } from './features/films.feature';
import { newAwardsEvening, type AwardsEvening } from './domain/awards-evening';
import { HomeRaceFeature } from './features/home-race.feature';
import { RaceEveningFeature } from './features/race-evening.feature';
import { FansFeature } from './features/fans.feature';
import { noFanState, type FanState } from './domain/fans';
import { RivalPrincipalsFeature } from './features/rival-principals.feature';
import { noRivalPrincipals, type RivalPrincipals } from './domain/rival-principals';
import { noHomeChoices, type HomeChoices } from './domain/home-crowd';
import { noEvening, type EveningChoice } from './domain/race-evenings';
import { AgentAnswersFeature } from './features/agent-answers.feature';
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
import { MarketPageFeature, type AcademyTab, MarketTab } from './features/market-page.feature';
import { CarPageFeature } from './features/car-page.feature';
import { FinancesPageFeature, type LedgerFilter } from './features/finances-page.feature';
import { SponsorsPageFeature, type SponsorTab } from './features/sponsors-page.feature';
import { SeasonPageFeature, type HistoryTab } from './features/season-page.feature';
import { YourJobFeature } from './features/your-job.feature';
import { ManagerFeature, newManagerDraft } from './features/manager.feature';
import type { Manager } from './domain/manager';
import { OwnTeamFeature, newOwnTeamDraft } from './features/own-team.feature';
import type { OwnTeam } from './domain/own-team';
import { DriverProfileFeature } from './features/driver-profile.feature';
import { StaffProfileFeature } from './features/staff-profile.feature';
import { DriverRelationshipsFeature } from './features/driver-relationships.feature';
import { PageHeroFeature } from './features/page-hero.feature';
import { PitWallFeature } from './features/pit-wall.feature';
import { RaceWeatherFeature } from './features/race-weather.feature';
import { RaceTroubleFeature } from './features/race-trouble.feature';
import { RaceCallFeature } from './features/race-call.feature';
import { RaceControlFeature } from './features/race-control.feature';
import { AroundYouFeature } from './features/around-you.feature';
import { RivalPitWallFeature } from './features/rival-pit-wall.feature';
import { SecondCareersFeature } from './features/second-careers.feature';
import { SprintWeekendFeature } from './features/sprint-weekend.feature';
import { LeagueFeature, type StartLeague } from './features/league.feature';
import { LeagueMovesFeature } from './features/league-moves.feature';
import { FreeAgentFeature } from './features/free-agent.feature';
import type { FreeAgentPage } from './features/free-agent.feature';
import type { FreeAgent } from './domain/free-agent';
import type { AnyLeague, LeagueState } from './domain/league-seasons';
import { emptySprint, type SprintState } from './domain/sprint-weekends';
import type { WeekendGoalRecord } from './domain/weekend-goals';
import type { AiPowerUnit } from './domain/power-unit-allocation';
import type { WingLevelChoice } from './features/circuit-setup.feature';
import * as startSeasons from './domain/start-seasons';
import type { StartSeasonYear } from './domain/start-seasons';
import { applyFeatures } from './features/apply-features';
import { PitWallPanelsComponent } from './pit-wall/pit-wall-panels.component';
import { StaffProfileComponent } from './profiles/staff-profile.component';
import { TeamProfileComponent } from './profiles/team-profile.component';
// The pages behind @defer in the template are not part of the game file; start/load-pages.ts fetches them.
import { CareerStartComponent } from './pages/career-start.component';
import { DockComponent } from './pages/dock.component';
import { DockFlyoutComponent } from './pages/dock-flyout.component';
import { PageHeaderComponent } from './pages/page-header.component';
import { TeamTabsComponent } from './pages/team-tabs.component';
import { CarTabsComponent } from './pages/car-tabs.component';
import { BusinessTabsComponent } from './pages/business-tabs.component';
import { SeasonTabsComponent } from './pages/season-tabs.component';
import { RaceFlowComponent } from './pages/race-flow.component';
import { HomeComponent } from './pages/home.component';
import { SettingsDialogComponent } from './pages/settings-dialog.component';
import { AccountDialogComponent } from './pages/account-dialog.component';
import { DraftSeasonComponent, type GroupSeasonView } from './pages/draft-season.component';
import { DraftFriendsComponent } from './pages/draft-friends.component';
import { ManagerMakerComponent } from './pages/manager-maker.component';
import { TeamMakerComponent } from './pages/team-maker.component';
import { TeamOverviewComponent } from './pages/team-overview.component';
import { ContractsComponent } from './pages/contracts.component';
import { DriversPageComponent } from './pages/drivers-page.component';
import { StaffPageComponent } from './pages/staff-page.component';
import { FacilitiesComponent } from './pages/facilities.component';
import { BoardPageComponent } from './pages/board-page.component';
import { ManagerPageComponent } from './pages/manager-page.component';
import { HqPanelsComponent } from './pages/hq-panels.component';
import { MarketPageComponent } from './pages/market-page.component';
import { AcademyPageComponent } from './pages/academy-page.component';
import { RaceHeroComponent } from './pages/race-hero.component';
import { LiveRaceComponent } from './pages/live-race.component';
import { QualifyingSessionComponent } from './pages/qualifying-session.component';
import { FinalGridComponent } from './pages/final-grid.component';
import { StrategyScreenComponent } from './pages/strategy-screen.component';
import { RaceArchiveComponent } from './pages/race-archive.component';
import { RaceWeekComponent } from './pages/race-week.component';
import { StandingsPageComponent } from './pages/standings-page.component';
import { CalendarPageComponent } from './pages/calendar-page.component';
import { InboxPageComponent } from './pages/inbox-page.component';
import { RaceSummaryComponent } from './pages/race-summary.component';
import { SeasonSummaryComponent } from './pages/season-summary.component';
import { AwardsEveningComponent } from './pages/awards-evening.component';
import { FlightComponent } from './pages/flight.component';
import { FilmComponent } from './pages/film.component';
import { HomeRaceComponent } from './pages/home-race.component';
import { RaceEveningComponent } from './pages/race-evening.component';
import { RivalPrincipalsComponent } from './pages/rival-principals.component';
import { FacilityTalkComponent } from './pages/facility-talk.component';
import { PartChoiceComponent } from './pages/part-choice.component';
import { NegotiationComponent } from './pages/negotiation.component';
import { CommandPaletteComponent } from './pages/command-palette.component';
import { DriverProfileComponent } from './pages/driver-profile.component';
import { FreeAgentComponent } from './pages/free-agent.component';
import { LeaguePageComponent } from './pages/league-page.component';
import { TeamProfileFeature } from './features/team-profile.feature';
import { DockGliderDirective } from './dock/dock-glider.directive';

/** Playback speeds for the live race; 1× plays one lap every six seconds. */
export type RacePlaybackSpeed = 0.5 | 1 | 2 | 4 | 8;

@Component({
  selector: 'app-root', standalone: true, imports: [CommonModule, DriverNameLinksDirective, DockGliderDirective, PitWallPanelsComponent, StaffProfileComponent, TeamProfileComponent, CareerStartComponent, DockComponent, DockFlyoutComponent, PageHeaderComponent, TeamTabsComponent, CarTabsComponent, BusinessTabsComponent, SeasonTabsComponent, RaceFlowComponent, HomeComponent,
    SettingsDialogComponent, AccountDialogComponent, DraftSeasonComponent, DraftFriendsComponent, ManagerMakerComponent, TeamMakerComponent, TeamOverviewComponent, ContractsComponent, DriversPageComponent, StaffPageComponent, FacilitiesComponent, BoardPageComponent, ManagerPageComponent, HqPanelsComponent, MarketPageComponent, AcademyPageComponent, RaceHeroComponent, LiveRaceComponent, QualifyingSessionComponent, FinalGridComponent, StrategyScreenComponent, RaceArchiveComponent, RaceWeekComponent, StandingsPageComponent, CalendarPageComponent, InboxPageComponent, RaceSummaryComponent, SeasonSummaryComponent, AwardsEveningComponent, FlightComponent, FilmComponent, RivalPrincipalsComponent, RaceEveningComponent, HomeRaceComponent, FacilityTalkComponent, PartChoiceComponent, NegotiationComponent, CommandPaletteComponent, DriverProfileComponent, FreeAgentComponent, LeaguePageComponent],
  templateUrl: './app.component.html'
})
export class AppComponent {
  readonly Math = Math;
  /** Display-only values used by the template; Angular templates do not support arrow callbacks. */
  get fantasyDriverAssetNames(): string {
    return this.fantasyDriverAssets.map(driver => driver.displayName || driver.name).join(' · ');
  }

  activeTab: 'career' | 'race' | 'standings' | 'calendar' | 'inbox' | 'team' | 'drivers' | 'staff' | 'people' | 'development' | 'history' | 'database' | 'market' | 'academy' = 'career';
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
  /** Which page the home screen opens on: the poster, or Your careers. */
  homeScreenPage: '' | 'careers' = '';
  /** The draft lies over the home screen, which stays open below it, so the career and its shortcuts stay off. */
  draftOpen = false;
  /** Draft with friends, which lies over the home screen in the same way. */
  draftFriendsOpen = false;
  /** The season of a group that is open as the draft. */
  groupSeason: GroupSeasonView | null = null;
  /** Picking a team for a career that will replace the stored one, which stays untouched until then. */
  replacingCareer = false;
  /** Which career was put away before this team selection. */
  careerPutAway = '';
  /** The place of this career among your careers, empty before its first save. */
  careerSlotId = '';
  /** Another tab has a different career open, so this one is no longer saved. */
  careerElsewhere = false;
  changingCareer = false;
  careerShelf: CareerShelf = browserShelf;
  notificationSnoozes: Record<string,{untilYear:number;untilRound:number}> = {};
  notificationSnoozedHistory: {id:string;title:string;detail:string;category:string;icon:string;priority:'urgent'|'warning'|'info';tab:string;mailId?:string;dateLabel:string;historyType:'snoozed'}[] = [];
  commandPaletteQuery = '';
  commandPaletteIndex = 0;
  careerHqTab: 'overview' | 'homeRace' | 'evening' | 'principals' | 'fans' | 'teamOverview' | 'team' | 'development' | 'seasonFinance' | 'world' | 'offer' | 'winter' | 'legacy' | 'finances' | 'sponsors' | 'transactions' | 'drivers' | 'staff' | 'contracts' = 'overview';
  facilities: Record<BuildingKey, number> = noBuildings();
  facilityCondition: Record<BuildingKey, number> = newConditions();
  facilityMaintenanceLastYear = 0;
  staffHiddenProfiles: Record<string,{trait:string;developmentModifier:number;mentoringModifier:number}> = {};
  facilityConstruction: Partial<Record<BuildingKey,{targetLevel:number;daysRemaining:number;startedOn:string}>> = {};
  facilityProposals: Partial<Record<BuildingKey,{targetLevel:number;cost:number;submittedOn:string;decisionDaysRemaining:number;status:'pending'|'approved'|'rejected'|'deferred';ownerNote:string}>> = {};
  facilityTalk: FacilityTalk | null = null;
  readonly partStageCards = [{key:'analysis',label:'ANALYSIS'},{key:'manufacturing',label:'FACTORY'},{key:'testing',label:'TEST'}] as const;
  facilityProposalHistory: {facility:string;targetLevel:number;cost:number;year:number;decision:'approved'|'rejected'|'deferred';note:string}[] = [];
  readonly facilityCards = BUILDINGS;

  /** The button last pressed with the mouse. It keeps the focus, but Space still continues the career. */
  mousePressed: Element | null = null;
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
    if (event.key === 'Escape' && this.partChoice) {
      event.preventDefault(); this.partChoice = null; return;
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
    if (event.key === 'Escape' && this.strategyPlannerOpen && this.liveRaceActive && !this.settingsPanelOpen && !this.commandPaletteOpen) {
      event.preventDefault();
      this.toggleStrategyPlanner();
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
    if (event.key === '/' && !typing && (this.careerStarted || this.freeAgent) && !this.commandPaletteOpen) {
      event.preventDefault();
      this.openCommandPalette();
    }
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
  /** Each team's car design per area (see domain/car-design.ts). */
  carDesigns: Record<string, CarDesign> = {};
  /** The parts fitted to each team's car this season (see domain/car-parts.ts). */
  carParts: Record<string, FittedPart[]> = {};
  /** How the work is divided between this year's and next year's car (see domain/next-car.ts). */
  workPlan: WorkPlan = newWorkPlan();
  /** The part you are choosing the risk for, while that window is open. */
  partChoice: PartChoice | null = null;
  readonly costCap = carDesign.COST_CAP;
  /** Development spending of this season that counts towards the cost cap. */
  costCapSpent = 0;
  carViewTab: 'spec' | 'development' | 'rivals' | 'regulations' = 'spec';
  developmentProjects: DevelopmentProject[] = [];
  developmentReports: DevelopmentReport[] = [];
  developmentProjectSequence = 0;
  // Legacy-compatible HQ type retained for existing template checks: careerHqTab: 'overview' | 'teamOverview' | 'team' | 'development' | 'seasonFinance' | 'finances' | 'sponsors' | 'transactions' | 'drivers' | 'staff' | 'contracts' = 'overview';
  developmentPriority: UpgradeKey | 'balanced' = 'balanced';
  developmentPriorityYear = 0;
  readonly developmentPriorityOptions: {key: UpgradeKey | 'balanced'; label: string}[] = [{key:'balanced',label:'Balanced'},{key:'engine',label:'Power unit'},{key:'aero',label:'Aero'},{key:'chassis',label:'Chassis'},{key:'reliability',label:'Reliability'}];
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

  sponsorContractHistory: {id:string;brand:string;year:number;round:number;event:'renegotiated'|'renegotiation-rejected'|'mutual-exit'|'early-termination'|'sporting-clause-agreed';guarantee:number;bonus:number;settlement:number;detail:string}[] = [];
  selectedSponsorRenegotiationId = '';
  sponsorRenegotiationGuarantee = 0;
  sponsorRenegotiationBonus = 0;
  teamReputation = 50;
  boardSeasonGoal: ManagerObjective = 'top10';
  /** What the board asks this season. You can choose a harder goal, not an easier one. */
  boardMinimumGoal: ManagerObjective = 'top10';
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
  /** You; null in a career from before managers, until you make one. */
  manager: Manager | null = null;
  /** The form "Who are you?". Not saved. */
  managerDraft = newManagerDraft();
  managerProblem = '';
  /** The form is done and the team picker is open. */
  managerReady = false;
  /** The form is open over a career that has no manager yet. */
  managerMakerOpen = false;
  jobTab: 'you' | 'board' = 'you';
  /** The team you made yourself, also after you left it; null in a career without one. */
  ownTeam: OwnTeam | null = null;
  /** The form "Build your team". Not saved. */
  ownTeamDraft = newOwnTeamDraft();
  ownTeamProblem = '';
  teamMakerOpen = false;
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
  awardsEvening: AwardsEvening = newAwardsEvening();
  homeRaceChoices: HomeChoices = noHomeChoices();
  /** What you do on the evening before qualifying. */
  raceEvening: EveningChoice = noEvening();
  fanState: FanState = noFanState();
  /** What the other team principals think of you, their calls and your deals with them. */
  rivalPrincipals: RivalPrincipals = noRivalPrincipals();
  /** Set when the phone rang today, so the calendar stops for it. */
  rivalCallRinging = false;
  /** What they said to your last answer, while you are still on the page. */
  rivalCallReply: { team: string; text: string; note: string } | null = null;
  /** The team whose memories the rival principals page shows. */
  principalShown = '';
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
  /** The flight on screen, or null. It is not saved. */
  flight: Flight | null = null;
  /** The films of the race that still have to play, the one on screen first. They are not saved. */
  films: Film[] = [];
  /** The next lap was due while a film played. */
  lapWaitsForFilm = false;
  calendarStop: { kind: 'dispute' } | { kind: 'mail'; mailId: string } | { kind: 'arrived' } | { kind: 'call' } | { kind: 'news'; note: string } | null = null;
  /** Gardening leave, announcements, rumours, choices by mail and the rookie rule (GPD-23). */
  transferRules: TransferRulesState = emptyTransferRules();
  /** This weekend's Friday practice: the plan per car and the engineer's report (GPD-38). */
  fridayPractice: FridayPracticeState = emptyFridayPractice();
  /** This weekend's sprint: the plan per car and, once raced, the result. */
  sprintWeekend: SprintState = emptySprint();
  /** The first season with sprint weekends in this career. */
  sprintsFrom = 0;
  /** The league you work in below F1, or null for a career in F1. */
  leagueState: LeagueState | null = null;
  /** The leagues below F1 while you work in F1. Null in a career that never left F1. */
  parkedLeagues: LeagueState | null = null;
  /** Seasons from before you changed between F1 and the leagues below. Their tables do not count for the league you are in now. */
  pastLeagueSeasons: CareerSeasonRecord[] = [];
  /** Your search for a team, or null once you have one. */
  freeAgent: FreeAgent | null = null;
  freeAgentPage: FreeAgentPage = 'home';
  leagueOfferTeam = '';
  leagueWorldChoice: AnyLeague = 'F1';
  /** The league on the start screen, and the F1 teams while another league is shown. */
  startLeague: StartLeague = 'F1';
  f1Grid: Constructor[] = [];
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
  driverProfileTab: 'overview' | 'career' | 'relationships' | 'compare' = 'overview';
  /** The staff member whose profile is open, by id; empty when none is. */
  staffProfileId = '';
  /** The team whose profile is open; empty when none is. */
  teamProfileName = '';
  teamProfileTab: 'overview' | 'history' = 'overview';
  /** Which role the staff hire list shows. */
  staffHireRoleFilter: StaffRole | 'all' = 'all';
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
  contractSignatures: Record<string,string> = {};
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
  readonly staffRoleCards = STAFF_JOBS;
  readonly staffGroups = [{ key: 'car', title: 'The car' }, { key: 'factory', title: 'Factory and races' }] as const;
  careerSettledRaceKeys: string[] = [];
  readonly sponsorNamePool = ['Apex Dynamics','Helix Technologies','Northstar Energy','VoltEdge','Stratos Cloud','Veloce Mobility','Pinnacle Finance','BluePeak Systems','Vertex Logistics','Nova Performance','Titan Materials','Orbit Communications'];

  readonly inboxCategories = INBOX_CATEGORIES;
  /** The Sunday of each race weekend in the start season. Later seasons move each date to the nearest Sunday. */
  readonly raceWeekendDates: string[] = startSeasons.startSeason(startSeasons.LEGACY_START_SEASON).races.map(race => race.dateIso);
  /** A typical air temperature for each round of the start season, in °C. */
  readonly raceTemperatures: number[] = startSeasons.startSeason(startSeasons.LEGACY_START_SEASON).races.map(race => race.temperature);



  readonly financeReserveTarget = 5_000_000;
  commercialDirectorPackagePerformanceBonusPct = 10;
  commercialDirectorPackageTargetScore = 65;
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
  raceSummaryView: 'results' | 'highlights' | 'debrief' = 'results';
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
  academyTab: AcademyTab = 'juniors';
  staffTab: 'staff' | 'hire' | 'commercial' = 'staff';
  sponsorTab: SponsorTab = 'partners';
  /** The sponsor whose details are open on the Sponsors page; empty shows the least happy one. */
  sponsorChoice = '';
  ledgerFilter: LedgerFilter = 'all';
  historyTab: HistoryTab = 'reputation';
  teamRadioMessages: TeamRadioMessage[] = [];
  strategyPlannerOpen = false;
  selectedStrategyDriver = '';
  /** The tyres chosen in the pit pop-up; empty means the engineer's pick. Not saved. */
  pitTyre = '';
  /** What the box above the race wire shows: the field by gap, or the weather. Not saved. */
  liveBox: 'field' | 'weather' | 'control' = 'field';
  strategyChartStartingTyre: 'Soft' | 'Medium' | 'Hard' = 'Soft';
  chosenStops: 'one' | 'two' = 'one';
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
  racePlaybackSpeed: RacePlaybackSpeed = this.savedPlaybackSpeed();
  readonly racePlaybackSpeeds = [0.5, 1, 2, 4, 8] as const;
  /** Sound on or off and its volume, as chosen in this browser. */
  raceSound = savedSound();
  /** What the live race showed when the sound last looked. */
  soundMoment: RaceMoment | null = null;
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
  /** Angular calls this on every check: during a race weekend the app stays on the weekend screen. */
  ngDoCheck(): void { this.holdWeekendScreen(); }
  constructor() {
    // Outside Angular: a refresh between pressing and letting go can rebuild the button, and then the click is lost.
    inject(NgZone).runOutsideAngular(() => window.addEventListener('pointerdown', event => this.rememberMousePress(event)));
    this.applyStartSeason(this.startSeason); this.load(); this.syncHistoricalDataFromApi(); if (this.draftStep < 2 && !this.currentDriverOffer) this.generateRandomDriverOffer(); if (this.draftStep === 2 && !this.principalDraftOptions.length) this.generatePrincipalOptions(); if (this.draftStep === 3 && !this.engineDraftOptions.length) this.generateEngineOptions();
  }
  get showWeekendOverview(): boolean { return !this.liveRaceActive && this.qualifyingStage === 0; }


  get draftComplete(): boolean { return this.fantasyRoster.length === 4; }
  get fantasyDriverAssets(): FantasyAsset[] { return this.fantasyRoster.filter(asset => asset.type.startsWith('DRIVER')); }
  get leader(): string { return this.constructorStandings[0]?.points ? this.constructorStandings[0].name : '—'; }




}

// The component's methods and getters live in feature classes under ./features, grouped by area of the game.
// They are copied onto AppComponent.prototype, and this declaration makes them part of its type.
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
  HistoricalDataFeature,
  WeekendAndStatsFeature,
  PowerUnitsFeature,
  RaceSimulationFeature,
  LiveRaceFeature,
  DriverMindsetFeature,
  DriverTraitsFeature,
  RaceHighlightsFeature,
  RaceSoundFeature,
  RaceMemoriesFeature,
  RaceFinishFeature,
  CareerMediaFeature,
  QualifyingAndDraftFeature,
  SeasonRolloverFeature,
  BoardAndOwnershipFeature,
  PersistenceFeature,
  CareersFeature,
  CircuitSetupFeature,
  CarSeasonFeature,
  ContractTalksFeature,
  AgentTalksFeature,
  AwardsEveningFeature,
  FlightFeature,
  FilmsFeature,
  HomeRaceFeature,
  RaceEveningFeature,
  FansFeature,
  RivalPrincipalsFeature,
  AgentAnswersFeature,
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
  RaceWeatherFeature,
  RaceTroubleFeature,
  RaceCallFeature,
  RaceControlFeature,
  AroundYouFeature,
  RivalPitWallFeature,
  SecondCareersFeature,
  SprintWeekendFeature,
  LeagueFeature,
  LeagueMovesFeature,
  FreeAgentFeature,
  DriversPageFeature,
  MarketPageFeature,
  CarPageFeature,
  FinancesPageFeature,
  ManagerFeature,
  OwnTeamFeature,
  SponsorsPageFeature,
  SeasonPageFeature,
  YourJobFeature,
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
  HistoricalDataFeature,
  WeekendAndStatsFeature,
  PowerUnitsFeature,
  RaceSimulationFeature,
  LiveRaceFeature,
  DriverMindsetFeature,
  DriverTraitsFeature,
  RaceHighlightsFeature,
  RaceSoundFeature,
  RaceMemoriesFeature,
  RaceFinishFeature,
  CareerMediaFeature,
  QualifyingAndDraftFeature,
  SeasonRolloverFeature,
  BoardAndOwnershipFeature,
  PersistenceFeature,
  CareersFeature,
  CircuitSetupFeature,
  CarSeasonFeature,
  ContractTalksFeature,
  AgentTalksFeature,
  AwardsEveningFeature,
  FlightFeature,
  FilmsFeature,
  HomeRaceFeature,
  RaceEveningFeature,
  FansFeature,
  RivalPrincipalsFeature,
  AgentAnswersFeature,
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
  RaceWeatherFeature,
  RaceTroubleFeature,
  RaceCallFeature,
  RaceControlFeature,
  AroundYouFeature,
  RivalPitWallFeature,
  SecondCareersFeature,
  SprintWeekendFeature,
  LeagueFeature,
  LeagueMovesFeature,
  FreeAgentFeature,
  DriversPageFeature,
  MarketPageFeature,
  CarPageFeature,
  FinancesPageFeature,
  ManagerFeature,
  OwnTeamFeature,
  SponsorsPageFeature,
  SeasonPageFeature,
  YourJobFeature,
  DriverProfileFeature,
  StaffProfileFeature,
  TeamProfileFeature,
  DriverRelationshipsFeature,
]);
