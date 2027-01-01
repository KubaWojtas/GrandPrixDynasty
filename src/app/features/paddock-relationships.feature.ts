import type { FantasyAsset } from '../app.models';
import { SERIOUS_TENSION } from '../domain/driver-relationships';
import { TENSE_FRICTION, frictionFades, moraleAfterRace, orderCost, startingFriction } from '../domain/driver-mindset';
import { prospectLicencePoints } from '../domain/super-licence';
import * as complaints from '../domain/driver-complaints';
import type {
  Race,
  TeammateRelationship,
  PaddockDriverRelationship,
  AcademyProspect,
  DriverInjuryRecord,
  RivalEmergencyCoverRecord,
  DriverHealthStatus } from '../app.models';
import * as managerRules from '../domain/manager';
import type { AppComponent } from '../app.component';
import { raceLabel } from '../domain/driver-biography';
import * as injuries from '../domain/driver-injuries';
import * as relations from '../domain/driver-relationships';
import { REAL_DRIVER_TIES, realTieFeelings } from '../domain/real-driver-ties';

/**
 * Driver health, teammate and paddock relationships, media and morale.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class PaddockRelationshipsFeature {
  upgradeFitnessProgram(this: AppComponent): void { if(!this.canUpgradeFitnessProgram){this.toast=this.fitnessProgramLevel>=2?'Your fitness and recovery programme is already at maximum level.':this.careerBudget<(this.fitnessProgramLevel===0?1_250_000:2_000_000)?'Not enough budget for the fitness programme upgrade.':'Fitness programme upgrades are only available between race weekends.';setTimeout(()=>this.toast='',3200);return;} const cost=this.fitnessProgramLevel===0?1_250_000:2_000_000;this.fitnessProgramLevel++;this.recordFinance(`Driver fitness & recovery programme · Level ${this.fitnessProgramLevel}`,cost,'expense');this.driverHealthNews=[`Fitness & recovery programme upgraded to Level ${this.fitnessProgramLevel}. Future incident risk is lower${this.fitnessProgramLevel===2?' and longer recoveries are shortened':''}.`,...this.driverHealthNews].slice(0,10);this.save();this.toast=`Fitness & recovery programme upgraded to Level ${this.fitnessProgramLevel}.`;setTimeout(()=>this.toast='',3200); }
  processDriverHealthAfterRace(this: AppComponent, race:Race): void {
    const raced=new Set([...(race.results??[]),...(race.fantasyResults??[])].map(result=>result.name));
    this.driverInjuries=injuries.countMissedRace(this.driverInjuries,raced,name=>this.isRecovering(name));
    const previouslyAffected=new Set(Object.keys(this.driverHealthStatuses));
    for(const [name,status] of Object.entries(this.driverHealthStatuses)){
      status.roundsRemaining=Math.max(0,status.roundsRemaining-1);
      if(status.roundsRemaining===0){delete this.driverHealthStatuses[name];this.driverHealthNews=[`${name} has recovered and is cleared for full race duties.`,...this.driverHealthNews].slice(0,10);}
    }
    const candidates=this.regularRaceSeatAssets;
    for(const asset of candidates){
      const name=asset.displayName||asset.name;if(previouslyAffected.has(name)||this.driverHealthStatuses[name])continue;
      const result=(race.fantasyResults??[]).find(item=>item.name===name);if(!result)continue;
      const riskBase=this.gameMode==='realistic'?18:6;const risk=Math.max(2,Math.round(riskBase*(1-this.fitnessProgramLevel*0.28)*(1-this.driverConditioningValue(name)*0.08)*injuries.injuryRisk(this.driverInjuries,name,this.seasonYear)));
      const incidentRoll=this.hash(`${this.careerSaveId}|${this.seasonYear}|${race.round}|${name}|health-incident`)%1000;if(incidentRoll>=risk)continue;
      const severityRoll=this.hash(`${this.careerSaveId}|${this.seasonYear}|${race.round}|${name}|health-severity`)%100;const conditionRoll=this.hash(`${this.careerSaveId}|${this.seasonYear}|${race.round}|${name}|health-condition`)%100;
      
      // Only one seat can be covered, so a driver is never ruled out while the teammate already is.
      const teammateOut=candidates.some(other=>other!==asset&&this.isDriverMedicallyUnavailable(other.displayName||other.name));
      const severity:DriverHealthStatus['severity']=severityRoll<58?'minor':severityRoll<88||teammateOut?'moderate':'major';const condition:DriverHealthStatus['condition']=conditionRoll<72?'injury':'illness';
      let duration=severity==='minor'?1:severity==='moderate'?2:3;if(condition==='illness'&&duration>1)duration--;if(this.fitnessProgramLevel>=2&&duration>1)duration--;
      const lapPenalty=severity==='minor'?0.07:severity==='moderate'?0.22:0.42;
      const note=condition==='illness'?(severity==='minor'?'Mild illness; reduced energy but available to race.':severity==='moderate'?'Illness is affecting recovery and race pace; reserve cover is recommended.':'Severe illness; reserve cover is strongly recommended and medical clearance is required before qualifying.'):(severity==='minor'?'Minor strain; the driver can race with a small pace penalty.':severity==='moderate'?'A moderate injury is limiting performance; reserve cover is recommended.':'A major injury makes this driver medically unavailable; reserve cover is strongly recommended and an eligible replacement is required.');
      this.driverHealthStatuses[name]={driverName:name,condition,severity,roundsRemaining:duration,lapPenalty,startedYear:this.seasonYear,startedRound:race.round,note};
      const injury=this.recordInjury(name,this.selectedCareerConstructorName,race,{condition,severity});
      const headline=`${name}: ${injuries.injuryName(injury)} after ${race.name}. ${duration} upcoming race weekend(s) estimated for recovery.`;
      this.driverHealthNews=[headline,...this.driverHealthNews].slice(0,10);this.addCareerMail('medical','Team doctor',`${name}: medical update`,headline,race.round);race.raceEvents=[...(race.raceEvents??[]),`MEDICAL CENTRE: ${headline}`];
    }
    this.processRivalEmergencyCover(race);
  }
  recordInjury(this: AppComponent, driver:string,team:string,race:Race,what:Pick<DriverHealthStatus,'condition'|'severity'>):DriverInjuryRecord {
    const detail=injuries.injuryDetail(this.driverInjuries,driver,this.seasonYear,what.condition,this.hash(`${this.careerSaveId}|${this.seasonYear}|${race.round}|${driver}|injury-detail`));
    const record:DriverInjuryRecord={driver,team,year:this.seasonYear,round:race.round,race:raceLabel(race.name),date:this.calendarDateIsoForRound(race.round)||'',...what,detail,missed:0};
    this.driverInjuries=[record,...this.driverInjuries].slice(0,injuries.MAX_INJURY_RECORDS);
    return record;
  }
  /** The share a recurring injury takes off a driver's asking salary. */
  injurySalaryShift(this: AppComponent, name:string):number { return this.recurringInjury(name)?injuries.RECURRING_INJURY.salaryShift:0; }
  recurringInjury(this: AppComponent, name:string):{detail:string;count:number}|null { return injuries.recurringInjury(this.driverInjuries,name,this.seasonYear); }
  injuryTalksNote(this: AppComponent, name:string):string {
    const weak=this.recurringInjury(name);
    return weak?`Recurring ${weak.detail} injury: ${weak.count} times in three seasons. It can easily come back, so ${name} asks for about ${Math.round(-injuries.RECURRING_INJURY.salaryShift*100)}% less.`:'';
  }
  /** The cover for a rival driver who is out right now. */
  rivalAbsence(this: AppComponent, name:string):RivalEmergencyCoverRecord|undefined { return this.rivalEmergencyCoverLog.find(cover=>cover.unavailableDriverName===name&&cover.roundsRemaining>0); }
  isRecovering(this: AppComponent, name:string):boolean { return !!this.driverHealthStatuses[name]||!!this.rivalAbsence(name); }
  /** The original driver takes the seat back, unless that driver races for someone else by now, your own team included. */
  finishRivalEmergencyCover(this: AppComponent, cover:RivalEmergencyCoverRecord):void {
    cover.roundsRemaining=0;
    const team=this.constructors.find(item=>item.name===cover.team);
    const seat=team?.drivers.findIndex(driver=>driver.name===cover.replacementName)??-1;
    if(!team||team.name===this.selectedCareerConstructorName||seat<0||this.raceSeats().has(cover.originalDriver.name))return;
    team.drivers[seat]={...cover.originalDriver};
    const standIn=this.careerDriverMarket.find(driver=>driver.name===cover.replacementName);
    if(standIn&&cover.source==='free-agent'){standIn.currentTeam='Free Agent';standIn.racesRemaining=0;}
    this.driverMarketNews=[`${cover.team} restored ${cover.unavailableDriverName} after ${cover.replacementName}'s emergency cover spell.`,...this.driverMarketNews].slice(0,15);
  }
  processRivalEmergencyCover(this: AppComponent, race:Race):void {
    const key=`${this.seasonYear}:${race.round}`;
    // Only covers still running count down. A finished cover stays in the log as history; processing it again
    // after every race used to "restore" the original driver whenever its stand-in later covered another seat,
    // which put the same driver in both of a team's cars.
    for(const cover of this.rivalEmergencyCoverLog){if(cover.lastProcessedKey===key||cover.roundsRemaining<=0)continue;cover.lastProcessedKey=key;cover.roundsRemaining=Math.max(0,cover.roundsRemaining-1);if(cover.roundsRemaining===0)this.finishRivalEmergencyCover(cover);}
    for(const team of this.constructors.filter(item=>item.name!==this.selectedCareerConstructorName)){
      if(this.rivalEmergencyCoverLog.some(item=>item.team===team.name&&item.roundsRemaining>0))continue;
      for(let seat=0;seat<team.drivers.length;seat++){
        const incumbent=team.drivers[seat];const roll=this.hash(`${this.careerSaveId}|ai-medical|${team.name}|${incumbent.name}|${this.seasonYear}|${race.round}`)%1000;if(roll>=9*injuries.injuryRisk(this.driverInjuries,incumbent.name,this.seasonYear))continue;
        const seats=this.raceSeats();const junior=this.rivalAcademyProspects.filter(item=>item.team===team.name&&item.age>=18&&!seats.has(item.name)).sort((a,b)=>b.rating-a.rating)[0];
        const freeAgent=this.careerDriverMarket.filter(item=>item.currentTeam==='Free Agent'&&!seats.has(item.name)&&item.rating>=Math.max(55,incumbent.rating-14)&&!this.driverCareerProfile(item.name).retired).sort((a,b)=>b.rating-a.rating)[0];
        const useAcademy=!!junior&&this.reservePointsForProspect(junior)>=40;const replacementName=useAcademy?junior!.name:freeAgent?.name;
        if(!replacementName)continue;
        const replacementRating=useAcademy?junior!.rating:freeAgent!.rating;const originalDriver={...incumbent};const source:'academy'|'free-agent'=useAcademy?'academy':'free-agent';
        team.drivers[seat]={name:replacementName,rating:replacementRating,team:team.name};
        if(source==='free-agent'&&freeAgent){freeAgent.currentTeam=team.name;freeAgent.racesRemaining=this.seasonRaceCount*2;freeAgent.annualSalary=Math.max(freeAgent.annualSalary,Math.round(replacementRating*42_000/25_000)*25_000);}
        const duration=2+(this.hash(`${key}|${team.name}|${incumbent.name}|medical-duration`)%2);const record:RivalEmergencyCoverRecord={id:`ai-cover-${this.seasonYear}-${race.round}-${team.name.replace(/[^a-z0-9]/gi,'-')}-${seat}`,year:this.seasonYear,round:race.round,team:team.name,unavailableDriverName:incumbent.name,replacementName,originalDriver,replacementRating,source,annualisedSalary:Math.round(replacementRating*42_000/25_000)*25_000,roundsRemaining:duration,lastProcessedKey:key};this.rivalEmergencyCoverLog.unshift(record);
        const injury=this.recordInjury(incumbent.name,team.name,race,injuries.rivalInjury(duration,this.hash(`${key}|${team.name}|${incumbent.name}|medical-condition`)));
        const headline=`${team.name} activated ${replacementName} as emergency cover for ${incumbent.name} (${injuries.injuryName(injury)}). ${source==='academy'?'An academy graduate receives a first-team opportunity.':'A short-term free-agent deal has been agreed.'} Estimated absence: ${duration} race weekends.`;
        this.driverMarketNews=[headline,...this.driverMarketNews].slice(0,15);this.careerCalendarNews.unshift({date:this.careerCalendarDateIso,title:`${team.name}: emergency driver cover`,detail:headline,kind:'market'});this.careerCalendarNews=this.careerCalendarNews.slice(0,30);break;
      }
    }
    this.rivalEmergencyCoverLog=this.rivalEmergencyCoverLog.slice(0,30);
  }
  reservePointsForProspect(this: AppComponent, prospect:AcademyProspect):number { return prospectLicencePoints(prospect); }
  isDriverMedicallyUnavailable(this: AppComponent, name:string):boolean { const status=this.driverHealthStatus(name);return !!status&&(status.severity==='major'||status.roundsRemaining>=3); }

  triggerDriverContractPolitics(this: AppComponent, favouredDriver:string,cause:'number-one'|'upgrade-priority'='number-one'):void {
    if(this.fantasyDriverAssets.length<2||this.driverContractPolitics?.phase==='conflict'||this.driverContractPolitics?.phase==='transfer-demand')return;
    const affected=this.fantasyDriverAssets.map(a=>a.displayName||a.name).find(name=>name!==favouredDriver);if(!affected)return;
    const pair=this.teammateRelationship();if(!pair)return;
    const favouredContract=this.driverContracts[favouredDriver];const affectedContract=this.driverContracts[affected];
    if(cause==='number-one'&&favouredContract?.role!=='number-one')return;
    if(cause==='number-one'&&affectedContract?.role==='number-one')return;
    const pressure=cause==='number-one'?13:7;pair.friction=Math.min(100,pair.friction+pressure);pair.trust=Math.max(0,pair.trust-(cause==='number-one'?5:2));
    this.driverMorale[affected]=Math.max(0,this.driverMoraleValue(affected)-(cause==='number-one'?7:3));const relation=this.driverRelation(affected);relation.motivation=Math.max(0,relation.motivation-(cause==='number-one'?6:2));relation.loyalty=Math.max(0,relation.loyalty-(cause==='number-one'?3:1));
    const engineer=this.driverStaffRelationship(affected,'raceEngineer');if(engineer){engineer.friction=Math.min(100,engineer.friction+8);engineer.trust=Math.max(0,engineer.trust-4);engineer.events++;engineer.latestStory=`${affected} feels the new team hierarchy is changing how their feedback is prioritised.`;engineer.history.unshift({year:this.seasonYear,round:this.nextRound,detail:engineer.latestStory,impact:'negative'});engineer.history=engineer.history.slice(0,5);}
    this.careerPoliticsTension=Math.min(100,this.careerPoliticsTension+pressure);this.driverContractPolitics={favouredDriver,affectedDriver:affected,createdYear:this.seasonYear,phase:'conflict',cause,lastOutcome:'The new contract hierarchy has unsettled the existing garage.'};
    const detail=cause==='number-one'?`${favouredDriver} has been promised number-one status. ${affected} believes their contribution is being downgraded, and their race engineer is concerned that feedback and upgrade decisions may become unequal.`:`${favouredDriver} has first call on upgrades. ${affected} and their race engineer are concerned that the development programme may no longer be shared fairly.`;
    this.recordTeammateStory(pair,'Contract hierarchy unsettles the garage',detail,'negative');this.driverRelationsNews=[detail,...this.driverRelationsNews].slice(0,12);this.driverMoraleNews=[`${affected} is unhappy with the new contract hierarchy. The race engineer relationship is also under pressure.`,...this.driverMoraleNews].slice(0,10);this.addCareerMail('management','Sporting director','Garage politics: contract hierarchy',detail);this.recordCareerWorldEvent('politics',this.nextRound,'A contract promise changes the garage',detail);
  }
  resolveDriverContractPolitics(this: AppComponent, choice:'uphold'|'equalise'|'mediate'|'transfer'):void {
    const issue=this.driverContractPolitics;if(!issue||!this.canManageTeamOrders||issue.phase==='resolved')return;const pair=this.teammateRelationship();const affected=issue.affectedDriver,favoured=issue.favouredDriver;
    if(choice==='transfer'){issue.phase='resolved';issue.lastOutcome=`Management accepted ${affected}'s request to explore a transfer. Their agent will be invited to discuss options in the next market window; a move is not automatic.`;const contract=this.driverContracts[affected];if(contract)contract.racesRemaining=Math.min(contract.racesRemaining,this.racesForContractYears(1));this.driverAgentProfile(affected).rivalInterest=Math.min(100,this.driverAgentProfile(affected).rivalInterest+25);this.driverRelationsNews=[issue.lastOutcome,...this.driverRelationsNews].slice(0,12);this.driverMorale[affected]=Math.max(0,this.driverMoraleValue(affected)-8);
    } else if(choice==='uphold'){issue.phase='resolved';issue.lastOutcome=`Management backed ${favoured}'s number-one/upgrade priority. ${affected} remains in the team but trust has fallen.`;this.driverMorale[affected]=Math.max(0,this.driverMoraleValue(affected)-5);this.driverRelation(affected).loyalty=Math.max(0,this.driverRelation(affected).loyalty-5);if(pair)pair.friction=Math.min(100,pair.friction+6);this.careerPoliticsTension=Math.min(100,this.careerPoliticsTension+5);
    } else if(choice==='equalise'){issue.phase='resolved';issue.lastOutcome=`Management restored equal treatment for ${favoured} and ${affected}. The original number-one promise has been withdrawn.`;const contract=this.driverContracts[favoured];if(contract&&issue.cause==='number-one'){contract.role='equal';this.numberOneTakenBack(favoured);}if(contract&&issue.cause==='upgrade-priority')contract.upgradePriority='shared';this.driverMorale[affected]=Math.min(100,this.driverMoraleValue(affected)+5);this.driverRelation(affected).loyalty=Math.min(100,this.driverRelation(affected).loyalty+3);if(pair){pair.friction=Math.max(0,pair.friction-12);pair.trust=Math.min(100,pair.trust+5);}this.careerPoliticsTension=Math.max(0,this.careerPoliticsTension-7);
    } else if(choice==='mediate'){issue.phase='resolved';issue.lastOutcome=`Management held a private mediation between ${favoured} and ${affected}. The hierarchy remains, but both drivers were heard.`;if(pair){pair.friction=Math.max(0,pair.friction-8);pair.trust=Math.min(100,pair.trust+3);}this.driverMorale[affected]=Math.min(100,this.driverMoraleValue(affected)+2);this.driverRelation(affected).motivation=Math.min(100,this.driverRelation(affected).motivation+3);const engineer=this.driverStaffRelationship(affected,'raceEngineer');if(engineer){engineer.friction=Math.max(0,engineer.friction-6);engineer.trust=Math.min(100,engineer.trust+3);}}
    if(pair)this.recordTeammateStory(pair,choice==='uphold'?'Management backs the hierarchy':choice==='equalise'?'Equal status restored':choice==='transfer'?'Transfer request accepted':'Private garage mediation',issue.lastOutcome,choice==='uphold'||choice==='transfer'?'negative':'positive');this.driverRelationsNews=[issue.lastOutcome,...this.driverRelationsNews].slice(0,12);this.save();
  }
  teammateRelationshipKey(this: AppComponent, a:string,b:string):string { return [a,b].sort((x,y)=>x.localeCompare(y)).join('::'); }
  teammateRelationship(this: AppComponent):TeammateRelationship|null { if(this.fantasyDriverAssets.length<2)return null;const a=this.fantasyDriverAssets[0].displayName||this.fantasyDriverAssets[0].name,b=this.fantasyDriverAssets[1].displayName||this.fantasyDriverAssets[1].name,key=this.teammateRelationshipKey(a,b);if(!this.teammateRelationships[key])this.teammateRelationships[key]={driverA:a,driverB:b,respect:52,trust:50,friction:Math.max(8,Math.min(85,Math.round(this.driverRivalry*.65))),sharedPodiums:0,incidents:0,events:0,lastProcessedKey:'',latestStory:'A new teammate relationship is taking shape.',history:[]};return this.teammateRelationships[key]; }
  teammateRelationshipLabel(this: AppComponent, pair:TeammateRelationship):string { if(pair.friction>=72&&pair.trust<38)return 'Hostile rivals';if(pair.friction>=55)return 'Bitter rivalry';if(pair.respect>=70&&pair.friction>=35)return 'Respectful rivals';if(pair.trust>=70&&pair.friction<35)return 'Close allies';if(pair.respect>=58&&pair.friction<48)return 'Professional respect';return 'Uneasy teammates'; }
  teammateRelationshipSummary(this: AppComponent, pair:TeammateRelationship):string { if(pair.friction>=72&&pair.trust<38)return 'The garage is close to breaking point. Every team-order call risks being interpreted as another slight.';if(pair.friction>=55)return 'Competition has become personal. Clear, consistent decisions matter if this rivalry is not to damage the whole team.';if(pair.trust>=70&&pair.friction<35)return 'They trust each other and can put the team first, even when one has a difficult weekend.';if(pair.respect>=65)return 'They recognise each other’s ability. The rivalry can stay healthy if decisions remain fair and transparent.';return 'Their relationship is still being defined by results, pressure and the way the team treats both seats.'; }
  recordTeammateStory(this: AppComponent, pair:TeammateRelationship,title:string,detail:string,impact:'positive'|'negative'|'neutral'):void { pair.events++;pair.latestStory=detail;pair.history.unshift({year:this.seasonYear,round:Math.max(1,Math.min(24,this.nextRound)),title,detail,impact});pair.history=pair.history.slice(0,12); }
  processGarageMediaAfterRace(this: AppComponent, race:Race):void {
    const issue=this.driverContractPolitics;
    const pair=this.teammateRelationship();
    const friction=pair?.friction??0;
    if(!issue && friction<58) return;
    const affected=issue?.affectedDriver || (pair ? (this.driverMoraleValue(pair.driverA)<=this.driverMoraleValue(pair.driverB)?pair.driverA:pair.driverB) : '');
    if(!affected || !this.fantasyDriverAssets.some(asset=>(asset.displayName||asset.name)===affected)) return;
    const teammate=this.fantasyDriverAssets.map(asset=>asset.displayName||asset.name).find(name=>name!==affected)??'';
    const grid=Object.fromEntries((race.fantasyQualifying??race.qualifying??[]).map(item=>[item.name,item.position]));
    const reasons=complaints.complaintReasons(affected,teammate,{results:race.fantasyResults??[],grid,events:race.raceEvents??[]});
    const roundCount=(year:number,round:number)=>year*this.seasonRaceCount+round;
    const last=this.careerMail.filter(mail=>mail.action?.kind==='driver-media-response'&&mail.action.targetId===affected).sort((a,b)=>roundCount(b.seasonYear,b.round)-roundCount(a.seasonYear,a.round))[0];
    if(last&&roundCount(this.seasonYear,race.round)-roundCount(last.seasonYear,last.round)<complaints.COMPLAINT_REST)return;
    const reason=reasons.find(item=>!last?.eventKey?.includes(`-${item}-`));
    if(!reason)return;
    const eventKey=`garage-media-${this.seasonYear}-${race.round}-${reason}-${affected}`;
    const heat=Math.max(friction,issue?.phase==='transfer-demand'?78:0);
    const roll=this.hash(`${eventKey}|press`);
    if(roll%100>=Math.min(90,28+Math.round(heat*0.55)))return;
    const raceName=/grand prix$/i.test(race.name)?race.name:`${race.name} Grand Prix`;
    const {subject,body}=complaints.complaintMail(reason,{driver:affected,teammate,race:raceName},Math.floor(roll/100));
    this.addCareerActionMail(eventKey,'Paddock press office',subject,body,{kind:'driver-media-response',targetId:affected,label:'Respond to the interview'},race.round);
    this.careerWorldEvents.unshift({id:eventKey,year:this.seasonYear,round:race.round,kind:'media',title:subject,body:`${affected} spoke to the press after the ${raceName}.`});
    this.careerWorldEvents=this.careerWorldEvents.slice(0,80);
  }
  respondToDriverMedia(this: AppComponent, mailId:string,choice:'back'|'balanced'|'criticise'):void {
    const mail=this.careerMail.find(item=>item.id===mailId),action=mail?.action;
    if(!mail||!action||action.kind!=='driver-media-response'||action.resolved)return;
    const name=action.targetId||'',relation=this.driverRelation(name),pair=this.teammateRelationship();mail.read=true;
    if(choice==='back'){
      relation.loyalty=Math.min(100,relation.loyalty+5);relation.motivation=Math.min(100,relation.motivation+3);this.teamReputation=Math.min(100,this.teamReputation+1);this.boardConfidence=Math.max(0,this.boardConfidence-1);
      action.result=`You publicly backed ${name} and promised to deal with it inside the team. He appreciated the support, although the board expects you to solve it.`;
    }else if(choice==='balanced'){
      relation.loyalty=Math.min(100,relation.loyalty+2);if(pair)pair.friction=Math.max(0,pair.friction-5);this.boardConfidence=Math.min(100,this.boardConfidence+1);this.careerMediaReputation=Math.min(100,this.careerMediaReputation+2);
      action.result=`You defended the team's principles without singling anyone out. The measured response eased some tension and reassured the board.`;
    }else{
      relation.loyalty=Math.max(0,relation.loyalty-7);relation.motivation=Math.max(0,relation.motivation-5);this.teamReputation=Math.max(0,this.teamReputation-2);this.boardConfidence=Math.min(100,this.boardConfidence+1);this.driverDisciplinaryWarnings[name]=(this.driverDisciplinaryWarnings[name]||0)+1;
      action.result=`You criticised ${name} publicly and issued formal warning ${this.driverDisciplinaryWarnings[name]}. The board approved the firm stance, but the driver feels undermined.`;
    }
    action.resolved=true;this.driverRelationsNews=[action.result,...this.driverRelationsNews].slice(0,12);if(choice==='criticise'&&(this.driverDisciplinaryWarnings[name]||0)>=2){this.addCareerActionMail(`driver-discipline-${this.seasonYear}-${mail.round}-${name}`,'Sporting director',`${name}: repeated public dissent`,`This is the second formal warning recorded for ${name}. Decide whether to issue a further warning, hold a private meeting, or drop the driver from the next race line-up. A race-seat change may require a reserve or substitute to be available.`,{kind:'driver-discipline',targetId:name,label:'Resolve disciplinary case'},mail.round);}this.save();
  }
  resolveDriverDiscipline(this: AppComponent, mailId:string,choice:'warning'|'private'|'drop'):void {
    const mail=this.careerMail.find(item=>item.id===mailId),action=mail?.action;if(!mail||!action||action.kind!=='driver-discipline'||action.resolved)return;
    const name=action.targetId||'',relation=this.driverRelation(name);mail.read=true;
    if(choice==='warning'){this.driverDisciplinaryWarnings[name]=(this.driverDisciplinaryWarnings[name]||0)+1;relation.loyalty=Math.max(0,relation.loyalty-4);this.boardConfidence=Math.min(100,this.boardConfidence+2);action.result=`Formal warning issued to ${name}. The board appreciates the discipline, but the driver's loyalty has fallen.`;}
    else if(choice==='private'){relation.loyalty=Math.min(100,relation.loyalty+2);relation.motivation=Math.min(100,relation.motivation+2);action.result=`You held a private meeting with ${name}. No formal warning was issued; the driver has a chance to put things right.`;}
    else{this.driverDisciplinaryWarnings[name]=(this.driverDisciplinaryWarnings[name]||0)+1;this.driverMorale[name]=Math.max(0,this.driverMoraleValue(name)-8);relation.loyalty=Math.max(0,relation.loyalty-9);this.boardConfidence=Math.max(0,this.boardConfidence-2);action.result=`You dropped ${name} from the next race line-up. Morale and loyalty took a significant hit, and the reserve driver will need to be prepared.`;}
    action.resolved=true;this.driverRelationsNews=[action.result,...this.driverRelationsNews].slice(0,12);this.save();
  }
  processTeammateRelationshipAfterRace(this: AppComponent, race:Race,finish:any[]):void { const issue=this.driverContractPolitics;if(issue&&issue.phase==='conflict'&&this.seasonYear>issue.createdYear){issue.phase='transfer-demand';issue.lastOutcome=`${issue.affectedDriver} has formally asked to explore a transfer after a season of unequal treatment. The driver wants equal status or a route out of the team.`;this.driverMorale[issue.affectedDriver]=Math.max(0,this.driverMoraleValue(issue.affectedDriver)-8);this.driverRelation(issue.affectedDriver).loyalty=Math.max(0,this.driverRelation(issue.affectedDriver).loyalty-7);this.driverAgentProfile(issue.affectedDriver).rivalInterest=Math.min(100,this.driverAgentProfile(issue.affectedDriver).rivalInterest+20);this.addCareerMail('management','Driver management','Transfer request: '+issue.affectedDriver,issue.lastOutcome,race.round);this.driverRelationsNews=[issue.lastOutcome,...this.driverRelationsNews].slice(0,12);} const pair=this.teammateRelationship();if(!pair||finish.length<2)return;const key=`${this.seasonYear}-${race.round}-${pair.driverA}-${pair.driverB}`;if(pair.lastProcessedKey===key)return;pair.lastProcessedKey=key;const [a,b]=finish;let title='A quiet weekend',detail='Both drivers focused on the team’s wider goals.',impact:'positive'|'negative'|'neutral'='neutral';if(a&&b&&(a.status==='DNF'||b.status==='DNF')){const survivor=a.status==='DNF'?b:a,retired=a.status==='DNF'?a:b;pair.friction=Math.min(100,pair.friction+5);pair.trust=Math.max(0,pair.trust-2);pair.incidents++;title='Unequal fortunes in the garage';detail=`${retired.name} retired while ${survivor.name} finished. Frustration rose as the team reviewed what each car received.`;impact='negative';}else if(a&&b&&a.position>0&&b.position>0){const gap=Math.abs(a.position-b.position);if(a.position<=3&&b.position<=3){pair.sharedPodiums++;pair.trust=Math.min(100,pair.trust+4);pair.respect=Math.min(100,pair.respect+3);pair.friction=Math.max(0,pair.friction-4);title='Shared podium';detail=`${a.name} and ${b.name} both reached the podium. Shared success strengthened trust and eased internal tension.`;impact='positive';}else if(gap<=2){pair.respect=Math.min(100,pair.respect+3);pair.friction=Math.min(100,pair.friction+(this.teamOrderPolicy==='equal'?3:5));title='A close fight between teammates';detail=`${a.name} and ${b.name} finished within ${gap} position(s). Respect grew, but the close contest added pressure inside the garage.`;impact='neutral';}else if(a.position<=10&&b.position<=10){pair.trust=Math.min(100,pair.trust+1);pair.friction=Math.max(0,pair.friction-2);title='Both cars brought home points';detail='Both drivers scored points. A useful team result improved trust and took some heat out of the rivalry.';impact='positive';}else{pair.respect=Math.min(100,pair.respect+1);title='A result to review together';detail=`The team finished ${a.name} P${a.position} and ${b.name} P${b.position}. Their comparison will shape expectations for the next weekend.`;}}if(this.teamOrderPolicy!=='equal'){const support=this.teamOrderPolicy==='driver1-priority'?pair.driverB:pair.driverA;pair.friction=Math.min(100,pair.friction+2);if(pair.friction>=55){title='Team-order resentment';detail+=` ${support} remains unhappy about the established hierarchy.`;impact='negative';}}pair.respect=Math.max(0,Math.min(100,pair.respect));pair.trust=Math.max(0,Math.min(100,pair.trust));pair.friction=Math.max(0,Math.min(100,pair.friction));this.recordTeammateStory(pair,title,detail,impact); this.processGarageMediaAfterRace(race); }
  mediateTeammateRelationship(this: AppComponent):void { if(!this.canManageTeamOrders){this.toast='Private mediation is available between race weekends.';return;}const pair=this.teammateRelationship();if(!pair||pair.friction<18)return;pair.friction=Math.max(0,pair.friction-14);pair.trust=Math.min(100,pair.trust+4);for(const name of [pair.driverA,pair.driverB]){this.driverMorale[name]=Math.min(100,this.driverMoraleValue(name)+2);this.recordDriverMemory(name,'meeting','Management arranged mediation to address teammate tension.','positive');}this.recordTeammateStory(pair,'Private mediation',`You brought ${pair.driverA} and ${pair.driverB} together. Friction fell, trust improved slightly, and both drivers were asked to keep the dispute professional.`,'positive');this.driverRelationsNews=[`Private mediation: ${pair.driverA} and ${pair.driverB} agreed to reset the tone, though their rivalry remains.`,...this.driverRelationsNews].slice(0,12);this.save();this.toast='Mediation completed. Tension has eased, but the relationship will keep evolving.'; }
  setTeamOrderPolicy(this: AppComponent, policy:'equal'|'driver1-priority'|'driver2-priority'): void { if(!['equal','driver1-priority','driver2-priority'].includes(policy)) return; if(!this.canManageTeamOrders) { this.toast='Team orders can only be changed between race weekends.'; setTimeout(()=>this.toast='',3000); return; } if(this.teamOrderPolicy===policy) return; const previous=this.teamOrderPolicy; this.teamOrderPolicy=policy; if(policy!=='equal') { const priorityIndex=policy==='driver1-priority'?0:1; const priority=this.fantasyDriverAssets[priorityIndex]; const support=this.fantasyDriverAssets[1-priorityIndex]; if(priority) this.driverMorale[priority.displayName||priority.name]=Math.min(100,this.driverMoraleValue(priority.displayName||priority.name)+2); if(support) {this.driverMorale[support.displayName||support.name]=Math.max(0,this.driverMoraleValue(support.displayName||support.name)-orderCost(this.garageFriction(...this.ownDriverPair())));this.recordDriverMemory(support.displayName||support.name,'team-orders',`Team orders changed to prioritise ${priority?.displayName||priority?.name||'the other seat'}; you were asked to support the lead driver.`, 'negative');} if(priority)this.recordDriverMemory(priority.displayName||priority.name,'team-orders','Team orders gave you priority over your teammate.', 'positive'); } this.driverMoraleNews=[`${this.seasonYear}: Team orders changed from ${previous} to ${policy}; driver confidence and race pace may respond.`,...this.driverMoraleNews].slice(0,10); this.save(); this.toast='Team orders updated. Driver morale has been adjusted.'; setTimeout(()=>this.toast='',3500); }
  ownDriverPair(this: AppComponent):[string,string] { const [a='',b='']=this.fantasyDriverAssets.map(asset=>asset.displayName||asset.name);return [a,b]; }
  /** What you decide about your two drivers also changes the friction that counts on track. */
  shiftGarageFriction(this: AppComponent, change:number):void { const pair=this.teammateRelationship();if(pair)pair.friction=Math.max(0,Math.min(100,pair.friction+change)); }
  paddockRelationshipKey(this: AppComponent, a:string,b:string):string { return [a,b].sort((x,y)=>x.localeCompare(y)).join('::'); }
  paddockRelationshipLabel(this: AppComponent, pair:PaddockDriverRelationship):string { if(pair.tension>=70&&pair.warmth<35)return 'Bitter enemies';if(pair.tension>=52)return 'Intense rivalry';if(pair.warmth>=68&&pair.tension<35)return 'Paddock friends';if(pair.respect>=68)return 'Mutual respect';return 'Competitive acquaintances'; }
  recordPaddockStory(this: AppComponent, pair:PaddockDriverRelationship,title:string,detail:string,impact:'positive'|'negative'|'neutral'):void { pair.events++;pair.latestStory=detail;pair.history.unshift({year:this.seasonYear,round:Math.max(1,Math.min(24,this.nextRound)),title,detail,impact});pair.history=pair.history.slice(0,8);this.paddockDramaNews=[`${title}: ${detail}`,...this.paddockDramaNews].slice(0,12); }
  /** A pair of drivers from different teams, made the first time something happens between them. */
  paddockPair(this: AppComponent, a:{name:string;team:string}, b:{name:string;team:string}):PaddockDriverRelationship {
    const key=this.paddockRelationshipKey(a.name,b.name);
    return this.paddockDriverRelationships[key]??=({key,driverA:a.name,driverB:b.name,teamA:a.team,teamB:b.team,...relations.NEW_PADDOCK_PAIR,contacts:0,battles:0,events:0,lastProcessedKey:'',latestStory:'Their on-track story is just beginning.',history:[]});
  }
  /**
   * Drivers of different teams after a race. The rivals are in `results` and your own two drivers in `fantasyResults`,
   * so both are needed. Only what matters makes a relationship: contact, fights for points, and a title fight late in
   * the season. A single close finish is normal racing, and a single touch is a racing incident: neither shows on a
   * profile until it happens again (see driverRelationshipsView).
   */
  processPaddockRelationshipsAfterRace(this: AppComponent, race:Race):void {
    const entries=new Map([...(race.results??[]),...(race.fantasyResults??[])].filter(r=>r&&typeof r.name==='string'&&typeof r.team==='string').map(r=>[r.name,r]));
    const results=[...entries.values()].sort((a,b)=>(a.position>0?a.position:99)-(b.position>0?b.position:99));
    const contacts=(race.raceEvents??[]).filter(event=>event.startsWith('CONTACT:'));
    const where=raceLabel(race.name);
    for(let i=0;i<results.length;i++)for(let j=i+1;j<results.length;j++){
      const a=results[i],b=results[j];if(!a.team||!b.team||a.team===b.team||a.name===b.name)continue;
      const close=relations.foughtForPoints(a,b);
      const contact=contacts.some(event=>event.includes(a.name)&&event.includes(b.name));if(!close&&!contact)continue;
      const key=this.paddockRelationshipKey(a.name,b.name),processed=`${this.seasonYear}-${race.round}-${key}`,pair=this.paddockPair(a,b);
      if(pair.lastProcessedKey===processed)continue;pair.lastProcessedKey=processed;
      pair.teamA=this.paddockRelationshipTeam(pair.driverA,a,b);pair.teamB=this.paddockRelationshipTeam(pair.driverB,a,b);
      const before=pair.tension;Object.assign(pair,relations.paddockAfterRace(pair,{close,contact}));
      pair.alliance=pair.alliance||'neutral';pair.politicalPressure=Math.max(0,Math.min(100,(pair.politicalPressure||0)-1));pair.championshipPressure=this.paddockChampionshipPressure(pair);
      if(pair.alliance==='ally'){pair.warmth=Math.min(100,pair.warmth+1);pair.tension=Math.max(0,pair.tension-1);}
      if(close&&!contact){
        if(pair.fightYear!==this.seasonYear){pair.fightYear=this.seasonYear;pair.seasonFights=0;}
        pair.seasonFights=(pair.seasonFights??0)+1;
        if(pair.seasonFights===relations.FIGHTS_FOR_RESPECT&&pair.respect<relations.GOOD_RESPECT){pair.respect=relations.GOOD_RESPECT;this.recordPaddockStory(pair,'A season of hard, clean fights',`${a.name} and ${b.name} fought for points again at the ${where}, for the ${relations.FIGHTS_FOR_RESPECT}th time this season. They have earned each other's respect.`,'positive');continue;}
      }
      if((pair.politicalPressure||0)>=60){pair.tension=Math.min(100,pair.tension+2);this.recordPaddockStory(pair,'Championship mind games spill onto the track',`${a.name} and ${b.name} met again at the ${where}. Championship pressure is high, and earlier paddock politics have made this contest more personal.`,'negative');}
      else if(before<relations.SERIOUS_TENSION&&pair.tension>=relations.SERIOUS_TENSION)this.recordPaddockStory(pair,'A rivalry catches fire',`${a.name} and ${b.name} ${contact?'hit each other':'were close again'} at the ${where}. Their contest is turning personal.`,'negative');
      else if(contact)this.recordPaddockStory(pair,'Contact on track',`${a.name} (${a.team}) and ${b.name} (${b.team}) touched at the ${where}. Both blame the other.`,'negative');
      else pair.latestStory=`${a.name} and ${b.name} fought for points at the ${where}, and it stayed clean.`;
    }
    this.processTitleFight(race);
    this.prunePaddockRelationships();
  }
  /** Keeps the most interesting pairs. Real ties stay, so they are never made again from the starting list. */
  prunePaddockRelationships(this: AppComponent):void {
    this.paddockDriverRelationships=Object.fromEntries(Object.entries(this.paddockDriverRelationships).sort((a,b)=>Number(!!b[1].story)-Number(!!a[1].story)||relations.paddockWeight(b[1])-relations.paddockWeight(a[1])).slice(0,relations.MAX_PADDOCK_PAIRS));
  }
  /** In the last quarter of a season, the top three drivers of different teams who can still win the title. */
  processTitleFight(this: AppComponent, race:Race):void {
    if(race.round<Math.ceil(this.seasonRaceCount*.75))return;
    const top=this.driverStandings.slice().sort((a,b)=>b.points-a.points),leader=top[0]?.points??0;
    const left=Math.max(0,this.seasonRaceCount-race.round)*25,contenders=top.slice(0,3).filter(row=>row.points>0&&leader-row.points<=left);
    for(let i=0;i<contenders.length;i++)for(let j=i+1;j<contenders.length;j++){
      const a=contenders[i],b=contenders[j];if(a.team===b.team)continue;
      const pair=this.paddockPair(a,b);if(pair.titleFightYear===this.seasonYear)continue;
      pair.titleFightYear=this.seasonYear;Object.assign(pair,relations.titleFightFeelings(pair));
      this.recordPaddockStory(pair,'A title fight',`${a.name} and ${b.name} are fighting for the ${this.seasonYear} title. Every point between them now matters.`,'negative');
    }
  }
  /** Old stories fade: called once at the end of every season. */
  fadePaddockRelationshipsAfterSeason(this: AppComponent):void {
    for(const pair of Object.values(this.paddockDriverRelationships))Object.assign(pair,relations.fadedAfterSeason(pair));
  }
  /** The real friendships and rivalries, at the start of a career. Pairs that already exist are left alone. */
  seedRealDriverTies(this: AppComponent):void {
    const teamOf=(name:string)=>this.constructors.find(team=>team.drivers.some(driver=>driver.name===name))?.name??this.careerDriverMarket.find(driver=>driver.name===name)?.currentTeam??'';
    for(const tie of REAL_DRIVER_TIES){
      const teamA=teamOf(tie.a),teamB=teamOf(tie.b);if(!teamA||!teamB||this.paddockDriverRelationships[this.paddockRelationshipKey(tie.a,tie.b)])continue;
      Object.assign(this.paddockPair({name:tie.a,team:teamA},{name:tie.b,team:teamB}),realTieFeelings(tie.level),{story:tie.story,latestStory:tie.story});
    }
  }
  paddockRelationshipTeam(this: AppComponent, name:string,a:{name:string;team:string},b:{name:string;team:string}):string { return name===a.name?a.team:b.team; }
  paddockChampionshipPressure(this: AppComponent, pair:PaddockDriverRelationship):number { const points=(name:string)=>this.completedRaces.reduce((sum,race)=>sum+([...(race.fantasyResults||[]),...(race.results||[])].find(result=>result.name===name)?.points||0),0);const a=points(pair.driverA),b=points(pair.driverB),gap=Math.abs(a-b);if(a+b===0)return 0;return Math.max(0,Math.min(100,Math.round(100-gap/4))); }
  paddockPoliticsLabel(this: AppComponent, pair:PaddockDriverRelationship):string { return pair.alliance==='ally'?'Informal allies':pair.alliance==='target'?'Political targets':'No declared alignment'; }
  respondToPaddockPolitics(this: AppComponent, key:string,choice:'back'|'restraint'|'weaponize'):void { if(!this.canManageTeamOrders){this.toast='Paddock politics can only be handled between race weekends.';return;}const pair=this.paddockDriverRelationships[key];if(!pair)return;pair.alliance=pair.alliance||'neutral';pair.politicalPressure=Math.max(0,Math.min(100,pair.politicalPressure||0));pair.championshipPressure=this.paddockChampionshipPressure(pair);if(choice==='back'){pair.alliance='ally';pair.warmth=Math.min(100,pair.warmth+7);pair.respect=Math.min(100,pair.respect+3);pair.tension=Math.max(0,pair.tension-3);this.teamReputation=Math.min(100,this.teamReputation+1);this.recordPaddockStory(pair,'Your team backs a paddock rival',`You publicly defended ${pair.driverA} and ${pair.driverB} against criticism. The move signals sporting solidarity, though rivals may remember your position.`,'positive');this.toast='Public backing issued. An informal alliance is developing.';}else if(choice==='restraint'){pair.politicalPressure=Math.max(0,pair.politicalPressure-18);pair.tension=Math.max(0,pair.tension-7);pair.warmth=Math.min(100,pair.warmth+3);this.recordPaddockStory(pair,'Call for restraint',`You urged ${pair.driverA} and ${pair.driverB} to keep championship ambitions separate from personal attacks. Tension eased, at the cost of some media spectacle.`,'positive');this.toast='You called for restraint. Political pressure has eased.';}else{pair.alliance='target';pair.politicalPressure=Math.min(100,pair.politicalPressure+22+(pair.championshipPressure>=70?8:0));pair.tension=Math.min(100,pair.tension+8);pair.warmth=Math.max(0,pair.warmth-5);this.recordPaddockStory(pair,'Championship mind games',`You framed ${pair.driverA} and ${pair.driverB} as threats to each other. With championship pressure at ${pair.championshipPressure||0}/100, the comments may sharpen their next battle but risk backlash.`,'negative');this.toast='Mind games deployed. Rivalry pressure increased.';}this.save();}
  respondToPaddockRelationship(this: AppComponent, key:string,choice:'praise'|'challenge'):void {
    if(!this.canManageTeamOrders){this.toast='Paddock statements are available between race weekends.';return;}
    const pair=this.paddockDriverRelationships[key];if(!pair)return;
    if(choice==='praise'){pair.warmth=Math.min(100,pair.warmth+9);pair.tension=Math.max(0,pair.tension-5);pair.respect=Math.min(100,pair.respect+2);this.sponsorReputation=Math.min(100,this.sponsorReputation+1);this.recordPaddockStory(pair,'Public respect shown',`You praised ${pair.driverA} and ${pair.driverB} for their racing. The tone softened, and the paddock viewed your team as sporting.`,'positive');this.toast='Public praise issued. Paddock warmth improved.';}
    else {pair.tension=Math.min(100,pair.tension+10);pair.warmth=Math.max(0,pair.warmth-7);this.recordPaddockStory(pair,'Public mind games',`You publicly challenged ${pair.driverA} and ${pair.driverB} to keep the battle clean. The comments raised the temperature around their next meeting.`,'negative');this.toast='Public challenge issued. The rivalry has intensified.';}
    this.save();
  }
  updateDriverMoraleAfterRace(this: AppComponent, race:Race): void { const assets=this.fantasyDriverAssets; if(assets.length<2) return; const results=(race.fantasyResults??[]); const names=assets.map(asset=>asset.displayName||asset.name); const finish=names.map(name=>results.find(result=>result.name===name)); for(let i=0;i<assets.length;i++){ const name=names[i]; const result=finish[i]; let extra=0; const mate=finish[1-i]; const dnf=!result||result.status==='DNF'||result.position<=0; const beatTeammate=!dnf&&mate&&mate.status!=='DNF'&&mate.position>0?result.position<mate.position:undefined; if(beatTeammate&&this.teamOrderPolicy!=='equal'&&i===(this.teamOrderPolicy==='driver1-priority'?1:0)) extra+=2; const contract=this.driverContracts[name]; if(contract&&contract.racesRemaining<=3) extra-=1; extra+=this.rivalMorale(race,name)+this.homeMorale(race,name); if((race.raceEvents??[]).some(event=>event.startsWith(`TEAMMATE HELP: ${name} `))&&this.garageFriction(...this.ownDriverPair())>=TENSE_FRICTION) extra-=2; this.driverMorale[name]=managerRules.softenedMorale(this.driverMoraleValue(name),moraleAfterRace({morale:this.driverMoraleValue(name),finish:result?.position??22,expected:this.expectedFinish(race,name)??result?.position??22,dnf,beatTeammate,extra}),this.managerStat('people')); }
    const a=finish[0], b=finish[1]; if(a&&b&&a.status!=='DNF'&&b.status!=='DNF'&&a.position>0&&b.position>0){ const gap=Math.abs(a.position-b.position); if(gap<=3) this.driverRivalry=Math.min(100,this.driverRivalry+(this.teamOrderPolicy==='equal'?4:5)); else if(gap>=9) this.driverRivalry=Math.max(0,this.driverRivalry-2); else this.driverRivalry=Math.max(0,this.driverRivalry-1); } else this.driverRivalry=Math.min(100,this.driverRivalry+2);
    this.processTeammateRelationshipAfterRace(race,finish);
    const pair=this.teammateRelationship();
    if(pair)pair.friction=frictionFades(pair.friction,startingFriction(this.driverPersonality(pair.driverA),this.driverPersonality(pair.driverB)));
    if(pair&&(race.raceEvents??[]).some(event=>event.startsWith('TEAMMATE CONTACT:')&&event.includes(pair.driverA)&&event.includes(pair.driverB))) {
      pair.friction=Math.min(100,pair.friction+15);pair.trust=Math.max(0,pair.trust-8);pair.incidents++;this.driverRivalry=Math.min(100,this.driverRivalry+10);
      this.recordTeammateStory(pair,'Teammates collide',`${pair.driverA} and ${pair.driverB} hit each other at ${race.name}. Both blame the other, and the garage is tense.`,'negative');
    }
    this.processPaddockRelationshipsAfterRace(race);
    const summary=names.map(name=>`${name} ${this.driverMorale[name]}/100`).join(' · '); this.driverMoraleNews=[`${race.name}: ${summary}. Friction between them ${pair?.friction??0}/100.`,...this.driverMoraleNews].slice(0,10);
  }

  get paddockActionsAvailable(): boolean { const self = this as unknown as AppComponent; return self.careerStarted && !self.seasonComplete && !self.liveRaceActive && !self.pendingRace && self.qualifyingRound !== self.nextRound && !self.qualifyingStage; }
  get regularRaceSeatAssets(): FantasyAsset[] { const self = this as unknown as AppComponent; const assets=[...self.fantasyDriverAssets]; const cover=self.raceDaySubstitution; if(cover && cover.seat>=0 && cover.seat<2) assets[cover.seat]=cover.originalAsset; return assets.slice(0,2); }
  get activeDriverHealthStatuses(): DriverHealthStatus[] { const self = this as unknown as AppComponent; return self.regularRaceSeatAssets.map(asset=>self.driverHealthStatus(asset.displayName||asset.name)).filter((status):status is DriverHealthStatus=>!!status); }
  get canUpgradeFitnessProgram(): boolean { const self = this as unknown as AppComponent; const cost=self.fitnessProgramLevel===0?1_250_000:2_000_000; return self.careerStarted && !self.seasonComplete && !self.liveRaceActive && !self.pendingRace && self.qualifyingRound!==self.nextRound && !self.qualifyingStage && self.fitnessProgramLevel<2 && self.careerBudget>=cost; }
  get currentRivalEmergencyCovers():RivalEmergencyCoverRecord[]{ const self = this as unknown as AppComponent; return self.rivalEmergencyCoverLog.filter(item=>item.year===self.seasonYear&&item.roundsRemaining>0);}
  get paddockDriverRivalries():PaddockDriverRelationship[] { const self = this as unknown as AppComponent; return Object.values(self.paddockDriverRelationships).filter(pair=>pair.tension>=SERIOUS_TENSION||(pair.alliance??'neutral')!=='neutral').sort((a,b)=>b.tension-a.tension||b.battles-a.battles||b.events-a.events).slice(0,8); }
}
