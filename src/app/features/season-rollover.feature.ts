import { isQuiet, rulesOf } from '../domain/rule-calendar';
import * as teamCosts from '../domain/team-costs';
import type {
  UpgradeKey,
  CareerRebuildPhilosophy,
  CareerSeasonRecord,
  AcademyProspect,
  TechnicalRegulation,
} from '../app.models';
import type { AppComponent } from '../app.component';

/**
 * New year rollover and technical regulations.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class SeasonRolloverFeature {
  /** Before the new season: the organisation grows towards the car's level, but shrinks when last season's income cannot carry it. */
  resizeOrganisationForNewSeason(this: AppComponent): void {
    const before = this.organisationRating;
    const after = teamCosts.nextOrganisationRating(before, this.effectiveConstructorRating, this.seasonIncome);
    this.teamOrganisationRating = after;
    if (Math.abs(after - before) < 0.5) return;
    const grew = after > before;
    this.careerCalendarNews.unshift({ date: this.careerCalendarDateIso, title: grew ? 'The organisation grows' : 'The organisation is scaled back', detail: grew ? `The factory takes on staff to match the car: about ${teamCosts.headcount(after)} people, costing €${Math.round(teamCosts.annualOrganisationCost(after) / 100_000) / 10}m a season.` : `Last season's income cannot carry the full organisation. The team cuts back to about ${teamCosts.headcount(after)} people, costing €${Math.round(teamCosts.annualOrganisationCost(after) / 100_000) / 10}m a season.`, kind: 'event' });
  }
  startNewYear(this: AppComponent): void {
    if (this.careerDismissed) return;
    if (!this.seasonComplete || !this.careerStarted || !this.selectedCareerConstructorName) return;
    const earlierMail = new Set(this.careerMail.map(mail => mail.id)), drivers = this.seatNames();
    this.expireOverdueCareerDecisions(this.seasonRaceCount, true);
    const finalPosition = this.finalFantasyStanding?.position ?? null;
    const seasonRecord: CareerSeasonRecord = {
      year: this.seasonYear,
      ...(this.leagueState ? { league: this.leagueState.id } : {}),
      racesCompleted:this.completedRaces.length,
      teamPoints: this.fantasyTotal,
      budgetAtFinish: this.careerBudget,
      finalPosition,
      totalIncome: this.seasonIncome,
      totalExpenses: this.seasonExpenses,
      seasonEndBonus: this.seasonEndBonus,
      seasonNetChange: this.seasonNetChange,
      constructorStandings: this.championshipStandings.map(row => ({name:row.name,points:row.points})),
      driverStandings: this.driverStandings.map(row => ({name:row.name,team:row.team,points:row.points})),
      raceResults: this.completedRaces.map(race => ({round:race.round,name:race.name,own:this.ownDriversOf(race),winner:race.winner,winnerTeam:[...(race.results??[]),...(race.fantasyResults??[])].find(result=>result.name===race.winner)?.team,teamPoints:race.fantasyPoints,fastestLapDriver:[...(race.results??[]),...(race.fantasyResults??[])].find(result=>result.fastestLap)?.name,qualifyingResults:[...(race.qualifying??[]),...(race.fantasyQualifying??[])].map(result=>({name:result.name,position:result.position})),driverResults:[...(race.results??[]),...(race.fantasyResults ?? [])].map(result => ({name:result.name,position:result.position,points:result.points,status:result.status,fastestLap:!!result.fastestLap}))})),
      partsAtFinish: this.carPartsOf(this.selectedCareerConstructorName),
      developmentProjectsAtFinish: this.developmentProjects.map(project => ({...project})),
      driverLineup: this.fantasyDriverAssets.map(driver => driver.displayName || driver.name),
      regulationAtFinish: {title:this.currentRegulation.title,category:this.currentRegulation.category,adapted:this.currentRegulation.adapted}
    };
    // Archive by year so a repeated click or restored stale state cannot duplicate a season.
    this.careerSeasonHistory = [...this.careerSeasonHistory.filter(season => season.year !== this.seasonYear), seasonRecord].sort((a,b) => a.year-b.year);
    this.sendSeasonMemories();
    if (this.lowerLeague) { this.closeRivalSeason(); this.startLeagueYear(earlierMail); return; }
    this.reviewBoardContract();
    if (this.careerDismissed && !this.pendingManagerTakeover) { this.save(); return; }
    // After the dismissal check, which comes here a second time once you have a new team.
    this.closeRivalSeason();
    if (this.pendingManagerTakeover) this.careerDismissed = false;
    if (this.pendingManagerTakeover?.league) { this.startJobBelowF1(this.pendingManagerTakeover, earlierMail); return; }
    for(const junior of this.academyRoster){if((junior.ageLastUpdatedYear||junior.recruitedYear)<this.seasonYear){junior.age=Math.min(25,junior.age+1);junior.ageLastUpdatedYear=this.seasonYear;this.refreshAcademyPathway(junior);}}
    this.checkFans();
    this.transferRulesSeasonEnd();
    this.processRivalAcademyEcosystem();
    this.processConstructorEvolution();
    this.processAlumniStaffAnnualProgression();
    this.processDriverCareerYear();
    this.processStaffAnnualReview();
    this.processPaddockStaffMarket();
    this.processFormerDriverJobs();
    this.reviewManagedContractPerformance();
    this.reviewDriverSpecificContractClauses();
    this.resolveExpiredManagedContracts();
    this.seasonYear += 1;
    this.closeStaleStories();
    this.processSponsorEconomicYear();
    this.applySponsorAnnualCommitments();
    for(const junior of this.academyRoster)if(junior.promotionPlan&&junior.promotionPlan.effectiveYear<this.seasonYear)delete junior.promotionPlan;
    const newEmployer = !!this.pendingManagerTakeover;
    if (this.pendingManagerTakeover) this.applyManagerTakeover(this.pendingManagerTakeover);
    this.resizeOrganisationForNewSeason();
    this.seasonIncome = 0; this.seasonExpenses = 0; this.seasonEndBonus = 0;
    this.applyPreContractAgreements();
    this.applyRivalDriverDeals(this.seasonYear);
    this.settleOwnerWishes();
    this.settleSponsorDrivers();
    for(const relation of Object.values(this.driverRelations)){relation.talksThisSeason=0;}
    this.currentRegulation = {...this.upcomingRegulation, adapted:!!this.upcomingRegulation.major || isQuiet(this.upcomingRegulation)};
    this.upcomingRegulation = this.generateRegulation(this.seasonYear + 1);
    for (const junior of this.academyRoster) junior.academySeasons += 1;
    this.buildCarsForNewSeason(this.seasonYear);
    this.developRivalsForNewSeason(this.seasonYear);
    if (!newEmployer) this.setNewSeasonGoal(finalPosition);
    this.parkedLeaguesWinter(this.seasonYear-1);
    const seasonRookies=this.generateSeasonRookies(this.seasonYear);
    for(const rookie of seasonRookies){if(!this.careerDriverMarket.some(driver=>driver.name===rookie.name))this.careerDriverMarket.push(rookie);}
    this.processAiDriverMarket();
    this.transferRulesNewSeason();
    this.agentsNewSeason();
    this.createOffseasonChronicle(seasonRecord,this.seasonYear,seasonRookies);
    this.resetForNewSeason();
    this.careerCalendarNews.unshift({date:this.careerCalendarDateIso,title:`${this.seasonYear} season is underway`,detail:'The new championship season is ready. Follow the calendar day by day between race weekends.',kind:'event'}); this.ensureDriverContracts(); if(!this.selectedDriverRelationName)this.selectedDriverRelationName=this.fantasyDriverAssets[0]?.displayName||this.fantasyDriverAssets[0]?.name||''; this.refreshStaffOffers(); this.save(); this.toast = `Career continued into ${this.seasonYear}. Your new car keeps part of last season's upgrades. Budget, active R&D projects, driver contracts and the previous-season archive are preserved.`; setTimeout(() => this.toast = '', 4500); this.refreshSponsorOffers(); this.generateManagementInboxEvents(); this.spreadNewMail(earlierMail, 0); this.save();
    if (!newEmployer) this.showSignings(drivers);
    this.ensureSeasonRival();
    this.checkFans();
  }
  /** Clears everything that belongs to the finished season. */
  resetForNewSeason(this: AppComponent): void {
    this.completedRaces = []; this.pendingRace = null; this.pendingRaceDecision = null; this.liveRaceActive = false; this.liveRaceLap = 0;
    this.qualifyingResults = []; this.fantasyQualifyingResults = []; this.qualifyingRound = 0; this.qualifyingStage = 0; this.qualifyingPool = []; this.qualifyingSessionResults = []; this.q1Results = []; this.q2Results = []; this.q3Results = [];
    this.showRaceSummary = false; this.showSeasonSummary = false; this.lastRaceSummary = null; this.raceSummaryView = 'results'; this.selectedHistoryRace = null;
    this.pendingRaceDecision = null; this.strategyScreenOpen = false; this.strategyPlannerOpen = false; this.fantasyStartingTyres = {}; this.fantasyStrategyChoices = {}; this.handledRaceDecisionKeys = [];
    this.powerUnitStates = {}; this.aiPowerUnits = {}; this.appliedGridPenaltyEvents = []; this.teamRadioMessages = []; this.selectedStrategyDriver = ''; this.customStrategyPitLapOne = 0; this.strategyPlanRound = 0; this.customStrategyPitLapTwoA = 0; this.customStrategyPitLapTwoB = 0;
    this.fantasyRoster = this.fantasyRoster.map(asset => asset.type.startsWith('DRIVER') ? {...asset, season:this.seasonYear, detail:`${this.selectedCareerConstructorName} · ${this.seasonYear} race driver`} : asset);
    this.qualifyingResults = []; this.fantasyQualifyingResults = []; this.activeTab = 'career'; this.gameMode = 'realistic'; this.gameModeChosen = true;
    this.offseasonActive=false; this.offseasonDaysRemaining=0;
  }
  sanitizeAcademyProspect(this: AppComponent, item:any): AcademyProspect { const potential = Math.max(45,Math.min(99,Math.round(Number(item.potential)||60))); const rating = Math.max(35,Math.min(potential,Math.round(Number(item.rating)||45))); return {id:String(item.id),name:String(item.name).slice(0,40),age:Math.max(15,Math.min(22,Math.floor(Number(item.age)||18))),rating,potential,pace:Math.max(30,Math.min(potential,Math.round(Number(item.pace)||rating))),consistency:Math.max(30,Math.min(potential,Math.round(Number(item.consistency)||rating))),racecraft:Math.max(30,Math.min(potential,Math.round(Number(item.racecraft)||rating))),wetWeather:Math.max(30,Math.min(potential,Math.round(Number(item.wetWeather)||rating))),scoutingCost:250000}; }
  hash(this: AppComponent, text: string): number { let h = 2166136261; for (let i=0;i<text.length;i++) h = Math.imul(h ^ text.charCodeAt(i),16777619); return h >>> 0; }
  validQuality(this: AppComponent, value: any): number { return Number.isFinite(value) ? Math.max(0.9, Math.min(1.1, Number(value))) : 1; }
  /** The first season of a career: the car already fits the rules of that year. */
  baselineRegulation(this: AppComponent, year: number = this.startSeason): TechnicalRegulation { return {...this.generateRegulation(year),id:`baseline-${year}`,adapted:true}; }
  generateRegulation(this: AppComponent, year:number, previousTitle?:string): TechnicalRegulation {
    const random=(at:number)=>this.hashRandom(`${this.careerSaveId}|technical-regulations|${at}`)();
    const rule=rulesOf(year,random,previousTitle ?? this.currentRegulation?.title);
    return {...rule,...(rule.areas?{major:true}:{}),id:`technical-regulation-${year}-${this.hash(`${this.careerSaveId}|technical-regulations|${year}`).toString(16)}`,year,adapted:isQuiet({...rule,major:!!rule.areas})};
  }
  recentTechnicalPlanCount(this: AppComponent, philosophy:CareerRebuildPhilosophy): number {
    return this.careerRebuildPlanHistory.filter(plan=>plan.philosophy===philosophy&&plan.year>=this.seasonYear-2&&plan.year<=this.seasonYear).length;
  }
  regulationEfficiency(this: AppComponent, category:UpgradeKey): number {
    if (this.currentRegulation.year !== this.seasonYear || this.currentRegulation.category !== category || this.currentRegulation.year <= this.startSeason || this.currentRegulation.major || isQuiet(this.currentRegulation)) return 1;
    if(this.currentRegulation.adapted)return Math.min(0.995,0.97+this.recentTechnicalPlanCount('facilities')*0.005);
    const performanceExpertise=(category==='aero'||category==='chassis')?this.recentTechnicalPlanCount('performance'):category==='reliability'?this.recentTechnicalPlanCount('reliability'):0;
    return Math.min(0.94,this.currentRegulation.efficiency+performanceExpertise*0.025);
  }
  adaptToCurrentRegulation(this: AppComponent): void {
    if (!this.canAdaptCurrentRegulation) { this.toast = this.currentRegulation.adapted ? 'Your current technical rules have already been addressed.' : this.seasonComplete ? 'Continue into the next season before adapting the design.' : this.liveRaceActive || this.pendingRace || this.qualifyingRound === this.nextRound || !!this.qualifyingStage ? 'Design adaptation is only available between race weekends.' : this.carSpendingProblem(this.regulationAdaptationCost); setTimeout(() => this.toast='',3500); return; }
    const cost=this.regulationAdaptationCost;
    this.recordCarSpending(`Technical regulation adaptation · ${this.currentRegulation.title}`,cost);
    this.currentRegulation.adapted=true; this.addCareerChronicle(this.seasonYear,'regulations',`Technical adaptation completed: ${this.currentRegulation.title}`,`${this.packageCategoryLabel(this.currentRegulation.category)} adaptation cost €${cost.toLocaleString('en-GB')}. Rebuilding philosophy expertise contributed to the adaptation programme.`); this.save(); this.toast=`Design adaptation completed. ${this.packageCategoryLabel(this.currentRegulation.category)} effectiveness restored to ${Math.round(this.regulationEfficiency(this.currentRegulation.category)*100)}%.`; setTimeout(()=>this.toast='',4000);
  }

  /** Three seasons of strategic choices build technical expertise instead of resetting every January. */
  get regulationCycleForecast(): {year:number;title:string;category:UpgradeKey;description:string;status:'current'|'announced'|'projected';efficiency:number;adaptationCost:number;major:boolean;areas?:TechnicalRegulation['areas']}[] {
    const self = this as unknown as AppComponent;
    const current={...self.currentRegulation};
    const upcoming={...self.upcomingRegulation};
    const projectedA=self.generateRegulation(self.seasonYear+2,upcoming.title);
    const projectedB=self.generateRegulation(self.seasonYear+3,projectedA.title);
    return [current,upcoming,projectedA,projectedB].map((rule,index)=>({year:rule.year,title:rule.title,category:rule.category,description:rule.description,status:(index===0?'current':index===1?'announced':'projected') as 'current'|'announced'|'projected',efficiency:rule.efficiency,adaptationCost:rule.adaptationCost,major:!!rule.major,areas:rule.areas}));
  }
  get regulationAdaptationCost(): number {
    const self = this as unknown as AppComponent;
    const facilitiesExpertise=self.recentTechnicalPlanCount('facilities');
    const disciplineExpertise=self.currentRegulation.category==='reliability'?self.recentTechnicalPlanCount('reliability'):self.currentRegulation.category==='aero'||self.currentRegulation.category==='chassis'?self.recentTechnicalPlanCount('performance'):0;
    const discount=Math.min(0.24,facilitiesExpertise*0.06+disciplineExpertise*0.04);
    return Math.round(self.currentRegulation.adaptationCost*(1-discount)/50_000)*50_000;
  }
  get canAdaptCurrentRegulation(): boolean { const self = this as unknown as AppComponent; return self.careerStarted && self.currentRegulation.year > self.startSeason && !self.currentRegulation.major && !self.currentRegulation.adapted && !self.seasonComplete && !self.liveRaceActive && !self.pendingRace && self.qualifyingRound !== self.nextRound && !self.qualifyingStage && self.careerBudget >= self.regulationAdaptationCost && self.costCapLeft >= self.regulationAdaptationCost; }
}
