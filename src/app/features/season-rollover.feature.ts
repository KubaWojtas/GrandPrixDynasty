import { carSeconds, signedSeconds } from '../domain/car-seconds';
import type { CarArea } from '../domain/car-design';
import * as teamCosts from '../domain/team-costs';
import type {
  UpgradeKey,
  CareerRebuildPhilosophy,
  CareerSeasonRecord,
  AcademyProspect,
  TechnicalRegulation,
} from '../app.models';
import type { AppComponent } from '../app.component';
import * as carDesign from '../domain/car-design';

/** The big rule changes that come every two to four years. Each throws away part of one area of every car. */
const MAJOR_RULES: Record<carDesign.CarArea, { title: string; description: string }> = {
  engine: { title: 'New power-unit formula', description: 'The engine rules change completely. Part of every power unit is no longer legal, and teams with the same supplier share the same fate. The engine has to be rebuilt.' },
  aero: { title: 'New aerodynamic concept', description: 'New rules for wings and floor make part of every aerodynamic design illegal. Cars that relied on downforce lose the most. The aero package has to be rebuilt.' },
  chassis: { title: 'New chassis and suspension rules', description: 'New dimensions, weight and suspension rules make part of every chassis unusable. The platform has to be rebuilt.' },
};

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
    const earlierMail = new Set(this.careerMail.map(mail => mail.id));
    this.expireOverdueCareerDecisions(this.seasonRaceCount, true);
    const finalPosition = this.finalFantasyStanding?.position ?? null;
    const seasonRecord: CareerSeasonRecord = {
      year: this.seasonYear,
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
      raceResults: this.completedRaces.map(race => ({round:race.round,name:race.name,winner:race.winner,winnerTeam:[...(race.results??[]),...(race.fantasyResults??[])].find(result=>result.name===race.winner)?.team,teamPoints:race.fantasyPoints,fastestLapDriver:[...(race.results??[]),...(race.fantasyResults??[])].find(result=>result.fastestLap)?.name,qualifyingResults:[...(race.qualifying??[]),...(race.fantasyQualifying??[])].map(result=>({name:result.name,position:result.position})),driverResults:[...(race.results??[]),...(race.fantasyResults ?? [])].map(result => ({name:result.name,position:result.position,points:result.points,status:result.status,fastestLap:!!result.fastestLap}))})),
      upgradesAtFinish: {...this.careerUpgrades},
      packagesAtFinish: {...this.careerPackages},
      packageQualityAtFinish: {...this.careerPackageQuality},
      developmentProjectsAtFinish: this.developmentProjects.map(project => ({...project})),
      driverLineup: this.fantasyDriverAssets.map(driver => driver.displayName || driver.name),
      regulationAtFinish: {title:this.currentRegulation.title,category:this.currentRegulation.category,adapted:this.currentRegulation.adapted}
    };
    // Archive by year so a repeated click or restored stale state cannot duplicate a season.
    this.careerSeasonHistory = [...this.careerSeasonHistory.filter(season => season.year !== this.seasonYear), seasonRecord].sort((a,b) => a.year-b.year);
    this.reviewBoardContract();
    if (this.careerDismissed && !this.pendingManagerTakeover) { this.save(); return; }
    if (this.pendingManagerTakeover) this.careerDismissed = false;
    for(const junior of this.academyRoster){if((junior.ageLastUpdatedYear||junior.recruitedYear)<this.seasonYear){junior.age=Math.min(25,junior.age+1);junior.ageLastUpdatedYear=this.seasonYear;this.refreshAcademyPathway(junior);}}
    this.transferRulesSeasonEnd();
    this.processRivalAcademyEcosystem();
    this.processConstructorEvolution();
    this.processAlumniStaffAnnualProgression();
    this.processDriverCareerYear();
    this.processStaffAnnualReview();
    this.processPaddockStaffMarket();
    this.reviewManagedContractPerformance();
    this.reviewDriverSpecificContractClauses();
    this.resolveExpiredManagedContracts();
    this.seasonYear += 1;
    this.closeStaleStories();
    this.processSponsorEconomicYear();
    this.applySponsorAnnualCommitments();
    for(const junior of this.academyRoster)if(junior.promotionPlan&&junior.promotionPlan.effectiveYear<this.seasonYear)delete junior.promotionPlan;
    if (this.pendingManagerTakeover) this.applyManagerTakeover(this.pendingManagerTakeover);
    this.resizeOrganisationForNewSeason();
    this.seasonIncome = 0; this.seasonExpenses = 0; this.seasonEndBonus = 0;
    this.applyPreContractAgreements();
    this.settleOwnerWishes();
    this.settleSponsorDrivers();
    for(const relation of Object.values(this.driverRelations)){relation.talksThisSeason=0;}
    this.currentRegulation = {...this.upcomingRegulation, adapted:false};
    this.upcomingRegulation = this.generateRegulation(this.seasonYear + 1);
    for (const junior of this.academyRoster) junior.academySeasons += 1;
    this.buildCarsForNewSeason(this.seasonYear);
    this.developRivalsForNewSeason(this.seasonYear);
    const seasonRookies=this.generateSeasonRookies(this.seasonYear);
    for(const rookie of seasonRookies){if(!this.careerDriverMarket.some(driver=>driver.name===rookie.name))this.careerDriverMarket.push(rookie);}
    this.processAiDriverMarket();
    this.transferRulesNewSeason();
    this.createOffseasonChronicle(seasonRecord,this.seasonYear,seasonRookies);
    this.completedRaces = []; this.pendingRace = null; this.pendingRaceDecision = null; this.liveRaceActive = false; this.liveRaceLap = 0;
    this.qualifyingResults = []; this.fantasyQualifyingResults = []; this.qualifyingRound = 0; this.qualifyingStage = 0; this.qualifyingPool = []; this.qualifyingSessionResults = []; this.q1Results = []; this.q2Results = []; this.q3Results = [];
    this.showRaceSummary = false; this.showSeasonSummary = false; this.lastRaceSummary = null; this.raceSummaryView = 'results'; this.selectedHistoryRace = null;
    this.pendingRaceDecision = null; this.strategyScreenOpen = false; this.strategyPlannerOpen = false; this.fantasyStartingTyres = {}; this.fantasyStrategyChoices = {}; this.handledRaceDecisionKeys = [];
    this.powerUnitStates = {}; this.aiPowerUnits = {}; this.appliedGridPenaltyEvents = []; this.teamRadioMessages = []; this.selectedStrategyDriver = ''; this.customStrategyPitLapOne = 0; this.strategyPlanRound = 0; this.customStrategyPitLapTwoA = 0; this.customStrategyPitLapTwoB = 0;
    this.fantasyRoster = this.fantasyRoster.map(asset => asset.type.startsWith('DRIVER') ? {...asset, season:this.seasonYear, detail:`${this.selectedCareerConstructorName} · ${this.seasonYear} race driver`} : asset);
    this.qualifyingResults = []; this.fantasyQualifyingResults = []; this.activeTab = 'career'; this.gameMode = 'realistic'; this.gameModeChosen = true;
    this.offseasonActive=false; this.offseasonDaysRemaining=0; this.careerCalendarNews.unshift({date:this.careerCalendarDateIso,title:`${this.seasonYear} season is underway`,detail:'The new championship season is ready. Follow the calendar day by day between race weekends.',kind:'event'}); this.ensureDriverContracts(); if(!this.selectedDriverRelationName)this.selectedDriverRelationName=this.fantasyDriverAssets[0]?.displayName||this.fantasyDriverAssets[0]?.name||''; this.refreshStaffOffers(); this.save(); this.toast = `Career continued into ${this.seasonYear}. Your new car keeps part of last season's upgrades. Budget, active R&D projects, driver contracts and the previous-season archive are preserved.`; setTimeout(() => this.toast = '', 4500); this.refreshSponsorOffers(); this.generateManagementInboxEvents(); this.spreadNewMail(earlierMail, 0); this.save();
    this.ensureSeasonRival();
  }
  sanitizeAcademyProspect(this: AppComponent, item:any): AcademyProspect { const potential = Math.max(45,Math.min(99,Math.round(Number(item.potential)||60))); const rating = Math.max(35,Math.min(potential,Math.round(Number(item.rating)||45))); return {id:String(item.id),name:String(item.name).slice(0,40),age:Math.max(15,Math.min(22,Math.floor(Number(item.age)||18))),rating,potential,pace:Math.max(30,Math.min(potential,Math.round(Number(item.pace)||rating))),consistency:Math.max(30,Math.min(potential,Math.round(Number(item.consistency)||rating))),racecraft:Math.max(30,Math.min(potential,Math.round(Number(item.racecraft)||rating))),wetWeather:Math.max(30,Math.min(potential,Math.round(Number(item.wetWeather)||rating))),scoutingCost:250000}; }
  hash(this: AppComponent, text: string): number { let h = 2166136261; for (let i=0;i<text.length;i++) h = Math.imul(h ^ text.charCodeAt(i),16777619); return h >>> 0; }
  validQuality(this: AppComponent, value: any): number { return Number.isFinite(value) ? Math.max(0.9, Math.min(1.1, Number(value))) : 1; }
  baselineRegulation(this: AppComponent): TechnicalRegulation { return {id:`baseline-${this.startSeason}`,year:this.startSeason,title:'Stable technical baseline',description:'The opening season starts under the baseline technical framework. A future technical change has been announced for next year.',category:'aero',efficiency:1,adaptationCost:0,adapted:true}; }
  generateRegulation(this: AppComponent, year:number, previousTitle?:string): TechnicalRegulation {
    const profiles: Omit<TechnicalRegulation,'id'|'year'|'adapted'>[] = [
      {title:'Floor and aero efficiency review',description:'Tighter floor-edge and aerodynamic efficiency limits reduce the effectiveness of existing aero upgrades until the design is adapted.',category:'aero',efficiency:0.82,adaptationCost:2_400_000},
      {title:'Chassis load and minimum-weight revision',description:'A revised chassis load and minimum-weight framework reduces the return from existing chassis upgrades until the team adapts its platform.',category:'chassis',efficiency:0.84,adaptationCost:2_100_000},
      {title:'Power-unit durability framework',description:'Stricter component-life requirements reduce the effectiveness of existing reliability upgrades until the team completes a durability adaptation.',category:'reliability',efficiency:0.85,adaptationCost:2_600_000},
      {title:'Aero balance and wake-management rules',description:'Revised aerodynamic balance and wake-management requirements reduce the effectiveness of existing aero packages until they are adapted.',category:'aero',efficiency:0.86,adaptationCost:2_200_000},
      {title:'Suspension and tyre-load controls',description:'Updated suspension geometry and tyre-load controls reduce the effectiveness of existing chassis development until the platform is adapted.',category:'chassis',efficiency:0.80,adaptationCost:2_500_000}
    ];
    const seed=this.hash(`${this.careerSaveId}|technical-regulations|${year}`);
    const area=this.majorRuleChange(year);
    if(area)return {...MAJOR_RULES[area],category:area,efficiency:1,adaptationCost:carDesign.REBUILD_COST,major:true,id:`technical-regulation-${year}-${seed.toString(16)}`,year,adapted:false};
    const previous=previousTitle ?? this.currentRegulation?.title;
    let profile=profiles[seed % profiles.length];
    if (profiles.length > 1 && profile.title === previous) profile=profiles[(seed+1)%profiles.length];
    return {...profile,id:`technical-regulation-${year}-${seed.toString(16)}`,year,adapted:false};
  }
  recentTechnicalPlanCount(this: AppComponent, philosophy:CareerRebuildPhilosophy): number {
    return this.careerRebuildPlanHistory.filter(plan=>plan.philosophy===philosophy&&plan.year>=this.seasonYear-2&&plan.year<=this.seasonYear).length;
  }
  regulationEfficiency(this: AppComponent, category:UpgradeKey): number {
    if (this.currentRegulation.year !== this.seasonYear || this.currentRegulation.category !== category || this.currentRegulation.year <= this.startSeason || this.currentRegulation.major) return 1;
    if(this.currentRegulation.adapted)return Math.min(0.995,0.97+this.recentTechnicalPlanCount('facilities')*0.005);
    const performanceExpertise=(category==='aero'||category==='chassis')?this.recentTechnicalPlanCount('performance'):category==='reliability'?this.recentTechnicalPlanCount('reliability'):0;
    return Math.min(0.94,this.currentRegulation.efficiency+performanceExpertise*0.025);
  }
  adaptToCurrentRegulation(this: AppComponent): void {
    if (!this.canAdaptCurrentRegulation) { this.toast = this.currentRegulation.adapted ? 'Your current technical rules have already been addressed.' : this.seasonComplete ? 'Continue into the next season before adapting the design.' : this.liveRaceActive || this.pendingRace || this.qualifyingRound === this.nextRound || !!this.qualifyingStage ? 'Design adaptation is only available between race weekends.' : this.carSpendingProblem(this.regulationAdaptationCost); setTimeout(() => this.toast='',3500); return; }
    const cost=this.regulationAdaptationCost;
    this.recordCarSpending(`Technical regulation adaptation · ${this.currentRegulation.title}`,cost);
    const ratingBefore=this.effectiveConstructorRating;
    if(this.currentRegulation.major)this.carDesigns[this.selectedCareerConstructorName]=carDesign.rebuiltDesign(this.carDesignOf(this.selectedCareerConstructorName),this.currentRegulation.category as carDesign.CarArea,this.ownRebuildSuccess());
    this.currentRegulation.adapted=true; this.addCareerChronicle(this.seasonYear,'regulations',`Technical adaptation completed: ${this.currentRegulation.title}`,`${this.packageCategoryLabel(this.currentRegulation.category)} adaptation cost €${cost.toLocaleString('en-GB')}. Rebuilding philosophy expertise contributed to the adaptation programme.`); this.save(); this.toast=this.currentRegulation.major?`Rebuild finished: ${signedSeconds(carSeconds(ratingBefore-this.effectiveConstructorRating))} a lap.`:`Design adaptation completed. ${this.packageCategoryLabel(this.currentRegulation.category)} effectiveness restored to ${Math.round(this.regulationEfficiency(this.currentRegulation.category)*100)}%.`; setTimeout(()=>this.toast='',4000);
  }

  /** Three seasons of strategic choices build technical expertise instead of resetting every January. */
  get regulationCycleForecast(): {year:number;title:string;category:UpgradeKey;description:string;status:'current'|'announced'|'projected';efficiency:number;major:boolean}[] {
    const self = this as unknown as AppComponent;
    const current={...self.currentRegulation};
    const upcoming={...self.upcomingRegulation};
    const projectedA=self.generateRegulation(self.seasonYear+2,upcoming.title);
    const projectedB=self.generateRegulation(self.seasonYear+3,projectedA.title);
    return [current,upcoming,projectedA,projectedB].map((rule,index)=>({year:rule.year,title:rule.title,category:rule.category,description:rule.description,status:(index===0?'current':index===1?'announced':'projected') as 'current'|'announced'|'projected',efficiency:rule.efficiency,major:!!rule.major}));
  }
  get regulationAdaptationCost(): number {
    const self = this as unknown as AppComponent;
    const facilitiesExpertise=self.recentTechnicalPlanCount('facilities');
    const disciplineExpertise=self.currentRegulation.category==='reliability'?self.recentTechnicalPlanCount('reliability'):self.currentRegulation.category==='aero'||self.currentRegulation.category==='chassis'?self.recentTechnicalPlanCount('performance'):0;
    const discount=Math.min(0.24,facilitiesExpertise*0.06+disciplineExpertise*0.04);
    // A team that buys its engine pays less for new engine rules than the manufacturer.
    const share=self.currentRegulation.major?carDesign.rebuildCost(self.selectedCareerConstructorName,self.currentRegulation.category as CarArea,self.engineSupplierOf(self.selectedCareerConstructorName))/carDesign.REBUILD_COST:1;
    return Math.round(self.currentRegulation.adaptationCost*share*(1-discount)/50_000)*50_000;
  }
  get regulationExpertiseSummary(): string {
    const self = this as unknown as AppComponent;
    const facilities=self.recentTechnicalPlanCount('facilities');
    const discipline=self.currentRegulation.category==='reliability'?self.recentTechnicalPlanCount('reliability'):self.recentTechnicalPlanCount('performance');
    if(!facilities&&!discipline)return 'No recent technical-cycle investment is carrying over. Choose a rebuilding philosophy to build expertise for future rule changes.';
    const parts:string[]=[];
    if(facilities)parts.push(`Facilities expertise from ${facilities} recent season(s)`);
    if(discipline)parts.push(`${self.currentRegulation.category==='reliability'?'Reliability':'Performance'} expertise from ${discipline} recent season(s)`);
    return `${parts.join(' and ')} reduces this adaptation bill to ${self.regulationAdaptationCost.toLocaleString('en-GB')} EUR.`;
  }
  get canAdaptCurrentRegulation(): boolean { const self = this as unknown as AppComponent; return self.careerStarted && self.currentRegulation.year > self.startSeason && !self.currentRegulation.adapted && !self.seasonComplete && !self.liveRaceActive && !self.pendingRace && self.qualifyingRound !== self.nextRound && !self.qualifyingStage && self.careerBudget >= self.regulationAdaptationCost && self.costCapLeft >= self.regulationAdaptationCost; }
}
