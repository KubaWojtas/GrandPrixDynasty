import type { CarArea } from '../domain/car-design';
import type {
  UpgradeKey,
  DevelopmentPackage,
  DevelopmentProject,
  QueuedDevelopmentProject,
  CareerRebuildPhilosophy } from '../app.models';
import type { AppComponent } from '../app.component';
import * as carDesign from '../domain/car-design';
import * as ownerTalks from '../domain/owner-talks';
import type { BuildingCase, BuildingFunding } from '../domain/owner-talks';
import * as partDevelopment from '../domain/part-development';

/**
 * Facilities, development packages, projects and rebuild philosophy.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class CarDevelopmentFeature {
  facilityCost(this: AppComponent, key: 'simulator'|'windTunnel'|'pitCrew'): number { const costs: Record<'simulator'|'windTunnel'|'pitCrew',number[]> = {simulator:[2_200_000,3_400_000,4_800_000],windTunnel:[2_800_000,4_200_000,5_800_000],pitCrew:[1_400_000,2_400_000,3_800_000]}; return costs[key][Math.min(2,this.facilities[key])]; }
  facilityEffect(this: AppComponent, key: 'simulator'|'windTunnel'|'pitCrew'): string { return key === 'simulator' ? `−${(this.facilities.simulator * 0.008 * ((this.facilityCondition.simulator??100)/100)).toFixed(3)} sec/lap from simulator correlation` : key === 'windTunnel' ? `${this.facilities.windTunnel * 12 * ((this.facilityCondition.windTunnel??100)/100)}% less R&D outcome variation` : `${this.facilities.pitCrew * 4 * ((this.facilityCondition.pitCrew??100)/100)}% lower pit-lane time for your cars`; }
  facilityConstructionDays(this: AppComponent, key:'simulator'|'windTunnel'|'pitCrew'):number { const base={simulator:35,windTunnel:56,pitCrew:28}[key]; return base+this.facilities[key]*14; }
  /** Why the owner will not talk about this building now, or an empty text when a meeting is possible. */
  facilityTalkProblem(this: AppComponent, key: 'simulator'|'windTunnel'|'pitCrew'): string {
    if (!this.careerStarted) return 'Start a career before asking for a building.';
    if (this.facilities[key] >= 3) return 'This building is at its highest level.';
    if (this.facilityConstruction[key]) return 'This building is under construction.';
    if (this.burnedBuilding() === key) return 'First decide what happens after the fire. You get a mail about it.';
    if (this.facilityProposals[key]?.status === 'pending') return 'The owner is still thinking about this building.';
    if (this.facilitiesApprovedThisSeason() >= ownerTalks.BUILDINGS_PER_SEASON) return 'The owner approved enough buildings for this season.';
    const days = this.daysUntilOwnerTalks();
    if (days > 0) return `The owner wants to wait ${days} more day${days === 1 ? '' : 's'} before talking about buildings again.`;
    if (this.careerBudget < ownerTalks.teamShare(this.facilityCost(key), 'shared')) return 'The team cannot pay its part of this building.';
    return '';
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
  upgradeFacility(this: AppComponent, key: 'simulator'|'windTunnel'|'pitCrew'): void {
    const problem = this.facilityTalkProblem(key);
    if (problem) { this.toast = problem; setTimeout(() => this.toast = '', 3500); return; }
    this.facilityTalk = { key, funding: 'team', answer: null };
  }
  facilityTalkOpening(this: AppComponent): string {
    const talk = this.facilityTalk; if (!talk) return '';
    const trust = this.boardConfidence >= 70 ? 'You are doing well, so I am listening.' : this.boardConfidence >= 45 ? 'Tell me why we need this.' : 'I am not happy with how things are going, so this had better be good.';
    return `${ownerTalks.OWNER_WISH[this.investorMandate]} ${trust}`;
  }
  facilityTeamShare(this: AppComponent, key: 'simulator'|'windTunnel'|'pitCrew', funding: BuildingFunding): number { return ownerTalks.teamShare(this.facilityCost(key), funding); }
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
    for(const key of ['simulator','windTunnel','pitCrew'] as const){const proposal=this.facilityProposals[key];if(!proposal||proposal.status!=='pending')continue;proposal.decisionDaysRemaining=Math.max(0,(proposal.decisionDaysRemaining??3)-1);if(proposal.decisionDaysRemaining>0)continue;const affordability=this.careerBudget>0?Math.max(0,100-proposal.cost/this.careerBudget*100):0;const strategicBonus=key==='windTunnel'?18:key==='simulator'?12:8;const ownerScore=this.boardConfidence*.45+affordability*.35+strategicBonus-this.investorPressure*.15;const approved=this.careerBudget>=proposal.cost&&ownerScore>=55;this.decideFacilityProposal(key,approved?'approve':'reject');if(!approved&&this.careerBudget<proposal.cost){proposal.ownerNote='The owner declined because the available capital is no longer sufficient to fund the project.';}}
  }
  decideFacilityProposal(this: AppComponent, key:'simulator'|'windTunnel'|'pitCrew',decision:'approve'|'reject'|'defer',note=''):void {
    const proposal=this.facilityProposals[key]; if(!proposal||proposal.status!=='pending')return; const facility=this.facilityCards.find(item=>item.key===key)!;
    if(decision==='approve'){if(this.careerBudget<proposal.cost){this.toast='The team no longer has enough available budget. The owner cannot authorise this project yet.';return;}const days=this.facilityConstructionDays(key);this.recordFinance(`${facility.name} construction · level ${proposal.targetLevel}`,proposal.cost,'expense');this.facilityConstruction[key]={targetLevel:proposal.targetLevel,daysRemaining:days,startedOn:this.careerCalendarDateIso};proposal.status='approved';proposal.ownerNote=note||'Approved: capital released and construction commissioned.';this.careerCalendarNews.unshift({date:this.careerCalendarDateIso,title:`${facility.name} construction begins`,detail:`The owner approved the level ${proposal.targetLevel} project. Construction is expected to take ${days} days.`,kind:'event'});this.toast=`Owner approved ${facility.name}. Construction starts now and is expected to take ${days} days.`;}else{proposal.status=decision==='reject'?'rejected':'deferred';proposal.ownerNote=note||(decision==='reject'?'The owner rejected the business case. Rework the proposal or prioritise another investment.':'The owner deferred the decision pending a stronger financial position or revised timing.');this.careerCalendarNews.unshift({date:this.careerCalendarDateIso,title:`Owner ${decision === 'reject'?'rejected':'deferred'} · ${facility.name}`,detail:proposal.ownerNote,kind:'event'});this.toast=proposal.ownerNote;}
    this.facilityProposalHistory.unshift({facility:facility.name,targetLevel:proposal.targetLevel,cost:proposal.cost,year:this.seasonYear,decision:decision==='approve'?'approved':decision==='reject'?'rejected':'deferred',note:proposal.ownerNote});this.facilityProposalHistory=this.facilityProposalHistory.slice(0,20);this.addCareerMail('management','Office of the Owner',`${facility.name} proposal ${proposal.status}`,proposal.ownerNote);this.save();
  }
  /** The work for the next level of an area, in the same form as a named package. */
  upgradeItem(this: AppComponent, key: UpgradeKey): DevelopmentPackage {
    const names: Record<UpgradeKey,string> = {engine:'Power-unit performance part',aero:'Aerodynamics part',chassis:'Chassis & suspension part',reliability:'Power-unit reliability part'};
    return {id:`level-${key}`,category:key,name:names[key],description:'',tradeoff:'',cost:this.upgradeCost(key),lapGain:0,tyreWearMultiplier:1,reliabilityBonus:0};
  }
  /** Finds a named package or the work for the next level of an area. */
  developmentItem(this: AppComponent, id: string, category: UpgradeKey): DevelopmentPackage | undefined { return id === `level-${category}` ? this.upgradeItem(category) : this.developmentPackages.find(item => item.id === id && item.category === category); }
  isLevelPart(this: AppComponent, part: { id?: string; packageId?: string }): boolean { return (part.packageId ?? part.id ?? '').startsWith('level-'); }
  canStartUpgrade(this: AppComponent, key: UpgradeKey): boolean { return this.canStartDevelopmentProject(this.upgradeItem(key)); }
  selectedDevelopmentPackage(this: AppComponent, key: UpgradeKey): DevelopmentPackage | undefined { return this.developmentPackages.find(item => item.id === this.careerPackages[key]); }
  projectPackage(this: AppComponent, project: DevelopmentProject): DevelopmentPackage | undefined { return this.developmentItem(project.packageId, project.category); }
  queuedPackage(this: AppComponent, project: QueuedDevelopmentProject): DevelopmentPackage | undefined { return this.developmentPackages.find(item => item.id === project.packageId); }
  projectProgressPercent(this: AppComponent, project: DevelopmentProject): number { return Math.max(0, Math.min(100, project.progress / project.duration * 100)); }
  /** What happens to a part now, for its card. */
  partStatus(this: AppComponent, project: DevelopmentProject): string {
    if (project.onlyOne) return project.onlyOne.driver ? `Only one is ready: ${project.onlyOne.driver} has it` : 'Only one is ready, the second one comes after the race';
    const { stage, done, weeks } = partDevelopment.stageOf(project);
    if (!partDevelopment.partsAtWork(this.developmentProjects.filter(item => !item.onlyOne)).has(project.id)) return stage === 'manufacturing' ? 'Waiting for the factory' : 'Waiting for the test rig';
    const repair = project.failedTests > 0 && stage === 'manufacturing' ? 'Repairs after a failed test' : stage === 'analysis' ? 'Analysis' : stage === 'manufacturing' ? 'In the factory' : 'Testing';
    return `${repair} · week ${Math.min(weeks, done + 1)} of ${weeks}`;
  }
  /** How a stage of a part stands: done, busy or still to come. */
  partStageState(this: AppComponent, project: DevelopmentProject, stage: partDevelopment.PartStage): 'done' | 'busy' | 'next' {
    const order = partDevelopment.PART_STAGES, current = order.indexOf(partDevelopment.stageOf(project).stage);
    return order.indexOf(stage) < current ? 'done' : order.indexOf(stage) === current ? 'busy' : 'next';
  }
  /** The chance that a part fails its test, in percent. */
  partFailurePercent(this: AppComponent, project: DevelopmentProject): number {
    return Math.round(partDevelopment.testFailureChance({windTunnel:this.facilities.windTunnel,simulator:this.facilities.simulator,director:this.staffEffectiveRating('technicalDirector'),feedback:this.teamFeedback(this.selectedCareerConstructorName),extraTests:project.tested,failedTests:project.failedTests}) * (100 - (project.headStart ?? 0)));
  }
  isDevelopmentDisciplineBusy(this: AppComponent, category: UpgradeKey): boolean { return this.developmentProjects.some(project => project.category === category); }
  isDevelopmentDisciplinePlanned(this: AppComponent, category: UpgradeKey): boolean { return this.developmentQueue.some(project => project.category === category); }
  canStartDevelopmentProject(this: AppComponent, item: DevelopmentPackage): boolean { return this.careerStarted && !this.packageBanned(item.id) && !this.seasonComplete && !(this.isLevelPart(item) && this.careerUpgrades[item.category] >= carDesign.MAX_LEVEL) && this.developmentProjects.length < 3 && !this.developmentProjects.some(project => project.category === item.category) && !this.isDevelopmentDisciplinePlanned(item.category) && this.careerPackages[item.category] !== item.id && this.careerBudget - this.queuedDevelopmentCommitment >= item.cost && this.costCapLeft - this.queuedDevelopmentCommitment >= item.cost; }
  canQueueDevelopmentProject(this: AppComponent, item: DevelopmentPackage): boolean { return this.careerStarted && !this.packageBanned(item.id) && !this.seasonComplete && this.developmentQueue.length < 5 && !this.developmentProjects.some(project => project.category === item.category) && !this.isDevelopmentDisciplinePlanned(item.category) && this.careerPackages[item.category] !== item.id && this.careerBudget - this.queuedDevelopmentCommitment >= item.cost && this.costCapLeft - this.queuedDevelopmentCommitment >= item.cost; }
  packageImpactPreview(this: AppComponent, item: DevelopmentPackage): string {
    const stat = item.category === 'engine' ? 'power' : item.category;
    const current = this.carPerformanceStats.find(candidate => candidate.key === stat)?.value ?? 0;
    const installed = this.selectedDevelopmentPackage(item.category);
    const quality = this.careerPackageQuality[item.category] ?? 1;
    const effect = (lapGain: number, reliability: number) => item.category === 'reliability' ? reliability : carDesign.packagePoints(lapGain) / carDesign.AREA_WEIGHT[item.category];
    const projected = Math.max(35, Math.min(99, Math.round(current - effect(installed?.lapGain ?? 0, installed?.reliabilityBonus ?? 0) * quality + effect(item.lapGain, item.reliabilityBonus))));
    const label = item.category === 'engine' ? 'Power' : item.category === 'aero' ? 'Aero' : item.category === 'chassis' ? 'Grip' : 'Reliability';
    return `${label}: ${current} → ${projected} (${projected >= current ? '+' : ''}${projected-current})`;
  }
  /** What a package adds to the overall car rating, for its card. */
  packageRatingGain(this: AppComponent, item: DevelopmentPackage): number { return carDesign.packagePoints(item.lapGain); }
  rebuildPhilosophyLabel(this: AppComponent, philosophy: CareerRebuildPhilosophy): string { return ({facilities:'Facilities & simulation',academy:'Young driver pathway',reliability:'Reliability first',performance:'Immediate performance'} as const)[philosophy]; }
  rebuildPhilosophyDescription(this: AppComponent, philosophy: CareerRebuildPhilosophy): string { return ({facilities:'Build better engineering tools. The owner is easier to convince about buildings, and new parts gain quality and need one week less analysis.',academy:'Invest in the next generation. Current drivers gain motivation and loyalty, while academy prospects receive a modest potential boost.',reliability:'Protect the points you already earn. Component wear is reduced, and reliability becomes the centre of the technical plan.',performance:'Prioritise lap time now. A new aero or chassis part starts at once, but board and garage pressure rises as expectations increase.'} as const)[philosophy]; }
  setCareerRebuildPhilosophy(this: AppComponent, philosophy: CareerRebuildPhilosophy): void {
    if(!['facilities','academy','reliability','performance'].includes(philosophy)||!this.canChooseCareerRebuildPhilosophy){this.careerRebuildPlanNotice='A strategic plan can be committed once per season, between race weekends.';return;}
    const costs:Record<CareerRebuildPhilosophy,number>={facilities:2_500_000,academy:1_200_000,reliability:2_000_000,performance:3_000_000};const cost=costs[philosophy];if(this.careerBudget<cost){this.careerRebuildPlanNotice='The team does not have enough available budget for this strategic commitment.';return;}
    if(philosophy==='facilities'&&this.facilities.simulator>=3&&this.facilities.windTunnel>=3){this.careerRebuildPlanNotice='Both the simulator and wind tunnel are already at maximum level.';return;}
    if((philosophy==='performance'||philosophy==='reliability')&&this.costCapLeft<cost){this.careerRebuildPlanNotice=this.carSpendingProblem(cost);return;}
    const performancePart=[...(['aero','chassis'] as const)].sort((a,b)=>this.careerUpgrades[a]-this.careerUpgrades[b]).map(key=>this.upgradeItem(key)).find(item=>this.canStartDevelopmentProject({...item,cost}));
    if(philosophy==='performance'&&!performancePart){this.careerRebuildPlanNotice='This plan starts with a new aero or chassis part, and there is no room for one now.';return;}
    let summary='';this.recordFinance(`Season ${this.seasonYear} rebuilding philosophy · ${this.rebuildPhilosophyLabel(philosophy)}`,cost,'expense');if(philosophy==='performance'||philosophy==='reliability')this.costCapSpent+=cost;this.careerRebuildPhilosophy=philosophy;this.careerRebuildPhilosophyYear=this.seasonYear;
    if(philosophy==='facilities')summary='The owner knows your plan, so talks about a building start from a better position. New parts need one week less analysis and gain engineering quality.';
    else if(philosophy==='academy'){this.driverMorale=Object.fromEntries(Object.entries(this.driverMorale).map(([name,value])=>[name,Math.min(100,Number(value)+5)]));for(const relation of Object.values(this.driverRelations)) { relation.motivation=Math.min(100,relation.motivation+4); relation.loyalty=Math.min(100,relation.loyalty+2); }this.academyProspects=this.academyProspects.map(prospect=>({...prospect,potential:Math.min(99,prospect.potential+2),rating:Math.min(prospect.potential+2,prospect.rating+1)}));this.driverMoraleNews=[`The ${this.seasonYear} young-driver pathway investment improved garage confidence and academy development.`,...this.driverMoraleNews].slice(0,10);summary='Driver motivation and loyalty improved; current academy prospects received a potential-development boost.';}
    else if(philosophy==='reliability'){const part=this.upgradeItem('reliability');if(this.canStartDevelopmentProject(part))this.launchDevelopmentProject(part,true);for(const state of Object.values(this.powerUnitStates)){state.engineWearPercent=Math.max(0,state.engineWearPercent-8);state.gearboxWearPercent=Math.max(0,state.gearboxWearPercent-8);}summary='Existing component wear was reduced by eight points, and a new reliability part is started when there is room for it.';}
    else{if(performancePart)this.launchDevelopmentProject(performancePart,true);this.careerTeamIdentity.pressure=Math.min(100,this.careerTeamIdentity.pressure+5);this.boardConfidence=Math.max(0,this.boardConfidence-2);summary=`Work on a new ${performancePart?.category==='chassis'?'chassis':'aero'} part has started; board expectations and internal pressure rose.`;}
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

  /** Starts the analysis of a part. `paid` is for work that was already paid for in another way. */
  launchDevelopmentProject(this: AppComponent, item: DevelopmentPackage, paid = false): void {
    const seed = this.hash(`${this.seasonYear}|${this.nextRound}|${item.id}|${this.developmentProjectSequence}`);
    const priorityMatch = this.developmentPriorityYear === this.seasonYear && this.developmentPriority === item.category;
    const weeksSaved = (this.careerRebuildPhilosophyYear === this.seasonYear && this.careerRebuildPhilosophy === 'facilities' ? 1 : 0) + (priorityMatch ? 1 : 0) + (this.facilities.windTunnel >= 2 ? 1 : 0);
    const headStart = this.takeHeadStart(item.category);
    const plan = partDevelopment.partStages({level:this.isLevelPart(item) ? this.careerUpgrades[item.category] + 1 : undefined,weeksSaved});
    const stages = this.savesAWeek(headStart) ? partDevelopment.aWeekSooner(plan) : plan;
    const rawQualityEstimate = 0.9 + ((seed >>> 4) % 201) / 1000;
    const philosophyQualityBonus = this.careerRebuildPhilosophyYear === this.seasonYear && this.careerRebuildPhilosophy === 'facilities' ? 0.035 : this.careerRebuildPhilosophyYear === this.seasonYear && this.careerRebuildPhilosophy === 'performance' && ['engine','aero','chassis'].includes(item.category) ? 0.025 : this.careerRebuildPhilosophyYear === this.seasonYear && this.careerRebuildPhilosophy === 'reliability' && item.category === 'reliability' ? 0.025 : 0;
    const priorityQualityBonus = priorityMatch ? 0.04 : this.developmentPriorityYear === this.seasonYear && this.developmentPriority !== 'balanced' ? -0.01 : 0;
    const qualityEstimate = Math.min(1.15, 1 + (rawQualityEstimate - 1) * (1 - this.facilities.windTunnel * 0.12 * ((this.facilityCondition.windTunnel??100)/100)) + philosophyQualityBonus + priorityQualityBonus);
    if (!paid) this.recordCarSpending(`R&D project launched · ${item.name}`, item.cost);
    this.developmentProjects = [...this.developmentProjects, {id:`${this.seasonYear}-${this.nextRound}-${item.id}-${this.developmentProjectSequence++}`,packageId:item.id,category:item.category,startedYear:this.seasonYear,startedRound:this.nextRound,duration:partDevelopment.partWeeks(stages),progress:0,workdays:0,tested:false,qualityEstimate,stages,failedTests:0,...(headStart ? {headStart} : {})}];
    const started = this.developmentProjects[this.developmentProjects.length - 1];
    this.toast = `${item.name}: analysis has started. On the car in about ${partDevelopment.weeksUntilFitted(this.developmentProjects)[started.id]} weeks if it passes its test.`;
  }
  startDevelopmentProject(this: AppComponent, item: DevelopmentPackage): void {
    if (!this.canStartDevelopmentProject(item)) { this.toast = this.developmentProjects.length >= 3 ? 'All three engineering groups are busy. Wait for a part to finish, or queue a named package.' : this.isDevelopmentDisciplineBusy(item.category) || this.isDevelopmentDisciplinePlanned(item.category) ? 'The team works on one part per area at a time.' : !this.canSpendOnCar(item.cost + this.queuedDevelopmentCommitment) ? this.carSpendingProblem(item.cost + this.queuedDevelopmentCommitment) : 'This development project is not currently available.'; setTimeout(() => this.toast = '', 3500); return; }
    this.launchDevelopmentProject(item); this.save(); setTimeout(() => this.toast = '', 4000);
  }
  queueDevelopmentProject(this: AppComponent, item: DevelopmentPackage): void {
    if (!this.canQueueDevelopmentProject(item)) { this.toast = this.developmentQueue.length >= 5 ? 'The development queue is full (five projects).' : this.isDevelopmentDisciplineBusy(item.category) || this.isDevelopmentDisciplinePlanned(item.category) ? 'A project for this discipline is already active or queued.' : 'Not enough uncommitted budget or this project is unavailable.'; setTimeout(() => this.toast = '', 3500); return; }
    this.developmentQueue = [...this.developmentQueue, {id:`queue-${this.seasonYear}-${this.nextRound}-${this.developmentProjectSequence++}`,packageId:item.id,category:item.category,queuedYear:this.seasonYear,queuedRound:this.nextRound}];
    this.launchQueuedDevelopmentProjects(); this.save();
    this.toast = this.developmentQueue.some(project => project.packageId === item.id) ? `${item.name} added to the R&D queue.` : `${item.name} moved straight into development.`;
    setTimeout(() => this.toast = '', 3500);
  }
  cancelQueuedDevelopmentProject(this: AppComponent, id: string): void { const queued = this.developmentQueue.find(project => project.id === id); if (!queued) return; this.developmentQueue = this.developmentQueue.filter(project => project.id !== id); this.save(); this.toast = `${this.developmentPackages.find(item => item.id === queued.packageId)?.name ?? 'Queued project'} removed. Budget commitment released.`; setTimeout(() => this.toast = '', 3500); }
  launchQueuedDevelopmentProjects(this: AppComponent): void {
    while (this.developmentProjects.length < 3 && this.developmentQueue.length) {
      const next = this.developmentQueue[0];
      const item = this.developmentPackages.find(candidate => candidate.id === next.packageId && candidate.category === next.category);
      if (!item) { this.developmentQueue = this.developmentQueue.slice(1); continue; }
      if (this.developmentProjects.some(project => project.category === item.category) || this.careerPackages[item.category] === item.id) break;
      if (!this.canSpendOnCar(item.cost)) break;
      this.developmentQueue = this.developmentQueue.slice(1);
      this.launchDevelopmentProject(item);
    }
  }
  validateDevelopmentProject(this: AppComponent, project: DevelopmentProject): void { const active = this.developmentProjects.find(item => item.id === project.id); if (!active || active.tested || !this.canSpendOnCar(350_000)) return; this.recordCarSpending(`R&D validation · ${this.projectPackage(active)?.name ?? 'project'}`, 350_000); this.planExtraTests(active); this.save(); this.toast = 'Extra tests planned: half the chance of a failed test, and a more predictable result.'; setTimeout(() => this.toast = '', 3500); }
  planExtraTests(this: AppComponent, active: DevelopmentProject): void { active.qualityEstimate = 1 + (active.qualityEstimate - 1) * 0.35; active.tested = true; }
  /** One week of work. Parts that pass their test go on the car; parts that fail go back to the factory. */
  advanceDevelopmentProjects(this: AppComponent, completedRound: number, eligibleIds?:Set<string>): void {
    const working = partDevelopment.partsAtWork(this.developmentProjects.filter(project => !project.onlyOne));
    const remaining: DevelopmentProject[] = [];
    for (const project of this.developmentProjects) {
      if ((eligibleIds && !eligibleIds.has(project.id)) || !working.has(project.id)) { remaining.push(project); continue; }
      project.progress = Math.min(project.duration, project.progress + 1);
      if (project.progress < project.duration) { remaining.push(project); continue; }
      if (this.hashRandom(`${this.careerSaveId}|${project.id}|test|${project.failedTests}`)() * 100 < this.partFailurePercent(project)) { this.failDevelopmentTest(project); remaining.push(project); continue; }
      if (this.holdForOneCar(project)) { remaining.push(project); continue; }
      this.fitDevelopmentPart(project, completedRound);
    }
    this.developmentProjects = remaining; this.launchQueuedDevelopmentProjects();
  }
  failDevelopmentTest(this: AppComponent, project: DevelopmentProject, tell = true): void {
    project.failedTests++;
    project.progress = partDevelopment.progressAfterFailedTest(project.stages);
    const name = this.projectPackage(project)?.name ?? 'The new part';
    this.toast = `${name} failed its test and goes back to the factory.`;
    this.careerCalendarNews.unshift({date:this.careerCalendarDateIso,title:`Failed test · ${name}`,detail:'The part does not do what the analysis promised. The factory changes it, and then it is tested again.',kind:'development'});
    if (tell) this.addCareerMail('management','Technical director',`${name}: test failed`,`The part did not reach the numbers from our analysis, so we will not race it. The factory needs about two weeks to change it, and after that we test again. Better tools and extra tests lower the chance that this happens.`);
  }
  /** Puts a finished part on the car: a level for an area, or a named package that replaces the old one. */
  fitDevelopmentPart(this: AppComponent, project: DevelopmentProject, completedRound: number): void {
    const item = this.projectPackage(project); if (!item) return;
    const key = project.category, levelPart = this.isLevelPart(project);
    const statIndex = key === 'aero' ? 0 : key === 'chassis' ? 1 : key === 'engine' ? 2 : 4;
    const beforeStat = this.carPerformanceStats[statIndex]?.value ?? 0;
    const previous = levelPart ? undefined : this.selectedDevelopmentPackage(key);
    if (levelPart) { if (this.careerUpgrades[key] < carDesign.MAX_LEVEL) this.careerUpgrades[key]++; }
    else {
      this.careerPackages[project.category] = item.id;
      const directorRating = this.staffEffectiveRating('technicalDirector');
      const staffQuality = 1 + (project.qualityEstimate - 1) * (1 - Math.max(0,directorRating-60)*0.004);
      this.careerPackageQuality[key] = Math.max(0.9, Math.min(1.1, staffQuality));
    }
    this.storyPartFitted(key);
    if (project.headStart) this.tellHeadStartResult(project, item.name);
    const afterStat = this.carPerformanceStats[statIndex]?.value ?? beforeStat;
    const name = levelPart ? `${item.name} · level ${this.careerUpgrades[key]}` : item.name;
    this.developmentReports = [{year:this.seasonYear,round:completedRound,packageName:name,category:key,quality:levelPart ? 1 : this.careerPackageQuality[key],tested:project.tested,replacedPackage:previous?.name ?? '',beforeStat,afterStat,statLabel:this.carPerformanceStats[statIndex]?.label ?? 'Car capability'}, ...this.developmentReports].slice(0,30);
    this.toast = `${name} passed its test and is on the car${previous ? `, replacing ${previous.name}` : ''}.`;
  }
  packageCategoryLabel(this: AppComponent, key: UpgradeKey): string { return key === 'engine' ? 'POWER UNIT' : key === 'aero' ? 'AERODYNAMICS' : key === 'chassis' ? 'CHASSIS' : 'RELIABILITY'; }

  get facilityTalkCard() { const self = this as unknown as AppComponent; return self.facilityCards.find(card => card.key === self.facilityTalk?.key); }
  get totalFacilityLevels(): number { const self = this as unknown as AppComponent; return self.facilities.simulator + self.facilities.windTunnel + self.facilities.pitCrew; }
  get totalUpgradeLevels(): number { const self = this as unknown as AppComponent; return self.careerUpgrades.engine + self.careerUpgrades.aero + self.careerUpgrades.chassis + self.careerUpgrades.reliability; }
  /** Live car profile derived from installed upgrades and R&D packages. */
  get carPerformanceStats(): {key:string;label:string;value:number;detail:string}[] {
    const self = this as unknown as AppComponent;
    const points = self.installedPackagePoints();
    const clamp = (value:number) => Math.max(35,Math.min(99,Math.round(value)));
    const area = (key:CarArea) => clamp(carDesign.areaStrength(self.carDesignOf(self.selectedCareerConstructorName),self.careerUpgrades,key,self.regulationEfficiency(key))+points[key]/carDesign.AREA_WEIGHT[key]);
    const detail = (key:CarArea, baseline:string) => `Level ${self.careerUpgrades[key]}/5 · ${self.selectedDevelopmentPackage(key)?.name ?? baseline}`;
    return [
      {key:'aero',label:'Aerodynamics',value:area('aero'),detail:detail('aero','Baseline aero package')},
      {key:'chassis',label:'Chassis & grip',value:area('chassis'),detail:detail('chassis','Baseline chassis')},
      {key:'power',label:'Power unit',value:area('engine'),detail:detail('engine','Baseline engine')},
      {key:'tyres',label:'Tyre management',value:clamp(area('chassis')+(1-self.developmentPackageWearMultiplier)*35+self.facilities.simulator),detail:`${Math.round((self.developmentPackageWearMultiplier-1)*100)}% tyre wear package effect`},
      {key:'reliability',label:'Reliability',value:clamp(self.effectiveReliability),detail:`Reliability programme level ${self.careerUpgrades.reliability}/5`}
    ];
  }
  get developmentPackagePoints(): number { const self = this as unknown as AppComponent; const points = self.installedPackagePoints(); return points.engine + points.aero + points.chassis; }
  get developmentPackageWearMultiplier(): number { const self = this as unknown as AppComponent; return (Object.keys(self.careerPackages) as UpgradeKey[]).reduce((multiplier,key) => multiplier * (self.selectedDevelopmentPackage(key)?.tyreWearMultiplier ?? 1), 1); }
  /** What the car's own parts do to its tyre wear. Only your car has development packages. */
  packageTyreWear(this: AppComponent, own: boolean): number { return own && this.careerStarted ? this.developmentPackageWearMultiplier : 1; }
  get developmentPackageReliabilityBonus(): number { const self = this as unknown as AppComponent; return (Object.keys(self.careerPackages) as UpgradeKey[]).reduce((sum,key) => sum + (self.selectedDevelopmentPackage(key)?.reliabilityBonus ?? 0) * (self.careerPackageQuality[key] ?? 1) * self.regulationEfficiency(key), 0); }
  get queuedDevelopmentCommitment(): number { const self = this as unknown as AppComponent; return self.developmentQueue.reduce((sum, queued) => sum + (self.developmentPackages.find(item => item.id === queued.packageId)?.cost ?? 0), 0); }
  get canChooseCareerRebuildPhilosophy(): boolean { const self = this as unknown as AppComponent; return self.canManageTeamOrders && self.careerRebuildPhilosophyYear !== self.seasonYear; }
  get canSetDevelopmentPriority(): boolean { const self = this as unknown as AppComponent; return self.careerStarted && !self.seasonComplete && self.developmentPriorityYear !== self.seasonYear && self.paddockActionsAvailable && self.careerBudget >= 500_000; }
  get managedCarLapTimeGain(): number { const self = this as unknown as AppComponent; return self.facilities.simulator * 0.008 * ((self.facilityCondition.simulator??100)/100) + Math.max(0,self.staffEffectiveRating('raceEngineer')-60)*0.0006; }
  get effectiveReliability(): number { const self = this as unknown as AppComponent; return self.managedTeamReliability(self.selectedCareerConstructor?.reliability ?? 0); }
}
