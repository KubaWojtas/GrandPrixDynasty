import * as staffRoles from '../domain/staff-roles';
import { buysItsEngine } from '../domain/car-design';
import { carSeconds } from '../domain/car-seconds';
import type { UpgradeKey, DevelopmentProject, CareerRebuildPhilosophy, StaffRole } from '../app.models';
import * as managerRules from '../domain/manager';
import type { AppComponent } from '../app.component';
import * as carParts from '../domain/car-parts';
import type { FittedPart, PartChoice, PartKey, PartRisk } from '../domain/car-parts';
import { analysisTime } from '../domain/next-car';
import * as ownerTalks from '../domain/owner-talks';
import * as buildings from '../domain/buildings';
import { BUILDING_KEYS, type BuildingKey } from '../domain/buildings';
import { stable } from './dock.feature';
import type { BuildingCase, BuildingFunding } from '../domain/owner-talks';
import * as partDevelopment from '../domain/part-development';

/** One building on the Facilities page. */
export type FacilityCard = {
  key: BuildingKey; name: string; about: string; levels: string[]; nowLabel: string; now: string; nextLabel: string; next: string; price: string; button: string;
  /** Why the owner will not talk about it, and the same text when the card should show it. */
  problem: string; warning: string;
};
const daysText = (days: number) => `${days} day${days === 1 ? '' : 's'}`;

/**
 * Facilities, new parts for the car and rebuild philosophy.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class CarDevelopmentFeature {
  facilityCost(this: AppComponent, key: BuildingKey): number { return buildings.buildingCost(key, this.facilities[key]); }
  facilityEffect(this: AppComponent, key: BuildingKey): string { return buildings.buildingEffect(key, this.facilities[key], this.facilityCondition[key] ?? 100); }
  /** The level of a building, a little lower when it is old. */
  facilityPower(this: AppComponent, key: BuildingKey): number { return this.facilities[key] * (this.facilityCondition[key] ?? 100) / 100; }
  factoryPlaces(this: AppComponent): number { return buildings.factoryPlaces(this.facilities.factory); }
  /** Only a team that builds its own engine has work for the engine test bench. */
  canUseBuilding(this: AppComponent, key: BuildingKey): boolean { const team = this.selectedCareerConstructorName; return key !== 'engineBench' || !buysItsEngine(team, this.engineSupplierOf(team)); }
  facilityConstructionDays(this: AppComponent, key: BuildingKey): number { return buildings.buildingDays(key, this.facilities[key]); }
  /** Why the owner will not talk about this building now, or an empty text when a meeting is possible. */
  facilityTalkProblem(this: AppComponent, key: BuildingKey): string {
    if (!this.careerStarted) return 'Start a career before asking for a building.';
    if (!this.canUseBuilding(key)) return 'Only a team that builds its own engine can use this.';
    if (this.facilities[key] >= buildings.HIGHEST_LEVEL) return 'This building is at its highest level.';
    if (this.facilityConstruction[key]) return 'This building is under construction.';
    if (this.burnedBuilding() === key) return 'First decide what happens after the fire. You get a mail about it.';
    if (this.facilityProposals[key]?.status === 'pending') return 'The owner is still thinking about this building.';
    const closed = this.ownerNotTalking();
    if (closed) return closed;
    if (this.careerBudget < ownerTalks.teamShare(this.facilityCost(key), 'shared')) return 'The team cannot pay its part of this building.';
    return '';
  }
  /** Why the owner talks about no building at all now, or an empty text. */
  ownerNotTalking(this: AppComponent): string {
    if (this.facilitiesApprovedThisSeason() >= ownerTalks.BUILDINGS_PER_SEASON) return 'The owner approved enough buildings for this season.';
    const days = this.daysUntilOwnerTalks();
    return days > 0 ? `The owner wants to wait ${days} more day${days === 1 ? '' : 's'} before talking about buildings again.` : '';
  }
  /** Title and text on top of the Facilities page. */
  facilitiesHeadline(this: AppComponent): { title: string; sub: string } {
    const open = BUILDING_KEYS.filter(key => this.facilities[key] > 0).length, next = BUILDING_KEYS.filter(key => this.facilityConstruction[key]).sort((a, b) => this.facilityConstruction[a]!.daysRemaining - this.facilityConstruction[b]!.daysRemaining)[0];
    const count = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'][open], work = next && this.facilityConstruction[next]!;
    const opens = work ? `A ${this.facilities[next] ? 'better' : 'new'} ${buildings.buildingInfo(next).inText} opens in ${daysText(work.daysRemaining)}. ` : '';
    return { title: open ? `${count} building${open === 1 ? '' : 's'} open` : 'No buildings yet', sub: opens + (this.ownerNotTalking() || 'The owner agrees to at most two buildings a season.') };
  }
  /** The cards on the Facilities page. */
  facilitiesView(this: AppComponent): { title: string; cards: FacilityCard[] }[] {
    const cards = (group: buildings.Building['group']) => buildings.BUILDINGS.filter(item => item.group === group).map(item => this.facilityCard(item));
    return stable(this, 'facilities-view', [{ title: 'They make your parts', cards: cards('parts') }, { title: 'They help the team', cards: cards('team') }]);
  }
  facilityCard(this: AppComponent, { key, name, about }: buildings.Building): FacilityCard {
    const level = this.facilities[key], work = this.facilityConstruction[key], proposal = this.facilityProposals[key], usable = this.canUseBuilding(key), top = level >= buildings.HIGHEST_LEVEL;
    const problem = this.facilityTalkProblem(key), condition = this.facilityCondition[key] ?? 100;
    // A building after a fire or from the owner has no price that the team paid.
    const paid = work && proposal?.status === 'approved' && proposal.submittedOn === work.startedOn ? `${this.shortMoney(proposal.cost)} paid` : '';
    return {
      key, name, about, problem,
      levels: [1, 2, 3].map(step => step <= level ? 'built' : work && step <= work.targetLevel ? 'building' : ''),
      nowLabel: level && condition < 100 ? `Now, ${this.facilityConditionLabel(key)}` : 'Now',
      now: !usable && !level ? `You buy your engine from ${this.engineSupplierOf(this.selectedCareerConstructorName)}` : work && !level ? `Opens in ${daysText(work.daysRemaining)}` : this.facilityEffect(key),
      nextLabel: !work ? 'Next level' : level ? `Opens in ${daysText(work.daysRemaining)}` : 'When it opens',
      next: !usable ? 'Not for your team' : top ? 'This is the highest level' : buildings.buildingEffect(key, level + 1),
      price: work ? paid : !usable || top ? '' : this.shortMoney(this.facilityCost(key)),
      button: work ? 'Being built' : !usable ? 'Not for you' : top ? 'Highest level' : 'Talk to the owner',
      // The reason that holds for every building is in the header already.
      warning: !work && usable && !top && problem !== this.ownerNotTalking() ? problem : '',
    };
  }
  facilitiesApprovedThisSeason(this: AppComponent): number { return this.facilityProposalHistory.filter(item => item.year === this.seasonYear && item.decision === 'approved').length; }
  /** Days left before the owner wants to talk about buildings again after saying no. */
  daysUntilOwnerTalks(this: AppComponent): number {
    const refused = Object.values(this.facilityProposals).filter(item => item && (item.status === 'rejected' || item.status === 'deferred')).map(item => item!.submittedOn).sort().at(-1);
    if (!refused) return 0;
    const passed = Math.round((Date.parse(this.careerCalendarDateIso) - Date.parse(refused)) / 86_400_000);
    return Number.isFinite(passed) ? Math.max(0, ownerTalks.DAYS_AFTER_A_NO - passed) : 0;
  }
  /** Opens a meeting with the owner. Nothing is built without their approval. */
  upgradeFacility(this: AppComponent, key: BuildingKey): void {
    const problem = this.facilityTalkProblem(key);
    if (problem) { this.toast = problem; setTimeout(() => this.toast = '', 3500); return; }
    this.facilityTalk = { key, funding: 'team', answer: null };
  }
  facilityTalkOpening(this: AppComponent): string {
    const talk = this.facilityTalk; if (!talk) return '';
    const trust = this.boardConfidence >= 70 ? 'You are doing well, so I am listening.' : this.boardConfidence >= 45 ? 'Tell me why we need this.' : 'I am not happy with how things are going, so this had better be good.';
    return `${ownerTalks.OWNER_WISH[this.investorMandate]} ${trust}`;
  }
  facilityTeamShare(this: AppComponent, key: BuildingKey, funding: BuildingFunding): number { return ownerTalks.teamShare(this.facilityCost(key), funding); }
  /** Makes the case to the owner, who answers at once: yes, no, or only if the team pays for everything. */
  presentFacilityCase(this: AppComponent, argument: BuildingCase): void {
    const talk = this.facilityTalk; if (!talk || talk.answer) return;
    talk.answer = ownerTalks.answerBuildingRequest({
      building: talk.key, level: this.facilities[talk.key] + 1, cost: this.facilityCost(talk.key), cash: this.careerBudget,
      argument, funding: talk.funding, mandate: this.investorMandate, confidence: this.boardConfidence, pressure: this.investorPressure,
      approvedThisSeason: this.facilitiesApprovedThisSeason(),
      inSeasonPlan: this.careerRebuildPhilosophyYear === this.seasonYear && this.careerRebuildPhilosophy === 'facilities',
    });
    if (talk.answer.answer !== 'counter') this.settleFacilityTalk(talk.answer.answer === 'yes' ? 'approve' : 'reject', talk.answer.reason);
  }
  /** Accepts the owner's condition that the team pays for the whole building. */
  acceptFacilityCounter(this: AppComponent): void {
    const talk = this.facilityTalk; if (talk?.answer?.answer !== 'counter') return;
    if (this.careerBudget < this.facilityCost(talk.key)) { this.toast = 'The team does not have the money to pay for the whole building.'; setTimeout(() => this.toast = '', 3500); return; }
    talk.funding = 'team';
    talk.answer = { answer: 'yes', reason: 'Then we have a deal. The team pays, and you can start.' };
    this.settleFacilityTalk('approve', talk.answer.reason);
  }
  /** Leaves the meeting. Walking away from an offer counts as a no for now. */
  closeFacilityTalk(this: AppComponent): void {
    if (this.facilityTalk?.answer?.answer === 'counter') this.settleFacilityTalk('defer', 'You did not accept the condition that the team pays for everything.');
    this.facilityTalk = null;
  }
  settleFacilityTalk(this: AppComponent, decision: 'approve'|'reject'|'defer', note: string): void {
    const talk = this.facilityTalk; if (!talk) return;
    this.facilityProposals[talk.key] = { targetLevel: this.facilities[talk.key] + 1, cost: this.facilityTeamShare(talk.key, talk.funding), submittedOn: this.careerCalendarDateIso, decisionDaysRemaining: 0, status: 'pending', ownerNote: '' };
    this.decideFacilityProposal(talk.key, decision, note);
  }
  processFacilityOwnerDecisions(this: AppComponent):void {
    for(const key of BUILDING_KEYS){const proposal=this.facilityProposals[key];if(!proposal||proposal.status!=='pending')continue;proposal.decisionDaysRemaining=Math.max(0,(proposal.decisionDaysRemaining??3)-1);if(proposal.decisionDaysRemaining>0)continue;const affordability=this.careerBudget>0?Math.max(0,100-proposal.cost/this.careerBudget*100):0;const strategicBonus=key==='windTunnel'?18:key==='simulator'?12:8;const ownerScore=this.boardConfidence*.45+affordability*.35+strategicBonus-this.investorPressure*.15;const approved=this.careerBudget>=proposal.cost&&ownerScore>=55;this.decideFacilityProposal(key,approved?'approve':'reject');if(!approved&&this.careerBudget<proposal.cost){proposal.ownerNote='The owner declined because the available capital is no longer sufficient to fund the project.';}}
  }
  decideFacilityProposal(this: AppComponent, key: BuildingKey,decision:'approve'|'reject'|'defer',note=''):void {
    const proposal=this.facilityProposals[key]; if(!proposal||proposal.status!=='pending')return; const facility=this.facilityCards.find(item=>item.key===key)!;
    if(decision==='approve'){if(this.careerBudget<proposal.cost){this.toast='The team no longer has enough available budget. The owner cannot authorise this project yet.';return;}const days=this.facilityConstructionDays(key);this.recordFinance(`${facility.name} construction · level ${proposal.targetLevel}`,proposal.cost,'expense');this.facilityConstruction[key]={targetLevel:proposal.targetLevel,daysRemaining:days,startedOn:this.careerCalendarDateIso};proposal.status='approved';proposal.ownerNote=note||'Approved: capital released and construction commissioned.';this.careerCalendarNews.unshift({date:this.careerCalendarDateIso,title:`${facility.name} construction begins`,detail:`The owner approved the level ${proposal.targetLevel} project. Construction is expected to take ${days} days.`,kind:'event'});this.toast=`Owner approved ${facility.name}. Construction starts now and is expected to take ${days} days.`;}else{proposal.status=decision==='reject'?'rejected':'deferred';proposal.ownerNote=note||(decision==='reject'?'The owner rejected the business case. Rework the proposal or prioritise another investment.':'The owner deferred the decision pending a stronger financial position or revised timing.');this.careerCalendarNews.unshift({date:this.careerCalendarDateIso,title:`Owner ${decision === 'reject'?'rejected':'deferred'} · ${facility.name}`,detail:proposal.ownerNote,kind:'event'});this.toast=proposal.ownerNote;}
    this.facilityProposalHistory.unshift({facility:facility.name,targetLevel:proposal.targetLevel,cost:proposal.cost,year:this.seasonYear,decision:decision==='approve'?'approved':decision==='reject'?'rejected':'deferred',note:proposal.ownerNote});this.facilityProposalHistory=this.facilityProposalHistory.slice(0,20);this.addCareerMail('management','Office of the Owner',`${facility.name} proposal ${proposal.status}`,proposal.ownerNote);this.save();
  }
  /** The parts fitted to a team's car this season. */
  carPartsOf(this: AppComponent, teamName: string): FittedPart[] { return this.carParts[teamName] ?? []; }
  /** How many new parts of a kind of work your car got this season. */
  carPartCount(this: AppComponent, category: UpgradeKey): number { return this.carPartsOf(this.selectedCareerConstructorName).filter(item => (item.reliability ? 'reliability' : carParts.partInfo(item.part).area) === category).length; }
  /** Kilos a car can still lose this season. */
  carWeightLeft(this: AppComponent, teamName: string): number {
    return carParts.kgLeft(carParts.startingOverweight(this.hashRandom(`${this.careerSaveId}|${teamName}|${this.seasonYear}|weight`)()), this.carPartsOf(teamName));
  }
  projectName(this: AppComponent, project: Pick<PartChoice, 'part' | 'forReliability'>): string {
    return carParts.partInfo(project.part).name + (carParts.partCategory(project) === 'reliability' ? ' for reliability' : '');
  }
  /** What a new part would bring now, on an average track. */
  partPromise(this: AppComponent, choice: PartChoice): carParts.PartPromise {
    const own = this.selectedCareerConstructorName;
    const promise = carParts.partPromise(choice, this.carPartsOf(own), this.carWeightLeft(own), buildings.weightStep(this.facilities.factory)), tools = buildings.buildingPartGain(choice.part, key => this.facilityPower(key)), ratingOf = (role: StaffRole) => this.staffEffectiveRating(role);
    return { ...promise,
      seconds: Math.round(promise.seconds * staffRoles.partGain(choice.part, ratingOf, buysItsEngine(own, this.engineSupplierOf(own))) * tools * 10_000) / 10_000,
      reliability: Math.round(promise.reliability * staffRoles.reliabilityPartGain(ratingOf('headOfPowerUnit')) * tools * 100) / 100 };
  }
  /** Why the work on this part cannot start now, or an empty text. */
  partProblem(this: AppComponent, choice: PartChoice, cost = carParts.partPrice(choice)): string {
    if (!this.careerStarted) return 'Start a career first.';
    if (this.seasonComplete) return 'The season is over.';
    if (this.developmentProjects.some(project => project.part === choice.part)) return 'One of each kind at a time.';
    if (this.partBanned(choice.part)) return 'The FIA does not allow a new one this season.';
    if (choice.part === 'weight' && !this.carWeightLeft(this.selectedCareerConstructorName)) return 'The car is at the minimum weight.';
    if (this.developmentProjects.length >= 3) return 'All three engineering groups are busy.';
    if (!this.workPlan.now.engineers) return 'No engineers work on this year\'s car this month.';
    const { runs } = carParts.partInfo(choice.part), left = this.tunnelRunsLeft();
    if (runs > left) return `Needs ${runs} tunnel runs. You have ${left} left this month.`;
    return this.canSpendOnCar(cost) ? '' : this.carSpendingProblem(cost);
  }
  /** The part the team would start in an area now, or nothing when that is not possible. */
  partForArea(this: AppComponent, category: UpgradeKey, cost?: number): PartChoice | undefined { return carParts.choicesFor(category).find(choice => !this.partProblem(choice, cost)); }
  projectProgressPercent(this: AppComponent, project: DevelopmentProject): number { return Math.max(0, Math.min(100, project.progress / project.duration * 100)); }
  /** What happens to a part now, for its card. */
  partStatus(this: AppComponent, project: DevelopmentProject): string {
    if (project.onlyOne) return project.onlyOne.driver ? `Only one is ready: ${project.onlyOne.driver} has it` : 'Only one is ready, the second one comes after the race';
    const { stage, done, weeks } = partDevelopment.stageOf(project);
    if (!partDevelopment.partsAtWork(this.developmentProjects.filter(item => !item.onlyOne), this.factoryPlaces()).has(project.id)) return stage === 'manufacturing' ? 'Waiting for the factory' : 'Waiting for the test rig';
    const repair = project.failedTests > 0 && stage === 'manufacturing' ? 'Repairs after a failed test' : stage === 'analysis' ? 'Analysis' : stage === 'manufacturing' ? 'In the factory' : 'Testing';
    return `${repair} · week ${Math.min(weeks, done + 1)} of ${weeks}`;
  }
  /** How a stage of a part stands: done, busy or still to come. */
  partStageState(this: AppComponent, project: DevelopmentProject, stage: partDevelopment.PartStage): 'done' | 'busy' | 'next' {
    const order = partDevelopment.PART_STAGES, current = order.indexOf(partDevelopment.stageOf(project).stage);
    return order.indexOf(stage) < current ? 'done' : order.indexOf(stage) === current ? 'busy' : 'next';
  }
  /** The weeks of one stage, done or not, for the blocks on the card. */
  partStageWeeks(this: AppComponent, project: DevelopmentProject, stage: number): boolean[] {
    const before = project.stages.slice(0, stage).reduce((sum, weeks) => sum + weeks, 0);
    return Array.from({ length: project.stages[stage] }, (_, week) => project.progress > before + week);
  }
  /** The chance that a part fails its test, in percent. */
  partFailurePercent(this: AppComponent, project: Pick<DevelopmentProject, 'risk' | 'tested' | 'failedTests' | 'headStart'> & Partial<Pick<DevelopmentProject, 'part'>>): number {
    const building = project.part && buildings.buildingOfPart(project.part);
    return Math.round(partDevelopment.testFailureChance({ownBuilding:building ? this.facilityPower(building) : 0,simulator:this.facilityPower('simulator'),director:this.staffEffectiveRating('technicalDirector'),feedback:this.teamFeedback(this.selectedCareerConstructorName),extraTests:project.tested,failedTests:project.failedTests,risk:carParts.PART_RISKS[project.risk].fail,factoryHelp:staffRoles.factoryTestHelp(this.staffEffectiveRating('factoryManager'))}) * managerRules.partFailure(this.managerStat('engineering')) * (100 - (project.headStart ?? 0)));
  }
  isDevelopmentDisciplineBusy(this: AppComponent, category: UpgradeKey): boolean { return this.developmentProjects.some(project => project.category === category); }
  rebuildPhilosophyLabel(this: AppComponent, philosophy: CareerRebuildPhilosophy): string { return ({facilities:'Facilities & simulation',academy:'Young driver pathway',reliability:'Reliability first',performance:'Immediate performance'} as const)[philosophy]; }
  rebuildPhilosophyDescription(this: AppComponent, philosophy: CareerRebuildPhilosophy): string { return ({facilities:'Build better engineering tools. The owner is easier to convince about buildings, and new parts gain quality and need one week less analysis.',academy:'Invest in the next generation. Current drivers gain motivation and loyalty, while academy prospects receive a modest potential boost.',reliability:'Protect the points you already earn. Component wear is reduced, and reliability becomes the centre of the technical plan.',performance:'Prioritise lap time now. A new aero or chassis part starts at once, but board and garage pressure rises as expectations increase.'} as const)[philosophy]; }
  setCareerRebuildPhilosophy(this: AppComponent, philosophy: CareerRebuildPhilosophy): void {
    if(!['facilities','academy','reliability','performance'].includes(philosophy)||!this.canChooseCareerRebuildPhilosophy){this.careerRebuildPlanNotice='A strategic plan can be committed once per season, between race weekends.';return;}
    const costs:Record<CareerRebuildPhilosophy,number>={facilities:2_500_000,academy:1_200_000,reliability:2_000_000,performance:3_000_000};const cost=costs[philosophy];if(this.careerBudget<cost){this.careerRebuildPlanNotice='The team does not have enough available budget for this strategic commitment.';return;}
    if(philosophy==='facilities'&&this.everyBuildingDone){this.careerRebuildPlanNotice='Every building is at its highest level.';return;}
    if((philosophy==='performance'||philosophy==='reliability')&&this.costCapLeft<cost){this.careerRebuildPlanNotice=this.carSpendingProblem(cost);return;}
    const performancePart=[...(['aero','chassis'] as const)].sort((a,b)=>this.carAreaStrength(this.selectedCareerConstructorName,a)-this.carAreaStrength(this.selectedCareerConstructorName,b)).map(key=>this.partForArea(key,cost)).find(Boolean);
    if(philosophy==='performance'&&!performancePart){this.careerRebuildPlanNotice='This plan starts with a new aero or chassis part, and there is no room for one now.';return;}
    let summary='';this.recordFinance(`Season ${this.seasonYear} rebuilding philosophy · ${this.rebuildPhilosophyLabel(philosophy)}`,cost,'expense');if(philosophy==='performance'||philosophy==='reliability')this.costCapSpent+=cost;this.careerRebuildPhilosophy=philosophy;this.careerRebuildPhilosophyYear=this.seasonYear;
    if(philosophy==='facilities')summary='The owner knows your plan, so talks about a building start from a better position. New parts need one week less analysis and gain engineering quality.';
    else if(philosophy==='academy'){this.driverMorale=Object.fromEntries(Object.entries(this.driverMorale).map(([name,value])=>[name,Math.min(100,Number(value)+5)]));for(const relation of Object.values(this.driverRelations)) { relation.motivation=Math.min(100,relation.motivation+4); relation.loyalty=Math.min(100,relation.loyalty+2); }this.academyProspects=this.academyProspects.map(prospect=>({...prospect,potential:Math.min(99,prospect.potential+2),rating:Math.min(prospect.potential+2,prospect.rating+1)}));this.driverMoraleNews=[`The ${this.seasonYear} young-driver pathway investment improved garage confidence and academy development.`,...this.driverMoraleNews].slice(0,10);summary='Driver motivation and loyalty improved; current academy prospects received a potential-development boost.';}
    else if(philosophy==='reliability'){const part=this.partForArea('reliability',0);if(part)this.launchPart(part,true);for(const state of Object.values(this.powerUnitStates)){state.engineWearPercent=Math.max(0,state.engineWearPercent-8);state.gearboxWearPercent=Math.max(0,state.gearboxWearPercent-8);}summary='Existing component wear was reduced by eight points, and a new reliability part is started when there is room for it.';}
    else{if(performancePart)this.launchPart(performancePart,true);this.careerTeamIdentity.pressure=Math.min(100,this.careerTeamIdentity.pressure+5);this.boardConfidence=Math.max(0,this.boardConfidence-2);summary=`Work has started on this part: ${performancePart?this.projectName(performancePart).toLowerCase():''}; board expectations and internal pressure rose.`;}
    this.careerRebuildPlanHistory=[...this.careerRebuildPlanHistory,{year:this.seasonYear,philosophy,summary,investment:cost}].slice(-12);this.careerRebuildPlanNotice=`${this.rebuildPhilosophyLabel(philosophy)} committed for ${this.seasonYear}. ${summary}`;this.recordCareerWorldEvent('milestone',this.nextRound,`${this.rebuildPhilosophyLabel(philosophy)} adopted`,this.careerRebuildPlanNotice,`Investment ${cost.toLocaleString('en-GB')} EUR.`);this.save();
  }

  isContractsDestination(this: AppComponent): boolean { return String(this.careerHqTab) === 'contracts'; }
  setDevelopmentPriority(this: AppComponent, priority: UpgradeKey | 'balanced'): void {
    if (!['engine','aero','chassis','reliability','balanced'].includes(priority) || !this.canSetDevelopmentPriority) {
      this.toast = this.developmentPriorityYear === this.seasonYear ? 'Engineering priorities are locked for this season.' : 'Set engineering priorities between race weekends with at least €500,000 available.';
      setTimeout(() => this.toast = '', 3500); return;
    }
    this.recordFinance('Engineering priority reallocation', 500_000, 'expense');
    this.developmentPriority = priority; this.developmentPriorityYear = this.seasonYear;
    const label = priority === 'balanced' ? 'Balanced programme' : `${priority === 'engine' ? 'Power unit' : priority === 'aero' ? 'Aerodynamics' : priority === 'chassis' ? 'Chassis & grip' : 'Reliability'} priority`;
    this.toast = `${label} set for ${this.seasonYear}. Matching projects receive a quality and delivery benefit.`;
    this.recordCareerWorldEvent('milestone', this.nextRound, 'Engineering priorities set', `${label} will guide the technical department for the remainder of the season.`, 'Engineering priority investment: €500,000.');
    this.save();
  }
  developmentPriorityLabel(this: AppComponent): string { return this.developmentPriority === 'balanced' ? 'Balanced programme' : this.developmentPriority === 'engine' ? 'Power unit' : this.developmentPriority === 'aero' ? 'Aerodynamics' : this.developmentPriority === 'chassis' ? 'Chassis & grip' : 'Reliability'; }

  /** The weeks a new part needs in each stage. Season plans, the season focus and good computers each save a week of analysis. */
  partPlan(this: AppComponent, choice: PartChoice): partDevelopment.PartStages {
    const facilities = this.careerRebuildPhilosophyYear === this.seasonYear && this.careerRebuildPhilosophy === 'facilities';
    const focus = this.developmentPriorityYear === this.seasonYear && this.developmentPriority === carParts.partCategory(choice);
    return partDevelopment.partStages({weeks:carParts.partInfo(choice.part).weeks,time:analysisTime(this.workPlan.now.engineers),factoryWeeksSaved:staffRoles.factoryWeeksSaved(this.staffEffectiveRating('factoryManager')) + buildings.factoryLevelWeeksSaved(this.facilities.factory),weeksSaved:(facilities ? 1 : 0) + (focus ? 1 : 0) + buildings.analysisWeeksSaved(choice.part, this.facilities.cfd)});
  }
  /** Starts the analysis of a part. `paid` is for work that was already paid for in another way. */
  launchPart(this: AppComponent, choice: PartChoice, paid = false): void {
    const category = carParts.partCategory(choice), name = this.projectName(choice), promise = this.partPromise(choice);
    const seed = this.hash(`${this.seasonYear}|${this.nextRound}|${choice.part}|${this.developmentProjectSequence}`);
    const plan = this.careerRebuildPhilosophyYear === this.seasonYear ? this.careerRebuildPhilosophy : '';
    const priorityMatch = this.developmentPriorityYear === this.seasonYear && this.developmentPriority === category;
    const normal = this.partPlan(choice), headStart = this.takeHeadStart(category);
    const stages = this.savesAWeek(headStart) ? partDevelopment.aWeekSooner(normal) : normal;
    const rawQualityEstimate = 0.9 + ((seed >>> 4) % 201) / 1000;
    const philosophyQualityBonus = plan === 'facilities' ? 0.035 : (plan === 'performance' && category !== 'reliability') || (plan === 'reliability' && category === 'reliability') ? 0.025 : 0;
    const priorityQualityBonus = priorityMatch ? 0.04 : this.developmentPriorityYear === this.seasonYear && this.developmentPriority !== 'balanced' ? -0.01 : 0;
    const qualityEstimate = Math.min(1.15, rawQualityEstimate + philosophyQualityBonus + priorityQualityBonus);
    if (!paid) this.recordCarSpending(`R&D project launched · ${name}`, carParts.partPrice(choice));
    const started: DevelopmentProject = {id:`${this.seasonYear}-${this.nextRound}-${choice.part}-${this.developmentProjectSequence++}`,part:choice.part,risk:choice.risk,forReliability:category === 'reliability',...promise,category,startedYear:this.seasonYear,startedRound:this.nextRound,duration:partDevelopment.partWeeks(stages),progress:0,workdays:0,tested:false,qualityEstimate,stages,failedTests:0,...(headStart ? {headStart} : {})};
    this.developmentProjects = [...this.developmentProjects, started];
    this.workPlan.runsUsed += carParts.partInfo(choice.part).runs;
    this.toast = `${name}: analysis has started. On the car in about ${partDevelopment.weeksUntilFitted(this.developmentProjects, this.factoryPlaces())[started.id]} weeks if it passes its test.`;
  }
  /** You ordered a part. */
  startPart(this: AppComponent, choice: PartChoice): void {
    const problem = this.partProblem(choice);
    if (problem) this.toast = problem;
    else { this.partChoice = null; this.launchPart(choice); this.save(); }
    setTimeout(() => this.toast = '', 4000);
  }
  /** Opens the window where you choose how much risk a new part takes. */
  openPartChoice(this: AppComponent, part: PartKey): void { this.partChoice = { part, risk: 'normal', forReliability: false }; }
  choosePartRisk(this: AppComponent, risk: PartRisk): void { if (this.partChoice) this.partChoice = { ...this.partChoice, risk }; }
  choosePartGoal(this: AppComponent, forReliability: boolean): void { if (this.partChoice) this.partChoice = { ...this.partChoice, forReliability }; }
  validateDevelopmentProject(this: AppComponent, project: DevelopmentProject): void { const active = this.developmentProjects.find(item => item.id === project.id); if (!active || active.tested || !this.canSpendOnCar(350_000)) return; this.recordCarSpending(`R&D validation · ${this.projectName(active)}`, 350_000); this.planExtraTests(active); this.save(); this.toast = 'Extra tests planned: half the chance of a failed test, and a more predictable result.'; setTimeout(() => this.toast = '', 3500); }
  planExtraTests(this: AppComponent, active: DevelopmentProject): void { active.qualityEstimate = 1 + (active.qualityEstimate - 1) * 0.35; active.tested = true; }
  /** One week of work. Parts that pass their test go on the car; parts that fail go back to the factory. */
  advanceDevelopmentProjects(this: AppComponent, completedRound: number, eligibleIds?:Set<string>): void {
    const working = partDevelopment.partsAtWork(this.developmentProjects.filter(project => !project.onlyOne), this.factoryPlaces());
    const remaining: DevelopmentProject[] = [];
    for (const project of this.developmentProjects) {
      if ((eligibleIds && !eligibleIds.has(project.id)) || !working.has(project.id)) { remaining.push(project); continue; }
      project.progress = Math.min(project.duration, project.progress + 1);
      if (project.progress < project.duration) { remaining.push(project); continue; }
      if (this.hashRandom(`${this.careerSaveId}|${project.id}|test|${project.failedTests}`)() * 100 < this.partFailurePercent(project)) { this.failDevelopmentTest(project); remaining.push(project); continue; }
      if (this.holdForOneCar(project)) { remaining.push(project); continue; }
      this.fitDevelopmentPart(project, completedRound);
    }
    this.developmentProjects = remaining;
  }
  failDevelopmentTest(this: AppComponent, project: DevelopmentProject, tell = true): void {
    project.failedTests++;
    project.progress = partDevelopment.progressAfterFailedTest(project.stages);
    const name = this.projectName(project);
    this.toast = `${name} failed its test and goes back to the factory.`;
    this.careerCalendarNews.unshift({date:this.careerCalendarDateIso,title:`Failed test · ${name}`,detail:'The part does not do what the analysis promised. The factory changes it, and then it is tested again.',kind:'development'});
    if (tell) this.addCareerMail('management','Technical director',`${name}: test failed`,`The part did not reach the numbers from our analysis, so we will not race it. The factory needs about two weeks to change it, and after that we test again. Better tools and extra tests lower the chance that this happens.`);
  }
  /** The part as it is on the car: between 90% and 110% of what was promised. */
  finishedPart(this: AppComponent, project: DevelopmentProject): FittedPart {
    const staffQuality = 1 + (project.qualityEstimate - 1) * (1 - Math.max(0,this.staffEffectiveRating('technicalDirector')-60)*0.004);
    // A part that was ordered last season may find less weight to save.
    const kg = Math.min(project.kg, this.carWeightLeft(this.selectedCareerConstructorName));
    const size = Math.max(0.9, Math.min(1.1, staffQuality)) * (project.kg ? kg / project.kg : 1);
    return { part: project.part, seconds: Math.round(project.seconds * size * 10_000) / 10_000, reliability: Math.round(project.reliability * size * 10) / 10, kg };
  }
  /** Puts a finished part on the car. */
  fitDevelopmentPart(this: AppComponent, project: DevelopmentProject, completedRound: number): void {
    const own = this.selectedCareerConstructorName, name = this.projectName(project), before = this.effectiveConstructorRating;
    const part = this.finishedPart(project);
    this.carParts[own] = [...this.carPartsOf(own), part];
    this.storyPartFitted(project.category);
    if (project.headStart) this.tellHeadStartResult(project, name);
    this.developmentReports = [{year:this.seasonYear,round:completedRound,packageName:name,category:project.category,tested:project.tested,seconds:carSeconds(before - this.effectiveConstructorRating),reliability:part.reliability}, ...this.developmentReports].slice(0,30);
    this.toast = `${name} passed its test and is on the car.`;
  }
  packageCategoryLabel(this: AppComponent, key: UpgradeKey): string { return key === 'engine' ? 'POWER UNIT' : key === 'aero' ? 'AERODYNAMICS' : key === 'chassis' ? 'CHASSIS' : 'RELIABILITY'; }

  get facilityTalkCard() { const self = this as unknown as AppComponent; return self.facilityCards.find(card => card.key === self.facilityTalk?.key); }
  get totalFacilityLevels(): number { const self = this as unknown as AppComponent; return BUILDING_KEYS.reduce((sum, key) => sum + self.facilities[key], 0); }
  /** Every building this team can use is at its highest level. */
  get everyBuildingDone(): boolean { const self = this as unknown as AppComponent; return BUILDING_KEYS.every(key => self.facilities[key] >= buildings.HIGHEST_LEVEL || !self.canUseBuilding(key)); }
  /** What the parts of a team's car, and your suspension rig, do to its tyre wear. */
  partsTyreWear(this: AppComponent, teamName: string): number { return this.careerStarted ? carParts.partsTyreWear(this.carPartsOf(teamName)) * (teamName === this.selectedCareerConstructorName ? buildings.rigTyreWear(this.facilityPower('suspensionRig')) : 1) : 1; }
  get canChooseCareerRebuildPhilosophy(): boolean { const self = this as unknown as AppComponent; return self.canManageTeamOrders && self.careerRebuildPhilosophyYear !== self.seasonYear; }
  get canSetDevelopmentPriority(): boolean { const self = this as unknown as AppComponent; return self.careerStarted && !self.seasonComplete && self.developmentPriorityYear !== self.seasonYear && self.paddockActionsAvailable && self.careerBudget >= 500_000; }
  get managedCarLapTimeGain(): number { const self = this as unknown as AppComponent; return Math.max(0,self.staffEffectiveRating('raceEngineer')-60)*0.0006; }
  get effectiveReliability(): number { const self = this as unknown as AppComponent; return self.managedTeamReliability(self.selectedCareerConstructor?.reliability ?? 0); }
}
