import { LEDGER_LIMIT } from '../domain/ledger';
import * as teamCosts from '../domain/team-costs';
import * as finance from '../domain/finance';
import * as contractExpiry from '../domain/contract-expiry';
import * as pricing from '../domain/pricing';
import type {
  Driver,
  Race,
  FantasyAsset,
  UpgradeKey,
  DriverContract,
} from '../app.models';
import type { AppComponent } from '../app.component';
import * as carDesign from '../domain/car-design';

/**
 * Finance records, driver contracts, upgrades and race and season settlement.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class ContractsAndFinanceFeature {
  recordFinance(this: AppComponent, label: string, amount: number, type: 'income'|'expense', round = this.nextRound): void { if (!Number.isFinite(amount) || amount < 0) { this.toast = 'Finance transaction rejected: amount must be a finite, non-negative number.'; return; } const value = Math.max(0, Math.round(amount)); this.careerBudget = Math.max(0, this.careerBudget + (type === 'income' ? value : -value)); if (type === 'income') { this.careerTotalIncome += value; this.seasonIncome += value; } else { this.careerTotalExpenses += value; this.seasonExpenses += value; } this.careerTransactions = [{round,label,amount:value,type}, ...this.careerTransactions].slice(0,LEDGER_LIMIT); }
  driverContractKey(this: AppComponent, driver: FantasyAsset): string { return driver.displayName || driver.name; }
  initialDriverSalary(this: AppComponent, driver: FantasyAsset): number { return pricing.salaryForRating(driver.rating); }
  racesForContractYears(this: AppComponent, years:number): number { const remainingThisSeason=Math.max(1,this.seasonRaceCount-this.completedRaces.length); return remainingThisSeason+(Math.max(1,Math.min(5,Math.floor(years)))-1)*this.seasonRaceCount; }
  contractYearsRemaining(this: AppComponent, driver:FantasyAsset):number { const contract=this.contractState(driver); return Math.max(0,Math.ceil(Math.max(0,contract.racesRemaining)/Math.max(1,this.seasonRaceCount))); }
  ensureDriverContracts(this: AppComponent): void { for (const driver of this.fantasyDriverAssets) { const key = this.driverContractKey(driver); if (!this.driverContracts[key]) this.driverContracts[key] = {driverName:key,annualSalary:this.initialDriverSalary(driver),racesRemaining:Math.max(1,this.seasonRaceCount-this.completedRaces.length),originalTermRaces:this.seasonRaceCount,renewals:0,termYears:1,contractEndYear:this.seasonYear}; else { const contract=this.driverContracts[key]; if(!Number.isFinite(contract.termYears))contract.termYears=Math.max(1,Math.ceil(Math.max(0,contract.racesRemaining)/Math.max(1,this.seasonRaceCount))); if(!Number.isFinite(contract.contractEndYear))contract.contractEndYear=this.seasonYear+Math.max(0,contract.termYears!-1); if(!contract.raceStartGuarantee)contract.raceStartGuarantee='none'; if(!contract.upgradePriority)contract.upgradePriority='shared'; if(!contract.numberOnePath)contract.numberOnePath='none'; } } }
  contractState(this: AppComponent, driver: FantasyAsset): DriverContract { const key = this.driverContractKey(driver); if (!this.driverContracts[key]) this.ensureDriverContracts(); return this.driverContracts[key] ?? {driverName:key,annualSalary:this.initialDriverSalary(driver),racesRemaining:Math.max(1,this.seasonRaceCount-this.completedRaces.length),originalTermRaces:this.seasonRaceCount,renewals:0,termYears:1,contractEndYear:this.seasonYear}; }
  driverSalaryPerRace(this: AppComponent, driver: FantasyAsset): number { return finance.salaryPerRace(this.contractState(driver).annualSalary,this.seasonRaceCount); }
  contractRenewalCost(this: AppComponent, driver: FantasyAsset): number { return finance.contractRenewalCost(this.contractState(driver).annualSalary); }
  settleDriverContracts(this: AppComponent, round: number): void { for (const driver of this.fantasyDriverAssets) { const isEmergencyReserve = !!this.raceDaySubstitution && (driver.displayName || driver.name) === this.raceDaySubstitution.reserveName; const contractDriver = isEmergencyReserve ? this.raceDaySubstitution!.originalAsset : driver; const contract = this.contractState(contractDriver); const salary = finance.salaryPerRace(contract.annualSalary,this.seasonRaceCount); this.recordFinance(`${contract.driverName} annual salary instalment${isEmergencyReserve ? ' · unavailable' : ''}`, salary, 'expense', round); if (contract.racesRemaining > 0) contract.racesRemaining -= 1; } }
  reviewManagedContractPerformance(this: AppComponent):void { const team=this.constructors.find(item=>item.name===this.selectedCareerConstructorName);if(!team)return;const teamPosition=this.finalFantasyStanding?.position??11;const targetMet=(target:'points'|'podium'|'championship'|undefined)=>target==='championship'?teamPosition===1:target==='podium'?teamPosition<=3:teamPosition<=10;for(const asset of this.fantasyDriverAssets){const name=asset.displayName||asset.name;const contract=this.driverContracts[name];if(!contract)continue;const met=targetMet(contract.performanceTarget);if((contract.annualPerformanceBonus??0)>0&&met){this.recordFinance(`${name} performance bonus · ${this.seasonYear}`,contract.annualPerformanceBonus!,'expense',24);this.driverMarketNews=[`${name} earned a ${Math.round(contract.annualPerformanceBonus!/1000)}K performance bonus after the team met its ${contract.performanceTarget??'podium'} target.`,...this.driverMarketNews].slice(0,12);}if(contract.developmentPromise&&contract.developmentPromise!=='none'&&!contract.developmentPromiseResolved&&this.seasonYear>=(contract.developmentPromiseDueYear||this.seasonYear+1)){const key=contract.developmentPromise,current=this.carPartCount(key),baseline=Number(contract.developmentPromiseBaseline)||0,fulfilled=current>baseline;contract.developmentPromiseResolved=true;if(fulfilled){this.driverRelation(name).loyalty=Math.min(100,this.driverRelation(name).loyalty+6);this.driverRelation(name).motivation=Math.min(100,this.driverRelation(name).motivation+4);this.driverMarketNews=[`${name}: your ${key==='aero'?'aerodynamics':key==='chassis'?'chassis and grip':'reliability'} development promise was delivered. Trust improved.`,...this.driverMarketNews].slice(0,12);this.recordAgentOutcome(name,'The team delivered its promised car-development investment.','accepted');}else{this.driverRelation(name).loyalty=Math.max(0,this.driverRelation(name).loyalty-10);this.driverRelation(name).motivation=Math.max(0,this.driverRelation(name).motivation-6);this.recordAgentOutcome(name,`The promised ${key} development investment was not delivered by the agreed review. Trust was damaged.`,'promise-broken');this.driverMarketNews=[`${name}: the ${key} development promise was missed. The driver and agent are disappointed.`,...this.driverMarketNews].slice(0,12);this.addCareerMail('management','Driver relations',`${name}: development promise missed`,`The agreed ${key} improvement was not completed by the end of ${this.seasonYear}. Loyalty and motivation have fallen, and the agent has recorded a broken promise.`);}}const clauseTriggered=contract.exitClause==='missed-target'&&!met||contract.exitClause==='no-title'&&teamPosition!==1;if(clauseTriggered&&contract.racesRemaining>0&&contract.exitClauseTriggeredYear!==this.seasonYear){contract.exitClauseTriggeredYear=this.seasonYear;const buyout=Math.max(250_000,Math.round(contract.annualSalary*0.75/50_000)*50_000);this.driverMarketNews=[`${name} has invoked the contractual exit option after the agreed target was missed. A negotiated release is now possible.`,...this.driverMarketNews].slice(0,12);this.addCareerActionMail(`driver-release-${this.seasonYear}-${name.toLowerCase().replace(/[^a-z0-9]+/g,'-')}`,'Driver representative',`${name}: request for contractual release`,`${name} has invoked the ${contract.exitClause==='no-title'?'no-title':'missed-target'} exit clause. The representative proposes an immediate release for a €${buyout.toLocaleString('en-GB')} buyout. You can approve the release, reject it and risk damaging trust, or open retention talks. No transfer or payment has happened yet.`,{kind:'driver-release-request',targetId:name,label:'Review release request',releaseBuyout:buyout},24);}}}
  academySuccessorForSeat(this: AppComponent, seat:number) { return this.academyRoster.find(item=>item.promotionPlan?.seat===seat&&item.promotionPlan.effectiveYear===this.seasonYear+1&&!item.loan&&item.age>=18&&item.rating>=65&&this.academyPathwayReadiness(item)>=68); }
  hasPreContractForSeat(this: AppComponent, seat:number): boolean { return this.preContractAgreements.some(item=>item.status==='pending'&&item.seat===seat&&item.effectiveYear<=this.seasonYear+1); }
  racesLeftThisSeason(this: AppComponent): number { return Math.max(0, this.seasonRaceCount - this.completedRaces.length); }
  /** Race drivers who leave when this season ends, shown in its closing races. A seat with an agreed successor is settled. */
  driversLeavingAfterSeason(this: AppComponent): FantasyAsset[] {
    const racesLeft = this.racesLeftThisSeason();
    if (!this.careerStarted || this.seasonComplete || contractExpiry.contractDecisionStage(racesLeft) === 'none') return [];
    return this.fantasyDriverAssets.filter((driver, seat) =>
      // An emergency stand-in has no contract of their own, and the driver they cover cannot negotiate right now.
      (driver.displayName || driver.name) !== this.raceDaySubstitution?.reserveName
      && contractExpiry.endsWithSeason(this.contractState(driver).racesRemaining, racesLeft)
      && !this.academySuccessorForSeat(seat) && !this.hasPreContractForSeat(seat));
  }
  /** What releasing a driver costs: half of the salary still owed for the seasons after this one. Free when the contract ends this season. */
  driverReleaseSettlement(this: AppComponent, driver: FantasyAsset): number { const contract = this.contractState(driver); const seasonsAfter = Math.max(0, Math.ceil((contract.racesRemaining - this.racesLeftThisSeason()) / Math.max(1, this.seasonRaceCount))); return Math.round(contract.annualSalary * seasonsAfter * 0.5 / 10_000) * 10_000; }
  /** A released driver races until the end of the season and then leaves; the seat is filled at the season rollover. */
  driverReleased(this: AppComponent, driver: FantasyAsset): boolean { return this.contractState(driver).releasedYear === this.seasonYear; }
  canReleaseDriver(this: AppComponent, driver: FantasyAsset): boolean { return this.careerStarted && !this.seasonComplete && this.canManageTeamOrders && !this.departureAccepted(driver) && (driver.displayName || driver.name) !== this.raceDaySubstitution?.reserveName; }
  releaseDriverContract(this: AppComponent, driver: FantasyAsset): void {
    if (!this.canReleaseDriver(driver)) return;
    const name = driver.displayName || driver.name, contract = this.contractState(driver), fee = this.driverReleaseSettlement(driver);
    if (this.careerBudget < fee) { this.toast = `Releasing ${name} costs ${this.shortMoney(fee)}; the budget is too low.`; setTimeout(() => this.toast = '', 3500); return; }
    if (fee > 0) this.recordFinance(`Contract settlement · ${name}`, fee, 'expense');
    contract.racesRemaining = this.racesLeftThisSeason(); contract.contractEndYear = this.seasonYear; contract.departureAcceptedYear = this.seasonYear; contract.releasedYear = this.seasonYear;
    this.checkFans();
    this.closeStaleStories();
    this.driverReleaseConfirm = '';
    this.driverMarketNews = [`${name} will leave ${this.selectedCareerConstructorName} after the season${fee ? ` after a ${this.shortMoney(fee)} settlement` : ''}.`, ...this.driverMarketNews].slice(0, 12);
    this.toast = `${name} is released and leaves after the season.`; setTimeout(() => this.toast = '', 3500);
    this.save();
  }
  departureAccepted(this: AppComponent, driver: FantasyAsset): boolean { return this.contractState(driver).departureAcceptedYear === this.seasonYear; }
  /** Leaving drivers the player has neither re-signed nor agreed to let go. */
  undecidedDriverContracts(this: AppComponent): FantasyAsset[] { return this.lowerLeague ? [] : this.driversLeavingAfterSeason().filter(driver => !this.departureAccepted(driver)); }
  /** He leaves, and has signed with a rival for next season. */
  leavesForRival(this: AppComponent, driver: FantasyAsset): boolean { return this.departureAccepted(driver) && this.agentTalks.rivalDeals.some(deal => deal.driver === this.driverName(driver) && deal.year > this.seasonYear); }
  toggleDriverDeparture(this: AppComponent, driver: FantasyAsset): void {
    // A paid release is final: the settlement is spent and the contract already ends with the season.
    if (!this.canManageTeamOrders || this.driverReleased(driver)) return;
    if (this.leavesForRival(driver)) { this.toast = this.agentTalkBlock(this.driverName(driver)); return; }
    if (this.leftAfterStory(this.driverName(driver))) { this.toast = this.storyTalkBlock(this.driverName(driver)); return; }
    const contract = this.contractState(driver);
    contract.departureAcceptedYear = this.departureAccepted(driver) ? undefined : this.seasonYear;
    this.closeStaleStories();
    this.save();
  }
  /** Talks close when the season ends, so the last Grand Prix waits for a decision on every expiring driver. */
  blockedByDriverContracts(this: AppComponent): boolean {
    if (this.qualifyingStage !== 0 || contractExpiry.contractDecisionStage(this.racesLeftThisSeason()) !== 'must-decide') return false;
    const undecided = this.undecidedDriverContracts();
    if (!undecided.length) return false;
    this.navigateDock('team', 'contracts');
    this.toast = `Last chance before the final race: renew or release ${undecided.map(driver => driver.displayName || driver.name).join(' and ')}.`;
    setTimeout(() => this.toast = '', 5000);
    return true;
  }
  resolveExpiredManagedContracts(this: AppComponent):void { const team=this.constructors.find(item=>item.name===this.selectedCareerConstructorName); if(!team)return; const own=this.fantasyDriverAssets.map(item=>item.displayName||item.name); for(let seat=0;seat<2;seat++){const asset=this.fantasyDriverAssets[seat];if(!asset)continue;const name=asset.displayName||asset.name;const contract=this.driverContracts[name];if(!contract||contract.racesRemaining>0)continue;const academyPlan=this.academySuccessorForSeat(seat);if(academyPlan){this.resolveAcademyPromotionPlan(academyPlan,seat);continue;}const planned=this.preContractAgreements.some(item=>item.status==='pending'&&item.seat===seat&&item.effectiveYear<=this.seasonYear+1);if(planned)continue;const oldRating=asset.rating;this.careerDriverMarket=this.careerDriverMarket.filter(item=>item.name!==name);this.careerDriverMarket.push({id:`market-expired-${this.seasonYear}-${name.toLowerCase().replace(/[^a-z0-9]+/g,'-')}`,name,rating:oldRating,potential:this.driverCareerProfile(name).potential,currentTeam:'Free Agent',annualSalary:contract.annualSalary,signingBonus:Math.round(contract.annualSalary*.12),racesRemaining:0});delete this.driverContracts[name];const replacement=this.careerDriverMarket.filter(item=>item.currentTeam==='Free Agent'&&!own.includes(item.name)&&!this.preContractAgreements.some(deal=>deal.status==='pending'&&deal.driverName===item.name)&&!this.driverCareerProfile(item.name).retired).sort((a,b)=>this.aiDriverMarketScore(b)-this.aiDriverMarketScore(a)||a.name.localeCompare(b.name))[0];if(!replacement)continue;replacement.currentTeam=team.name;replacement.racesRemaining=this.seasonRaceCount;const nextRoster=[...this.fantasyRoster];const index=nextRoster.findIndex(item=>item.type.startsWith('DRIVER')&&(item.displayName||item.name)===name);if(index>=0)nextRoster[index]={...nextRoster[index],name:replacement.name,displayName:replacement.name,rating:replacement.rating,season:this.seasonYear+1,constructorName:team.name,detail:`${team.name} · ${this.seasonYear+1} race driver`};this.fantasyRoster=nextRoster;const lineup=[...team.drivers] as [Driver,Driver];lineup[seat]={name:replacement.name,rating:replacement.rating,team:team.name};team.drivers=lineup;this.driverContracts[replacement.name]={driverName:replacement.name,annualSalary:replacement.annualSalary,racesRemaining:this.seasonRaceCount,originalTermRaces:this.seasonRaceCount,renewals:0,termYears:1,contractEndYear:this.seasonYear+1};this.driverMarketNews=[`${name}'s contract expired. They automatically left ${team.name}; ${replacement.name} signed a one-season replacement deal.`,...this.driverMarketNews].slice(0,12);this.addCareerMail('management','Driver market',`${name} leaves after contract expiry`,`${name} had no active contract and has left ${team.name}. ${replacement.name} has been signed on a one-season deal to keep both race seats filled.`); } }
  /** Orders the part for the next level of an area. It is on the car after analysis, manufacturing and testing. */
  organisationCostSplit(this: AppComponent): { people: number; buildings: number } { return teamCosts.organisationCostPerRace(this.organisationRating, this.seasonRaceCount); }
  settleRaceFinances(this: AppComponent, race: Race): void { this.updateTeamReputation(race); this.processDriverStaffChemistry(race); this.processStaffTeamChemistry(race); const results = race.fantasyResults ?? []; const classified = results.filter(result => result.status !== 'DNF' && result.position > 0); const best = classified.length ? Math.min(...classified.map(result => result.position)) : 99; const positionPrize = best === 1 ? 2_000_000 : best === 2 ? 1_600_000 : best === 3 ? 1_300_000 : best <= 10 ? 800_000 : 250_000; const pointsBonus = results.reduce((sum,result) => sum + Math.max(0,result.points),0) * 40_000; const prize = 1_900_000 + positionPrize + pointsBonus; this.recordFinance(`${race.name} prize money`, prize, 'income', race.round); const sportingRating = this.staffEffectiveRating('sportingDirector'); const operatingCost = finance.operatingCostPerRace(sportingRating); this.recordFinance(`${race.name} operating costs`, operatingCost, 'expense', race.round); const organisation = teamCosts.organisationCostPerRace(this.organisationRating, this.seasonRaceCount); this.recordFinance(`${race.name} workforce salaries`, organisation.people, 'expense', race.round); this.recordFinance(`${race.name} factory & buildings`, organisation.buildings, 'expense', race.round); }
  settleSeasonFinances(this: AppComponent): void { if (!this.seasonComplete || this.seasonSettledYears.includes(this.seasonYear)) return; this.reviewSponsorPerformanceTargets(); this.reviewSponsorSportingClauses(); this.sponsorContracts=this.sponsorContracts.filter(deal=>deal.remainingRaces>0); const position = this.finalFantasyStanding?.position ?? 11; const seasonPrize = position === 1 ? 12_000_000 : position === 2 ? 9_000_000 : position === 3 ? 7_000_000 : position <= 5 ? 5_000_000 : position <= 8 ? 3_000_000 : position <= 10 ? 1_500_000 : 500_000; this.seasonSettledYears = [...this.seasonSettledYears, this.seasonYear].slice(-30); this.seasonEndBonus = seasonPrize; this.recordFinance(`${this.seasonYear} championship prize · P${position}`, seasonPrize, 'income', 24); this.payOwnersProfitShare(); this.awardManagerPoints(); }

  get expiringTeamContractCount(): number { const self = this as unknown as AppComponent; return self.fantasyDriverAssets.filter(driver => self.contractState(driver).racesRemaining <= self.seasonRaceCount).length + self.staffRoleCards.filter(role => { const staff=self.staffRoster[role.key]; return !!staff && staff.racesRemaining <= 6; }).length; }
  get costCapLeft(): number { const self = this as unknown as AppComponent; return Math.max(0, self.costCap - self.carLimitCut() - self.costCapSpent); }
  get costCapPercent(): number { const self = this as unknown as AppComponent; return Math.min(100, self.costCapSpent / (self.costCap - self.carLimitCut()) * 100); }
  get financeNetChange(): number { const self = this as unknown as AppComponent; return finance.netChange(self.careerTotalIncome,self.careerTotalExpenses); }
  get projectedNextRacePrizeFloor(): number { return finance.PRIZE_FLOOR_PER_RACE; }
  get projectedNextRaceOperatingCost(): number { const self = this as unknown as AppComponent; return finance.operatingCostPerRace(self.staffEffectiveRating('sportingDirector')); }
  /** The workforce, the factory and the buildings, paid a part at every race. */
  get projectedNextRaceOrganisationCost(): number { const cost = (this as unknown as AppComponent).organisationCostSplit(); return cost.people + cost.buildings; }
  get projectedNextRacePayroll(): number {
    const self = this as unknown as AppComponent;
    const drivers=self.fantasyDriverAssets.reduce((sum,driver)=>sum+self.driverSalaryPerRace(driver),0);
    const staff=self.staffRoleCards.reduce((sum,role)=>{const person=self.staffRoster[role.key];return sum+(person?self.staffSalaryPerRace(person):0);},0);
    const commercial=self.commercialSpecialistRoles.reduce((sum,role)=>{const person=self.commercialSpecialists[role.key];return sum+(person?finance.salaryPerRace(person.annualSalary,self.seasonRaceCount):0);},0);
    const scouts=self.careerScouts.reduce((sum,scout)=>sum+finance.salaryPerRace(scout.annualSalary,self.seasonRaceCount),0);
    return drivers+staff+commercial+scouts;
  }
  get projectedNextRaceGuaranteedSponsorship(): number { const self = this as unknown as AppComponent; return finance.projectedGuaranteedSponsorship(self.sponsorContracts); }
  get projectedNextRaceMerchandiseRevenue(): number { const self = this as unknown as AppComponent; return finance.merchandiseRevenue({fanPopularity:self.commercialFanPopularity,sponsorBrandImage:self.careerSponsorBrandImage,merchandiseLevel:self.commercialMerchandiseLevel,appeal:self.commercialAppeal,teamReputation:self.teamReputation}); }
  get projectedNextRaceKnownIncome(): number { const self = this as unknown as AppComponent; return self.projectedNextRacePrizeFloor+self.projectedNextRaceGuaranteedSponsorship+self.projectedNextRaceMerchandiseRevenue; }
  get projectedNextRaceKnownCosts(): number { const self = this as unknown as AppComponent; return self.projectedNextRaceOperatingCost+self.projectedNextRaceOrganisationCost+self.projectedNextRacePayroll; }
  get projectedNextRaceNet(): number { const self = this as unknown as AppComponent; return finance.netChange(self.projectedNextRaceKnownIncome,self.projectedNextRaceKnownCosts); }
  get discretionaryInvestmentHeadroom(): number { const self = this as unknown as AppComponent; return Math.max(0,self.careerBudget-self.financeReserveTarget); }
  get seasonNetChange(): number { const self = this as unknown as AppComponent; return self.seasonIncome - self.seasonExpenses; }
  /** Organisation size used for running costs; older saves fall back to the team's car rating. */
  get organisationRating(): number { const self = this as unknown as AppComponent; return self.teamOrganisationRating || self.selectedCareerConstructor?.rating || 80; }
  get organisationAnnualCost(): number { const self = this as unknown as AppComponent; return teamCosts.annualOrganisationCost(self.organisationRating); }
  get organisationHeadcount(): number { const self = this as unknown as AppComponent; return teamCosts.headcount(self.organisationRating); }
}
