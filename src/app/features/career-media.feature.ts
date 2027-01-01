import type {
  Race,
  CareerChronicleEntry,
  CareerWorldEvent,
  CareerTeamIdentity,
  CareerDebriefChoice,
  CareerMediaPrompt,
  CareerJournalistProfile } from '../app.models';
import type { AppComponent } from '../app.component';
import { strongestRival } from '../domain/driver-relationships';

/**
 * Career world events, journalists, press conferences, media and politics.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class CareerMediaFeature {
  hasCareerDebriefChoice(this: AppComponent, race: Race): boolean { return this.careerDebriefChoices.some(item => item.raceKey === `${this.careerSaveId}|${this.seasonYear}|${race.round}|${race.name}`); }
  careerDebriefChoiceFor(this: AppComponent, race: Race): CareerDebriefChoice | null { return this.careerDebriefChoices.find(item => item.raceKey === `${this.careerSaveId}|${this.seasonYear}|${race.round}|${race.name}`) ?? null; }
  recordCareerWorldEvent(this: AppComponent, kind:CareerWorldEvent['kind'],round:number,title:string,body:string,outcome?:string):void {
    const id=`${this.careerSaveId}|${this.seasonYear}|${round}|${kind}|${title}`;
    if(this.careerWorldEvents.some(event=>event.id===id))return;
    this.careerWorldEvents=[{id,year:this.seasonYear,round,kind,title,body,outcome},...this.careerWorldEvents].slice(0,80);
    const category:CareerChronicleEntry['category']=kind==='media'?'media':kind==='politics'?'politics':kind==='market'?'market':kind==='race'?'race':'team';
    this.addCareerChronicle(this.seasonYear,category,title,body);
  }
  updateCareerTeamIdentity(this: AppComponent, race:Race):void {
    const results=race.fantasyResults??[]; const best=results.length?Math.min(...results.filter(r=>r.status!=='DNF').map(r=>r.position).filter(p=>p>0),99):99;
    const dnf=results.some(r=>r.status==='DNF');
    if(dnf)this.careerTeamIdentity.style='reliability';
    else if(best<=3)this.careerTeamIdentity.style='racecraft';
    else if(this.carPartsOf(this.selectedCareerConstructorName).length>=3)this.careerTeamIdentity.style='development';
    else this.careerTeamIdentity.style='underdog';
    const styleNames:Record<CareerTeamIdentity['style'],string>={racecraft:'Clinical race execution',development:'Relentless development',reliability:'Reliability-first rebuild',underdog:'Fighting beyond the numbers'};
    this.careerTeamIdentity.signature=styleNames[this.careerTeamIdentity.style];
    this.careerTeamIdentity.reputation=Math.max(0,Math.min(100,Math.round(this.teamReputation)));
    const expectedPosition=this.finalFantasyStanding?.position??10;
    const expectationPressure=expectedPosition>8?Math.max(0,(expectedPosition-8)*3):expectedPosition<=3?-4:0;
    this.careerTeamIdentity.pressure=Math.max(0,Math.min(100,Math.round(this.careerTeamIdentity.pressure+(best<=3?-3:best>=12?4:0)+(dnf?5:0)+expectationPressure+(this.driverRivalry>=70?4:0))));
  }
  recordRaceNarrative(this: AppComponent, race:Race):void {
    const results=(race.fantasyResults??[]).slice().sort((a,b)=>a.position-b.position); const best=results.find(r=>r.status!=='DNF'&&r.position>0); const worst=results.find(r=>r.status==='DNF');
    const overtakes=race.overtakes??0;
    if(best&&best.position<=3){const title=best.position===1?'A statement victory':`A podium for ${best.name}`;const body=`${best.name} finished P${best.position} at ${race.name}. ${overtakes>=25?`The race featured ${overtakes} overtakes, making racecraft a defining factor.`:"The result strengthens the team's championship campaign."}`;this.recordCareerWorldEvent('race',race.round,title,body);this.careerMediaPrompts=[{id:`${this.careerSaveId}|${this.seasonYear}|${race.round}|podium`,year:this.seasonYear,round:race.round,headline:best.position===1?'Championship questions after victory':'Can the team sustain this form?',context:`After ${best.name}'s P${best.position} at ${race.name}, reporters ask whether this result changes the team's expectations.`,journalist:this.careerJournalistForRound(race.round),resolved:false},...this.careerMediaPrompts].slice(0,12);this.selectedCareerMediaId=this.careerMediaPrompts[0].id;}
    else if(best&&best.position>=11){this.recordCareerWorldEvent('race',race.round,'A difficult Sunday',`${race.name} ended with ${best.name} in P${best.position}. The engineering group must identify whether the deficit came from pace, strategy or execution.`);if(race.round%3===0)this.careerMediaPrompts=[{id:`${this.careerSaveId}|${this.seasonYear}|${race.round}|pressure`,year:this.seasonYear,round:race.round,headline:"Questions about the team's direction",context:`After another difficult result at ${race.name}, journalists ask whether the current development plan is delivering enough progress.`,journalist:this.careerJournalistForRound(race.round),resolved:false},...this.careerMediaPrompts].slice(0,12);}
    if(worst){this.recordCareerWorldEvent('race',race.round,'Reliability investigation',`${worst.name} retired at ${race.name}. The team will review component condition and race preparation before the next round.`);this.careerPoliticsTension=Math.min(100,this.careerPoliticsTension+4);}
    if(results.length>=2&&results[0].position>0&&results[1].position>0&&Math.abs(results[0].position-results[1].position)>=8){this.careerPoliticsTension=Math.min(100,this.careerPoliticsTension+2);this.recordCareerWorldEvent('politics',race.round,'A widening gap between teammates',`${results[0].name} finished ahead of ${results[1].name} by ${Math.abs(results[0].position-results[1].position)} positions. The garage may begin to question whether both drivers have equal opportunity.`);}
    this.updateCareerTeamIdentity(race);
  }
  careerJournalistForRound(this: AppComponent, round:number):string { const names=['Maya Chen','Tomás Keller','Alex Mercer','Sofia Laurent'];return names[Math.abs(Math.floor(round)-1)%names.length]; }
  careerJournalistProfile(this: AppComponent, name:string):CareerJournalistProfile { if(!this.careerJournalistRelationships[name])this.careerJournalistRelationships[name]={name,trust:50,access:50,credibility:50,interviews:0,lastOutcome:'No direct interview history yet.'};return this.careerJournalistRelationships[name]; }
  careerJournalistStanding(this: AppComponent, profile:CareerJournalistProfile):string { return profile.trust>=70&&profile.credibility>=60?'Trusted source':profile.trust<=30?'Openly sceptical':profile.access>=65?'Good access':profile.credibility<35?'Questions your answers':'Professional relationship'; }
  /** The strongest rivalry between one of your drivers and a driver of another team on the grid. */
  pressRivalry(this: AppComponent) {
    const own=this.fantasyDriverAssets.map(driver=>driver.displayName||driver.name),pairs=Object.values(this.paddockDriverRelationships);
    const others=new Set(this.constructors.filter(team=>team.name!==this.selectedCareerConstructorName).flatMap(team=>team.drivers.map(driver=>driver.name)).filter(name=>!own.includes(name)));
    return own.flatMap(driver=>{const found=strongestRival(driver,pairs,others);return found?[{driver,...found}]:[];}).sort((a,b)=>b.pair.tension-a.pair.tension)[0];
  }
  /** Your answer to a question about a rivalry: back your driver, or calm it down. */
  answerRivalryQuestion(this: AppComponent, id:string,choice:'back-driver'|'calm-rivalry'):void {
    const prompt=this.careerMediaPrompts.find(item=>item.id===id);if(!prompt||prompt.resolved||!prompt.rivalryDriver||!prompt.rivalryWith)return;
    if(!this.canManageTeamOrders){this.toast='Press responses are only available between race weekends.';return;}
    const driver=prompt.rivalryDriver,rival=prompt.rivalryWith,back=choice==='back-driver',limit=(value:number)=>Math.max(0,Math.min(100,value));
    prompt.resolved=true;prompt.response=choice;
    this.driverMorale[driver]=limit(this.driverMoraleValue(driver)+(back?4:-3));
    const pair=this.paddockDriverRelationships[this.paddockRelationshipKey(driver,rival)];
    const outcome=back?`You backed ${driver} against ${rival}. He liked it, and the tension between them went up.`:`You praised ${rival} and asked for calm. The tension went down, but ${driver} had hoped for more support.`;
    if(pair){pair.tension=limit(pair.tension+(back?10:-10));this.recordPaddockStory(pair,back?'The team backs its driver':'The team calms a rivalry',outcome,back?'negative':'positive');}
    const journalist=this.careerJournalistProfile(prompt.journalist||this.careerJournalistForRound(prompt.round));journalist.interviews++;
    if(back)this.careerMediaReputation=limit(this.careerMediaReputation+1);else journalist.trust=limit(journalist.trust+2);
    journalist.lastOutcome=outcome;prompt.context+=` ${outcome}`;
    this.recordCareerWorldEvent('media',prompt.round,`${driver} against ${rival}: ${back?'you back your driver':'you ask for calm'}`,outcome);
    this.save();this.toast=outcome;
  }
  holdPreRacePressConference(this: AppComponent):void {
    if(!this.careerStarted||!this.canManageTeamOrders||this.careerPressConferenceUsedThisRound)return;
    const round=this.nextRound;const journalistName=this.careerJournalistForRound(round);const journalist=this.careerJournalistProfile(journalistName);
    const rivals=this.constructors.filter(team=>team.name!==this.teamName);const rival=rivals[(round+this.seasonYear)%Math.max(1,rivals.length)];
    const rivalTeam=rival?.name||'a championship rival';
    const activeDrivers=this.fantasyDriverAssets.map(driver=>driver.displayName||driver.name);
    const unsettled=activeDrivers.find(name=>this.driverRelation(name).loyalty<48||this.driverMoraleValue(name)<42);
    const rumour=unsettled?`Transfer speculation is growing around ${unsettled}. Their representatives are believed to be assessing options if the team's direction does not improve.`:'Reporters are also asking whether the driver market could move earlier than expected this season.';
    const mindGames=[`${rivalTeam} suggested your recent pace is misleading and questioned whether your upgrade programme is working.`,`A senior figure at ${rivalTeam} hinted that your team is vulnerable under pressure and may struggle to sustain its results.`,`${rivalTeam} publicly questioned your team's driver hierarchy, suggesting it could become a distraction this weekend.`];
    const jab=mindGames[(round+this.careerMediaReputation)%mindGames.length];
    const rumourCredibility=unsettled?Math.max(20,Math.min(90,45+Math.round((50-this.driverRelation(unsettled).loyalty)*0.7))):0,rivalry=this.pressRivalry();
    if(rivalry){
      const {driver,rival:other,pair}=rivalry,touched=pair.contacts??0;
      const question=pair.titleFightYear===this.seasonYear?'Both want this title. Can they keep it clean?':touched?`They have touched on track ${touched===1?'once':touched===2?'twice':`${touched} times`}. Is it getting personal?`:'There is not much love between them. What do you expect this weekend?';
      this.careerMediaPrompts=[{id:`${this.careerSaveId}|${this.seasonYear}|${round}|pre-race-press`,year:this.seasonYear,round,headline:`Press conference · ${driver} against ${other}`,context:`${journalistName} asks about ${driver} and ${other}: “${question}”${unsettled?` ${rumour}`:''}`,journalist:journalistName,format:'pre-race' as const,rivalryDriver:driver,rivalryWith:other,rumourDriver:unsettled,rumourInvestigated:false,rumourCredibility,resolved:false},...this.careerMediaPrompts].slice(0,12);
      this.selectedCareerMediaId=this.careerMediaPrompts[0].id;this.careerPressConferenceRounds=[...this.careerPressConferenceRounds,`${this.seasonYear}:${round}`].slice(-100);
      this.save();this.toast=`The press asks about ${driver} and ${other}.`;return;
    }
    const prompt:CareerMediaPrompt={id:`${this.careerSaveId}|${this.seasonYear}|${round}|pre-race-press`,year:this.seasonYear,round,headline:`Pre-race press conference · ${rivalTeam} under scrutiny`,context:`${journalistName} opens with a rival-team mind game: “${jab}” ${rumour}`,journalist:journalistName,format:'pre-race',rivalTeam,rumourDriver:unsettled,rumourInvestigated:false,rumourCredibility,resolved:false};
    this.careerMediaPrompts=[prompt,...this.careerMediaPrompts].slice(0,12);this.selectedCareerMediaId=prompt.id;this.careerPressConferenceRounds=[...this.careerPressConferenceRounds,`${this.seasonYear}:${round}`].slice(-100);this.careerRivalMindGames=[`${this.seasonYear} R${round}: ${jab}`,...this.careerRivalMindGames].slice(0,12);
    this.recordCareerWorldEvent('media',round,'Rival mind games before the Grand Prix',jab);this.save();this.toast='Press conference opened. Choose how to handle the rival’s comments.';
  }
  resolveCareerRumourRetention(this: AppComponent, id:string,choice:'renew'|'promise'|'wait'):void {
    const prompt=this.careerMediaPrompts.find(item=>item.id===id);if(!prompt||!prompt.rumourDriver||!prompt.rumourInvestigated)return;
    const name=prompt.rumourDriver;const asset=this.fantasyDriverAssets.find(driver=>(driver.displayName||driver.name)===name);if(!asset){this.toast='This rumour concerns a driver outside your team. Review the driver market for a possible approach.';this.activeTab='market';return;}
    const relation=this.driverRelation(name);const contract=this.driverContracts[name]||(this.driverContracts[name]={driverName:name,annualSalary:Math.max(100000,Math.round((asset as any).annualSalary||1000000)),racesRemaining:this.seasonRaceCount,originalTermRaces:this.seasonRaceCount,renewals:0,termYears:1,contractEndYear:this.seasonYear});
    const story=choice==='renew'?this.storyTalkBlock(name):'';if(story){this.toast=story;return;}
    if(choice==='renew') {const increase=Math.round(contract.annualSalary*0.15/100000)*100000;const cost=Math.max(0,increase);if(this.careerBudget<cost){this.toast='The improved renewal package is not affordable within the current budget.';return;}contract.annualSalary+=increase;contract.racesRemaining=Math.max(contract.racesRemaining,this.seasonRaceCount*2);contract.originalTermRaces=contract.racesRemaining;contract.termYears=Math.max(2,contract.termYears||1);contract.contractEndYear=this.seasonYear+contract.termYears-1;contract.renewals=(contract.renewals||0)+1;this.checkStoryPromisesAtSigning(name);relation.loyalty=Math.min(100,relation.loyalty+12);relation.motivation=Math.min(100,relation.motivation+5);this.recordFinance(`Early renewal uplift · ${name}`,cost,'expense');prompt.context+=` You opened early renewal talks and improved ${name}'s guaranteed salary by 15%, extending security to at least two seasons.`;}
    else if(choice==='promise'){contract.developmentPromise='aero';contract.developmentPromiseBaseline=this.carPartCount('aero');contract.developmentPromiseDueYear=this.seasonYear+1;contract.developmentPromiseResolved=false;relation.loyalty=Math.min(100,relation.loyalty+7);this.careerTeamIdentity.pressure=Math.min(100,this.careerTeamIdentity.pressure+2);prompt.context+=` You promised ${name} a formal aerodynamic development review before the end of next season. The promise is now part of the contract.`;}
    else {const agent=this.driverAgentProfile(name);agent.rivalInterest=Math.min(100,agent.rivalInterest+8);relation.loyalty=Math.max(0,relation.loyalty-3);prompt.context+=` You chose to wait. ${name}'s representatives have more room to explore rival interest.`;}
    prompt.resolved=true;this.recordCareerWorldEvent('market',prompt.round,`Transfer rumour response · ${name}`,choice==='renew'?`An early improved renewal package was agreed in principle with ${name}.` :choice==='promise'?`A car-development promise was added to ${name}'s contract.`:`The team delayed action while rival interest continued to grow.`);this.save();this.toast=choice==='renew'?'Early renewal package recorded.':choice==='promise'?'Development promise added to the contract.':'You decided to wait; rival interest may grow.';
  }
  investigateCareerTransferRumour(this: AppComponent, id:string):void {
    const prompt=this.careerMediaPrompts.find(item=>item.id===id);if(!prompt||!prompt.rumourDriver||prompt.rumourInvestigated)return;
    if(!this.canManageTeamOrders||this.careerBudget<75000){this.toast='A private scouting enquiry requires €75,000 and must be arranged between race weekends.';return;}
    this.recordFinance('Confidential driver-market intelligence',75000,'expense');prompt.rumourInvestigated=true;
    const confidence=prompt.rumourCredibility??50;const driver=prompt.rumourDriver;
    const profile=this.driverRelation(driver);
    if(confidence>=65){profile.loyalty=Math.max(0,profile.loyalty-2);this.driverRelationsNews=[`Confidential intelligence suggests ${driver}'s representatives have made preliminary enquiries.`,...this.driverRelationsNews].slice(0,12);prompt.context+=` A confidential enquiry confirmed credible early market activity around ${driver}; no offer or agreement has been verified.`;}
    else if(confidence>=40){prompt.context+=` The enquiry found mixed signals around ${driver}. Their representatives have spoken informally, but there is no evidence of a concrete offer.`;}
    else{prompt.context+=` The rumour appears weak. No credible approach or active negotiation involving ${driver} was found.`;}
    this.recordCareerWorldEvent('media',prompt.round,'Confidential transfer-rumour investigation',`Scouting investigated media speculation involving ${driver}.`,confidence>=65?'Credible early market activity; no deal confirmed.':confidence>=40?'Mixed signals; no concrete offer found.':'Rumour not substantiated.');
    this.save();this.toast='Confidential market report received.';
  }
    respondToCareerMedia(this: AppComponent, id:string,response:CareerMediaPrompt['response']):void {
    const prompt=this.careerMediaPrompts.find(item=>item.id===id);if(!prompt||prompt.resolved||!response)return;
    if(!this.canManageTeamOrders){this.toast='Press responses are only available between race weekends.';return;}
    prompt.resolved=true;prompt.response=response;this.pressAboutRival(prompt.rivalTeam,response);
    const journalist=this.careerJournalistProfile(prompt.journalist||this.careerJournalistForRound(prompt.round));journalist.interviews++;
    if(response==='call-out-rival'){this.teamReputation=Math.min(100,this.teamReputation+1);this.careerMediaReputation=Math.min(100,this.careerMediaReputation+2);this.careerTeamIdentity.pressure=Math.min(100,this.careerTeamIdentity.pressure+3);journalist.credibility=Math.min(100,journalist.credibility+1);journalist.trust=Math.max(0,journalist.trust-2);journalist.lastOutcome='You directly challenged a rival. The answer made headlines but raised the temperature.';this.careerPoliticsTension=Math.min(100,this.careerPoliticsTension+1);prompt.context+=' You challenged the rival publicly and turned the exchange into a headline.';}
    else if(response==='deflect-rival'){this.careerMediaReputation=Math.min(100,this.careerMediaReputation+1);this.careerTeamIdentity.pressure=Math.max(0,this.careerTeamIdentity.pressure-2);journalist.trust=Math.min(100,journalist.trust+2);journalist.access=Math.min(100,journalist.access+1);journalist.lastOutcome='You refused to be drawn into rival mind games and redirected attention to the race.';prompt.context+=' You refused to engage with the provocation and redirected attention to the weekend.';}
    else if(response==='confident'){this.teamReputation=Math.min(100,this.teamReputation+2);this.careerMediaReputation=Math.min(100,this.careerMediaReputation+2);this.careerTeamIdentity.pressure=Math.min(100,this.careerTeamIdentity.pressure+2);journalist.credibility=Math.min(100,journalist.credibility+2);journalist.trust=Math.max(0,journalist.trust-1);journalist.lastOutcome='A confident promise raised expectations; the press will look for delivery.';prompt.context+=' You publicly backed the project and raised expectations.';}
    else if(response==='protect-driver'){this.driverMorale=Object.fromEntries(Object.entries(this.driverMorale).map(([name,value])=>[name,Math.min(100,Number(value)+2)]));this.driverRelationsNews=['Public support from management helped reinforce driver confidence.',...this.driverRelationsNews].slice(0,12);this.careerPoliticsTension=Math.max(0,this.careerPoliticsTension-2);this.careerMediaReputation=Math.max(0,Math.min(100,this.careerMediaReputation+1));journalist.trust=Math.min(100,journalist.trust+2);journalist.access=Math.min(100,journalist.access+1);journalist.lastOutcome='You protected the drivers and explained the team position.';prompt.context+=' You defended the drivers and eased some pressure inside the garage.';}
    else{this.careerTeamIdentity.pressure=Math.max(0,this.careerTeamIdentity.pressure-3);this.teamReputation=Math.min(100,this.teamReputation+1);this.careerMediaReputation=Math.min(100,this.careerMediaReputation+1);journalist.trust=Math.min(100,journalist.trust+3);journalist.access=Math.min(100,journalist.access+2);journalist.lastOutcome='A measured answer kept the conversation professional and expectations realistic.';prompt.context+=' You kept expectations measured and focused attention on the work ahead.';}
    if(response==='confident'){this.careerSponsorBrandImage=Math.max(0,Math.min(100,this.careerSponsorBrandImage+(this.careerMediaReputation>=65?1:-2)));if(this.careerMediaReputation<40)this.sponsorContracts=this.sponsorContracts.map(deal=>({...deal,satisfaction:Math.max(0,(deal.satisfaction??75)-2)}));}
    else if(response==='measured'){this.careerSponsorBrandImage=Math.min(100,this.careerSponsorBrandImage+2);this.sponsorContracts=this.sponsorContracts.map(deal=>({...deal,satisfaction:Math.min(100,(deal.satisfaction??75)+1)}));}
    else if(response==='protect-driver'||response==='deflect-rival'){this.careerSponsorBrandImage=Math.min(100,this.careerSponsorBrandImage+1);this.sponsorContracts=this.sponsorContracts.map(deal=>({...deal,satisfaction:Math.min(100,(deal.satisfaction??75)+1)}));}
    journalist.trust=Math.max(0,Math.min(100,journalist.trust));journalist.access=Math.max(0,Math.min(100,journalist.access));journalist.credibility=Math.max(0,Math.min(100,journalist.credibility));
    this.recordCareerWorldEvent('media',prompt.round,'Media response: '+(response==='confident'?'backing the project':response==='protect-driver'?'protecting the drivers':response==='call-out-rival'?'challenging a rival':response==='deflect-rival'?'deflecting rival mind games':'measured expectations'),`${journalist.name}: ${prompt.context}`,`Media reputation ${this.careerMediaReputation}/100; journalist trust ${journalist.trust}/100; internal pressure ${this.careerTeamIdentity.pressure}/100.`);
    this.careerPoliticsNews=[`${this.seasonYear}: ${journalist.name} — ${journalist.lastOutcome}`,...this.careerPoliticsNews].slice(0,10);this.save();
  }
  resolveCareerPolitics(this: AppComponent, choice:'engineering'|'drivers'|'sporting'):void {
    if(!this.canManageTeamOrders||this.careerPoliticsUsedThisSeason)return;
    this.careerPoliticsDecisionYears=[...this.careerPoliticsDecisionYears,this.seasonYear].slice(-30);
    let title='',body='';
    if(choice==='engineering'){this.developmentProjects=this.developmentProjects.map(project=>({...project,qualityEstimate:Math.min(1.15,project.qualityEstimate+0.025)}));this.careerTeamIdentity.style='development';this.careerTeamIdentity.signature='Relentless development';this.careerPoliticsTension=Math.min(100,this.careerPoliticsTension+2);this.careerTeamIdentity.pressure=Math.max(0,this.careerTeamIdentity.pressure-1);title='Management backs the technical department';body='Engineering receives a clearer mandate. Active project estimates improve slightly, though drivers may feel their feedback has taken second place.';}
    else if(choice==='drivers'){this.driverMorale=Object.fromEntries(Object.entries(this.driverMorale).map(([name,value])=>[name,Math.min(100,Number(value)+4)]));this.careerPoliticsTension=Math.max(0,this.careerPoliticsTension-8);this.careerTeamIdentity.pressure=Math.max(0,this.careerTeamIdentity.pressure-2);title='Driver confidence becomes the priority';body='Management backed the race drivers and reduced internal tension. The technical group has less immediate pressure to deliver a quick fix.';}
    else{this.careerTeamIdentity.pressure=Math.min(100,this.careerTeamIdentity.pressure+5);this.careerTeamIdentity.reputation=Math.min(100,this.careerTeamIdentity.reputation+1);this.careerPoliticsTension=Math.min(100,this.careerPoliticsTension+5);title='Race operations put on notice';body='The team principal demanded cleaner execution. Accountability is clearer, but pressure and internal tension have increased.';}
    this.recordCareerWorldEvent('politics',this.nextRound,title,body);this.careerPoliticsNews=[`${this.seasonYear}: ${title}.`,...this.careerPoliticsNews].slice(0,10);this.toast=body;this.save();
  }
  applyCareerDebriefChoice(this: AppComponent, race:Race,choice:CareerDebriefChoice['choice']):void {
    const raceKey=`${this.careerSaveId}|${this.seasonYear}|${race.round}|${race.name}`;if(this.careerDebriefChoices.some(item=>item.raceKey===raceKey))return;
    const labels:Record<CareerDebriefChoice['choice'],string>={development:'Prioritise technical learning',driver:'Back the drivers',reliability:'Focus on reliability'};
    if(choice==='development'){this.developmentProjects=this.developmentProjects.map(project=>({...project,qualityEstimate:Math.min(1.15,project.qualityEstimate+0.035)}));this.careerTeamIdentity.style='development';this.careerTeamIdentity.signature='Relentless development';this.careerTeamIdentity.pressure=Math.max(0,this.careerTeamIdentity.pressure-1);}
    else if(choice==='driver'){for(const result of race.fantasyResults??[]){this.driverMorale[result.name]=Math.min(100,(this.driverMorale[result.name]??65)+3);const relation=this.driverRelation(result.name);relation.loyalty=Math.min(100,relation.loyalty+2);relation.motivation=Math.min(100,relation.motivation+2);}this.careerPoliticsTension=Math.max(0,this.careerPoliticsTension-3);}
    else{for(const state of Object.values(this.powerUnitStates)){state.engineWearPercent=Math.max(0,state.engineWearPercent-3);state.gearboxWearPercent=Math.max(0,state.gearboxWearPercent-3);}this.careerTeamIdentity.style='reliability';this.careerTeamIdentity.signature='Reliability-first rebuild';this.careerTeamIdentity.pressure=Math.max(0,this.careerTeamIdentity.pressure-2);}
    this.careerDebriefChoices=[{raceKey,choice,label:labels[choice],year:this.seasonYear,round:race.round},...this.careerDebriefChoices].slice(0,100);this.recordCareerWorldEvent('milestone',race.round,'Race debrief: '+labels[choice],`After ${race.name}, management chose to ${labels[choice].toLowerCase()}. This decision shapes the team's development focus and internal relationships.`,choice==='driver'?'Driver confidence improved.':choice==='development'?'Development capability advanced.':'Reliability priority advanced.');this.save();
  }

  get activeCareerMediaPrompt(): CareerMediaPrompt | null { const self = this as unknown as AppComponent; return self.careerMediaPrompts.find(prompt => prompt.id === self.selectedCareerMediaId) ?? self.careerMediaPrompts.find(prompt => !prompt.resolved) ?? self.careerMediaPrompts[0] ?? null; }
  get careerPoliticsUsedThisSeason(): boolean { const self = this as unknown as AppComponent; return self.careerPoliticsDecisionYears.includes(self.seasonYear); }
  get careerJournalistProfiles():CareerJournalistProfile[] { const self = this as unknown as AppComponent; return Object.values(self.careerJournalistRelationships).sort((a,b)=>b.interviews-a.interviews||a.name.localeCompare(b.name)); }
  get careerPressConferenceUsedThisRound():boolean { const self = this as unknown as AppComponent; return self.careerPressConferenceRounds.includes(`${self.seasonYear}:${self.nextRound}`); }
}
