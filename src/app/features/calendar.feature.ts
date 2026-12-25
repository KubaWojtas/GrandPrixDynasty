import type { ContractCalendarEntry, DepartmentDispute, CalendarDecisionEvent, CalendarDecisionType } from '../app.models';
import * as driverMarket from '../domain/driver-market';
import type {
  Driver,
  DevelopmentProject,
  CareerMarketDriver,
  FiveDayAgendaItem,
  CalendarWindowActivity } from '../app.models';
import { weeksUntilFitted } from '../domain/part-development';
import type { AppComponent } from '../app.component';

/**
 * Career calendar, agenda, department disputes, pre-contracts and calendar activities.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class CalendarFeature {
  clearInboxFilters(this: AppComponent): void { this.inboxView='inbox'; this.mailFilter='all'; this.mailSearchQuery=''; this.mailSenderFilter='all'; this.mailCategoryFilter='all'; this.mailSeasonFilter=0; }
  defaultCalendarDateIso(this: AppComponent, round:number,year:number): string|null { const raw=this.raceWeekendDates[round-1]; if(!raw||round<1||round>this.calendar.length)return null; if(year===this.startSeason)return raw; const [,month,day]=raw.split('-').map(Number); const target=new Date(Date.UTC(year,month-1,day,12)); const weekday=target.getUTCDay(); const offset=weekday===0?0:weekday<=3?-weekday:7-weekday; target.setUTCDate(target.getUTCDate()+offset); return `${target.getUTCFullYear()}-${String(target.getUTCMonth()+1).padStart(2,'0')}-${String(target.getUTCDate()).padStart(2,'0')}`; }
  calendarDateIsoForRound(this: AppComponent, round:number,year=this.seasonYear): string|null { if(round<1||round>this.calendar.length)return null; const custom=this.calendarDatesByYear[String(year)]; return custom?.[round-1] || this.defaultCalendarDateIso(round,year); }
  futureCalendarDateIso(this: AppComponent, round:number): string { return this.calendarDateIsoForRound(round,this.seasonYear+1) || ''; }
  setFutureCalendarDate(this: AppComponent, round:number,value:string): void { if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||Number.isNaN(Date.parse(value+'T12:00:00Z')))return; if(new Date(value+'T12:00:00Z').getUTCDay()!==0){this.calendarPlanNotice='Race dates must be Sundays. The date was not changed.';return;} const year=this.seasonYear+1; const dates=this.calendar.map((_,index)=>this.calendarDateIsoForRound(index+1,year) || ''); const candidate=new Date(value+'T12:00:00Z').getTime(); const previous=round>1?new Date(dates[round-2]+'T12:00:00Z').getTime():null; const next=round<this.calendar.length?new Date(dates[round]+'T12:00:00Z').getTime():null; const day=86400000; if((previous!==null&&candidate-previous<7*day)||(next!==null&&next-candidate<7*day)){this.calendarPlanNotice='Each Grand Prix must be at least 7 days apart. The date was not changed.';return;} dates[round-1]=value; this.calendarDatesByYear[String(year)]=dates; this.calendarPlanNotice=`Round ${round} date saved for ${year}.`; this.save(); }
  resetFutureCalendarPlan(this: AppComponent): void { delete this.calendarDatesByYear[String(this.seasonYear+1)]; this.calendarPlanNotice=`${this.seasonYear+1} dates reset to the generated calendar.`; this.save(); }
  raceRegion(this: AppComponent, country:string): string { if(['Australia','Japan','China','Singapore','Malaysia'].includes(country))return 'asia-pacific'; if(['United States','Canada','Mexico','Brazil'].includes(country))return 'americas'; if(['Azerbaijan','Bahrain','Saudi Arabia','Qatar','United Arab Emirates'].includes(country))return 'middle-east'; return 'europe'; }
  /** Moves the calendar day by day. With `stopForDecisions` (the Continue button) it also stops on the day something happens: new mail, a finished project or a new next step. */
  advanceCareerDays(this: AppComponent, days:number=1, stopForDecisions=false): void {
    this.calendarStop=null;
    if(this.calendarRaceDayReached){this.calendarAdvanceNotice=`Race day: ${this.nextRace.name}. Run the Grand Prix before advancing the calendar.`;return;}
    if(!this.calendarCanAdvance){this.calendarAdvanceNotice='Time cannot advance during an active race weekend or while a decision is unresolved.';return;}
    this.calendarAdvanceNotice='';
    const count=Math.max(1,Math.min(60,Math.floor(days)||1));
    const openDecisions=()=>this.inboxMail.filter(mail=>mail.action&&!mail.action.resolved);
    // An answer that came with the last race is already waiting on the next-step button.
    if(stopForDecisions)this.agentReplyArrived=false;
    const nextStep=()=>this.buildDockNextStep()?.key;
    const stepBefore=stopForDecisions?nextStep():undefined;
    for(let i=0;i<count;i++){
      const known=new Set(stopForDecisions?this.inboxMail.map(mail=>mail.id):[]);
      const projects=this.developmentProjects.length+Object.keys(this.facilityConstruction).length;
      const date=new Date(`${this.careerCalendarDateIso}T12:00:00Z`);date.setUTCDate(date.getUTCDate()+1);this.careerCalendarDateIso=date.toISOString().slice(0,10);
      this.processCareerCalendarDay(date);
      const decision=stopForDecisions?openDecisions().find(mail=>!known.has(mail.id)):undefined;
      if(this.pendingDepartmentDispute){this.calendarAdvanceNotice='Your senior team needs a decision. Resolve the department disagreement before advancing time.';this.calendarStop={kind:'dispute'};}
      else if(decision){this.calendarAdvanceNotice=`A decision is waiting in your inbox: ${decision.subject}.`;this.calendarStop={kind:'mail',mailId:decision.id};}
      else if(this.agentReplyArrived){this.calendarAdvanceNotice='An answer you were waiting for has arrived. It is in your inbox.';this.calendarStop={kind:'mail',mailId:this.agentReplyMailId};}
      if(this.calendarStop)this.agentReplyArrived=false;
      if(this.seasonComplete&&this.offseasonActive){
        this.offseasonDaysRemaining=Math.max(0,this.offseasonDaysRemaining-1);
        if(this.offseasonDaysRemaining===0){this.offseasonActive=false;this.addCareerMail('management','Sporting director',`${this.seasonYear+1} season preparations complete`,`The off-season programme is complete. The new championship calendar is ready and the team can begin its next campaign.`);this.startNewYear();this.calendarAdvanceNotice=`The off-season is complete. Welcome to ${this.seasonYear}.`;this.calendarStop??={kind:'arrived'};break;}
        if(this.offseasonDaysRemaining===14)this.addCareerMail('management','Technical director','Regulation reset · design office reopened','The technical department has reviewed the new regulations and reopened the design programme for the upcoming season.');
        if(this.offseasonDaysRemaining===7)this.addCareerMail('management','Sporting director','Pre-season preparations','Driver contracts, staff plans and race operations are being finalised ahead of the new season.');
      }
      if(stopForDecisions&&!this.calendarStop){
        const mail=this.inboxMail.filter(item=>!known.has(item.id));
        if(mail.length)this.calendarStop={kind:'news',note:mail.length===1?`New mail: ${mail[0].subject}.`:`${mail.length} new mails.`};
        else if(this.developmentProjects.length+Object.keys(this.facilityConstruction).length<projects)this.calendarStop={kind:'news',note:'A project is finished.'};
      }
      if(this.calendarStop)break;
      if(!this.seasonComplete){
        const completedDate=this.calendarDateIsoForRound(this.nextRound);
        const raceStart=this.nextCalendarRaceStartIso;
        if(this.careerCalendarDateIso>=raceStart)this.calendarStop={kind:'arrived'};
        // Compare with >= rather than ===, so no jump can carry the calendar past the race weekend.
        if(completedDate&&this.careerCalendarDateIso>=completedDate){this.calendarAdvanceNotice=`Race day: ${this.nextRace.name}. Open the race weekend to begin the Grand Prix.`;break;}
        if(this.careerCalendarDateIso>=raceStart){this.calendarAdvanceNotice=`Race week has arrived: ${this.nextRace.name}. Practice is now available.`;break;}
        if(this.careerCalendarDateIso.endsWith('-01')||this.careerCalendarDateIso.endsWith('-15')){this.careerCalendarNews.unshift({date:this.careerCalendarDateIso,title:'Paddock briefing',detail:`The ${this.seasonYear} season continues. The team is preparing for ${this.nextRace.name}.`,kind:'news'});}
      }
      // Something else waits now, such as a calendar decision or a contract: the next-step button says what.
      if(stopForDecisions&&nextStep()!==stepBefore){this.calendarStop={kind:'news',note:'Something needs you.'};break;}
    }
    this.calendarAdvanceNotice=this.calendarAdvanceNotice||`Advanced to ${this.careerCalendarDateLabel}.`;
    this.save();
  }
  /**
   * Moves the calendar forward to `targetIso`, running each day's work (R&D progress, weekly news and so on).
   * Used by the full-season simulation, which must not stop for decisions the way advanceCareerDays does.
   */
  simulateCalendarDaysTo(this: AppComponent, targetIso: string): void {
    for (let guard = 0; this.careerCalendarDateIso < targetIso && guard < 400; guard++) {
      const date=new Date(`${this.careerCalendarDateIso}T12:00:00Z`);date.setUTCDate(date.getUTCDate()+1);this.careerCalendarDateIso=date.toISOString().slice(0,10);
      this.processCareerCalendarDay(date);
    }
  }
  processCareerCalendarDay(this: AppComponent, date:Date):void {
    this.deliverDueMail();
    this.processCommercialDirectorTransitionDay();this.processAgentReplies();this.processStoryReplies();this.processTransferRules();this.processFacilityOwnerDecisions();this.updateCommercialDirectorLegacyDay();if(this.commercialDirectorRivalApproach?.status==='pending'){this.commercialDirectorRivalApproach.daysRemaining=Math.max(0,this.commercialDirectorRivalApproach.daysRemaining-1);if(this.commercialDirectorRivalApproach.daysRemaining===0){this.commercialDirectorRivalApproach.status='declined';this.commercialDirectorRivalApproach.outcome='The rival approach expired without an agreement; the Commercial Director remains in post.';this.addCareerMail('management','Rival approach expired','Commercial Director remains in post',this.commercialDirectorRivalApproach.outcome);}}if(this.commercialDirectorLegacyFor(this.commercialDirectorRivalApproach?.staffId||'')?.status==='departed'&&this.commercialDirectorRivalApproach?.status==='pending')this.commercialDirectorRivalApproach.status='declined';if(this.commercialDirectorLegacyReputation()>=78)this.evaluateCommercialDirectorRivalApproach();for(const key of ['simulator','windTunnel','pitCrew'] as const){const project=this.facilityConstruction[key];if(!project)continue;project.daysRemaining=Math.max(0,project.daysRemaining-1);if(project.daysRemaining===0){this.facilities[key]=Math.max(this.facilities[key],project.targetLevel);delete this.facilityConstruction[key];const facility=this.facilityCards.find(item=>item.key===key)!;this.careerCalendarNews.unshift({date:this.careerCalendarDateIso,title:`${facility.name} · construction completed`,detail:`The level ${this.facilities[key]} facility is operational. ${this.facilityEffect(key)}.`,kind:'event'});}}
    // R&D now advances with calendar workdays rather than receiving a free progress tick after every Grand Prix.
    for(const project of this.developmentProjects) project.workdays=Math.max(0,Math.floor(project.workdays||0))+1;
    if(date.getUTCDay()===0){
      if(this.developmentProjects.some(project=>(project.workdays||0)>=7)){
        const eligible=new Set(this.developmentProjects.filter(project=>(project.workdays||0)>=7).map(project=>project.id));
        for(const project of this.developmentProjects) if(eligible.has(project.id)) project.workdays=(project.workdays||0)-7;
        this.advanceDevelopmentProjects(this.nextRound,eligible);
        const completed=this.developmentReports[0];
        if(completed&&completed.year===this.seasonYear){
          const item=this.developmentProjects.length;
          this.careerCalendarNews.unshift({date:this.careerCalendarDateIso,title:'Technical department · weekly progress',detail:`The engineering programme has completed another week of work. ${item} active project(s) remain in the pipeline.`,kind:'development'});
        }
      }
      this.processWeeklyPaddockNews(date);
      this.maybeGenerateDepartmentDispute(date);
    }
  }
  maybeGenerateDepartmentDispute(this: AppComponent, date:Date):void {
    const iso=this.careerCalendarDateIso;
    if(this.departmentDisputeDates.includes(iso)||this.pendingDepartmentDispute)return;
    // At most one disagreement every three weeks, however tense the relationship between departments is.
    const lastDispute=this.departmentDisputeDates.reduce((latest,day)=>day>latest?day:latest,'');
    if(lastDispute&&(date.getTime()-Date.parse(`${lastDispute}T12:00:00Z`))<21*86400000)return;
    const td=this.staffRoster.technicalDirector, engineer=this.staffRoster.raceEngineer, sporting=this.staffRoster.sportingDirector;
    if(!td||!engineer||!sporting)return;
    const weeks=Math.floor((date.getTime()-Date.UTC(date.getUTCFullYear(),0,1))/604800000);
    const seed=this.hash(`${this.careerSaveId}|${iso}|department-dispute`);
    const pair=this.staffPairRelationship('technicalDirector','raceEngineer');
    const pressure=(pair?.friction??20)+(100-(pair?.cooperation??60))+(this.careerBudget<5_000_000?18:0);
    if((weeks+seed%4)%5!==0 && pressure<95)return;
    this.departmentDisputeDates.push(iso);
    const titleOptions=['Aerodynamics versus reliability','Where should the next development budget go?','Engineering priorities are pulling in different directions'];
    const title=titleOptions[seed%titleOptions.length];
    const summary=`${td.name} wants to protect aerodynamic development and argues that performance gains are essential. ${engineer.name} believes reliability and preparation are being neglected. ${sporting.name} warns that the current budget cannot fully support both programmes.`;
    this.departmentDisputes.unshift({id:`department-${iso}`,date:iso,title,summary,technicalPosition:`${td.name}: prioritise aerodynamics and protect the current performance programme.`,racePosition:`${engineer.name}: redirect resources towards reliability and operational consistency.`,sportingPosition:`${sporting.name}: keep spending under control and avoid an expensive mid-season pivot.`,resolved:false,choice:null,outcome:''});
    this.departmentDisputes=this.departmentDisputes.slice(0,12);
    this.careerCalendarNews.unshift({date:iso,title:'Senior management disagreement',detail:'Your technical, race and sporting departments disagree on the next development priority. Your decision is required.',kind:'event'});
    this.staffNews.unshift(`Senior staff disagreement: ${title}. A team principal decision is required.`);this.staffNews=this.staffNews.slice(0,10);
  }
  resolveDepartmentDispute(this: AppComponent, choice:'aero'|'reliability'|'balanced'):void {
    const dispute=this.pendingDepartmentDispute;if(!dispute)return;
    const td=this.staffRoster.technicalDirector, engineer=this.staffRoster.raceEngineer, sporting=this.staffRoster.sportingDirector;
    const tdRel=this.staffRelationship('technicalDirector'), engRel=this.staffRelationship('raceEngineer'), sportRel=this.staffRelationship('sportingDirector');
    const pair=this.staffPairRelationship('technicalDirector','raceEngineer');
    if(choice==='aero'){
      if(this.careerBudget<900_000){this.toast='The accelerated aerodynamic programme requires €900,000. Choose another direction.';return;}
      this.recordCarSpending('Management decision · accelerated aerodynamics',900_000);this.developmentPriority='aero';
      const project=this.developmentProjects.find(item=>item.category==='aero');if(project)project.qualityEstimate=Math.min(1.1,(project.qualityEstimate||1)+0.035);
      if(tdRel){tdRel.confidence=Math.min(100,tdRel.confidence+7);tdRel.trust=Math.min(100,tdRel.trust+5);}if(engRel){engRel.confidence=Math.max(0,engRel.confidence-4);engRel.friction=Math.min(100,engRel.friction+5);}if(pair){pair.cooperation=Math.max(0,pair.cooperation-5);pair.friction=Math.min(100,pair.friction+5);}
      dispute.outcome=`You backed ${td?.name||'the Technical Director'} and committed €900,000 to the aerodynamic programme. Engineering confidence improved, while race operations felt its concerns were not fully heard.`;
    }else if(choice==='reliability'){
      if(this.careerBudget<750_000){this.toast='The reliability programme requires €750,000. Choose another direction.';return;}
      this.recordCarSpending('Management decision · reliability programme',750_000);this.developmentPriority='reliability';
      const project=this.developmentProjects.find(item=>item.category==='reliability');if(project)project.qualityEstimate=Math.min(1.1,(project.qualityEstimate||1)+0.035);
      if(engRel){engRel.confidence=Math.min(100,engRel.confidence+7);engRel.trust=Math.min(100,engRel.trust+5);}if(tdRel){tdRel.confidence=Math.max(0,tdRel.confidence-4);tdRel.friction=Math.min(100,tdRel.friction+5);}if(pair){pair.cooperation=Math.max(0,pair.cooperation-5);pair.friction=Math.min(100,pair.friction+5);}
      dispute.outcome=`You backed ${engineer?.name||'the Race Engineer'} and committed €750,000 to reliability. Race operations feel supported, but the technical department is frustrated by the shift in focus.`;
    }else{
      this.developmentPriority='balanced';
      if(tdRel){tdRel.trust=Math.min(100,tdRel.trust+2);tdRel.friction=Math.max(0,tdRel.friction-2);}if(engRel){engRel.trust=Math.min(100,engRel.trust+2);engRel.friction=Math.max(0,engRel.friction-2);}if(sportRel){sportRel.trust=Math.min(100,sportRel.trust+5);sportRel.confidence=Math.min(100,sportRel.confidence+4);}if(pair){pair.cooperation=Math.min(100,pair.cooperation+5);pair.friction=Math.max(0,pair.friction-5);}
      dispute.outcome=`You accepted ${sporting?.name||'the Sporting Director'}'s compromise. The programme remains balanced, spending is contained and senior staff cooperation improves.`;
    }
    dispute.resolved=true;dispute.choice=choice;this.staffNews.unshift(dispute.outcome);this.staffNews=this.staffNews.slice(0,10);
    this.careerCalendarNews.unshift({date:this.careerCalendarDateIso,title:'Department disagreement resolved',detail:dispute.outcome,kind:'event'});this.save();this.toast='Department decision recorded.';
  }
  processWeeklyPaddockNews(this: AppComponent, date:Date):void {
    const seed=this.hash(`${this.careerSaveId}|${this.careerCalendarDateIso}|weekly-paddock`);
    const rivals=this.constructors.filter(team=>team.name!==this.selectedCareerConstructorName);
    const rival=rivals.length?rivals[seed%rivals.length]:null;
    const market=this.careerDriverMarket.filter(driver=>driver.currentTeam!=='Free Agent');
    const driver=market.length?market[(seed>>>5)%market.length]:null;
    const stories:[string,string,'news'|'market'][]=[];
    if(rival&&driver&&(seed%3===0)) stories.push([`${rival.name} monitoring the driver market`, `Paddock sources suggest ${rival.name} are evaluating their options for the future. ${driver.name} has been mentioned by journalists, although no formal approach is confirmed.`, 'market']);
    else if(rival&&(seed%3===1)) stories.push([`${rival.name} accelerates its development programme`, `Journalists report that ${rival.name} has intensified work at its factory. The scale and performance impact of the programme remain unconfirmed.`, 'news']);
    else if(driver) stories.push([`Journalists discuss ${driver.name}'s future`, `Speculation is growing around ${driver.name}'s long-term plans. No contract change has been confirmed.`, 'market']);
    else stories.push(['A quiet week in the paddock','Teams continue factory work and preparation while the championship calendar moves forward.','news']);
    for(const [title,detail,kind] of stories)this.careerCalendarNews.unshift({date:this.careerCalendarDateIso,title,detail,kind});
    this.careerCalendarNews=this.careerCalendarNews.slice(0,30);
  }
  advanceToNextCalendarEvent(this: AppComponent): void { if(this.seasonComplete&&this.offseasonActive){this.advanceCareerDays(this.offseasonDaysRemaining);return;}const days=Math.max(1,this.calendarDaysUntilRaceWeekend);this.advanceCareerDays(days); }
  beginCareerOffseason(this: AppComponent): void { if(!this.seasonComplete||!this.careerStarted||this.careerDismissed)return;this.showSeasonSummary=false;this.offseasonActive=true;this.offseasonDaysRemaining=28;const lastRace=this.calendarDateIsoForRound(this.seasonRaceCount)||`${this.seasonYear}-12-06`;const date=new Date(`${lastRace}T12:00:00Z`);date.setUTCDate(date.getUTCDate()+1);this.careerCalendarDateIso=date.toISOString().slice(0,10);this.deliverDueMail();this.resolveRivalOffseasonTransferWindow();this.careerCalendarNews.unshift({date:this.careerCalendarDateIso,title:'The off-season begins',detail:'The championship is over, but the paddock keeps moving. Contracts, technical work, staff changes and next-season preparations continue.',kind:'event'});this.addCareerMail('management','Team operations','Off-season programme opened','The awards ceremony is complete. The team will now move through a 28-day off-season before the next championship begins. Advance time to follow developments and receive important decisions.');this.calendarAdvanceNotice='The off-season has begun. Advance through the days to prepare for next season.';this.save(); }
  calendarDecisionKey(this: AppComponent):string { return `${this.seasonYear}:${this.nextRound}`; }
  resolveCalendarDecision(this: AppComponent, choice:string):void {
    const event=this.activeCalendarDecisionEvent;
    if(!event||event.resolved)return;
    if(!this.canManageTeamOrders){this.agendaActionNotice='Career decisions can only be made between race weekends.';return;}
    let result='';
    if(event.type==='driver-conflict'){
      const drivers=this.fantasyDriverAssets.map(asset=>asset.displayName||asset.name).filter(Boolean);
      if(choice==='back-lead'){
        const first=drivers[0],second=drivers[1];
        const lead=first&&second?(this.fantasyDriverPoints(first)>=this.fantasyDriverPoints(second)?first:second):first;
        const support=drivers.find(name=>name!==lead);
        if(lead)this.driverMorale[lead]=Math.min(100,this.driverMoraleValue(lead)+2);
        if(support)this.driverMorale[support]=Math.max(0,this.driverMoraleValue(support)-4);
        this.driverRivalry=Math.min(100,this.driverRivalry+5);
        result=`You backed ${lead||'the lead seat'} based on the current points picture. The lead driver's morale improved, but the other seat may resent the decision; garage rivalry rose by 5.`;
      }else{
        this.driverRivalry=Math.max(0,this.driverRivalry-8);
        for(const name of drivers)this.driverMorale[name]=Math.min(100,this.driverMoraleValue(name)+1);
        this.teamReputation=Math.min(100,this.teamReputation+1);
        result='You reaffirmed equal status. Both drivers gained 1 morale, rivalry fell by 8 and team reputation improved slightly.';
      }
      this.driverMoraleNews=[result,...this.driverMoraleNews].slice(0,10);
    }else if(event.type==='sponsor-pressure'){
      if(choice==='invest-partner'){
        if(this.careerBudget<250_000){this.agendaActionNotice='The activation requires €250,000. Choose the budget-protecting option instead.';return;}
        this.recordFinance('Sponsor relationship activation',250_000,'expense');
        this.sponsorReputation = Math.min(100, this.sponsorReputation + 5);
        this.sponsorContracts=this.sponsorContracts.map(deal=>({...deal,satisfaction:Math.min(100,(deal.satisfaction??75)+8)}));
        this.teamReputation=Math.min(100,this.teamReputation+1);
        result='The partner activation cost €250,000. Sponsor reputation rose by 5 and active partner satisfaction improved by 8.';
      }else{
        this.sponsorReputation=Math.max(0,this.sponsorReputation-3);
        this.sponsorContracts=this.sponsorContracts.map(deal=>({...deal,satisfaction:Math.max(0,(deal.satisfaction??75)-6)}));
        result='You protected the budget, but sponsor reputation fell by 3 and active partner satisfaction dropped by 6.';
      }
      this.sponsorNews=[result,...this.sponsorNews].slice(0,10);
    }else{
      const project=this.developmentProjects.find(item=>!item.tested&&!item.onlyOne);
      if(!project){this.agendaActionNotice='There is no unvalidated development project to review.';return;}
      if(choice==='deep-review'){
        if(this.careerBudget<300_000){this.agendaActionNotice='The technical review requires €300,000. Choose defer instead.';return;}
        this.recordFinance('Technical correlation review',300_000,'expense');
        project.qualityEstimate=Math.min(1.1,project.qualityEstimate+0.025);
        this.teamReputation=Math.min(100,this.teamReputation+1);
        result=`A €300,000 correlation review improved ${this.projectPackage(project)?.name||project.category}'s quality estimate by 2.5 percentage points.`;
      }else{
        project.qualityEstimate=Math.max(0.5,project.qualityEstimate-0.02);
        this.teamReputation=Math.max(0,this.teamReputation-1);
        result=`The review was deferred. ${this.projectPackage(project)?.name||project.category} keeps its schedule, but the quality estimate fell by 2 percentage points and team confidence slipped.`;
      }
      this.driverDevelopmentNews=[result,...this.driverDevelopmentNews].slice(0,12);
    }
    this.calendarEventDecisions[this.calendarDecisionKey()]={type:event.type,choice,result};
    this.agendaActionNotice=result;
    this.save();
  }
  selectAgendaEvent(this: AppComponent, day:FiveDayAgendaItem):void { this.selectedAgendaAction=day; this.agendaActionNotice=''; }
  agendaActionKey(this: AppComponent, action:string):string { return `${this.seasonYear}:${this.nextRound}:${action}`; }
  agendaActionUsed(this: AppComponent, action:string):boolean { return !!this.calendarAgendaActions[this.agendaActionKey(action)]; }
  agendaActionResult(this: AppComponent, action:string):string { return this.calendarAgendaActions[this.agendaActionKey(action)] || ''; }
  runAgendaAction(this: AppComponent, action:'driver-meeting'|'resolve-dispute'|'sponsor-event'|'engineering-briefing'):void {
    if(!this.selectedAgendaAction){this.agendaActionNotice='Select a calendar event first.';return;}
    const requiredKind:Record<string,FiveDayAgendaItem['kind']>={'driver-meeting':'paddock','resolve-dispute':'paddock','sponsor-event':'sponsor','engineering-briefing':'engineering'};
    if(this.selectedAgendaAction.kind!==requiredKind[action]){this.agendaActionNotice=action==='sponsor-event'?'Select the scheduled sponsor media event first.':action==='engineering-briefing'?'Select the engineering day first.':'Select the paddock relations event first.';return;}
    if(this.agendaActionUsed(action)){this.agendaActionNotice='You have already completed this action during the current race window.';return;}
    if(!this.canManageTeamOrders){this.agendaActionNotice='Team-principal actions are only available between race weekends.';return;}
    let result='';
    const drivers=this.fantasyDriverAssets.map(asset=>asset.displayName||asset.name).filter(Boolean);
    if(action==='driver-meeting'){
      const name=this.selectedDriverRelationName&&drivers.includes(this.selectedDriverRelationName)?this.selectedDriverRelationName:drivers[0];
      if(!name){this.agendaActionNotice='No managed driver is available for a meeting.';return;}
      const relation=this.driverRelation(name);relation.loyalty=Math.min(100,relation.loyalty+5);relation.motivation=Math.min(100,relation.motivation+4);relation.lastTalkYear=this.seasonYear;relation.talksThisSeason=Math.min(2,relation.talksThisSeason+1);this.driverMorale[name]=Math.min(100,this.driverMoraleValue(name)+3);result=`Meeting held with ${name}: trust +5, motivation +4.`;this.driverRelationsNews=[`${this.selectedAgendaAction.title}: ${result}`,...this.driverRelationsNews].slice(0,12);
    } else if(action==='resolve-dispute'){
      this.driverRivalry=Math.max(0,this.driverRivalry-15);for(const name of drivers)this.driverMorale[name]=Math.min(100,this.driverMoraleValue(name)+2);result=`Mediation completed: garage rivalry −15 and both drivers' morale improved.`;this.driverMoraleNews=[result,...this.driverMoraleNews].slice(0,10);
    } else if(action==='sponsor-event'){
      if(this.careerBudget<100_000){this.agendaActionNotice='The sponsor event requires €100,000.';return;}this.recordFinance('Paddock sponsor hospitality event',100_000,'expense');this.sponsorReputation=Math.min(100,this.sponsorReputation+6);this.teamReputation=Math.min(100,this.teamReputation+2);result='Sponsor event attended: sponsor reputation +6 and team reputation +2.';this.sponsorNews=[result,...this.sponsorNews].slice(0,10);
    } else {
      if(this.careerBudget<150_000){this.agendaActionNotice='The engineering briefing requires €150,000.';return;}this.recordFinance('Race-week engineering briefing',150_000,'expense');this.teamReputation=Math.min(100,this.teamReputation+2);for(const name of drivers)this.driverMorale[name]=Math.min(100,this.driverMoraleValue(name)+1);const project=this.developmentProjects.slice().sort((a,b)=>a.progress/a.duration-b.progress/b.duration)[0];if(project){const before=project.qualityEstimate;project.qualityEstimate=Math.min(1.1,project.qualityEstimate+0.015);result=`Engineering briefing completed: ${this.projectPackage(project)?.name||project.category} project quality estimate improved by ${((project.qualityEstimate-before)*100).toFixed(1)} percentage points; team confidence and driver morale also improved.`;}else{result='Engineering briefing completed: team confidence improved and driver morale +1. Start an R&D project to benefit from a future technical review.';}this.driverMoraleNews=[result,...this.driverMoraleNews].slice(0,10);
    }
    this.calendarAgendaActions[this.agendaActionKey(action)]=result;this.agendaActionNotice=result;this.save();
  }
  respondToRivalOfferFromAgenda(this: AppComponent):void { const offer=this.inboxMail.find(mail=>mail.action&&!mail.action.resolved&&['rival-driver-offer','rival-driver-approach','driver-demand','star-retention-choice'].includes(mail.action.kind));if(!offer){this.agendaActionNotice='There is no open rival offer or driver approach. Check the Inbox for other team decisions.';this.activeTab='inbox';return;}this.expandedCareerMailId=offer.id;offer.read=true;this.activeTab='inbox';this.save(); }
  marketNegotiationExclusiveActive(this: AppComponent, driver:CareerMarketDriver):boolean {return this.marketNegotiationDriverId===driver.id&&this.marketNegotiationExclusiveUntilRound>=this.nextRound&&this.marketNegotiationExclusiveUntilRound>0;}
  isPreContractTarget(this: AppComponent, driver:CareerMarketDriver):boolean {const pending=this.preContractAgreements.some(a=>a.driverId===driver.id&&a.status==='pending');/* During the season a driver under contract elsewhere can only join next season. */const midSeason=!this.offseasonActive&&!this.seasonComplete&&driver.currentTeam!=='Free Agent'&&driver.currentTeam!==this.selectedCareerConstructorName&&driver.racesRemaining>0&&!pending;return (this.offseasonActive&&driver.currentTeam==='Free Agent'&&!pending)||midSeason||driverMarket.isPreContractTarget(driver,this.seasonRaceCount,pending);}
  reviewDriverSpecificContractClauses(this: AppComponent):void {
    const standings=this.driverStandings;
    for(const asset of this.fantasyDriverAssets){
      const name=asset.displayName||asset.name;const contract=this.driverContracts[name];if(!contract)continue;
      const starts=this.completedRaces.filter(race=>[...(race.results||[]),...(race.fantasyResults||[])].some(result=>result.name===name)).length;
      const guarantee=contract.raceStartGuarantee||'none';
      if(guarantee!=='none'){const minimum=guarantee==='full-season'?this.seasonRaceCount:Math.ceil(this.seasonRaceCount*0.75);if(starts>=minimum){this.driverMorale[name]=Math.min(100,this.driverMoraleValue(name)+3);this.driverRelationsNews=[`${name} received the promised race opportunities (${starts}/${this.seasonRaceCount} starts). Contract commitment honoured.`,...this.driverRelationsNews].slice(0,12);}else{const relation=this.driverRelation(name);relation.loyalty=Math.max(0,relation.loyalty-8);relation.motivation=Math.max(0,relation.motivation-6);this.driverAgentProfile(name).brokenPromises++;this.driverRelationsNews=[`${name}'s race-start guarantee was broken (${starts}/${minimum} promised starts). Loyalty and motivation have fallen.`,...this.driverRelationsNews].slice(0,12);this.addCareerMail('management','Driver management',`${name}: race-start guarantee missed`,`The contract guaranteed ${guarantee==='full-season'?'a full season of starts':'at least 75% of race starts'}, but ${name} started ${starts} of ${this.seasonRaceCount} Grands Prix. The agent has recorded a broken commitment.`);}}
      if(contract.numberOnePath==='performance-review'&&contract.numberOnePathDueYear!==undefined&&contract.numberOnePathDueYear<=this.seasonYear){const own=standings.find(row=>row.name===name);const teammate=this.fantasyDriverAssets.find(other=>(other.displayName||other.name)!==name);const rival=teammate?standings.find(row=>row.name===(teammate.displayName||teammate.name)):undefined;if(own&&(!rival||own.points>=rival.points)){contract.role='number-one';this.driverMorale[name]=Math.min(100,this.driverMoraleValue(name)+7);this.driverRelation(name).loyalty=Math.min(100,this.driverRelation(name).loyalty+5);const note=`${name} won the performance review and has been promoted to number-one driver under the contract clause.`;this.driverRelationsNews=[note,...this.driverRelationsNews].slice(0,12);this.addCareerMail('management','Sporting director','Driver leadership clause activated',note);}else{this.driverMorale[name]=Math.max(0,this.driverMoraleValue(name)-4);this.driverRelationsNews=[`${name}'s number-one pathway review did not result in promotion; the teammate finished ahead in the championship.`,...this.driverRelationsNews].slice(0,12);}contract.numberOnePath='none';contract.numberOnePathDueYear=undefined;}
      if(contract.upgradePriority==='first-call'){const relation=this.driverRelation(name);relation.motivation=Math.min(100,relation.motivation+3);this.driverRelationsNews=[`${name}'s first-call upgrade access was reviewed at season end; technical development remains a team-wide asset, with the driver receiving priority evaluation and feedback sessions.`,...this.driverRelationsNews].slice(0,12);contract.upgradePriority='shared';}
    }
  }
  applyPreContractAgreements(this: AppComponent):void {
    for(const agreement of this.preContractAgreements.filter(item=>item.status==='pending'&&item.effectiveYear<=this.seasonYear)){
      const target=this.careerDriverMarket.find(item=>item.id===agreement.driverId||item.name===agreement.driverName);
      const selectedTeam=this.constructors.find(team=>team.name===this.selectedCareerConstructorName);
      const sourceTeam=this.constructors.find(team=>team.name===agreement.sourceTeam);
      const currentAsset=this.fantasyDriverAssets[agreement.seat];
      const oldName=currentAsset?(currentAsset.displayName||currentAsset.name):'';
      // A free agent signed in the winter leaves no seat behind at another team.
      // So does a driver his old team let go in the meantime.
      const freeAgent=target?.currentTeam==='Free Agent';
      const sourceSlot=sourceTeam?.drivers.findIndex(driver=>driver.name===agreement.driverName)??-1;
      const rosterIndex=this.fantasyRoster.findIndex(asset=>asset.type.startsWith('DRIVER')&&(asset.displayName||asset.name)===oldName);
      if(!target||!selectedTeam||(!freeAgent&&(!sourceTeam||sourceSlot<0))||!currentAsset||rosterIndex<0||this.fantasyDriverAssets.some(asset=>(asset.displayName||asset.name)===agreement.driverName)||(!agreement.bonusPaid&&this.careerBudget<agreement.signingBonus)){
        agreement.status='cancelled';agreement.result=`Pre-contract cancelled for ${agreement.driverName}: the driver, seat or signing budget was no longer available.`;if(agreement.bonusPaid)this.recordFinance(`Signing bonus returned · ${agreement.driverName}`,agreement.signingBonus,'income');this.driverMarketNews=[agreement.result,...this.driverMarketNews].slice(0,12);this.addCareerMail('management','Sporting director','Pre-contract cancelled',agreement.result,1);continue;
      }
      const newHome=freeAgent?'':sourceTeam?.name||'';
      if(sourceTeam&&!freeAgent){const sourceDrivers=[...sourceTeam.drivers] as [Driver,Driver];sourceDrivers[sourceSlot]={name:oldName,rating:currentAsset.rating,team:sourceTeam.name};sourceTeam.drivers=sourceDrivers;}
      const selectedDrivers=[...selectedTeam.drivers] as [Driver,Driver];selectedDrivers[agreement.seat]={name:target.name,rating:target.rating,team:selectedTeam.name};selectedTeam.drivers=selectedDrivers;
      const roster=[...this.fantasyRoster];roster[rosterIndex]={...roster[rosterIndex],name:target.name,displayName:target.name,rating:target.rating,season:this.seasonYear,constructorName:selectedTeam.name,detail:`${selectedTeam.name} · ${this.seasonYear} race driver`};this.fantasyRoster=roster;
      delete this.driverContracts[oldName];/* Whole seasons: the races of the old season are still on the books at this moment. */const termRaces=agreement.years*this.seasonRaceCount;this.driverContracts[target.name]={driverName:target.name,annualSalary:agreement.annualSalary,racesRemaining:termRaces,originalTermRaces:termRaces,renewals:0,termYears:agreement.years,contractEndYear:this.seasonYear+agreement.years-1,role:agreement.role,annualPerformanceBonus:Math.round(agreement.annualSalary*agreement.bonusPct/100),performanceTarget:agreement.target,exitClause:agreement.exitClause,developmentPromise:agreement.developmentPromise||'none',developmentPromiseBaseline:agreement.developmentPromiseBaseline,developmentPromiseDueYear:agreement.developmentPromiseDueYear,developmentPromiseResolved:false,raceStartGuarantee:agreement.raceStartGuarantee||'none',upgradePriority:agreement.upgradePriority||'shared',numberOnePath:agreement.numberOnePath||'none',numberOnePathDueYear:agreement.numberOnePathDueYear};
      if(!agreement.bonusPaid)this.recordFinance(`Pre-contract signing bonus · ${target.name}`,agreement.signingBonus,'expense');if(agreement.role==='number-one'||agreement.upgradePriority==='first-call')this.triggerDriverContractPolitics(target.name,agreement.role==='number-one'?'number-one':'upgrade-priority');this.careerDriverMarket=this.careerDriverMarket.filter(item=>item.id!==target.id&&item.name!==target.name);this.careerDriverMarket.push({id:`market-${oldName.toLowerCase().replace(/[^a-z0-9]+/g,'-')}-${this.seasonYear}-precontract`,name:oldName,rating:currentAsset.rating,potential:Math.min(99,currentAsset.rating+4),currentTeam:newHome||'Free Agent',annualSalary:this.marketSalary(currentAsset.rating),signingBonus:Math.round(this.marketSalary(currentAsset.rating)*0.12),racesRemaining:newHome?this.seasonRaceCount:0});agreement.status='completed';agreement.result=`${target.name} joined ${selectedTeam.name} under the pre-contract agreement. ${newHome?`${oldName} moved to ${newHome} as part of the seat exchange.`:`${oldName} is now a free agent.`}`;this.driverMarketNews=[agreement.result,...this.driverMarketNews].slice(0,12);this.addCareerChronicle(this.seasonYear,'market','Pre-contract completed',agreement.result);this.addCareerMail('management','Sporting director','Pre-contract signing announced',agreement.result,1);
    }
  }
  calendarWindowKey(this: AppComponent): string { return `${this.seasonYear}:${this.nextRound}`; }
  calendarWindowActivity(this: AppComponent): CalendarWindowActivity | null { return this.calendarWindowActivities[this.calendarWindowKey()] || null; }
  firstUnvalidatedProject(this: AppComponent): DevelopmentProject | null { return this.developmentProjects.find(project=>!project.tested&&!project.onlyOne) || null; }
  firstUnscoutedCalendarCandidate(this: AppComponent): CareerMarketDriver | null { return this.driverMarketCandidates.find(driver=>!this.driverScoutReports[driver.id]) || null; }
  canRunCalendarWindowActivity(this: AppComponent, kind:CalendarWindowActivity['kind']): boolean {
    if(!this.canManageTeamOrders || !!this.calendarWindowActivity())return false;
    if(kind==='rd-validation')return !!this.firstUnvalidatedProject()&&this.careerBudget>=350_000;
    if(kind==='scouting'){const candidate=this.firstUnscoutedCalendarCandidate();return !!candidate&&this.canScoutDriver(candidate,'quick');}
    return this.sponsorContracts.length>0;
  }
  runCalendarWindowActivity(this: AppComponent, kind:CalendarWindowActivity['kind']): void {
    if(!this.canRunCalendarWindowActivity(kind)){this.toast='This operation is unavailable in the current window or the budget is insufficient.';setTimeout(()=>this.toast='',3200);return;}
    let label='';let cost=0;let result='';
    if(kind==='rd-validation'){
      const project=this.firstUnvalidatedProject();if(!project)return;
      label='R&D validation';cost=350_000;this.validateDevelopmentProject(project);result=`Validated ${this.projectPackage(project)?.name||'the active development project'}; expected performance uncertainty is reduced.`;
    } else if(kind==='scouting'){
      const candidate=this.firstUnscoutedCalendarCandidate();if(!candidate)return;
      label=`Driver scouting · ${candidate.name}`;cost=100_000;this.scoutDriver(candidate,'quick');result=`Scouting report delivered for ${candidate.name}; potential estimate and team-fit information are now available.`;
    } else {
      label='Sponsor target briefing';cost=0;result=this.sponsorContracts.map(deal=>`${deal.name}: target — ${this.sponsorTargetLabel(deal.target)}; satisfaction ${this.sponsorSatisfaction(deal)}/100 (${this.sponsorSatisfactionLabel(deal)}).`).join(' ');
      this.sponsorNews=[`Target briefing completed before Round ${this.nextRound}; sponsor satisfaction depends on race results, not paid reputation boosts.`,...this.sponsorNews].slice(0,10);
    }
    this.calendarWindowActivities[this.calendarWindowKey()]={kind,label,cost,result,year:this.seasonYear,round:this.nextRound};
    this.addCareerMail('management','Operations director',`${label} completed`,result);
    this.save();this.toast=`${label} completed.`;setTimeout(()=>this.toast='',3200);
  }
  calendarDateForRound(this: AppComponent, round:number,year=this.seasonYear): string { const iso=this.calendarDateIsoForRound(round,year); if(!iso)return 'Date not set'; return new Date(iso+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}); }
  developmentDueDate(this: AppComponent, project:DevelopmentProject): string { const due=new Date(`${this.careerCalendarDateIso}T12:00:00Z`);due.setUTCDate(due.getUTCDate()+this.developmentDaysRemaining(project));return due.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}); }
  /** Days until a part is on the car if every test is passed, including the time it waits for the factory. */
  developmentDaysRemaining(this: AppComponent, project:DevelopmentProject): number { if(project.onlyOne)return this.calendarDaysUntilRaceWeekend+3; const weeks=weeksUntilFitted(this.developmentProjects.filter(item=>!item.onlyOne))[project.id]??0;return Math.max(1,weeks*7-Math.max(0,project.workdays||0)%7); }
  driverConditioningValue(this: AppComponent, name:string): number { return Math.max(0,Math.min(3,Math.floor(this.driverConditioning[name]||0))); }
  driverTrainingKey(this: AppComponent, name:string): string { return `${this.seasonYear}:${this.nextRound}:${name}`; }
  canTrainDriver(this: AppComponent, name:string): boolean { return this.careerStarted&&!this.seasonComplete&&!this.liveRaceActive&&!this.pendingRace&&this.qualifyingRound!==this.nextRound&&!this.qualifyingStage&&this.driverTrainingUsed[this.driverTrainingKey(name)]===undefined; }
  driverTrainingStatus(this: AppComponent, name:string): string { return this.driverTrainingUsed[this.driverTrainingKey(name)] ? `Completed this window · ${this.driverTrainingUsed[this.driverTrainingKey(name)]}` : 'One training decision per driver in each window'; }
  driverTrainingDescription(this: AppComponent, name:string): string { const status=this.driverHealthStatus(name); return status ? `${status.condition==='injury'?'Injury':'Illness'} recovery: ${status.roundsRemaining} race weekend(s) remaining. A recovery week helps clear the medical issue.` : this.driverConditioningValue(name)>=3?'Conditioning is at maximum. Use a recovery week if fatigue or injury becomes an issue.':'Fit for duty. Conditioning improves resilience but costs budget and requires at least 10 days.'; }
  trainDriver(this: AppComponent, name:string, programme:'recovery'|'conditioning'): void { if(!this.canTrainDriver(name)){this.toast='Training decisions are only available once between race weekends.';setTimeout(()=>this.toast='',3000);return;} if(programme==='conditioning'&&(this.calendarTrainingDays<10||this.careerBudget<150_000||this.driverConditioningValue(name)>=3)){this.toast='Intensive conditioning needs at least 10 available days, €150,000 and room to improve.';setTimeout(()=>this.toast='',3200);return;} const key=this.driverTrainingKey(name); if(programme==='recovery'){const status=this.driverHealthStatuses[name];if(status){status.roundsRemaining=Math.max(0,status.roundsRemaining-1);status.lapPenalty=Math.max(0,status.lapPenalty-0.08);if(status.roundsRemaining===0||status.lapPenalty===0){delete this.driverHealthStatuses[name];this.driverHealthNews=[`${name} completed a recovery block and is cleared for full race duties.`,...this.driverHealthNews].slice(0,10);}else this.driverHealthNews=[`${name} completed a recovery block; remaining recovery estimate reduced to ${status.roundsRemaining} weekend(s).`,...this.driverHealthNews].slice(0,10);}else this.driverMorale[name]=Math.min(100,this.driverMoraleValue(name)+2);this.driverTrainingUsed[key]='Recovery week';}else{this.recordFinance(`Driver conditioning programme · ${name}`,150_000,'expense');this.driverConditioning[name]=Math.min(3,this.driverConditioningValue(name)+1);this.driverTrainingUsed[key]='Intensive conditioning';}this.save();this.toast=`${name}: ${programme==='recovery'?'recovery week completed':'conditioning improved'}.`;setTimeout(()=>this.toast='',3200);}

  get calendarPlanGapsValid(): boolean { const self = this as unknown as AppComponent; const dates=self.calendar.map((_,index)=>self.calendarDateIsoForRound(index+1,self.seasonYear+1)).filter((value):value is string=>!!value); return dates.length===self.calendar.length&&dates.every((date,index)=>index===0||new Date(date+'T12:00:00Z').getTime()-new Date(dates[index-1]+'T12:00:00Z').getTime()>=7*86400000); }
  get contractCalendarEntries(): ContractCalendarEntry[] {
    const self = this as unknown as AppComponent;
    const entries: ContractCalendarEntry[]=[];
    for(const asset of self.fantasyDriverAssets){
      const name=asset.displayName||asset.name;const contract=self.contractState(asset);const endYear=contract.contractEndYear||self.seasonYear;
      const dateIso=self.calendarDateIsoForRound(self.seasonRaceCount,endYear)||`${endYear}-12-31`;
      entries.push({dateIso,dateLabel:self.calendarDateForRound(self.seasonRaceCount,endYear),driverName:name,title:`${name} · contract expiry`,detail:endYear<self.seasonYear?'Contract year has passed':endYear===self.seasonYear?'Renewal or departure decision due this season':`${Math.max(0,endYear-self.seasonYear)} season(s) secured`,status:endYear<=self.seasonYear?'deadline':'secured'});
    }
    for(const driver of self.careerDriverMarket.filter(item=>item.currentTeam!=='Free Agent'&&item.racesRemaining>0&&!self.fantasyDriverAssets.some(asset=>(asset.displayName||asset.name)===item.name)).slice(0,30)){
      const seasonsLeft=Math.max(1,Math.ceil(driver.racesRemaining/Math.max(1,self.seasonRaceCount)));const deadlineYear=self.seasonYear+seasonsLeft-1;const dateIso=self.calendarDateIsoForRound(self.seasonRaceCount,deadlineYear)||`${deadlineYear}-12-31`;const isWindow=driver.racesRemaining<=self.seasonRaceCount;
      entries.push({dateIso,dateLabel:self.calendarDateForRound(self.seasonRaceCount,deadlineYear),driverName:driver.name,title:`${driver.name} · ${isWindow?'pre-contract window':'transfer deadline'}`,detail:isWindow?`Final contracted season at ${driver.currentTeam}. Agree a pre-contract now for arrival next season; window closes at season rollover.`:`${driver.currentTeam} contract has approximately ${seasonsLeft} season(s) remaining. Monitor renewal timing and rival interest.`,status:isWindow?'deadline':'secured'});
    }
    for(const agreement of self.preContractAgreements){
      const dateIso=self.calendarDateIsoForRound(1,agreement.effectiveYear)||`${agreement.effectiveYear}-03-01`;
      entries.push({dateIso,dateLabel:self.calendarDateForRound(1,agreement.effectiveYear),driverName:agreement.driverName,title:`${agreement.driverName} · pre-contract`,detail:agreement.result||`Agreed to join in ${agreement.effectiveYear}; salary €${agreement.annualSalary.toLocaleString('en-GB')}/year`,status:agreement.status==='pending'?'pre-contract':agreement.status});
    }
    return entries.sort((a,b)=>a.dateIso.localeCompare(b.dateIso)).slice(0,32);
  }
  get fiveDayAgenda(): FiveDayAgendaItem[] {
    const self = this as unknown as AppComponent;
    const raceIso=self.calendarDateIsoForRound(self.nextRound)||`${self.seasonYear}-12-06`;
    const sponsorEventDue=self.sponsorContracts.length>0 && self.nextRound%3===0;
    const engineeringDay: [FiveDayAgendaItem['kind'],string,string]=sponsorEventDue
      ? ['sponsor','Sponsor media & hospitality','A contracted partner expects a team appearance this weekend. Attend the event to protect partner confidence and avoid a satisfaction penalty.']
      : ['engineering','Engineering day & driver debriefs','Review setup feedback, simulator work, fitness and any open technical concerns.'];
    const templates:[FiveDayAgendaItem['kind'],string,string][]=[
      ['travel','Freight arrival & travel checks','Confirm garage access, parts delivery and driver travel before the next Grand Prix.'],
      engineeringDay,
      ['paddock',self.driverRivalry>=60?'Garage tension & teammate conflict watch':'Paddock meetings & driver relations',self.driverRivalry>=60?'The rivalry is elevated. Review team orders and speak to both drivers before it spills into public criticism.':'Review agent messages, driver morale, sponsor commitments and any unresolved paddock decisions.'],
      ['qualifying','Setup lock & qualifying preparation','Finalise the weekend setup, tyre plan and qualifying priorities before the competitive sessions.'],
      ['race',`${self.nextRace.name} Grand Prix · race day`,'Race-day operations, strategy calls, team orders, incidents and post-race debrief.']
    ];
    return templates.map((item,index)=>{const date=new Date(`${raceIso}T12:00:00Z`);date.setUTCDate(date.getUTCDate()-(4-index));const iso=`${date.getUTCFullYear()}-${String(date.getUTCMonth()+1).padStart(2,'0')}-${String(date.getUTCDate()).padStart(2,'0')}`;return {dateIso:iso,dayLabel:date.toLocaleDateString('en-GB',{weekday:'long',timeZone:'UTC'}),dateLabel:date.toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'}),kind:item[0],title:item[1],detail:item[2]};});
  }
  get careerCalendarDateLabel(): string { const self = this as unknown as AppComponent; const date=new Date(`${self.careerCalendarDateIso}T12:00:00Z`); return date.toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}); }
  get nextCalendarRaceStartIso(): string { const self = this as unknown as AppComponent; const race=self.calendarDateIsoForRound(self.nextRound); if(!race)return self.careerCalendarDateIso; const date=new Date(`${race}T12:00:00Z`);date.setUTCDate(date.getUTCDate()-2);return date.toISOString().slice(0,10); }
  get calendarDaysUntilRaceWeekend(): number { const self = this as unknown as AppComponent; return Math.max(0,Math.round((new Date(`${self.nextCalendarRaceStartIso}T12:00:00Z`).getTime()-new Date(`${self.careerCalendarDateIso}T12:00:00Z`).getTime())/86400000)); }
  /** The calendar has reached the next Grand Prix's race day: time waits until that race has been run. */
  get calendarRaceDayReached(): boolean { const self = this as unknown as AppComponent; if(self.seasonComplete)return false; const raceDay=self.calendarDateIsoForRound(self.nextRound); return !!raceDay && self.careerCalendarDateIso>=raceDay; }
  get calendarCanAdvance(): boolean { const self = this as unknown as AppComponent; const decision=self.activeCalendarDecisionEvent; return !self.calendarRaceDayReached && !self.pendingDepartmentDispute && self.careerStarted && !self.liveRaceActive && !self.pendingRace && !self.qualifyingStage && self.qualifyingRound!==self.nextRound && (!decision || decision.resolved) && (self.seasonComplete ? self.offseasonActive : true); }
  get importantCalendarEvents(): {dateIso:string;dateLabel:string;title:string;detail:string;kind:'development'|'contract'|'facility'|'milestone';daysAway:number}[] {
    const self = this as unknown as AppComponent;
    const today=new Date(`${self.careerCalendarDateIso}T12:00:00Z`);const events:{dateIso:string;dateLabel:string;title:string;detail:string;kind:'development'|'contract'|'facility'|'milestone';daysAway:number}[]=[];
    const add=(dateIso:string,title:string,detail:string,kind:'development'|'contract'|'facility'|'milestone')=>{const date=new Date(`${dateIso}T12:00:00Z`);if(Number.isNaN(date.getTime()))return;const daysAway=Math.round((date.getTime()-today.getTime())/86400000);if(daysAway < -1 || daysAway > 730)return;events.push({dateIso,dateLabel:date.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}),title,detail,kind,daysAway});};
    for(const project of self.developmentProjects){const packageName=self.projectPackage(project)?.name||'Car upgrade';const daysUntilDelivery=self.developmentDaysRemaining(project);const due=new Date(today);due.setUTCDate(due.getUTCDate()+daysUntilDelivery);add(due.toISOString().slice(0,10),`${packageName} · R&D delivery`,`Estimated completion in ${daysUntilDelivery} days. The part goes on the car when it passes its test.`,'development');}
    for(const asset of self.fantasyDriverAssets){const name=asset.displayName||asset.name;const contract=self.contractState(asset);const endYear=contract.contractEndYear||self.seasonYear;const dateIso=self.calendarDateIsoForRound(self.seasonRaceCount,endYear)||`${endYear}-12-31`;add(dateIso,`${name} · contract expires`,endYear<=self.seasonYear?'Contract renewal or departure decision is due by the end of this season.':`Contract currently runs through the ${endYear} season.`,'contract');}
    if(self.managerContractEndYear>=self.seasonYear){add(`${self.managerContractEndYear}-12-31`,'Your management contract ends',`Your current team principal agreement runs through ${self.managerContractEndYear}. Review your objectives and future terms before expiry.`,'contract');}
    for(const key of ['simulator','windTunnel','pitCrew'] as const){const project=self.facilityConstruction[key];if(project){const due=new Date(today);due.setUTCDate(due.getUTCDate()+project.daysRemaining);const facility=self.facilityCards.find(item=>item.key===key)!;add(due.toISOString().slice(0,10),`${facility.name} · construction complete`,`Level ${project.targetLevel} facility is expected to be ready in ${project.daysRemaining} days.`,'facility');}}for(const key of ['simulator','windTunnel','pitCrew'] as const){const proposal=self.facilityProposals[key];if(proposal?.status==='pending'){const due=new Date(today);due.setUTCDate(due.getUTCDate()+(proposal.decisionDaysRemaining??3));const facility=self.facilityCards.find(item=>item.key===key)!;add(due.toISOString().slice(0,10),`Owner decision · ${facility.name}`,`The owner is expected to decide on the level ${proposal.targetLevel} investment proposal.`,'facility');}}
    for(const report of self.developmentReports.slice(0,3)){const dateIso=self.calendarDateIsoForRound(report.round,report.year);if(dateIso&&dateIso<=self.careerCalendarDateIso)add(dateIso,`${report.packageName} · upgrade installed`,`Completed technical upgrade. ${report.statLabel} changed from ${(report.beforeStat??0).toFixed(1)} to ${(report.afterStat??0).toFixed(1)}.`,'development');}
    for(const item of self.agentTalkCalendarEvents())add(item.date,item.title,item.detail,'contract');
    return events.sort((a,b)=>a.dateIso.localeCompare(b.dateIso)||a.title.localeCompare(b.title)).slice(0,10);
  }
  get settledDepartmentDisputes(): DepartmentDispute[] { const self = this as unknown as AppComponent; return self.departmentDisputes.filter(item=>item.resolved).slice(0,3); }
  get pendingDepartmentDispute(): DepartmentDispute | null { const self = this as unknown as AppComponent; return self.departmentDisputes.find(item=>!item.resolved) || null; }
  get activeCalendarDecisionEvent():CalendarDecisionEvent|null {
    const self = this as unknown as AppComponent;
    // These decisions belong to a race weekend. After the last race nobody can answer them, and an open one would stop the winter.
    if(self.seasonComplete)return null;
    const key=self.calendarDecisionKey();
    const saved=self.calendarEventDecisions[key];
    let type:CalendarDecisionType|null=saved?.type??null;
    if(!type){
      // Each dilemma comes up at most once a season: once decided, it stays decided until next year.
      const decidedRecently=(candidate:CalendarDecisionType)=>Object.entries(self.calendarEventDecisions).some(([decisionKey,record])=>{const [year,round]=decisionKey.split(':').map(Number);return record.type===candidate&&year===self.seasonYear&&round<self.nextRound;});
      if(self.nextRound%3===1&&self.driverRivalry>=45&&!decidedRecently('driver-conflict'))type='driver-conflict';
      else if(self.nextRound%3===2&&self.sponsorContracts.length>0&&Math.min(...self.sponsorContracts.map(deal=>deal.satisfaction??75))<70&&!decidedRecently('sponsor-pressure'))type='sponsor-pressure';
      else if(self.nextRound%3===0&&self.developmentProjects.some(project=>!project.tested)&&!decidedRecently('technical-correlation'))type='technical-correlation';
    }
    if(!type)return null;
    if(type==='driver-conflict')return {type,title:'Team orders divide the garage',detail:'Both drivers want clarity on status. Your response will shape morale, rivalry and how the team is perceived.',choiceA:'back-lead',labelA:'Back the points leader',choiceB:'equal-status',labelB:'Reaffirm equal status',resolved:!!saved,result:saved?.result||''};
    if(type==='sponsor-pressure')return {type,title:'Sponsor questions its visibility',detail:'A partner is concerned that recent results and appearances have not delivered enough visibility. You can invest in the relationship or protect the budget.',choiceA:'invest-partner',labelA:'Fund a partner activation · €250k',choiceB:'defer-partner',labelB:'Defer and protect the budget',resolved:!!saved,result:saved?.result||''};
    return {type,title:'Engineering correlation concern',detail:'The design office is uncertain whether the latest development estimate matches track behaviour. A deeper review costs money; deferring risks a weaker upgrade estimate.',choiceA:'deep-review',labelA:'Commission a technical review · €300k',choiceB:'defer-review',labelB:'Defer review and accept uncertainty',resolved:!!saved,result:saved?.result||''};
  }
  get paddockWatchItems(): {title:string;detail:string;kind:string}[] {
    const self = this as unknown as AppComponent;
    const items:{title:string;detail:string;kind:string}[]=[];
    for(const mail of self.inboxMail.filter(m=>m.action&&!m.action.resolved).slice(0,4))items.push({title:mail.subject,detail:mail.body,kind:mail.action?.kind==='rival-driver-approach'||mail.action?.kind==='rival-driver-offer'?'TRANSFER BATTLE':'DECISION'});
    if(self.driverRivalry>=45)items.push({title:'Teammate rivalry',detail:`Garage rivalry is ${self.driverRivalry}/100. ${self.driverRivalry>=70?'High tension: consider a team-order policy or a driver conversation.':'Keep an eye on qualifying gaps and team-order expectations.'}`,kind:'GARAGE TENSION'});
    for(const entry of self.contractCalendarEntries.filter(e=>e.status==='deadline').slice(0,2))items.push({title:entry.title,detail:entry.detail,kind:'CONTRACT DEADLINE'});
    for(const agreement of self.preContractAgreements.filter(a=>a.status==='pending').slice(0,2))items.push({title:`Pre-contract: ${agreement.driverName}`,detail:`Joining in ${agreement.effectiveYear} · ${agreement.years}-year term · ${agreement.annualSalary.toLocaleString('en-GB')} EUR/year`,kind:'SIGNED FOR NEXT SEASON'});
    return items.slice(0,8);
  }
  get travelDaysRequired(): number { const self = this as unknown as AppComponent; if(self.nextRound<=1)return 4; const previous=self.calendar[self.nextRound-2]; const next=self.calendar[self.nextRound-1]; if(!previous||!next)return 4; return self.raceRegion(previous.country)===self.raceRegion(next.country)?1:4; }
  get calendarTrainingDays(): number { const self = this as unknown as AppComponent; const next=self.calendarDateIsoForRound(self.nextRound); const previous=self.calendarDateIsoForRound(self.nextRound-1); if(!next)return self.nextRound===1?24:0; if(!previous)return Math.max(0,28-self.travelDaysRequired); const days=Math.round((new Date(next+'T12:00:00Z').getTime()-new Date(previous+'T12:00:00Z').getTime())/86400000); return Math.max(0,days-3-self.travelDaysRequired); }
  get calendarTrainingWindowLabel(): string { const self = this as unknown as AppComponent; return self.calendarTrainingDays<7?'Travel and recovery take priority':self.calendarTrainingDays>=21?'Extended break · ideal for conditioning':'Standard between-race window'; }
  get travelRestrictionLabel(): string { const self = this as unknown as AppComponent; return self.nextRound<=1?'Pre-season travel and car preparation':self.travelDaysRequired>=4?'Intercontinental freight & travel buffer · 4 days':'Regional travel & freight buffer · 1 day'; }
  get careerCalendarPreview(): {name:string;country:string;circuit:string}[] { const self = this as unknown as AppComponent; return self.calendar.slice(Math.max(0, self.completedRaces.length - 1), Math.min(self.seasonRaceCount, self.completedRaces.length + 4)); }
  get seasonRaceCount(): number { const self = this as unknown as AppComponent; return self.calendar.length; }
  get nextRound(): number { const self = this as unknown as AppComponent; return Math.min(self.completedRaces.length + 1, self.seasonRaceCount); }
  get seasonComplete(): boolean { const self = this as unknown as AppComponent; return self.completedRaces.length >= self.seasonRaceCount; }
  /** The next Grand Prix; once the season is complete, the final one (so screens never read an empty slot). */
  get nextRace(): {name:string;country:string;circuit:string} { const self = this as unknown as AppComponent; return self.calendar[Math.max(0,Math.min(self.completedRaces.length,self.calendar.length-1))]; }
}
