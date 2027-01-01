/** Everything about writing, validating, backing up and recovering the browser career save. */
import { packRace } from './race-snapshot-pack';

export const SAVE_KEY = 'f1-draft-race-v2';
export const SAVE_BACKUP_KEY = 'f1-draft-race-v2-backup';
export const SAVE_PREVIOUS_BACKUP_KEY = 'f1-draft-race-v2-previous-backup';
export const SAVE_CORRUPT_KEY = 'f1-draft-race-v2-corrupt';
/** Where the replaced career is kept when the player starts over from Settings. */
export const SAVE_BEFORE_RESET_KEY = 'f1-draft-race-v2-before-reset';
export const SAVE_SCHEMA_VERSION = 4;
export const SAVE_FORMAT_VERSION = 5;

/** The part of `localStorage` the save code needs; tests pass an in-memory version. */
export interface SaveStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

/**
 * Component fields written to the save, in the order they appear in the JSON.
 * `constructorLineups` is computed from the grid and `rivalStaffOfferYears` is read from `rivalStaffContractYears`.
 */
export const SAVED_FIELDS: readonly string[] = [
  'careerSettledRaceKeys', 'careerStarted', 'selectedCareerConstructorName', 'careerSaveId', 'seasonYear',
  'careerSeasonHistory', 'careerChronicle', 'careerChronicleProcessedYears', 'careerWorldEvents',
  'careerWorldPulseKeys', 'careerTeamIdentity', 'careerRebuildPhilosophy', 'careerRebuildPhilosophyYear',
  'careerRebuildPlanHistory', 'careerRebuildPlanNotice', 'careerDebriefChoices', 'careerMediaPrompts',
  'careerMediaReputation', 'careerJournalistRelationships', 'careerPressConferenceRounds', 'careerRivalMindGames',
  'careerSponsorBrandImage', 'titleSponsorId', 'titleSponsorActivationYears', 'titleSponsorHistory',
  'commercialFanPopularity', 'commercialMerchandiseLevel', 'commercialCampaignsUsed', 'commercialBusinessNews',
  'commercialBiddingHeat', 'rivalSponsorMarket', 'rivalSponsorPortfolios', 'rivalSponsorReputation',
  'rivalSponsorHistory', 'sponsorMarketNews', 'sponsorMarketActionsUsed', 'sponsorActivationActionsUsed',
  'sponsorActivationNews', 'sponsorActivationPlans', 'sponsorRequests', 'sponsorDynamicEvents',
  'sponsorDynamicEventKeys', 'sponsorAutoDelegateRoutine', 'sponsorDisputes', 'sponsorLegalReputation',
  'sponsorLegalHistory', 'sponsorLegalInsurance', 'sponsorInsuranceHistory', 'sponsorInsuranceClaims',
  'sponsorInsuranceBanUntilYear', 'rivalInsuranceEnforcement', 'rivalInsuranceEnforcementProcessedYears',
  'sponsorInsuranceDeclinedYear', 'sponsorRequestGeneratedWindows', 'sponsorPerformanceReviews',
  'sponsorSportingReviews', 'sponsorFulfilmentPriorities', 'sponsorDelegationsUsed', 'sponsorStaffSkills',
  'sponsorStaffTrainingUsedYears', 'commercialSpecialists', 'commercialSpecialistOffers',
  'commercialSpecialistSequence', 'commercialDepartmentStructure', 'commercialStaffNews', 'commercialStaffReviews',
  'commercialStaffMorale', 'commercialStaffRivalOffers', 'commercialStaffRivalryNews', 'commercialStaffAmbitions',
  'commercialStaffDevelopmentUsedYears', 'commercialLeadershipPipeline', 'commercialStaffSuccessionPlans',
  'commercialStaffSuccessionHistory', 'commercialDecisionAuthority', 'commercialDirectorProfiles',
  'commercialDirectorDevelopmentFocus', 'commercialDirectorTrainingUsedYears',
  'commercialDirectorDevelopmentHistory', 'commercialDirectorCareerHistory', 'commercialExecutiveState',
  'commercialSuccessionCandidates', 'commercialTalentScoutingReports', 'commercialTalentScoutingBudget',
  'commercialTalentScoutingUsedYears', 'commercialRecruitmentInterviews', 'commercialRecruitmentNegotiations',
  'commercialExecutiveOfferDeadlines', 'commercialRecruitmentContractYears', 'commercialRecruitmentSigningBonusPct',
  'commercialBoardRecruitmentPreference', 'commercialRecruitmentSalaryOffer', 'commercialDirectorObjectives',
  'commercialDirectorStrategy', 'commercialDepartmentExpansionRequest', 'commercialStaffPortfolios',
  'commercialPortfolioPerformance', 'commercialStaffDevelopment', 'commercialDirectorBoardConfidence',
  'commercialDirectorBoardReview', 'commercialDirectorImprovementPlan', 'commercialDirectorDismissalRecord',
  'commercialDirectorTransition', 'commercialDirectorLegacy', 'commercialDirectorRivalApproach',
  'commercialLeadershipReputation', 'commercialSuccessionNews', 'commercialInterimSinceYear',
  'commercialDirectorContract', 'commercialDirectorResignation', 'commercialDirectorRetentionRaisePct',
  'commercialBoardRetentionFunding', 'commercialDirectorPackageYears', 'commercialDirectorPackageRaisePct',
  'commercialDirectorPackageSigningBonusPct', 'commercialDirectorPackagePerformanceBonusPct',
  'commercialDirectorPackageTargetScore', 'commercialDirectorCounterOffer', 'commercialExecutiveSuccessionRole',
  'sponsorBrandActionsUsed', 'sponsorBrandNews', 'careerPoliticsTension', 'careerPoliticsDecisionYears',
  'careerPoliticsNews', 'selectedCareerMediaId', 'careerBudget', 'careerTotalIncome', 'careerTotalExpenses',
  'seasonIncome', 'seasonExpenses', 'seasonEndBonus', 'seasonSettledYears', 'facilities',
  'facilityCondition', 'facilityMaintenanceLastYear', 'staffHiddenProfiles', 'facilityConstruction',
  'facilityProposals', 'facilityProposalHistory', 'developmentProjects',
  'developmentReports', 'developmentProjectSequence', 'developmentPriority',
  'developmentPriorityYear', 'carDesigns', 'carParts', 'workPlan', 'costCapSpent', 'rivalTeamProfiles', 'rivalPaddockNews', 'careerTransactions',
  'driverContracts', 'preContractAgreements', 'careerDriverMarket', 'driverMarketNews', 'driverTransferHistory',
  'rivalScoutingNews', 'rivalScoutingProcessedYears', 'driverMarketSequence', 'marketNegotiationDriverId',
  'marketNegotiationStep', 'marketNegotiationOfferAnnual', 'marketNegotiationYears',
  'marketNegotiationCounterAnnual', 'marketNegotiationSeat', 'marketNegotiationApproach', 'marketNegotiationRole',
  'marketNegotiationBonusPct', 'marketNegotiationTarget', 'marketNegotiationExitClause',
  'marketNegotiationRaceStartGuarantee', 'marketNegotiationUpgradePriority', 'marketNegotiationNumberOnePath',
  'marketNegotiationMessage', 'marketNegotiationCompetingOffers', 'marketNegotiationExclusiveUntilRound',
  'driverAgentProfiles', 'driverAgentNews', 'driverScoutReports', 'driverScoutingNews', 'careerScouts',
  'selectedScoutingDriverId', 'academyProspects', 'academyRoster', 'rivalAcademyProspects', 'rivalAcademyOffers',
  'rivalAcademyProcessedYears', 'academyNews', 'academySequence', 'selectedAcademySeat', 'selectedReserveDriverId',
  'selectedReservePracticeSeat', 'reservePracticeRecords', 'rivalReservePracticeLog', 'raceDaySubstitution',
  'rivalEmergencyCoverLog', 'driverHealthStatuses', 'driverHealthNews', 'driverInjuries', 'fitnessProgramLevel', 'driverConditioning',
  'driverTrainingUsed', 'driverAttributeTrainingUsed', 'driverAttributeTrainingFocus', 'calendarDatesByYear',
  'careerCalendarDateIso', 'careerCalendarNews', 'offseasonActive', 'offseasonDaysRemaining',
  'calendarWindowActivities', 'calendarAgendaActions', 'calendarEventDecisions', 'careerMail', 'mailSequence', 'newsSeenKey',
  'contractSignatures', 'notificationSnoozes', 'notificationSnoozedHistory', 'selectedReserveSubstitutionSeat',
  'selectedReserveSubstitutionId', 'driverUnavailableConfirmed', 'staffRoster', 'staffOffers', 'staffSequence',
  'staffNews', 'staffCareerRecords', 'rivalStaffTargets', 'rivalStaffOfferSalaries', 'rivalStaffSigningBonuses',
  'rivalStaffOfferYears', 'rivalStaffNegotiations', 'paddockStaffMovements', 'staffPaddockProcessedYears',
  'staffRelationships', 'driverStaffChemistry', 'staffTeamChemistry', 'departmentDisputes', 'departmentDisputeDates',
  'staffCareerMoves', 'staffCareerMoveHistory', 'staffLongTermContracts', 'staffAmbitions', 'staffProteges',
  'staffScoutingReports', 'currentRegulation', 'upcomingRegulation', 'constructorLineups',
  'sponsorOffers', 'sponsorContracts', 'sponsorOfferSequence', 'sponsorEconomyCycle', 'sponsorEconomyIndex',
  'sponsorEconomyProcessedYear', 'sponsorCompanyHealth', 'sponsorEconomicEvents', 'sponsorEconomicEntrants',
  'sponsorAcquisitionOpportunities', 'sponsorPortfolioStrategy', 'sponsorExclusivityPremiumPct',
  'sponsorAcquisitionProcessedYears', 'sponsorAcquisitionNews', 'sponsorReputation', 'commercialBoardReviewYear',
  'commercialBoardScore', 'commercialBoardOutcome', 'sponsorNews', 'sponsorNegotiationHistory',
  'sponsorRelationshipEvents', 'sponsorRelationshipActionUsed', 'sponsorContractHistory', 'teamReputation',
  'managerBoardPersonality', 'boardSeasonGoal', 'boardMinimumGoal', 'boardConfidence', 'boardPoorSeasons', 'careerDismissed',
  'boardLastReviewYear', 'managerAnnualSalary', 'managerContractYears', 'managerContractStartYear',
  'managerContractEndYear', 'managerMidseasonReviewYear', 'managerJobOffers', 'pendingManagerTakeover',
  'managerEmployerHistory', 'managerEmployerStartYear', 'manager', 'ownTeam', 'managerJobMarketCycle', 'selectedManagerJobOfferId',
  'managerOfferNegotiatedSalary', 'managerOfferNegotiatedYears', 'managerOfferNegotiatedObjective',
  'managerJobMarketNotice', 'managerContractNotice', 'boardGovernanceStatus', 'boardGovernanceType',
  'boardGovernanceYear', 'boardGovernanceReason', 'boardGovernanceOutcome', 'managerImprovementPlanYear',
  'investorOwnershipModel', 'investorName', 'investorPressure', 'investorBriefingYear', 'investorOfferStatus',
  'investorOfferYear', 'investorOfferCapital', 'investorGovernanceOutcome', 'investorHistory', 'investorMandate',
  'investorMandateStatus', 'investorMandateSetYear', 'investorMandateDeadlineYear',
  'investorMandateLastEvaluationYear', 'ownershipTenureYears', 'ownershipStartYear', 'ownershipSuccessionRisk',
  'ownershipSaleStatus', 'ownershipSaleOffer', 'ownershipSaleYear', 'ownershipBuyerName',
  'ownershipSuccessionSummary', 'ownershipLastSuccessionCheckYear', 'constructorEvolutionHistory',
  'constructorEvolutionProcessedYears', 'investorMandateSummary', 'investorSportingFactionSupport',
  'investorCommercialFactionSupport', 'driverMorale', 'driverMoraleNews', 'driverRivalry', 'teamOrderPolicy',
  'driverCareerProfiles', 'driverCareerTimeline', 'driverRelations', 'driverCommitments', 'driverCommitmentSequence',
  'driverLoyaltyMemories', 'driverMemorySequence', 'driverPersonalityStates', 'teammateRelationships',
  'driverContractPolitics', 'paddockDriverRelationships', 'paddockDramaNews', 'selectedPaddockRelationshipKey',
  'selectedDriverRelationName', 'driverRelationsNews', 'driverDisciplinaryWarnings', 'driverAttributeProfiles',
  'selectedComparisonDriverA', 'selectedComparisonDriverB', 'driverDevelopmentNews', 'driverCareerLastProcessedYear',
  'paddockPoliticsUsed', 'paddockPoliticsNews', 'powerUnitStates', 'appliedGridPenaltyEvents', 'gameMode',
  'gameModeChosen', 'activeTab', 'raceBattleMode', 'wingLevelChoice', 'marketNegotiationTalk', 'contractTalkCooldowns', 'agentTalks', 'awardsEvening', 'homeRaceChoices', 'fanState', 'rivalPrincipals', 'storylines', 'transferRules', 'fridayPractice', 'sprintWeekend', 'sprintsFrom', 'seasonRivalTeam', 'seasonRivalYear', 'weekendGoalLog', 'aiPowerUnits', 'teamOrganisationRating', 'teamName', 'showSeasonSummary', 'showRaceSummary',
  'raceSummaryView', 'lastRaceSummary', 'completedRaces', 'pendingRace', 'pendingRaceDecision', 'racePaceMode', 'racePaceByDriver', 'raceBattleByDriver',
  'teamRadioMessages', 'strategyPlannerOpen', 'selectedStrategyDriver', 'strategyChartStartingTyre',
  'strategyChartFocus', 'customStrategyPitLapOne', 'customStrategyPitLapTwoA', 'customStrategyPitLapTwoB', 'strategyLaterTyres', 'strategyPlanRound',
  'handledRaceDecisionKeys', 'fantasyStrategyChoices', 'fantasyStartingTyres', 'liveRaceActive', 'liveRaceLap',
  'fantasyRoster', 'qualifyingResults', 'fantasyQualifyingResults', 'qualifyingRound', 'qualifyingStage',
  'qualifyingPool', 'qualifyingSessionResults', 'q1Results', 'q2Results', 'q3Results', 'draftStep',
  'currentDriverOffer', 'driverOfferRerollsLeft', 'principalDraftOptions', 'engineDraftOptions',
  'historicalDriverVersions', 'historicalConstructorSeasons', 'historicalPrincipalVersions',
  'historicalEngineVersions', 'historicalCatalogLoaded', 'plannedPaceMode', 'plannedBattleMode', 'startSeason', 'leagueState', 'parkedLeagues', 'pastLeagueSeasons', 'freeAgent',
];

const SAVED_FIELD_SOURCES: Readonly<Record<string, string>> = { rivalStaffOfferYears: 'rivalStaffContractYears' };

type SaveSource = Record<string, any> & { constructors: { name: string; drivers: object[] }[] };

/** Builds the JSON text of a save from the live game state. */
export function buildSavePayload(source: SaveSource): string {
  const data: Record<string, unknown> = { schemaVersion: SAVE_SCHEMA_VERSION };
  for (const field of SAVED_FIELDS) {
    data[field] = field === 'constructorLineups'
      ? source.constructors.map(team => ({ name: team.name, drivers: team.drivers.map(driver => ({ ...driver })) }))
      : field === 'pendingRace' ? packRace(source['pendingRace'])
      : source[SAVED_FIELD_SOURCES[field] ?? field];
  }
  data['saveFormatVersion'] = SAVE_FORMAT_VERSION;
  return JSON.stringify(data);
}

/** True when the text is a career save this version of the game can read. */
export function isValidCareerSaveText(raw: string): boolean {
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.length <= 1000;
    if (!parsed || typeof parsed !== 'object') return false;
    if (Number.isFinite(parsed.schemaVersion) && parsed.schemaVersion > SAVE_SCHEMA_VERSION) return false;
    if (Number.isFinite(parsed.saveFormatVersion) && parsed.saveFormatVersion > SAVE_FORMAT_VERSION) return false;
    const hasRecognisedShape = ['careerStarted', 'fantasyRoster', 'completedRaces', 'careerSaveId', 'constructorLineups'].some(key => Object.prototype.hasOwnProperty.call(parsed, key));
    if (!hasRecognisedShape) return false;
    if (parsed.completedRaces !== undefined && !Array.isArray(parsed.completedRaces)) return false;
    if (parsed.fantasyRoster !== undefined && !Array.isArray(parsed.fantasyRoster)) return false;
    if (parsed.careerStarted !== undefined && typeof parsed.careerStarted !== 'boolean') return false;
    return true;
  } catch { return false; }
}

function trySet(storage: SaveStorage, key: string, value: string): boolean {
  try { storage.setItem(key, value); return true; } catch { return false; }
}

/**
 * Stores the career itself. When the browser storage is full, older copies make room one at a time, least useful
 * first: the latest progress matters more than a second backup. `spareBackup` protects the newest backup for when
 * it is the only valid career left. A failed write leaves the stored career as it was.
 */
function storeCareer(storage: SaveStorage, payload: string, spareBackup: boolean): void {
  const write = (): boolean => { try { storage.setItem(SAVE_KEY, payload); return true; } catch { return false; } };
  if (write()) return;
  const expendable = [SAVE_PREVIOUS_BACKUP_KEY, SAVE_CORRUPT_KEY, SAVE_BEFORE_RESET_KEY, ...(spareBackup ? [] : [SAVE_BACKUP_KEY])];
  for (const key of expendable) {
    if (storage.getItem(key) === null) continue;
    storage.removeItem?.(key);
    if (write()) return;
  }
  throw new Error('The browser storage is full or unavailable.');
}

/**
 * Writes an autosave, keeping the last two valid saves as backups when there is room, and checks what was written.
 * Throws on failure.
 */
export function writeSave(storage: SaveStorage, payload: string): void {
  if (!isValidCareerSaveText(payload)) throw new Error('Generated save failed validation.');
  const current = storage.getItem(SAVE_KEY);
  const currentIsValid = !!current && isValidCareerSaveText(current);
  if (currentIsValid) {
    // Backups are a bonus: one that does not fit must never stop the career itself from being saved.
    if (!trySet(storage, SAVE_PREVIOUS_BACKUP_KEY, storage.getItem(SAVE_BACKUP_KEY) || current)) storage.removeItem?.(SAVE_PREVIOUS_BACKUP_KEY);
    if (!trySet(storage, SAVE_BACKUP_KEY, current)) {
      storage.removeItem?.(SAVE_PREVIOUS_BACKUP_KEY);
      trySet(storage, SAVE_BACKUP_KEY, current);
    }
  }
  storeCareer(storage, payload, !currentIsValid);
  const written = storage.getItem(SAVE_KEY);
  if (!written || written !== payload || !isValidCareerSaveText(written)) throw new Error('Save verification failed.');
}

/** Replaces the stored save with an imported or downloaded one, backing up the current valid save first. Throws `unverifiedMessage` if the write cannot be read back. */
export function replaceSave(storage: SaveStorage, payload: string, unverifiedMessage: string): void {
  const current = storage.getItem(SAVE_KEY);
  // The career being replaced is kept as the backup, so if both do not fit, the replacement is refused.
  if (current && isValidCareerSaveText(current) && !trySet(storage, SAVE_BACKUP_KEY, current)) {
    storage.removeItem?.(SAVE_PREVIOUS_BACKUP_KEY);
    storage.setItem(SAVE_BACKUP_KEY, current);
  }
  storeCareer(storage, payload, true);
  if (storage.getItem(SAVE_KEY) !== payload) throw new Error(unverifiedMessage);
}

export type RecoveredSave = { value: string | null; status?: 'Recovered from backup' | 'Save needs recovery' };

/**
 * Picks the save text to load. An invalid save is replaced by the backup when that is valid (the bad one is kept
 * under the corrupt key). With no valid backup the result has no value and the status 'Save needs recovery'.
 */
export function recoverSave(storage: SaveStorage): RecoveredSave {
  const value = storage.getItem(SAVE_KEY);
  if (!value || isValidCareerSaveText(value)) return { value };
  const backup = storage.getItem(SAVE_BACKUP_KEY);
  if (!backup || !isValidCareerSaveText(backup)) return { value: null, status: 'Save needs recovery' };
  trySet(storage, SAVE_CORRUPT_KEY, value);
  storeCareer(storage, backup, true);
  return { value: backup, status: 'Recovered from backup' };
}

/**
 * Clears the career save and its backups, so the next load starts a fresh career. The backups must go too:
 * otherwise a later invalid save would be "recovered" to the career the player chose to leave.
 *
 * The current save (or, if it is unreadable, its newest valid backup) is kept under SAVE_BEFORE_RESET_KEY when
 * there is room. Browsers allow only a few megabytes per site, and a long career is stored three times (save and
 * two backups), so every save key is removed before the copy is written. If the copy still does not fit, the
 * reset goes ahead without it: a full storage must not stop the player from starting over.
 * Returns whether a previous career was kept.
 */
export function clearCareerForNewStart(storage: SaveStorage & { removeItem(key: string): void }): boolean {
  const candidates = [SAVE_KEY, SAVE_BACKUP_KEY, SAVE_PREVIOUS_BACKUP_KEY].map(key => storage.getItem(key));
  const previous = candidates.find((value): value is string => !!value && isValidCareerSaveText(value)) ?? null;
  for (const key of [SAVE_KEY, SAVE_BACKUP_KEY, SAVE_PREVIOUS_BACKUP_KEY, SAVE_CORRUPT_KEY, SAVE_BEFORE_RESET_KEY]) storage.removeItem(key);
  if (storage.getItem(SAVE_KEY) !== null) throw new Error('The browser did not allow the career save to be cleared.');
  if (!previous) return false;
  try { storage.setItem(SAVE_BEFORE_RESET_KEY, previous); } catch { /* No room for the copy: start over without it. */ }
  if (storage.getItem(SAVE_BEFORE_RESET_KEY) === previous) return true;
  storage.removeItem(SAVE_BEFORE_RESET_KEY);
  return false;
}
