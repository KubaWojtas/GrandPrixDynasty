import { GUIDE_MAILS, type GuidePlace } from '../domain/guide-mails';
import type {
  Race,
  FantasyAsset,
  UpgradeKey,
  CareerMailAction,
  CareerMail,
  TeamStaff } from '../app.models';
import type { AppComponent } from '../app.component';
import { addDays, daysBetween } from '../domain/agent-talks';
import { arrivesAtOnce, careerMailDateLabel, classifyCareerMail, decisionAffectsDriver, decisionExpires, ignoredDecisionOutcome, respondByRound, spreadArrivalDays, trimCareerMail, isNewsMail, INBOX_CATEGORIES } from '../domain/career-inbox';
import { OWNER_STORIES } from '../domain/owner-stories';
import { ACADEMY_STORIES } from '../domain/academy-stories';
import { RARE_STORIES } from '../domain/rare-stories';
import { SPONSOR_STORIES } from '../domain/sponsor-stories';
import { STAFF_STORIES } from '../domain/staff-stories';

/**
 * Career inbox, briefings, driver demands and management inbox events.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class CareerMailFeature {
  addCareerMail(this: AppComponent, category:CareerMail['category'],sender:string,subject:string,body:string,round=this.nextRound): void {
    const filed=classifyCareerMail(category,sender,subject);
    this.mailSequence++;
    const mail:CareerMail={id:`${this.seasonYear}-${this.mailSequence}`,seasonYear:this.seasonYear,round,dateLabel:this.careerMailDateLabelNow(),category:filed,sender,subject,body,read:false};
    this.careerMail=trimCareerMail([mail,...this.careerMail],this.seasonYear);
  }
  /** For news that repeats: brings the unread mail with this subject up to date instead of sending another. Returns how many times it has now been sent. */
  refreshCareerMail(this: AppComponent, category:CareerMail['category'],sender:string,subject:string,body:(count:number)=>string,round=this.nextRound): number {
    const open=this.careerMail.find(mail=>!mail.read&&!mail.action&&mail.seasonYear===this.seasonYear&&mail.subject===subject);
    if(!open){this.addCareerMail(category,sender,subject,body(1),round);return 1;}
    const count=(open.repeatCount??1)+1;
    Object.assign(open,{body:body(count),round,dateLabel:this.careerMailDateLabelNow(),repeatCount:count});
    this.careerMail=[open,...this.careerMail.filter(mail=>mail!==open)];
    return count;
  }
  /** Spreads the mail made by a race or a new season over the days until the next race week, decisions first. `earlierIds` is the mail from before it. */
  spreadNewMail(this: AppComponent, earlierIds: Set<string>, round: number): void {
    const open = (mail: CareerMail) => !!mail.action && !mail.action.resolved;
    const fresh = this.careerMail.filter(mail => !earlierIds.has(mail.id) && !arrivesAtOnce(mail)).sort((a, b) => Number(open(b)) - Number(open(a)));
    const raceDay = this.calendarDateIsoForRound(round) ?? '';
    const from = raceDay > this.careerCalendarDateIso ? raceDay : this.careerCalendarDateIso;
    // The last day before race week, or the 28 days of winter after the last race.
    const days = this.completedRaces.length >= this.seasonRaceCount ? 27 : daysBetween(from, this.nextCalendarRaceStartIso) - 1;
    spreadArrivalDays(fresh.length, days).forEach((day, index) => { if (day > 0) fresh[index].arrivesIso = addDays(from, day); });
  }
  /** Puts mail that arrives today, or should have by now, on top of the inbox. */
  deliverDueMail(this: AppComponent): void {
    const due = this.careerMail.filter(mail => mail.arrivesIso && mail.arrivesIso <= this.careerCalendarDateIso);
    if (!due.length) return;
    for (const mail of due) { mail.dateLabel = careerMailDateLabel(mail.arrivesIso!); delete mail.arrivesIso; }
    this.careerMail = [...due, ...this.careerMail.filter(mail => !due.includes(mail))];
  }
  /** Lets the player flag a message as unread again, or read without opening it. */
  toggleCareerMailRead(this: AppComponent, id:string): void { const mail=this.careerMail.find(item=>item.id===id); if(!mail)return; mail.read=!mail.read; this.save(); }
  /** In-game date for new mail. */
  careerMailDateLabelNow(this: AppComponent): string { return careerMailDateLabel(this.careerCalendarDateIso); }
  /** Decisions left unanswered past their deadline lapse, with the consequence written into the mail. */
  expireOverdueCareerDecisions(this: AppComponent, completedRound:number, seasonOver=false): number {
    let expired=0;
    for(const mail of this.careerMail){
      const action=mail.action;
      if(!action||action.resolved||!decisionExpires(action.kind,action.driverResponse))continue;
      const deadline=mail.respondByRound??respondByRound(mail.round,this.seasonRaceCount);
      if(!seasonOver&&mail.seasonYear===this.seasonYear&&completedRound<deadline)continue;
      const outcome=ignoredDecisionOutcome(this.ignoredMailKind(mail));
      if(decisionAffectsDriver(action.kind)&&action.targetId&&this.fantasyDriverAssets.some(asset=>(asset.displayName||asset.name)===action.targetId)){const relation=this.driverRelation(action.targetId);relation.loyalty=Math.max(0,Math.min(100,relation.loyalty+outcome.loyalty));relation.motivation=Math.max(0,Math.min(100,relation.motivation+outcome.motivation));}
      action.resolved=true;action.expired=true;action.result=`No response before the deadline. ${outcome.text}`;
      if(action.kind==='story')this.storyIgnored(mail);
      expired++;
    }
    if(expired)this.careerMail=trimCareerMail(this.careerMail,this.seasonYear);
    return expired;
  }
  /** Race the decision must be answered before, for the inbox deadline line. */
  careerMailDeadlineLabel(this: AppComponent, mail:CareerMail): string {
    const action=mail.action;
    if(!action||action.resolved)return '';
    if(action.kind==='transfer-choice'){const choice=this.transferRules.choices.find(item=>item.id===action.targetId);return choice?.dueIso?`Decide by ${this.agentTalkDateLabel(choice.dueIso)}`:'Needs your decision';}
    if(!decisionExpires(action.kind,action.driverResponse))return 'Negotiation in progress';
    const deadline=mail.respondByRound??respondByRound(mail.round,this.seasonRaceCount);
    if(mail.seasonYear!==this.seasonYear||this.seasonComplete)return 'Respond before the new season';
    const race=this.calendar[deadline-1]?.name;
    return deadline<=this.nextRound?`Respond before the ${race?race+' GP':'next race'} · last chance`:`Respond before the ${race?race+' GP':'round '+deadline}`;
  }
  /** Consequence shown on an open decision. */
  careerMailIgnoreOutcome(this: AppComponent, mail:CareerMail): string { return mail.action&&!mail.action.resolved&&decisionExpires(mail.action.kind,mail.action.driverResponse)?ignoredDecisionOutcome(this.ignoredMailKind(mail)).text:''; }
  ignoredMailKind(this: AppComponent, mail:CareerMail): string { const story=this.storylines.running.find(item=>item.mailId===mail.id); return story?.kind==='staff-talent'&&story.answers.length?'staff-trial':story?.kind==='sponsor-scandal'&&story.answers.length?'sponsor-scandal-back':story&&(story.kind in OWNER_STORIES||story.kind in STAFF_STORIES||story.kind in SPONSOR_STORIES||story.kind in ACADEMY_STORIES||story.kind in RARE_STORIES)?story.kind:story&&mail.category==='technical'?`car-${story.kind}`:mail.action?.kind??''; }
  driverContractStatus(this: AppComponent, driver: FantasyAsset): string { const contract=this.contractState(driver); if (this.departureAccepted(driver)) return 'LEAVING'; return contract.racesRemaining <= 0 ? 'EXPIRED / ROLLING' : contract.racesRemaining <= this.seasonRaceCount ? 'RENEWAL WINDOW' : 'SECURED'; }
  staffContractStatus(this: AppComponent, staff: TeamStaff): string { return staff.racesRemaining <= 0 ? 'EXPIRED / ROLLING' : staff.racesRemaining <= 6 ? 'RENEWAL WINDOW' : 'SECURED'; }
  /** Puts the mails that explain the game on top of a new career's inbox, the first one to read first. */
  sendGuideMails(this: AppComponent): void {
    this.careerMail=[...GUIDE_MAILS.map(({key,subject,body,place}):CareerMail=>({id:`guide-${key}`,seasonYear:this.seasonYear,round:0,dateLabel:this.careerMailDateLabelNow(),category:'staff',sender:'Team office',subject,body,read:false,guide:place})),...this.careerMail];
  }
  /** The mails about the game you have not read or skipped yet. */
  unreadGuideMails(this: AppComponent): CareerMail[] { return this.careerMail.filter(mail=>mail.guide&&!mail.read); }
  skipGuideMails(this: AppComponent): void { for(const mail of this.unreadGuideMails())mail.read=true; this.save(); }
  openGuidePlace(this: AppComponent, place: GuidePlace): void { this.openHomePlace(place); }
  addCareerActionMail(this: AppComponent, eventKey:string,sender:string,subject:string,body:string,action:CareerMailAction,round=this.nextRound): void { if(this.careerMail.some(mail=>mail.eventKey===eventKey))return; this.mailSequence++; const deadline=respondByRound(Math.max(round,this.nextRound),this.seasonRaceCount); this.careerMail=trimCareerMail([{id:`event-${eventKey}`,eventKey,seasonYear:this.seasonYear,round,dateLabel:this.careerMailDateLabelNow(),category:classifyCareerMail('management',sender,subject,action.kind),sender,subject,body,read:false,action:{...action,resolved:false},respondByRound:deadline},...this.careerMail],this.seasonYear); }
  isInteractiveMarketAction(this: AppComponent, kind:string):boolean { return ['agent-reply','transfer-choice','rival-driver-approach','rival-driver-offer','driver-demand','star-retention-choice','agent-media-response','driver-media-response','driver-discipline','driver-release-request','story'].includes(kind); }
  respondPubliclyToRivalApproach(this: AppComponent, mailId:string):void {const mail=this.careerMail.find(item=>item.id===mailId),action=mail?.action;if(!mail||!action||action.kind!=='rival-driver-approach'||action.resolved)return;const name=action.targetId||'',relation=this.driverRelation(name),agent=this.driverAgentProfile(name);mail.read=true;relation.loyalty=Math.min(100,relation.loyalty+5);relation.motivation=Math.min(100,relation.motivation+2);agent.rivalInterest=Math.max(0,agent.rivalInterest-10);agent.publicLeakRisk=Math.max(0,agent.publicLeakRisk-6);action.resolved=true;action.result='You publicly backed the driver and said the team intends to offer a credible future. Trust improved, but the agent still expects formal terms.';this.driverRelationsNews=[`${name}: public reassurance improved trust, but the representative is still weighing rival interest.`,...this.driverRelationsNews].slice(0,12);this.recordDriverMemory(name,'driver-backed','You publicly backed the driver and reaffirmed the team’s commitment to their future.','positive');this.recordAgentOutcome(name,action.result,'public-response');this.save();}
  respondToDriverDemand(this: AppComponent, mailId:string,choice:'talks'|'promise'|'defer'):void {
    const mail=this.careerMail.find(item=>item.id===mailId), action=mail?.action;
    if(!mail||!action||action.kind!=='driver-demand'||action.resolved)return;
    const name=action.targetId||''; const driver=this.fantasyDriverAssets.find(item=>(item.displayName||item.name)===name);
    const relation=this.driverRelation(name); mail.read=true;
    if(choice==='talks'&&driver){this.beginDriverContractNegotiation(driver,true);if(!this.talksOpenWith(name))return;action.resolved=true;action.result='Retention talks opened. The agent will judge the offer against salary, trust, ambition and the team’s sporting direction.';}
    else if(choice==='promise') {this.createDriverCommitment(name,'future');relation.loyalty=Math.min(100,relation.loyalty+3);action.resolved=true;action.result='You promised a formal car-development review. The driver expects a follow-up before the next season.';this.driverRelationsNews=[`${name}: requested a clearer competitive plan; you promised a car-development review.`,...this.driverRelationsNews].slice(0,12);}
    else {relation.loyalty=Math.max(0,relation.loyalty-6);relation.motivation=Math.max(0,relation.motivation-3);this.driverMorale[name]=Math.max(0,this.driverMoraleValue(name)-3);action.resolved=true;action.result='You asked them to wait. Trust and motivation have slipped, and rival interest may become more attractive.';this.driverRelationsNews=[`${name}: was unhappy after being asked to wait on contract clarity.`,...this.driverRelationsNews].slice(0,12);}
    this.save();
  }
  resolveDriverReleaseRequest(this: AppComponent, mailId:string,choice:'approve'|'reject'|'retain'):void {
    const mail=this.careerMail.find(item=>item.id===mailId),action=mail?.action;
    if(!mail||!action||action.kind!=='driver-release-request'||action.resolved)return;
    const name=action.targetId||'',driver=this.fantasyDriverAssets.find(asset=>(asset.displayName||asset.name)===name);
    if(!driver){action.resolved=true;action.result=`${name} is no longer in your active line-up; the release request is closed.`;this.save();return;}
    const contract=this.contractState(driver),relation=this.driverRelation(name),buyout=Math.max(0,Number(action.releaseBuyout)||0);mail.read=true;
    if(choice==='approve'){
      if(this.careerBudget<buyout){this.toast=`The release requires €${buyout.toLocaleString('en-GB')}. Your current budget is insufficient.`;return;}
      this.recordFinance(`Contractual driver release · ${name}`,buyout,'expense');contract.racesRemaining=0;contract.contractEndYear=this.seasonYear;action.resolved=true;action.result=`Release approved. €${buyout.toLocaleString('en-GB')} buyout paid; ${name} will leave at season rollover. You must arrange a replacement seat.`;relation.loyalty=Math.min(100,relation.loyalty+2);this.driverMarketNews=[`${name} will leave ${this.selectedCareerConstructorName} at season rollover after a €${buyout.toLocaleString('en-GB')} contractual buyout.`,...this.driverMarketNews].slice(0,12);
    }else if(choice==='retain'){
      if(!this.canManageTeamOrders){this.toast='Retention talks can only open between race weekends.';return;}
      this.beginDriverContractNegotiation(driver,true);if(!this.talksOpenWith(name))return;action.resolved=true;action.result=`Retention negotiations opened with ${name}. The release request is paused while you negotiate; no buyout has been paid.`;
    }else{
      action.resolved=true;action.result=`You rejected ${name}'s release request. The existing contract remains in force, but trust and motivation have fallen and rival interest has increased.`;relation.loyalty=Math.max(0,relation.loyalty-12);relation.motivation=Math.max(0,relation.motivation-8);this.driverMorale[name]=Math.max(0,this.driverMoraleValue(name)-7);this.driverAgentProfile(name).rivalInterest=Math.min(100,this.driverAgentProfile(name).rivalInterest+18);this.driverRelationsNews=[`${name}: release request rejected. The driver remains contracted but relations have deteriorated.`,...this.driverRelationsNews].slice(0,12);
    }
    this.save();
  }
  resolveStarRetentionChoice(this: AppComponent, mailId:string,choice:'retain'|'car'):void {
    const mail=this.careerMail.find(item=>item.id===mailId),action=mail?.action;
    if(!mail||!action||action.kind!=='star-retention-choice'||action.resolved)return;
    const name=action.targetId||'',driver=this.fantasyDriverAssets.find(item=>(item.displayName||item.name)===name);
    if(!driver){action.resolved=true;action.result='The driver is no longer in your active line-up.';this.save();return;}
    if(this.careerBudget<1_500_000){this.toast='Either decision requires €1,500,000. Review your finances before committing.';return;}
    if(choice==='car'&&this.careerUpgrades.engine>=5&&this.careerUpgrades.aero>=5&&this.careerUpgrades.chassis>=5&&this.careerUpgrades.reliability>=5){this.toast='All car-development disciplines are already at maximum. Choose the retention package or expand the programme first.';return;}
    const relation=this.driverRelation(name),contract=this.contractState(driver);mail.read=true;
    if(choice==='retain'){
      this.recordFinance(`Star-driver retention package · ${name}`,1_500_000,'expense');
      contract.annualSalary=Math.round(contract.annualSalary*1.08/100_000)*100_000;contract.racesRemaining=this.seasonRaceCount;contract.originalTermRaces=this.seasonRaceCount;contract.renewals++;
      relation.loyalty=Math.min(100,relation.loyalty+10);relation.motivation=Math.min(100,relation.motivation+6);this.driverMorale[name]=Math.min(100,this.driverMoraleValue(name)+5);
      action.result=`You committed €1.5M to retaining ${name}. Their salary rose 8%, the contract was renewed, and trust improved.`;
    }else{
      this.recordCarSpending(`Car development priority instead of star retention · ${name}`,1_500_000);
      const availableKeys:UpgradeKey[]=(['engine','aero','chassis','reliability'] as UpgradeKey[]).filter(item=>this.careerUpgrades[item]<5).sort((a,b)=>this.careerUpgrades[a]-this.careerUpgrades[b]);const key:UpgradeKey=availableKeys[0]||'aero';
      if(availableKeys.length)this.careerUpgrades[key]++;
      relation.loyalty=Math.max(0,relation.loyalty-5);relation.motivation=Math.max(0,relation.motivation-2);
      action.result=`You invested €1.5M in the ${this.packageCategoryLabel(key).toLowerCase()} programme instead. Car performance/reliability improves, but ${name} feels less prioritised.`;
    }
    action.resolved=true;this.driverRelationsNews=[action.result,...this.driverRelationsNews].slice(0,12);this.save();
  }
  generateDynamicDriverDemands(this: AppComponent, round:number): void {
    // Drivers reassess their position at regular points in the season, not only when contracts expire.
    if(!this.careerStarted||this.seasonComplete||round<4||round%4!==0||this.fantasyDriverAssets.length<2)return;
    const drivers=this.fantasyDriverAssets;
    for(const driver of drivers){
      const name=driver.displayName||driver.name;
      if(this.storyCoversContract(name))continue;
      const eventKey=`driver-demand-checkpoint-${this.seasonYear}-${round}-${name}`;
      if(this.careerMail.some(mail=>mail.eventKey===eventKey))continue;
      const existingSeasonDemands=this.careerMail.filter(mail=>mail.action?.kind==='driver-demand'&&mail.action.targetId===name&&mail.seasonYear===this.seasonYear).length;
      if(existingSeasonDemands>=2||this.careerMail.some(mail=>mail.action?.kind==='driver-demand'&&mail.action.targetId===name&&!mail.action.resolved))continue;
      const teammate=drivers.find(item=>item!==driver);
      if(!teammate)continue;
      const teammateName=teammate.displayName||teammate.name;
      const points=this.fantasyDriverPoints(name), teammatePoints=this.fantasyDriverPoints(teammateName);
      const relation=this.driverRelation(name), contract=this.contractState(driver), agent=this.driverAgentProfile(name);
      const standout=points>=12&&points-teammatePoints>=8&&points>=teammatePoints*1.35;
      const unhappy=this.driverMoraleValue(name)<43||relation.loyalty<45||relation.motivation<40;
      const carConcern=relation.ambition==='championship'&&this.effectiveConstructorRating<Math.max(78,driver.rating-12)&&points<Math.max(10,teammatePoints+5);
      const rivalPressure=agent.rivalInterest>=45&&contract.racesRemaining<=this.seasonRaceCount*2;
      const ambitionFrustration=(relation.ambition==='championship'&&this.effectiveConstructorRating<driver.rating-10)||(relation.ambition==='leadership'&&this.driverContracts[name]?.role==='number-two');
      if(!standout&&!unhappy&&!carConcern&&!rivalPressure&&!ambitionFrustration)continue;
      const theme=standout?'sporting status':carConcern||ambitionFrustration?'competitive direction':rivalPressure?'outside interest':'career clarity';
      const request=standout?`${name} has scored ${points} points against ${teammateName}’s ${teammatePoints} and believes the results justify a clearer sporting role.`:carConcern?`${name} is concerned that the current car is not matching their championship ambitions. They want a credible development plan before committing their peak years.`:rivalPressure?`${name}’s representative has received fresh interest from rival teams. The driver wants to understand your long-term plan before deciding how seriously to entertain it.`:`${name}’s confidence has dipped (morale ${this.driverMoraleValue(name)}/100, trust ${relation.loyalty}/100). They want clarity on their role and future at the team.`;
      const years=this.contractYearsRemaining(driver);
      this.addCareerActionMail(eventKey,'Driver representative',`${name}: ${theme} review`,`${request} ${years>1?`There are still ${years} contracted season(s) on the current deal, but the representative is willing to discuss an early extension or a sporting commitment.`:`The current contract has ${years} contracted season(s) remaining, so delaying a decision may strengthen rival interest.`} You can open retention talks now, promise a formal review, or ask them to wait. Your response affects trust and motivation; repeated unresolved concerns can make a later renewal more difficult.`,{kind:'driver-demand',targetId:name,label:'Respond to driver request'},round);
      this.driverRelationsNews=[`${name}: requested a ${theme} review after Round ${round}.`,...this.driverRelationsNews].slice(0,12);
      this.recordAgentOutcome(name,`Raised a ${theme} concern after Round ${round} of ${this.seasonYear}.`,'season-demand');
      if((agent.rivalInterest>=35||relation.loyalty<35)&&contract.racesRemaining<=this.seasonRaceCount*2){
        const rival=this.constructors.filter(team=>team.name!==this.selectedCareerConstructorName).sort((a,b)=>b.drivers.reduce((sum,d)=>sum+d.rating,0)-a.drivers.reduce((sum,d)=>sum+d.rating,0))[0];
        if(rival)this.addCareerActionMail(`rival-approach-${this.seasonYear}-${name}`,'Paddock intelligence',`${rival.name} enquires about ${name}`,`${rival.name} has asked whether ${name} would consider a move. ${relation.loyalty<35?'Low trust makes the driver more open to a change.':'The agent is testing the market before the next contract decision.'} ${relation.ambition==='championship'?'The driver wants a competitive package.':relation.ambition==='leadership'?'The driver expects a meaningful sporting role.':'The driver will weigh the full project and relationship.'} You can open retention talks, publicly back the driver or allow them to explore options.`,{kind:'rival-driver-approach',targetId:name,label:'Respond to rival interest'},round);
      }
    }
  }

  generateManagementInboxEvents(this: AppComponent): void {
    if(!this.careerStarted||this.seasonComplete)return;
    const hasOpenAction=(kind:CareerMailAction['kind'])=>this.careerMail.some(mail=>mail.action?.kind===kind&&!mail.action.resolved);
    // Driver reports are sent only by scoutDriver(), after the player commissions scouting.
    // Youth intake is a single annual briefing, never a recurring race-week notification.
    if(this.nextRound===1&&!this.careerMail.some(mail=>mail.eventKey===`academy-intake-${this.seasonYear}`)){
      this.addCareerActionMail(`academy-intake-${this.seasonYear}`,'Academy director',`${this.seasonYear} youth intake preview`,`The annual academy intake is ready for review ahead of the new campaign. The academy has identified a group of young prospects; review their profiles and decide whether to commission deeper assessments or offer academy places. This is the season's single intake briefing.`,{kind:'academy-scout',label:'Review annual youth intake'});
    }
    const sponsor=this.sponsorOffers.find(offer=>this.canSignSponsor(offer)&&!this.careerMail.some(mail=>mail.eventKey===`sponsor-offer-${offer.id}`));
    if(sponsor&&!hasOpenAction('sponsor-sign'))this.addCareerActionMail(`sponsor-offer-${sponsor.id}`,'Commercial director',`${sponsor.name} partnership proposal`,`${sponsor.tier==='title'?'Title partner':'Official partner'} offer: €${sponsor.basePayment.toLocaleString('en-GB')} guaranteed per race, plus a performance bonus for ${this.sponsorTargetLabel(sponsor.target).toLowerCase()}. Signing creates a real contract and race-by-race income.`,{kind:'sponsor-sign',targetId:sponsor.id,label:'Sign partnership'});
    // Contract negotiations are prompted before a driver enters expensive rolling terms.
    const expiringDriver=this.fantasyDriverAssets.find(driver=>this.contractState(driver).racesRemaining>0&&this.contractState(driver).racesRemaining<=4&&!this.storyCoversContract(this.driverName(driver)));
    if(expiringDriver&&!hasOpenAction('driver-contract-counteroffer')){
      const contract=this.contractState(expiringDriver); const name=contract.driverName;
      this.addCareerActionMail(`driver-contract-counteroffer-${this.seasonYear}-${name}`,'Driver management',`${name}: contract talks opened`,`${name} has ${this.contractYearsRemaining(expiringDriver)} contract year(s) remaining and wants clarity on their future. The agent will consider a team counteroffer: a 5% salary increase and a 10% signing bonus, instead of the standard 8% raise and 15% bonus.`,{kind:'driver-contract-counteroffer',targetId:name,label:'Counteroffer · 5% raise'});
    }
    // Existing sponsors can renew early with a performance-linked clause.
    const expiringSponsor=this.sponsorContracts.find(deal=>deal.remainingRaces>0&&deal.remainingRaces<=3&&!this.sponsorMayLeave(deal.name));
    // A no counts for as long as this deal runs, also into the next season.
    const renewalDeclined=!!expiringSponsor&&this.careerMail.some(mail=>mail.action?.kind==='sponsor-renewal'&&mail.action.declined&&mail.action.targetId===expiringSponsor.id&&(mail.seasonYear>(expiringSponsor.startedYear??0)||mail.seasonYear===expiringSponsor.startedYear&&mail.round>=(expiringSponsor.startedRound??0)));
    if(expiringSponsor&&!renewalDeclined&&!hasOpenAction('sponsor-renewal')){
      this.addCareerActionMail(`sponsor-renewal-${this.seasonYear}-${expiringSponsor.id}-${expiringSponsor.startedYear ?? this.seasonYear}-${expiringSponsor.startedRound ?? this.nextRound}`,'Commercial director',`${expiringSponsor.name}: renewal proposal`,`${expiringSponsor.name} wants to renew before its current deal expires. Accept an eight-race extension with guaranteed payment increased by 6% and the performance bonus increased by 10%.`,{kind:'sponsor-renewal',targetId:expiringSponsor.id,label:'Renew · improved performance clause'});
    }
    // Give the player a meaningful academy decision when a junior has development headroom.
    const junior=this.academyRoster.find(item=>item.rating<item.potential);
    const campsDeclined=this.careerMail.some(mail=>mail.action?.kind==='academy-development'&&mail.action.declined&&mail.seasonYear===this.seasonYear);
    if(junior&&!campsDeclined&&!hasOpenAction('academy-development')){
      this.addCareerActionMail(`academy-development-${this.seasonYear}-${this.nextRound}-${junior.id}`,'Academy director',`${junior.name}: development camp`,`${junior.name} still has development headroom according to academy analysis. The exact ceiling remains hidden; approve a focused development camp for €150,000 to advance their current training focus and improve one skill immediately.`,{kind:'academy-development',targetId:junior.id,label:'Approve development camp · €150K'});
    }
    // A rival's progress creates an engineering response opportunity once per season.
    const rivalResponse=this.rivalPaddockCards.find(team=>this.careerUpgrades[team.focus]<5);
    if(rivalResponse&&this.careerSeasonHistory.length>0&&!hasOpenAction('rival-engineering-response')&&!this.careerMail.some(mail=>mail.eventKey===`rival-engineering-response-${this.seasonYear}`)){
      this.addCareerActionMail(`rival-engineering-response-${this.seasonYear}`,'Technical director',`Response required: ${rivalResponse.name}`,`${rivalResponse.name} is gaining ground while focusing on ${this.packageCategoryLabel(rivalResponse.focus).toLowerCase()}. Approve an accelerated counter-development package for €1,500,000 to raise your own ${this.packageCategoryLabel(rivalResponse.focus).toLowerCase()} upgrade level by one.`,{kind:'rival-engineering-response',targetId:`${rivalResponse.name}|${rivalResponse.focus}`,label:'Approve counter-development · €1.5M'});
    }
    // Rival teams sometimes approach contracted drivers, not just expiring deals. Vulnerability rises when trust/morale is low, the driver is a star, or they are clearly outperforming their teammate. This creates a transfer battle, never an unexplained automatic departure.
    const teamPair=this.fantasyDriverAssets.slice(0,2);
    const approachedDriver=this.fantasyDriverAssets.map(asset=>{const name=asset.displayName||asset.name;const contract=this.contractState(asset);const relation=this.driverRelation(name);const morale=this.driverMoraleValue(name);const teammate=teamPair.find(other=>other!==asset);const teammateName=teammate?(teammate.displayName||teammate.name):'';const teammatePoints=teammateName?this.fantasyDriverPoints(teammateName):0;const driverPoints=this.fantasyDriverPoints(name);const outperforming=!!teammate&&(asset.rating>=teammate.rating+4||(driverPoints>=teammatePoints+8&&driverPoints>=12));const vulnerability=(relation.loyalty<58?2:0)+(relation.motivation<42?2:0)+(morale<42?2:0)+(asset.rating>=88?1:0)+(outperforming?2:0)+(this.driverAgentProfile(name).rivalInterest>=20?1:0);const eventKey=`rival-driver-approach-${this.seasonYear}-${name}`;const roll=this.hash(`${this.careerSaveId}|${eventKey}|${this.nextRound}`)%100;const eligible=contract.racesRemaining>0&&(relation.loyalty<68||relation.motivation<48||morale<45||asset.rating>=88||outperforming||this.driverAgentProfile(name).rivalInterest>=20);const chance=Math.min(88,14+vulnerability*12+(contract.racesRemaining<=this.seasonRaceCount?16:0));return {asset,name,contract,relation,morale,outperforming,vulnerability,eventKey,roll,chance,eligible};})
      .filter(item=>!this.storyCoversContract(item.name)&&((item.eligible&&item.roll<item.chance&&this.nextRound>=4)||(item.eligible&&item.contract.racesRemaining<=this.seasonRaceCount&&item.roll<item.chance)))
      .filter(item=>!this.careerMail.some(mail=>mail.eventKey===item.eventKey))
      .sort((a,b)=>b.vulnerability-a.vulnerability||a.name.localeCompare(b.name))[0];
    if(approachedDriver){const {asset,name,contract,outperforming,eventKey}=approachedDriver;const rivals=this.rivalPaddockCards.filter(team=>team.name!==this.selectedCareerConstructorName).sort((a,b)=>b.rating-a.rating);const rival=rivals.length?rivals[this.hash(`${name}|${this.seasonYear}|approach-rival`)%Math.min(rivals.length,Math.max(1,Math.ceil(rivals.length/2)))].name:'a rival constructor';const agent=this.driverAgentProfile(name);if(!agent.competingTeams.includes(rival))agent.competingTeams=[...agent.competingTeams,rival].slice(-5);this.recordAgentOutcome(name,`${rival} has approached while the driver remains under contract; the representative is testing the wider market.`,'rival-interest');const competingSalary=Math.round(contract.annualSalary*(1.10+((this.hash(`${name}|${rival}|${this.seasonYear}`)%13)/100))/100_000)*100_000;const reason=approachedDriver.relation.loyalty<45?'Low trust has made the driver more receptive to outside interest.':approachedDriver.morale<40?'Recent morale concerns have made the seat look vulnerable.':outperforming?'The driver is outperforming their teammate and believes they deserve a stronger sporting role.':asset.rating>=88?'Their reputation has attracted attention from a competitive rival.':'The rival believes the driver could strengthen its long-term project.';const years=this.contractYearsRemaining(asset);this.addCareerActionMail(eventKey,'Driver market',`${name}: rival approach while under contract`,`${rival} has contacted ${name}'s representative while ${Math.max(1,years)} contracted season(s) remain. The indicative annual salary is €${competingSalary.toLocaleString('en-GB')}, plus a signing bonus. ${reason} ${this.driverAgentDemandNote(name)} You can open early retention talks, publicly back the driver, or let the representative explore options. No transfer occurs automatically. The current contract still applies: any transfer would need an agreed release/buyout or a later contract decision.`,{kind:'rival-driver-approach',targetId:name,label:'Respond to rival approach'});}
    // A rival can turn informal interest into a formal transfer offer after the agent has built leverage. Mid-season driver swaps are rare in real life:
    // only strong, lasting interest qualifies, a roll keeps most seasons quiet, and the team sees at most one formal offer per season.
    const formalTarget=this.fantasyDriverAssets.map(asset=>{const name=asset.displayName||asset.name;const contract=this.contractState(asset);const agent=this.driverAgentProfile(name);const eventKey=`rival-driver-formal-offer-${this.seasonYear}-${name}`;return {asset,name,contract,agent,eventKey};}).filter(item=>!this.storyCoversContract(item.name)&&item.contract.racesRemaining>0&&item.agent.rivalInterest>=45&&this.nextRound>=8&&this.hash(`${item.eventKey}|round-${this.nextRound}`)%100<12&&!this.careerMail.some(mail=>(mail.eventKey||'').startsWith(`rival-driver-formal-offer-${this.seasonYear}-`))).sort((a,b)=>b.agent.rivalInterest-a.agent.rivalInterest||b.asset.rating-a.asset.rating)[0];
    if(formalTarget){const rivals=this.rivalPaddockCards.filter(team=>team.name!==this.selectedCareerConstructorName).sort((a,b)=>b.rating-a.rating);const rival=rivals.length?rivals[this.hash(`${formalTarget.name}|${this.seasonYear}|formal-offer`)%Math.min(rivals.length,Math.max(1,Math.ceil(rivals.length/2)))]:undefined;if(rival){const years=Math.max(1,this.contractYearsRemaining(formalTarget.asset));const offerAmount=Math.round((formalTarget.contract.annualSalary*(0.65+Math.min(0.55,formalTarget.agent.rivalInterest/180))*years)/100_000)*100_000;this.addCareerActionMail(formalTarget.eventKey,`${rival.name} sporting director`,`${formalTarget.name}: formal transfer offer from ${rival.name}`,`${rival.name} has submitted a formal offer for ${formalTarget.name}. They propose €${offerAmount.toLocaleString('en-GB')} in compensation, calculated against salary and the remaining contract term. You can accept the fee and exchange the driver for one of the rival's current race drivers, counter at a higher fee, or reject the proposal. Accepting preserves two race seats and updates both constructors' line-ups.`,{kind:'rival-driver-offer',targetId:formalTarget.name,rivalTeam:rival.name,offerAmount,label:'Review formal transfer offer'});}}
    const agentLeaker=this.fantasyDriverAssets.find(asset=>{const name=asset.displayName||asset.name;const agent=this.driverAgentProfile(name);return !this.storyCoversContract(name)&&agent.publicLeakRisk>=35&&agent.rivalInterest>=20&&!this.careerMail.some(mail=>mail.eventKey===`agent-media-response-${this.seasonYear}-${name}`);});
    if(agentLeaker){const name=agentLeaker.displayName||agentLeaker.name;const agent=this.driverAgentProfile(name);this.addCareerActionMail(`agent-media-response-${this.seasonYear}-${name}`,'Paddock press office',`${name}: contract talks leak to the press`,`Reports suggest ${agent.competingTeams.length?agent.competingTeams.join(' and '):'rival teams'} have spoken with ${name}'s representative. The agent may be using public pressure to improve the terms. Decide whether to confirm the talks, deny the story or criticise the representative. Each response has relationship and reputation consequences.`,{kind:'agent-media-response',targetId:name,label:'Respond to press speculation'});}
    const personallyConcerned=this.fantasyDriverAssets.find(asset=>{const name=asset.displayName||asset.name;const contract=this.contractState(asset);const relation=this.driverRelation(name);return !this.storyCoversContract(name)&&contract.racesRemaining>0&&contract.racesRemaining<=this.seasonRaceCount*1.5&&(relation.loyalty<52||relation.motivation<42||asset.rating>=91)&&!this.careerMail.some(mail=>mail.eventKey===`driver-demand-${this.seasonYear}-${name}`);});
    if(personallyConcerned){const name=personallyConcerned.displayName||personallyConcerned.name;const relation=this.driverRelation(name);const contract=this.contractState(personallyConcerned);this.addCareerActionMail(`driver-demand-${this.seasonYear}-${name}`,'Driver representative',`${name}: personal contract request`,`${name} has asked for a clearer commitment before the final ${contract.racesRemaining} race(s) of the contract. ${relation.ambition==='championship'?'They want evidence the car can fight at the front.':relation.ambition==='stability'?'They want security and a defined role.':relation.ambition==='leadership'?'They want a stronger voice in the project.':'They want clarity about how the team fits their wider plans.'} You can negotiate, promise a car-development review, or ask them to wait (which risks trust).`,{kind:'driver-demand',targetId:name,label:'Respond to driver request'});}
    const starAtRisk=this.fantasyDriverAssets.find(asset=>asset.rating>=88&&!this.storyCoversContract(asset.displayName||asset.name)&&this.contractState(asset).racesRemaining>0&&this.contractState(asset).racesRemaining<=6&&!this.careerMail.some(mail=>mail.eventKey===`star-retention-choice-${this.seasonYear}-${asset.displayName||asset.name}`));
    if(starAtRisk){const name=starAtRisk.displayName||starAtRisk.name;this.addCareerActionMail(`star-retention-choice-${this.seasonYear}-${name}`,'Board & sporting director',`${name}: star retention or car investment?`,`The board has released a €1,500,000 strategic allocation. You must choose: use it to retain ${name} with an 8% salary increase and a renewed contract, or invest it in the weakest car-development discipline. Choosing the car may cost you trust with a star who expects to be prioritised.`,{kind:'star-retention-choice',targetId:name,label:'Choose strategic investment'});}
    const regulation=this.upcomingRegulation;
    if(regulation)this.addCareerActionMail(`regulation-${this.seasonYear}`,'Technical director',`Next season rules: ${regulation.title}`,regulation.major?`${regulation.description} The rebuild will take up to €${regulation.adaptationCost.toLocaleString('en-GB')} of next season's cost cap. Work you do on that area this year will lose part of its value, so think about where you still want to spend.`:`${regulation.description} The current estimate for design adaptation is €${regulation.adaptationCost.toLocaleString('en-GB')}. Review the regulation plan before committing development budget.`,{kind:'regulation-review',targetId:regulation.id,label:'Review regulation plan'});
    const rival=this.rivalPaddockCards[0];
    if(rival)this.addCareerActionMail(`rival-intelligence-${this.seasonYear}`,'Paddock intelligence',`${rival.name}: development watch`,`${rival.name} is rated ${Math.round(rival.rating*10)/10}/100 and is prioritising ${this.packageCategoryLabel(rival.focus).toLowerCase()}. Latest engineering note: ${rival.lastDecision} Attend the talent summit to strengthen your own paddock network and reduce signing costs this season.`,{kind:'paddock-action',targetId:'talent-summit',label:'Attend talent summit · €350K'});
  }
  /** Closes inbox decisions whose deal was settled elsewhere (signed, renewed, released or withdrawn), so their buttons go away. */
  settleCareerMailActions(this: AppComponent): void {
    for (const mail of this.careerMail) {
      const action = mail.action;
      if (!action || action.resolved) continue;
      let result = '';
      if (action.kind === 'sponsor-sign' && !this.sponsorOffers.some(offer => offer.id === action.targetId)) {
        const signed = this.sponsorContracts.find(deal => deal.id === action.targetId);
        result = signed ? `${signed.name} signed.` : 'Offer closed: the sponsor has moved on.';
      } else if (action.kind === 'sponsor-renewal') {
        const deal = this.sponsorContracts.find(item => item.id === action.targetId);
        if (!deal) result = 'Sponsor contract ended.';
        else if (deal.remainingRaces > 3) result = `${deal.name} renewed.`;
      } else if (action.kind === 'driver-contract-counteroffer') {
        // A driver who misses a race is out of the roster while a stand-in covers, but is still on the team.
        const cover = this.raceDaySubstitution?.unavailableDriverName === action.targetId ? this.raceDaySubstitution?.originalAsset : undefined;
        const driver = this.fantasyDriverAssets.find(asset => (asset.displayName || asset.name) === action.targetId) ?? cover;
        if (!driver) result = 'The driver has left the team.';
        else if (this.contractState(driver).racesRemaining > this.seasonRaceCount) result = 'Contract renewed.';
        else if (this.departureAccepted(driver)) result = 'You agreed to let the driver go at the end of the season.';
      } else if (action.kind === 'scout-driver' && !this.careerDriverMarket.some(driver => driver.id === action.targetId)) {
        result = 'The driver is no longer on the market.';
      } else if (action.kind === 'academy-recruit' && !this.academyProspects.some(prospect => prospect.id === action.targetId)) {
        result = 'The prospect is no longer available.';
      }
      if (result) { action.resolved = true; action.result = result; }
    }
  }
  /** Offers can be turned down from the inbox. Requests from your own people need a real answer. */
  canDeclineCareerMail(this: AppComponent, mail: CareerMail): boolean { return !!mail.action && !mail.action.resolved && ['sponsor-sign', 'sponsor-renewal', 'academy-scout', 'academy-recruit', 'academy-development', 'scout-driver', 'paddock-action', 'rival-engineering-response'].includes(mail.action.kind); }
  declineCareerMail(this: AppComponent, id: string): void {
    const mail = this.careerMail.find(item => item.id === id);
    if (!mail?.action || !this.canDeclineCareerMail(mail)) return;
    const action = mail.action;
    action.result = 'You turned this down.';
    if (action.kind === 'sponsor-sign') {
      const offer = this.sponsorOffers.find(item => item.id === action.targetId);
      action.result = offer ? `You turned down ${offer.name}.` : 'Offer closed: the sponsor has moved on.';
      if (offer) this.withdrawSponsorOffer(offer, action.result);
    } else if (action.kind === 'sponsor-renewal') {
      const deal = this.sponsorContracts.find(item => item.id === action.targetId);
      action.result = deal ? `You will not renew with ${deal.name}. The current deal runs out as planned.` : 'Sponsor contract ended.';
    }
    action.resolved = true;
    action.declined = true;
    mail.read = true;
    this.save();
  }
  executeCareerMailAction(this: AppComponent, id:string): void {
    const mail=this.careerMail.find(item=>item.id===id); const action=mail?.action;
    if(!mail||!action||action.resolved)return;
    mail.read=true;
    const openTeam=()=>{this.activeTab='team';this.careerHqTab='teamOverview';this.activeDockSection='team';};
    const openFinance=()=>{this.activeTab='history';this.activeDockSection='business';this.careerHqTab='finances';};
    if(action.kind==='scout-driver'){
      const target=this.careerDriverMarket.find(driver=>driver.id===action.targetId);
      if(target&&this.canScoutDriver(target,'quick')){this.scoutDriver(target,'quick');action.resolved=true;action.result='Scouting report delivered · €100K spent.';}
      else{openTeam();this.toast='Driver scouting is unavailable right now. Review the market between race weekends.';setTimeout(()=>this.toast='',3500);}
    }else if(action.kind==='academy-scout'){
      if(this.canScoutAcademy){this.scoutAcademyProspects();action.resolved=true;action.result='Three academy prospects identified · €250K spent.';}
      else{openTeam();this.toast='Academy scouting requires an available management window and €250,000.';setTimeout(()=>this.toast='',3500);}
    }else if(action.kind==='academy-recruit'){
      const prospect=this.academyProspects.find(item=>item.id===action.targetId);
      if(prospect&&this.canRecruitAcademyProspect(prospect)){this.recruitAcademyProspect(prospect);action.resolved=true;action.result=`${prospect.name} recruited to the academy.`;}
      else{openTeam();this.toast='This prospect is no longer available, the academy is full, or funds are insufficient.';setTimeout(()=>this.toast='',3500);}
    }else if(action.kind==='sponsor-sign'){
      const offer=this.sponsorOffers.find(item=>item.id===action.targetId);
      if(offer&&this.canSignSponsor(offer)){if(!offer.negotiated){this.negotiateSponsor(offer);action.result='Negotiation opened. Choose terms and return to the Inbox to sign the revised offer.';action.label='Sign the revised offer';}else{this.signSponsor(offer);action.resolved=true;action.result=`${offer.name} signed. Contract income will be paid after races.`;}}
      else{openFinance();this.toast='That sponsor offer is no longer available. Review current commercial offers.';setTimeout(()=>this.toast='',3500);}
    }else if(action.kind==='driver-contract-counteroffer'){
      const driver=this.fantasyDriverAssets.find(asset=>(asset.displayName||asset.name)===action.targetId);
      const contract=driver?this.contractState(driver):undefined;
      if(driver&&contract&&contract.racesRemaining<=this.seasonRaceCount){this.beginDriverContractNegotiation(driver);if(!this.talksOpenWith(this.driverName(driver)))return;action.result='Multi-step contract talks opened. Choose a package and confirm the terms in the negotiation window.';action.label='Continue contract talks';}
      else{openTeam();this.toast='The contract negotiation is no longer available.';setTimeout(()=>this.toast='',3500);}
    }else if(action.kind==='sponsor-renewal'){
      const deal=this.sponsorContracts.find(item=>item.id===action.targetId);
      if(deal&&deal.remainingRaces<=3){this.beginSponsorRenewal(deal);if(!this.talksOpenWith(deal.name))return;action.result='Renewal talks opened. Choose the financial structure and respond to the sponsor.';action.label='Continue renewal talks';}
      else{openFinance();this.toast='This sponsor contract is no longer eligible for early renewal.';setTimeout(()=>this.toast='',3500);}
    }else if(action.kind==='academy-development'){
      const junior=this.academyRoster.find(item=>item.id===action.targetId);
      if(junior&&junior.rating<junior.potential&&this.careerBudget>=150_000&&!this.seasonComplete){
        this.recordFinance(`Academy development camp · ${junior.name}`,150_000,'expense');
        this.improveAcademySkill(junior);junior.trainingProgress=0;
        action.resolved=true;action.result=`${junior.name} completed a focused camp in ${this.academyFocusDescription(junior.trainingFocus).toLowerCase()}.`;
      }else{openTeam();this.toast='The academy camp requires an eligible junior and €150,000.';setTimeout(()=>this.toast='',3500);}
    }else if(action.kind==='rival-engineering-response'){
      const [teamName,focusRaw]=String(action.targetId||'').split('|');
      const focus=focusRaw as UpgradeKey;
      if(teamName&&['engine','aero','chassis','reliability'].includes(focus)&&this.canStartDevelopmentProject({...this.upgradeItem(focus),cost:1_500_000})){
        this.recordCarSpending(`Accelerated counter-development · ${this.packageCategoryLabel(focus)}`,1_500_000);
        this.launchDevelopmentProject(this.upgradeItem(focus),true);
        action.resolved=true;action.result=`Counter-development started: a new ${this.packageCategoryLabel(focus).toLowerCase()} part is in analysis.`;
      }else{openTeam();this.careerHqTab='development';this.toast='Counter-development needs a free engineering group in that area and €1,500,000 under the cost cap.';setTimeout(()=>this.toast='',3500);}
    }else if(action.kind==='regulation-review'){
      if(action.targetId===this.currentRegulation.id&&this.currentRegulation.year>this.startSeason&&!this.currentRegulation.adapted&&this.canAdaptCurrentRegulation){this.adaptToCurrentRegulation();action.resolved=true;action.result='Design adaptation completed; the affected discipline has recovered most of its effectiveness.';}else{openFinance();action.resolved=true;action.result='Technical regulation plan opened. Use the adaptation control there to commit budget.';}
    }else if(action.kind==='paddock-action'){
      if(action.targetId&&this.canUsePaddockAction(action.targetId)){this.usePaddockAction(action.targetId);action.resolved=true;action.result='Paddock initiative completed; reputation and recruitment effects applied.';}
      else{openFinance();this.toast='Paddock activities are available between race weekends and require the listed budget.';setTimeout(()=>this.toast='',3500);}
    }else if(action.kind==='driver-market'){openTeam();action.resolved=true;action.result='Driver market opened.';}
    else if(action.kind==='rival-review'){openFinance();action.resolved=true;action.result='Rival intelligence opened.';}
    this.save();
  }
  /** Races of earlier seasons keep their result, but not the numbers a debrief needs. */
  isRaceThisSeason(this: AppComponent, race: Race): boolean { return this.completedRaces.some(item => item.round === race.round && item.name === race.name); }
  raceDebriefLines(this: AppComponent, race: Race): string[] {
    const seasonTotal = this.completedRaces.filter(item => item.round <= race.round).reduce((sum, item) => sum + item.fantasyPoints, 0);
    const lines = [`Team score: ${race.fantasyPoints} points. Season total after this round: ${seasonTotal}.`];
    for (const driver of (race.fantasyResults ?? [])) {
      const finish = driver.position > 0 ? `P${driver.position}` : driver.status;
      lines.push(`${driver.name}: ${finish} · ${driver.points} points · ${(driver.strategy || 'Strategy not recorded').replace(/ · \d+ stops?/, '')} · ${driver.pitStops ?? 0} pit stop${driver.pitStops === 1 ? '' : 's'}${driver.status && driver.status !== 'Finished' ? ` · ${driver.status}` : ''}.`);
    }
    lines.push(`Combined grid-to-finish movement: ${this.debriefPositionDelta(race)}. Total team pit stops: ${this.debriefPitStops(race)}.`);
    lines.push(...this.debriefStrategyInsights(race).slice(0, 4));
    lines.push(`Weekend goal: ${this.seasonObjectiveTitleForRace(race)}. ${this.seasonObjectiveResultAdvice(race)}`);
    return lines;
  }
  careerMailReportLines(this: AppComponent, mail:CareerMail): string[] { return mail.reportText ? mail.reportText.split('\n') : []; }
  openCareerMail(this: AppComponent, id:string): void { const mail=this.careerMail.find(item=>item.id===id);if(mail){mail.read=true;this.expandedCareerMailId=id;}this.save(); }
  continueSeasonFromCareerHq(this: AppComponent): void { if(!this.seasonComplete||!this.careerStarted)return;this.activeTab='career';if(this.careerDismissed){this.navigateDock('season','careerLegacy');this.toast='Your previous appointment has ended. Choose one of the offers below.';this.save();return;}this.startNewYear(); }
  markInboxRead(this: AppComponent): void { this.careerMail=this.careerMail.map(mail=>mail.arrivesIso?mail:({...mail,read:true}));this.save(); }

  /** What the player sees in the inbox: no mail that is still on its way, and no paddock stories (those are on the News page). */
  get inboxMail(): CareerMail[] { const self = this as unknown as AppComponent; return self.careerMail.filter(mail=>!mail.arrivesIso&&!isNewsMail(mail)); }
  get selectedCareerMail(): CareerMail | null { const self = this as unknown as AppComponent; return self.filteredCareerMail.find(mail => mail.id === self.expandedCareerMailId) || self.filteredCareerMail[0] || null; }
  /** Open decisions in the current inbox view, pinned above the other mail. */
  get inboxDecisionMail(): CareerMail[] { const self = this as unknown as AppComponent; return self.filteredCareerMail.filter(mail=>!!mail.action&&!mail.action.resolved); }
  /** Everything else in the current inbox view. */
  get inboxUpdateMail(): CareerMail[] { const self = this as unknown as AppComponent; return self.filteredCareerMail.filter(mail=>!mail.action||!!mail.action.resolved); }
  /** Seasons with filed correspondence, newest first. */
  get inboxSeasons(): number[] { const self = this as unknown as AppComponent; return [...new Set(self.inboxMail.map(mail=>mail.seasonYear))].filter(year=>year!==self.seasonYear).sort((a,b)=>b-a); }
  /** Plain description of any active inbox filter, empty when everything is shown. */
  get inboxFilterSummary(): string {
    const self = this as unknown as AppComponent;
    const parts:string[]=[];
    const quick:Record<string,string>={unread:'unread messages',medical:'medical messages',race:'race messages',opportunities:'open decisions',completed:'completed decisions',awaiting:'decisions waiting on a race'};
    if(self.mailFilter!=='all')parts.push(quick[self.mailFilter]??self.mailFilter);
    if(self.mailCategoryFilter!=='all')parts.push(self.inboxCategoryLabel(self.mailCategoryFilter).toLowerCase());
    if(self.mailSenderFilter!=='all')parts.push(`from ${self.mailSenderFilter}`);
    if(self.mailSeasonFilter)parts.push(`${self.mailSeasonFilter} archive`);
    if(self.mailSearchQuery.trim())parts.push(`matching "${self.mailSearchQuery.trim()}"`);
    return parts.join(' · ');
  }
  inboxCategoryLabel(this: AppComponent, key:string): string { return INBOX_CATEGORIES.find(item=>item.key===key)?.label ?? 'Team office'; }
  get unreadMailCount(): number { const self = this as unknown as AppComponent; return self.inboxMail.filter(mail=>!mail.read).length; }
  /** Decisions you have not opened yet. */
  get actionableMailCount(): number { const self = this as unknown as AppComponent; return self.inboxMail.filter(mail=>!!mail.action&&!mail.action.resolved&&!mail.read).length; }
  mailWasRead(this: AppComponent, mailId: string): boolean { return !!this.careerMail.find(mail => mail.id === mailId)?.read; }
  get filteredCareerMail(): CareerMail[] { const self = this as unknown as AppComponent; const query=self.mailSearchQuery.trim().toLocaleLowerCase(); return self.inboxMail.filter(mail=>{ const openDecision=!!mail.action&&!mail.action.resolved; if(self.mailSeasonFilter===0?(mail.seasonYear!==self.seasonYear&&!openDecision):mail.seasonYear!==self.mailSeasonFilter)return false; const quick=self.mailFilter==='all'||(self.mailFilter==='unread'?!mail.read:self.mailFilter==='medical'?mail.category==='medical':self.mailFilter==='race'?mail.category==='race':self.mailFilter==='completed'?(!!mail.action&&!!mail.action.resolved):self.mailFilter==='awaiting'?(!!mail.action&&!mail.action.resolved&&mail.action.driverResponse==='waiting'):!!mail.action&&!mail.action.resolved); if(!quick)return false; if(self.mailSenderFilter!=='all'&&mail.sender!==self.mailSenderFilter)return false; if(self.mailCategoryFilter!=='all'&&mail.category!==self.mailCategoryFilter)return false; if(!query)return true; const haystack=[mail.sender,mail.subject,mail.body,mail.category,mail.action?.label,mail.action?.result,mail.reportText,...(mail.digestItems??[]).map(item=>`${item.sender} ${item.subject} ${item.body}`)].filter(Boolean).join(' ').toLocaleLowerCase(); return haystack.includes(query); }); }
}
