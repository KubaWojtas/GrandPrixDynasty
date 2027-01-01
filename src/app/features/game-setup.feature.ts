import { emptySprint } from '../domain/sprint-weekends';
import { goalForPlace } from '../domain/board-goals';
import { newConditions, noBuildings } from '../domain/buildings';
import { newWorkPlan } from '../domain/next-car';
import { newCareerId } from '../domain/career-seed';
import * as teamCosts from '../domain/team-costs';
import * as saveLoad from '../domain/save-load';
import * as startSeasons from '../domain/start-seasons';
import { addDays, emptyAgentTalks } from '../domain/agent-talks';
import { newAwardsEvening } from '../domain/awards-evening';
import { noHomeChoices } from '../domain/home-crowd';
import { noEvening } from '../domain/race-evenings';
import { noFanState } from '../domain/fans';
import { noRivalPrincipals } from '../domain/rival-principals';
import { emptyStorylines } from '../domain/storylines';
import { emptyTransferRules } from '../domain/transfer-rules';
import { emptyFridayPractice } from '../domain/friday-practice';
import type { StartSeasonYear } from '../domain/start-seasons';
import type {
  Constructor,
  Driver,
} from '../app.models';
import { newManagerDraft } from './manager.feature';
import type { AppComponent } from '../app.component';
import type { CareerMove } from './league-moves.feature';

/** A new career opens this long before the first race week, so there is time to look around. */
const DAYS_BEFORE_FIRST_RACE_WEEK = 14;

/**
 * Starting a career, choosing a mode and casual races.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class GameSetupFeature {
  /** Loads the grid, ratings and calendar of a start season into the game. */
  applyStartSeason(this: AppComponent, year: StartSeasonYear): void {
    const season = startSeasons.startSeason(year);
    this.startSeason = year;
    for (const data of season.teams) {
      const team = this.constructors.find(item => item.name === data.name);
      if (!team) continue;
      team.color = data.color; team.rating = data.rating; team.reliability = data.reliability;
      team.drivers = data.drivers.map(driver => ({ ...driver, team: team.name })) as [Driver, Driver];
    }
    this.captureOriginalConstructorLineups();
    this.calendar.splice(0, this.calendar.length, ...season.races.map(race => ({ name: race.name, country: race.country, circuit: race.circuit })));
    this.raceWeekendDates.splice(0, this.raceWeekendDates.length, ...season.races.map(race => race.dateIso));
    this.raceTemperatures.splice(0, this.raceTemperatures.length, ...season.races.map(race => race.temperature));
    this.realWorldCalendar.splice(0, this.realWorldCalendar.length, ...startSeasons.realWorldCalendar(season));
  }
  /** The season a new career starts in, picked on the start screen. */
  chooseStartSeason(this: AppComponent, year: StartSeasonYear): void {
    if (this.careerStarted || !startSeasons.isStartSeasonYear(year) || year === this.startSeason) return;
    this.applyStartSeason(year);
    this.save();
  }
  /** A save from before careers is copied before a new career writes over it. */
  backUpLegacySave(this: AppComponent): void {
    if (this.legacySaveAvailable) { try { const oldSave = localStorage.getItem(saveLoad.SAVE_KEY); if (oldSave) localStorage.setItem('f1-draft-race-v2-legacy-backup', oldSave); } catch { /* Storage may be unavailable. */ } }
  }
  /** Starts a career, or with `move` a new chapter of the same career in another league. */
  startCareer(this: AppComponent, team: Constructor, move?: CareerMove): void {
    if (this.replacingCareer && !this.clearReplacedCareer()) return;
    this.homeScreenOpen = false;
    this.backUpLegacySave();
    if (this.careerStarted && (this.completedRaces.length || this.liveRaceActive || this.pendingRace)) { this.toast = 'This career already has progress. Start a new career only after backing up your save.'; setTimeout(() => this.toast = '', 3500); return; }
    const own = this.ownTeam?.name === team.name;
    if (!move) {
      if (!own) this.setOwnTeam(null);
      this.manager = this.managerReady ? this.managerFromDraft() : null; this.managerReady = false; this.managerDraft = newManagerDraft();
      this.parkedLeagues = null; this.pastLeagueSeasons = [];
    }
    // What belongs to you and not to the team goes along to the next league.
    const kept = { careerChronicle: this.careerChronicle, careerChronicleProcessedYears: this.careerChronicleProcessedYears, managerEmployerHistory: this.managerEmployerHistory,
      rivalPrincipals: { ...noRivalPrincipals(), opinions: this.rivalPrincipals.opinions } };
    if (move) this.pastLeagueSeasons = [...this.pastLeagueSeasons, ...this.careerSeasonHistory];
    const year = move?.year ?? this.startSeason;
    this.seasonYear = year; this.leagueState = null;
    this.resetConstructorLineups();
    this.legacySaveAvailable = false; this.sprintsFrom = this.seasonYear; this.sprintWeekend = emptySprint(); this.completedRaces = []; this.pendingRace = null; this.pendingRaceDecision = null; this.liveRaceActive = false; this.liveRaceLap = 0; this.qualifyingResults = []; this.fantasyQualifyingResults = []; this.qualifyingRound = 0; this.qualifyingStage = 0; this.qualifyingPool = []; this.qualifyingSessionResults = []; this.q1Results = []; this.q2Results = []; this.q3Results = []; this.showRaceSummary = false; this.lastRaceSummary = null; this.careerStarted = true; this.boardConfidence=70;this.boardPoorSeasons=0;this.careerDismissed=false;this.pendingManagerTakeover=null;this.managerEmployerHistory=[];this.managerEmployerStartYear=this.seasonYear;this.boardLastReviewYear=0; this.driverMorale = {}; this.driverCareerProfiles = {}; this.facilityCondition=newConditions();this.facilityMaintenanceLastYear=0;this.staffHiddenProfiles={}; this.driverRelations = {}; this.selectedDriverRelationName = ''; this.driverRelationsNews = []; this.driverDisciplinaryWarnings = {}; this.driverAttributeProfiles = {}; this.driverDevelopmentNews = []; this.driverCareerLastProcessedYear = 0; this.driverMoraleNews = []; this.driverRivalry = 25; this.teamOrderPolicy = 'equal'; this.careerSeasonHistory = []; this.careerChronicle = []; this.careerChronicleProcessedYears = []; this.careerWorldEvents=[]; this.careerTeamIdentity={style:'underdog',signature:'Fighting beyond the numbers',reputation:50,pressure:25}; this.careerRebuildPhilosophy='reliability';this.careerRebuildPhilosophyYear=0;this.careerRebuildPlanHistory=[];this.careerRebuildPlanNotice=''; this.careerDebriefChoices=[]; this.careerMediaPrompts=[]; this.careerMediaReputation=50; this.careerJournalistRelationships={}; this.careerPressConferenceRounds=[]; this.careerRivalMindGames=[]; this.careerSponsorBrandImage=50; this.sponsorBrandActionsUsed=[]; this.sponsorBrandNews=[]; this.titleSponsorId=''; this.titleSponsorActivationYears=[]; this.titleSponsorHistory=[]; this.commercialFanPopularity=50; this.commercialMerchandiseLevel=0; this.commercialCampaignsUsed=[]; this.commercialBusinessNews=[]; this.commercialBiddingHeat=0; this.rivalSponsorMarket=[]; this.sponsorMarketNews=[]; this.sponsorMarketActionsUsed=[]; this.sponsorEconomyCycle='stable';this.sponsorEconomyIndex=100;this.sponsorEconomyProcessedYear=0;this.sponsorCompanyHealth={};this.sponsorEconomicEvents=[];this.sponsorEconomicEntrants=[];this.sponsorAcquisitionOpportunities=[];this.sponsorPortfolioStrategy='diversified';this.sponsorExclusivityPremiumPct=10;this.sponsorAcquisitionProcessedYears=[];this.sponsorAcquisitionNews=[]; this.rivalSponsorPortfolios={}; this.rivalSponsorReputation={}; this.rivalSponsorHistory=[]; this.careerPoliticsTension=20; this.careerPoliticsDecisionYears=[]; this.careerPoliticsNews=[]; this.selectedCareerMediaId=''; this.selectedCareerConstructorName = team.name; this.teamName = team.name; this.managerJobOffers = []; this.selectedManagerJobOfferId = ''; this.managerJobMarketNotice = ''; this.gameModeChosen = true; this.activeTab = 'career'; if (!move) this.careerSaveId = own ? this.ownTeamDraft.saveId : newCareerId(team.name, Math.random); this.currentRegulation=this.baselineRegulation(year); this.upcomingRegulation=this.generateRegulation(this.seasonYear+1);
    this.fantasyRoster = [
      {type:'DRIVER 01', name:team.drivers[0].name, displayName:team.drivers[0].name, detail:`${team.name} · ${this.seasonYear} race driver`, rating:team.drivers[0].rating, season:this.seasonYear, constructorName:team.name},
      {type:'DRIVER 02', name:team.drivers[1].name, displayName:team.drivers[1].name, detail:`${team.name} · ${this.seasonYear} race driver`, rating:team.drivers[1].rating, season:this.seasonYear, constructorName:team.name},
      {type:'TEAM PRINCIPAL', name:this.manager ? this.manager.name : team.name === 'McLaren' ? 'Andrea Stella' : team.name === 'Ferrari' ? 'Frédéric Vasseur' : team.name === 'Red Bull Racing' ? 'Laurent Mekies' : team.name === 'Mercedes' ? 'Toto Wolff' : 'Team Principal', detail:`${team.name} · Team Principal`, rating:80},
      {type:'ENGINE SUPPLIER', name:own ? `${this.ownTeam?.engine} Power Unit` : team.name === 'Red Bull Racing' ? 'Red Bull Ford Powertrains' : team.name === 'Audi' ? 'Audi Power Unit' : team.name === 'Ferrari' ? 'Ferrari Power Unit' : team.name === 'Mercedes' || team.name === 'McLaren' || team.name === 'Williams' || team.name === 'Aston Martin' ? 'Mercedes Power Unit' : `${team.name} Power Unit`, detail:`${team.name} · Engine supplier`, rating:team.rating}
    ];
    this.draftStep = 4; this.draftMessage = `${team.name} career created. Welcome to the pit wall.`; this.careerWorldEvents=[]; this.careerWorldPulseKeys=[]; this.powerUnitStates = {}; this.appliedGridPenaltyEvents = []; this.teamOrganisationRating = team.rating; this.careerBudget = teamCosts.startingBudget(team.rating); this.careerTotalIncome = 0; this.careerTotalExpenses = 0; this.seasonIncome = 0; this.seasonExpenses = 0; this.seasonEndBonus = 0; this.seasonSettledYears = []; this.carDesigns = {}; this.carParts = {}; this.workPlan = newWorkPlan(); this.managerContractYears = 3; this.managerContractStartYear = year; this.managerContractEndYear = year + 2; this.partChoice = null; this.costCapSpent = 0; this.facilities = noBuildings(); this.developmentProjects = []; this.developmentReports = []; this.developmentProjectSequence = 0; this.developmentPriority = 'balanced'; this.developmentPriorityYear = 0; this.rivalTeamProfiles = {}; this.rivalPaddockNews = []; this.ensureRivalProfiles(this.seasonYear); this.planOpeningRivalSeasons(); this.boardSeasonGoal=this.boardMinimumGoal=goalForPlace(this.carPlace(team.name)); this.careerSettledRaceKeys = []; this.preContractAgreements=[]; this.agentTalks=emptyAgentTalks();this.awardsEvening=newAwardsEvening();this.homeRaceChoices=noHomeChoices();this.raceEvening=noEvening();this.fanState=noFanState();this.rivalPrincipals=noRivalPrincipals();this.rivalCallRinging=false;this.rivalCallReply=null;this.principalShown=''; this.storylines=emptyStorylines(); this.transferRules=emptyTransferRules(this.seasonYear);this.fridayPractice=emptyFridayPractice(); this.careerTransactions = []; this.commercialBoardReviewYear=0;this.commercialBoardScore=50;this.commercialBoardOutcome='The board has not yet completed a commercial performance review.'; this.driverContracts = {}; this.ensureDriverContracts(); this.sponsorContracts = []; this.sponsorOffers = []; this.sponsorDynamicEvents=[]; this.sponsorDynamicEventKeys=[]; this.sponsorAutoDelegateRoutine=false; this.sponsorDisputes=[]; this.sponsorNegotiationHistory=[]; this.sponsorContractHistory=[];this.selectedSponsorRenegotiationId='';this.sponsorRenegotiationGuarantee=0;this.sponsorRenegotiationBonus=0; this.sponsorOfferSequence = 0; this.sponsorReputation = 50; this.sponsorLegalReputation=50;this.sponsorLegalHistory=[];this.sponsorLegalInsurance=null;this.sponsorInsuranceHistory=[];this.sponsorInsuranceClaims=[];this.sponsorInsuranceDeclinedYear=0; this.sponsorNews = []; this.teamReputation = 50; this.paddockPoliticsUsed = []; this.paddockPoliticsNews = []; this.signStartingSponsors(team.rating); this.refreshSponsorOffers(); this.careerDriverMarket = []; this.driverMarketNews = []; this.driverMarketSequence = 0; this.driverMarketFilter = 'all'; this.selectedDriverSeat = 0; this.driverTransferHistory=[]; this.rivalScoutingNews=[]; this.rivalScoutingProcessedYears=[]; this.driverAgentProfiles={}; this.driverAgentNews=[]; this.driverScoutReports = {}; this.driverScoutingNews = []; this.academyProspects = []; this.academyRoster = []; this.academyNews = []; this.academySequence = 0; this.selectedAcademySeat = 0; this.selectedReserveDriverId = ''; this.selectedReservePracticeSeat = 0; this.reservePracticeRecords = {}; this.rivalReservePracticeLog = []; this.rivalEmergencyCoverLog=[]; this.raceDaySubstitution = null; this.driverHealthStatuses = {}; this.driverHealthNews = []; this.driverInjuries = []; this.fitnessProgramLevel = 0; this.driverConditioning = {}; this.driverTrainingUsed = {}; this.driverAttributeTrainingUsed = {}; this.driverAttributeTrainingFocus = {}; this.calendarDatesByYear = {}; this.careerCalendarDateIso=addDays(this.nextCalendarRaceStartIso,-DAYS_BEFORE_FIRST_RACE_WEEK); this.careerCalendarNews=[]; this.offseasonActive=false; this.offseasonDaysRemaining=0; this.calendarPlanNotice = ''; this.calendarWindowActivities = {}; this.calendarAgendaActions = {}; this.calendarEventDecisions = {}; this.selectedAgendaAction = null; this.agendaActionNotice = ''; this.careerMail = []; this.mailSequence = 0; this.newsSeenKey = ''; this.inboxView = 'inbox'; this.notificationSnoozes={}; this.notificationSnoozedHistory=[]; this.addCareerMail('management','Team operations','Welcome to the pit wall',`Your ${team.name} career is open. The calendar, driver training and team inbox are ready.`); this.selectedReserveSubstitutionSeat = 0; this.selectedReserveSubstitutionId = ''; this.driverUnavailableConfirmed = false; this.staffRoster = {}; this.staffOffers = []; this.staffSequence = 0; this.staffNews = []; this.staffCareerRecords=[]; this.rivalStaffTargets=[]; this.rivalStaffOfferSalaries={}; this.rivalStaffSigningBonuses={}; this.paddockStaffMovements=[]; this.staffPaddockProcessedYears=[]; this.staffRelationships = {}; this.staffTeamChemistry = {}; this.driverStaffChemistry = {}; this.departmentDisputes = []; this.departmentDisputeDates = []; this.staffCareerMoves = []; this.staffCareerMoveHistory = []; this.staffLongTermContracts={}; this.staffAmbitions = {}; this.staffProteges = []; this.staffScoutingReports = {}; this.seedStartingStaff(team.rating); this.refreshStaffOffers(); this.commercialSpecialists={}; this.commercialSpecialistOffers=[]; this.commercialSpecialistSequence=0; this.commercialDepartmentStructure='balanced'; this.commercialStaffNews=[]; this.commercialStaffReviews={}; this.commercialStaffPortfolios={}; this.commercialPortfolioPerformance={};this.commercialStaffDevelopment={}; this.commercialStaffAmbitions={}; this.commercialStaffDevelopmentUsedYears=[];this.commercialLeadershipPipeline={};this.commercialDirectorDevelopmentFocus='negotiation';this.commercialDirectorTrainingUsedYears=[];this.commercialDirectorDevelopmentHistory=[]; this.commercialStaffSuccessionPlans={}; this.commercialStaffSuccessionHistory=[]; this.refreshCommercialSpecialistOffers(); this.seedCareerDriverMarket(); this.save(); this.investorOwnershipModel='founder-led';this.investorName='Independent ownership group';this.investorPressure=35;this.investorBriefingYear=0;this.investorOfferStatus='none';this.investorOfferYear=0;this.investorOfferCapital=5000000;this.investorGovernanceOutcome='Ownership remains stable. No investor proposal is pending.';this.investorHistory=[];this.investorMandate='rebuild';this.investorMandateStatus='active';this.investorMandateSetYear=0;this.investorMandateDeadlineYear=0;this.investorMandateLastEvaluationYear=0;this.ownershipTenureYears=0;this.ownershipStartYear=this.seasonYear;this.ownershipSuccessionRisk=18;this.ownershipSaleStatus='none';this.ownershipSaleOffer=0;this.ownershipSaleYear=0;this.ownershipBuyerName='';this.ownershipSuccessionSummary='Ownership is stable. You can explore a strategic sale when it benefits the team.';this.ownershipLastSuccessionCheckYear=0;this.investorMandateSummary='No investor mandate has been agreed. Choose the ownership agenda that best fits your team.';this.investorSportingFactionSupport=55;this.investorCommercialFactionSupport=55; this.rivalSponsorMarket=[];this.sponsorMarketNews=[];this.sponsorMarketActionsUsed=[];this.sponsorActivationActionsUsed=[];this.sponsorActivationNews=[];this.sponsorActivationPlans=[];this.sponsorRequests=[];this.sponsorRequestGeneratedWindows=[];this.sponsorPerformanceReviews=[];this.sponsorSportingReviews=[];this.selectedSponsorSportingClauseId='';this.sponsorSportingClauseDraft='constructors-top5';this.sponsorSportingBonusDraft=500000;this.sponsorSportingPenaltyDraft=0;this.sponsorBrandNews=[];this.sponsorBrandActionsUsed=[];this.driverCommitments=[]; this.driverCommitmentSequence=0; this.generateManagementInboxEvents(); this.sendGuideMails(); this.selectedDriverRelationName=this.fantasyDriverAssets[0]?.displayName||this.fantasyDriverAssets[0]?.name||''; this.save();
    this.paddockDriverRelationships = {}; this.seedRealDriverTies();
    this.seasonRivalTeam = ''; this.seasonRivalYear = 0; this.aiPowerUnits = {}; this.weekendGoalLog = []; this.ensureSeasonRival();
    if (move) Object.assign(this, kept, { completedRaces: move.races ?? [] });
    if (this.startLeague !== 'F1') this.openLeagueCareer(this.startLeague, move?.league);
    if (typeof window !== 'undefined') window.scrollTo?.(0, 0);
  }
  returnToCareerSelection(this: AppComponent): void { if (this.completedRaces.length || this.liveRaceActive || this.pendingRace) { this.toast = 'This career has progress and cannot be replaced from this screen.'; setTimeout(() => this.toast = '', 3500); return; } this.careerStarted = false; this.leagueState = null; this.parkedLeagues = null; this.setOwnTeam(null); this.activeTab = 'career'; this.save(); }
  chooseGameMode(this: AppComponent, mode: 'casual' | 'realistic'): void { this.gameMode = mode; this.gameModeChosen = true; this.activeTab = 'career'; this.save(); if (mode === 'casual' && this.draftComplete && !this.seasonComplete) this.playCasualRace(); }
  showModeSelection(this: AppComponent): void { this.gameModeChosen = false; this.save(); }
  playCasualRace(this: AppComponent): void { if (!this.draftComplete || this.seasonComplete || this.liveRaceActive || this.pendingRace) return; if (this.careerStarted && this.qualifyingRound !== this.nextRound && !this.qualifyingStage) this.simulateCalendarDaysTo(this.nextCalendarRaceStartIso); this.playSprintOut(); if (this.sprintPending()) return; if (this.qualifyingRound !== this.nextRound) this.runFullQualifying(); if (this.qualifyingRound !== this.nextRound) return; this.simulateRace(true); if (this.pendingRace && !this.pendingRaceDecision) this.finishRace(); }

  get selectedCareerConstructor(): Constructor | undefined { const self = this as unknown as AppComponent; return self.constructors.find(team => team.name === self.selectedCareerConstructorName); }
}
