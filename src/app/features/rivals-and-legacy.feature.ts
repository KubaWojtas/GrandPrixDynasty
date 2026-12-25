import type { DriverCareerProfile, RivalPaddockCard, ManagerObjective } from '../app.models';
import type {
  UpgradeKey,
  CareerSeasonRecord,
  RivalTeamProfile,
  DriverMemoryEvent,
  DriverPersonalityState } from '../app.models';
import type { AppComponent } from '../app.component';
import * as carDesign from '../domain/car-design';

/**
 * Rival teams, driver memory and retention, hall of fame, personalities and briefings.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class RivalsAndLegacyFeature {

  recordDriverMemory(this: AppComponent, name:string,kind:DriverMemoryEvent['kind'],summary:string,impact:DriverMemoryEvent['impact']):void {
    if(!name||!summary)return;
    this.evolveDriverPersonality(name,kind,impact);
    this.driverMemorySequence++;
    this.driverLoyaltyMemories.unshift({id:`driver-memory-${this.careerSaveId}-${this.driverMemorySequence}`,driverName:name,year:this.seasonYear,round:Math.max(1,this.nextRound),kind,summary:summary.slice(0,240),impact});
    this.driverLoyaltyMemories=this.driverLoyaltyMemories.slice(0,60);
  }
  driverLoyaltyMemoriesFor(this: AppComponent, name:string):DriverMemoryEvent[] {return this.driverLoyaltyMemories.filter(item=>item.driverName===name).sort((a,b)=>b.year-a.year||b.round-a.round||b.id.localeCompare(a.id));}
  driverMemoryBalance(this: AppComponent, name:string):number {const events=this.driverLoyaltyMemoriesFor(name);const kept=events.filter(item=>item.impact==='positive').length,broken=events.filter(item=>item.kind==='promise-broken'||(item.kind==='agent-outcome'&&item.impact==='negative'&&!item.summary.toLowerCase().includes('promised follow-up was broken'))).length;return Math.max(-12,Math.min(12,broken*3-kept*2));}
  driverTrustHistory(this: AppComponent, name:string):{score:number;label:string;kept:number;broken:number;recent:DriverMemoryEvent[]} {const events=this.driverLoyaltyMemoriesFor(name),recent=events.slice(0,8),kept=events.filter(item=>item.kind==='promise-kept'||item.kind==='driver-backed'||item.kind==='contract-renewed').length,broken=events.filter(item=>item.kind==='promise-broken').length;const score=Math.max(0,Math.min(100,Math.round(50+kept*5-broken*9+recent.filter(item=>item.impact==='positive').length*2-recent.filter(item=>item.impact==='negative').length*3)));return {score,label:score>=75?'Strong long-term bond':score>=58?'Trust is developing':score>=42?'Relationship is fragile':'Trust has been badly damaged',kept,broken,recent};}
  driverContractSecurity(this: AppComponent, name:string):string {const contract=this.driverContracts[name],history=this.driverTrustHistory(name),relation=this.driverRelation(name);if(history.score>=75&&relation.loyalty>=65&&this.driverMoraleValue(name)>=55)return 'Likely to prioritise staying';if(history.score<35||relation.loyalty<35)return 'May leave despite a valid contract';if((contract?.racesRemaining||0)<=this.seasonRaceCount)return 'Renewal decision approaching';return 'Contract provides current security';}
  handleDriverRetentionChoice(this: AppComponent, name:string,choice:'talks'|'promise'|'defer'):void {
    const driver=this.fantasyDriverAssets.find(item=>(item.displayName||item.name)===name);
    if(!driver){this.toast='This driver is no longer in your active line-up.';return;}
    if(!this.canManageTeamOrders){this.toast='Retention decisions are available between race weekends.';return;}
    const relation=this.driverRelation(name),agent=this.driverAgentProfile(name);
    if(choice==='talks'){
      this.beginDriverContractNegotiation(driver,true);
      if(!this.talksOpenWith(name))return;
      this.driverRelationsNews=[`${name}: formal retention talks opened in response to growing paddock interest.`,...this.driverRelationsNews].slice(0,12);
      this.save();return;
    }
    if(choice==='promise'){
      this.createDriverCommitment(name,'contract');relation.loyalty=Math.min(100,relation.loyalty+4);relation.motivation=Math.min(100,relation.motivation+2);agent.rivalInterest=Math.max(0,agent.rivalInterest-4);
      this.driverRelationsNews=[`${name}: you promised a contract follow-up. Trust improved, but the commitment must be honoured.`,...this.driverRelationsNews].slice(0,12);
    } else {
      relation.loyalty=Math.max(0,relation.loyalty-5);relation.motivation=Math.max(0,relation.motivation-3);this.driverMorale[name]=Math.max(0,this.driverMoraleValue(name)-3);agent.rivalInterest=Math.min(100,agent.rivalInterest+8);
      this.driverRelationsNews=[`${name}: you deferred retention talks. Rival interest and agent leverage increased.`,...this.driverRelationsNews].slice(0,12);
    }
    this.toast=this.driverRelationsNews[0];
    this.save();
  }

  defaultRivalProfile(this: AppComponent, teamName:string, year:number): RivalTeamProfile {
    const seed=this.hash(`${this.careerSaveId}|${teamName}|${year}|paddock-profile`);
    const focus:UpgradeKey=(['engine','aero','chassis','reliability'] as UpgradeKey[])[seed%4];
    return {focus,...carDesign.noLevels(),budget:8_000_000+(seed%18)*500_000,adaptedYear:this.startSeason,lastDecision:'Engineering group reviewing its next upgrade.',plan:[],planSize:0};
  }
  ensureRivalProfiles(this: AppComponent, year:number): void {
    for (const team of this.constructors) {
      if (team.name === this.selectedCareerConstructorName) continue;
      if (!this.rivalTeamProfiles[team.name]) this.rivalTeamProfiles[team.name]=this.defaultRivalProfile(team.name,year);
    }
  }
  rivalRating(this: AppComponent, teamName: string, baseRating: number): number {
    if (!this.careerStarted || teamName === this.selectedCareerConstructorName) return baseRating;
    const profile=this.rivalTeamProfiles[teamName] ?? this.defaultRivalProfile(teamName,this.seasonYear);
    // A small rule change costs a rival the same efficiency as the player until it has adapted.
    const rule=this.currentRegulation;
    const affected=rule.year===this.seasonYear&&rule.year>this.startSeason&&!rule.major?rule.category:null;
    const efficiency=profile.adaptedYear===rule.year?0.97:rule.efficiency;
    return carDesign.carRating(this.carDesignOf(teamName,baseRating),profile,this.rivalCarDevelopment[teamName]??0,area=>area===affected?efficiency:1);
  }
  rivalReliability(this: AppComponent, teamName: string, baseReliability: number): number {
    if (!this.careerStarted || teamName === this.selectedCareerConstructorName) return baseReliability;
    return Math.min(99, baseReliability + (this.rivalTeamProfiles[teamName]?.reliability ?? 0) * 2);
  }
  chooseRivalDevelopmentFocus(this: AppComponent, teamName:string, philosophy:string, profile:RivalTeamProfile, year:number, priorPosition:number, seed:number): UpgradeKey {
    const focusOptions:UpgradeKey[]=['engine','aero','chassis','reliability'];
    const categories=focusOptions;
    const scores:Record<UpgradeKey,number>={engine:0,aero:0,chassis:0,reliability:0};
    for(const category of categories) scores[category]=2+(carDesign.MAX_LEVEL-profile[category])*0.35-(category==='reliability'?0.8:0);
    if(philosophy==='Reliability-first operation') scores.reliability+=1.6;
    if(philosophy==='Aggressive developer'){scores.aero+=1.1;scores.engine+=0.6;scores.chassis+=0.4;}
    if(philosophy==='Regulation specialist') scores[this.currentRegulation.category]+=1.25;
    if(philosophy==='Driver-led team') scores.chassis+=0.6;
    if(this.currentRegulation.year===year) scores[this.currentRegulation.category]+=1.4;
    else if(this.currentRegulation.year===year+1) scores[this.currentRegulation.category]+=0.65;
    // After a major change the rebuild already takes care of that area, so teams keep following their own plan.
    if(this.currentRegulation.year===year&&this.currentRegulation.major) scores[this.currentRegulation.category]-=1;
    if(priorPosition>=7){const weakest=categories.slice().sort((a,b)=>profile[a]-profile[b])[0];scores[weakest]+=0.55;}
    if(priorPosition>0&&priorPosition<=3) scores[this.currentRegulation.category]+=0.25;
    // Rival intelligence: benchmark the strongest competitor from the previous archived season.
    // Teams only copy a rival's technical direction when that rival clearly outperformed them.
    const previous=this.careerSeasonHistory.filter(record=>record.year<year).sort((a,b)=>b.year-a.year)[0];
    const standings=(previous?.constructorStandings??[]).slice().sort((a,b)=>b.points-a.points);
    const myPoints=standings.find(row=>row.name===teamName)?.points??0;
    const benchmark=standings.find(row=>row.name!==teamName&&row.points>myPoints);
    if(benchmark){
      const rivalProfile=this.rivalTeamProfiles[benchmark.name];
      if(rivalProfile){
        const rivalStrength=categories.slice().sort((a,b)=>rivalProfile[b]-rivalProfile[a])[0];
        const gap=benchmark.points-myPoints;
        if(gap>=Math.max(12,Math.round(myPoints*0.12))) scores[rivalStrength]+=0.9;
      }
    }
    // Repeated poor finishes trigger a strategy review: stop doubling down on a stagnant focus.
    const recentPositions=this.recentConstructorPositions(teamName,year);
    if(recentPositions.length===2&&recentPositions.every(position=>position>=7)){
      const alternative=categories.filter(category=>category!==profile.focus).sort((a,b)=>profile[a]-profile[b])[0];
      scores[alternative]+=1.35;
    }
    // Deterministic tie-break: team, season and seed produce stable decisions across reloads.
    const tieOrder=categories.slice().sort((a,b)=>this.hash(`${teamName}|${year}|${seed}|${a}`)-this.hash(`${teamName}|${year}|${seed}|${b}`));
    return tieOrder.sort((a,b)=>scores[b]-scores[a])[0];
  }
  rivalSponsorBrandMarket(this: AppComponent): {brand:string;tier:'premium'|'established'|'emerging';preference:string;baseValue:number}[] {
    return [
      {brand:'Apex Energy',tier:'premium',preference:'Aggressive developer',baseValue:2_400_000},
      {brand:'Vertex Cloud',tier:'premium',preference:'Regulation specialist',baseValue:2_200_000},
      {brand:'Northstar Financial',tier:'premium',preference:'Budget-conscious builder',baseValue:2_000_000},
      {brand:'Velocity Telecom',tier:'premium',preference:'Driver-led team',baseValue:2_100_000},
      {brand:'Titan Materials',tier:'established',preference:'Reliability-first operation',baseValue:1_500_000},
      {brand:'Summit Logistics',tier:'established',preference:'Budget-conscious builder',baseValue:1_250_000},
      {brand:'Orion Systems',tier:'established',preference:'Regulation specialist',baseValue:1_450_000},
      {brand:'Pulse Performance',tier:'established',preference:'Aggressive developer',baseValue:1_400_000},
      {brand:'Meridian Watches',tier:'emerging',preference:'Driver-led team',baseValue:900_000},
      {brand:'Atlas Mobility',tier:'emerging',preference:'Reliability-first operation',baseValue:850_000},
      {brand:'Bluepeak Insurance',tier:'emerging',preference:'Budget-conscious builder',baseValue:800_000},
      {brand:'Nova Analytics',tier:'emerging',preference:'Regulation specialist',baseValue:950_000}
    ];
  }
  processRivalSponsorPortfolios(this: AppComponent, teamName:string, profile:RivalTeamProfile, year:number, priorPosition:number, philosophy:string, seed:number): {change:number; notes:string[]} {
    const brands=this.rivalSponsorBrandMarket();
    const portfolio=this.rivalSponsorPortfolios[teamName]??[];
    let change=0; const notes:string[]=[];
    const previousPosition=priorPosition>0?priorPosition:10;
    const sportingTrend=previousPosition<=3?7:previousPosition>=8?-9:previousPosition>=5?-2:3;
    let reputation=this.rivalSponsorReputation[teamName]??50;
    reputation=Math.max(5,Math.min(95,Math.round(reputation+sportingTrend+(philosophy==='Aggressive developer'?2:0))));
    // Existing partnerships pay throughout their term and only become available to rivals after expiry.
    for(let i=portfolio.length-1;i>=0;i--){
      const deal=portfolio[i]; change+=deal.annualValue;
      deal.satisfaction=Math.max(15,Math.min(98,Math.round(deal.satisfaction+(sportingTrend>3?4:sportingTrend< -3?-7:1)+(seed+i)%5-2)));
      if(deal.yearsRemaining>0)deal.yearsRemaining--;
      if(deal.yearsRemaining===0){
        const renewal=this.hash(`${this.careerSaveId}|rival-sponsor-renewal|${teamName}|${deal.brand}|${year}`)%100;
        const retainThreshold=Math.max(12,Math.min(94,deal.satisfaction+Math.round((reputation-50)*.25)));
        if(renewal<retainThreshold){
          deal.yearsRemaining=2+(renewal%2);
          const uplift=reputation>=75?1.10:reputation>=55?1.05:1.01;
          deal.annualValue=Math.round(deal.annualValue*uplift/50000)*50000;
          deal.satisfaction=Math.min(98,deal.satisfaction+4);
          this.rivalSponsorHistory.unshift({team:teamName,brand:deal.brand,year,event:'renewed',annualValue:deal.annualValue});
          notes.push(`${teamName} renewed ${deal.brand} for ${deal.yearsRemaining} seasons; commercial reputation supports a ${Math.round((uplift-1)*100)}% value increase.`);
        } else {
          portfolio.splice(i,1); change-=deal.annualValue;
          this.rivalSponsorHistory.unshift({team:teamName,brand:deal.brand,year,event:'departed',annualValue:deal.annualValue});
          notes.push(`${deal.brand} left ${teamName} after its contract review and returned to the open sponsor market.`);
          reputation=Math.max(5,reputation-3);
        }
      }
    }
    const used=new Set(Object.values(this.rivalSponsorPortfolios).flat().filter(deal=>deal.yearsRemaining>0).map(deal=>deal.brand));
    const rating=this.constructors.find(team=>team.name===teamName)?.rating??80;
    const teamScore=rating+Math.round((reputation-50)*.25)+(previousPosition<=3?9:previousPosition>=8?-7:0);
    const available=brands.filter(brand=>!used.has(brand.brand)).filter(brand=>brand.tier!=='premium'||(rating>=82&&reputation>=48));
    const ranked=available.map(brand=>{
      const fit=brand.preference===philosophy?13:0;
      const premiumPenalty=brand.tier==='premium'&&previousPosition>=8?12:0;
      const marketScore=teamScore+fit-premiumPenalty;
      const rivalScores=this.constructors.filter(team=>team.name!==this.selectedCareerConstructorName&&team.name!==teamName).map(rival=>{
        const rivalPhilosophy=this.rivalTeamPhilosophy(rival.name), rivalRating=rival.rating??80;
        const rivalPosition=this.careerSeasonHistory.filter(record=>record.year<year).sort((a,b)=>b.year-a.year)[0]?.constructorStandings?.slice().sort((a,b)=>b.points-a.points).findIndex(row=>row.name===rival.name)??9;
        const rivalRep=this.rivalSponsorReputation[rival.name]??50;
        return rivalRating+Math.round((rivalRep-50)*.25)+(rivalPosition>=0&&rivalPosition<=2?9:rivalPosition>=7?-7:0)+(brand.preference===rivalPhilosophy?13:0)-(brand.tier==='premium'&&rivalPosition>=7?12:0);
      });
      return {...brand,marketScore,competitionMargin:marketScore-(rivalScores.length?Math.max(...rivalScores):0)};
    }).sort((a,b)=>b.marketScore-a.marketScore||a.brand.localeCompare(b.brand));
    const signingRoll=this.hash(`${this.careerSaveId}|rival-sponsor-signing|${teamName}|${year}`)%100;
    const attraction=Math.max(4,Math.min(88,24+Math.round((reputation-40)*.65)+(previousPosition<=3?18:previousPosition>=8?-12:0)+(philosophy==='Aggressive developer'?5:0)));
    const target=ranked.find(item=>item.competitionMargin>=0);
    if(portfolio.length<3&&target&&signingRoll<attraction){
      const category=portfolio.length===0?'title':portfolio.length===1?'technical':'regional';
      const reputationMultiplier=0.72+reputation/200;
      const value=Math.round((target.baseValue*reputationMultiplier*(target.tier==='premium'?1.15:1))/50000)*50000;
      const yearsRemaining=2+(signingRoll%2);
      portfolio.push({brand:target.brand,annualValue:value,satisfaction:Math.max(45,Math.min(92,55+Math.round((reputation-50)*.25)+(target.preference===philosophy?8:0))),startYear:year,yearsRemaining,category});
      change+=value; this.rivalSponsorHistory.unshift({team:teamName,brand:target.brand,year,event:'signed',annualValue:value});
      notes.push(`${teamName} signed ${target.brand} as a ${category} partner after winning a competitive ${target.tier} sponsor market, on a ${yearsRemaining}-season deal worth €${value.toLocaleString('en-GB')} per season.`);
      if(target.tier==='premium')reputation=Math.min(95,reputation+3);
    }
    this.rivalSponsorReputation[teamName]=reputation;
    this.rivalSponsorPortfolios[teamName]=portfolio.slice(0,3);
    this.rivalSponsorHistory=this.rivalSponsorHistory.slice(0,100);
    return {change:Math.round(change),notes};
  }
  /**
   * Gives every rival its money for the new season and lets it decide how to spend it. Rivals pay the same prices as
   * the player and stay under the same cost cap (see domain/car-design.ts).
   */
  developRivalsForNewSeason(this: AppComponent, year: number): void {
    const news:string[]=[];
    const previous=this.careerSeasonHistory.filter(record=>record.year<year).sort((a,b)=>b.year-a.year)[0];
    const standings=(previous?.constructorStandings??[]).slice().sort((a,b)=>b.points-a.points);
    const rule=this.currentRegulation.year===year?this.currentRegulation:null;
    const millions=(amount:number)=>(amount/1_000_000).toFixed(1);
    for (const team of this.constructors) {
      if (team.name === this.selectedCareerConstructorName) continue;
      const seed=this.hash(`${this.careerSaveId}|${team.name}|${year}|rival-development`);
      const philosophy=this.rivalTeamPhilosophy(team.name);
      const priorPosition=standings.findIndex(row=>row.name===team.name)+1;
      const recentPositions=this.recentConstructorPositions(team.name,year);
      const strategyReset=recentPositions.length===2&&recentPositions.every(position=>position>=7);
      const profile=this.rivalTeamProfiles[team.name] ?? this.defaultRivalProfile(team.name,year-1);
      // Persistent sponsor portfolios: signed partnerships recur, renew or depart at contract expiry.
      const commercialOutcome=this.processRivalSponsorPortfolios(team.name,profile,year,priorPosition,philosophy,seed);
      const commercialChange=commercialOutcome.change;
      for(const commercialNote of commercialOutcome.notes)news.unshift(commercialNote);
      profile.budget=Math.min(60_000_000,Math.max(0,profile.budget+carDesign.rivalDevelopmentIncome(priorPosition||6)+commercialChange));
      // A team that finished clearly behind the player gets extra money from its board to respond.
      const playerRow=standings.find(row=>row.name===this.selectedCareerConstructorName);
      const rivalRow=standings.find(row=>row.name===team.name);
      const gap=playerRow&&rivalRow?playerRow.points-rivalRow.points:0;
      const meaningfulGap=playerRow&&rivalRow?Math.max(18,Math.round(Math.max(playerRow.points,rivalRow.points)*0.08)):Infinity;
      if(gap>=meaningfulGap)profile.budget+=philosophy==='Budget-conscious builder'?1_000_000:3_000_000;
      const focus:UpgradeKey=this.chooseRivalDevelopmentFocus(team.name,philosophy,profile,year,priorPosition,seed);
      profile.focus=focus;
      let decision='';
      if(rule&&!rule.major){
        const adaptChance=Math.max(20,Math.min(94,58+Math.min(25,Math.round((team.rating-75)*1.2))+Math.min(10,profile[rule.category]*2)+(philosophy==='Regulation specialist'?14:philosophy==='Budget-conscious builder'?-6:0)+(focus===rule.category?8:0)));
        if((seed>>>11)%100<adaptChance&&profile.budget>=rule.adaptationCost+2_000_000){profile.adaptedYear=year;profile.budget-=rule.adaptationCost;decision=`Adapted to the new ${this.packageCategoryLabel(rule.category).toLowerCase()} rules. `;}
        else {profile.adaptedYear=year-1;decision=`Did not adapt its ${this.packageCategoryLabel(rule.category).toLowerCase()} to the new rules, to save money. `;}
      }
      const spent=this.planRivalSeason(team.name,profile,year,focus,philosophy);
      const label=this.packageCategoryLabel(focus).toLowerCase();
      if(rule?.major){
        const area=this.packageCategoryLabel(rule.category).toLowerCase();
        const rebuilt=profile.adaptedYear===year,planned=profile.plan.includes('rebuild');
        decision+=rebuilt?`Rebuilt its ${area} for the new rules at once. `:planned?`Starts the year with the old ${area} and rebuilds it later. `:`Cannot pay for a full ${area} rebuild this year. `;
      }
      decision+=`Spends €${millions(spent)}m of the €${millions(this.costCap)}m cost cap, with ${label} as its priority.`;
      if(strategyReset) decision+=' After two difficult seasons, management reviewed its approach.';
      if(gap>=meaningfulGap)decision+=` After finishing behind ${this.selectedCareerConstructorName} by ${gap} points, the board released extra money.`;
      else if(-gap>=meaningfulGap)decision+=` It wants to defend its advantage over ${this.selectedCareerConstructorName}.`;
      profile.lastDecision=decision;
      news.unshift(`${team.name} (${philosophy.toLowerCase()}): ${decision}`);
    }
    // The rule-change news of this winter stays on top.
    const [latest,...older]=this.rivalPaddockNews;
    this.rivalPaddockNews=(rule?.major&&latest?[latest,...news,...older]:[...news,...this.rivalPaddockNews]).slice(0,12);
  }
  /** Counts titles per name from each archived season's standings and orders by titles, latest title and name. */
  tallyChampions(this: AppComponent, standingsOf:(season:CareerSeasonRecord)=>{name:string;points:number}[]|undefined): {name:string;titles:number;years:number[]}[] {
    const counts=new Map<string,{name:string;titles:number;years:number[]}>();
    for(const season of this.hallOfFameSeasons){const champion=standingsOf(season)?.slice().sort((a,b)=>b.points-a.points)[0];if(!champion?.name)continue;const entry=counts.get(champion.name)??{name:champion.name,titles:0,years:[]};entry.titles++;entry.years.push(season.year);counts.set(champion.name,entry);}
    return [...counts.values()].sort((a,b)=>b.titles-a.titles||b.years[b.years.length-1]-a.years[a.years.length-1]||a.name.localeCompare(b.name));
  }
  processConstructorEvolution(this: AppComponent):void {
    if(!this.careerStarted||this.constructorEvolutionProcessedYears.includes(this.seasonYear))return;
    this.constructorEvolutionProcessedYears=[...this.constructorEvolutionProcessedYears,this.seasonYear].slice(-30);
    const rivals=this.constructors.filter(team=>team.name!==this.selectedCareerConstructorName);
    const ownerGroups=['Northstar Capital','Apex Motorsport Group','Meridian Performance Holdings','Crownline Automotive','Orion Racing Investments','Summit Mobility Partners'];
    const principalPool=[...new Set(this.historicalPrincipalVersions.map(item=>item.name).filter(Boolean))];
    const technicalPool=[...new Set(this.staffOffers.map(item=>item.name).filter(Boolean))];
    for(const team of rivals){
      const ownershipRoll=this.hash(`${this.careerSaveId}|constructor-owner|${team.name}|${this.seasonYear}`)%1000;
      const leadershipRoll=this.hash(`${this.careerSaveId}|constructor-leadership|${team.name}|${this.seasonYear}`)%1000;
      const prior=this.constructorEvolutionHistory.filter(item=>item.team===team.name&&item.type==='ownership').slice(-1)[0];
      if(ownershipRoll<13&&(!prior||this.seasonYear-prior.year>=4)){
        const from=prior?.to||'Existing ownership group';
        const to=ownerGroups[this.hash(`${team.name}|owner-name|${this.seasonYear}`)%ownerGroups.length];
        if(from!==to){const style=this.hash(`${team.name}|owner-impact|${this.seasonYear}`)%3;const profile=this.rivalTeamProfiles[team.name]??this.defaultRivalProfile(team.name,this.seasonYear);const impact=style===0?'A cautious transition prioritises financial stability.':style===1?'The new group signals a longer-term investment plan.':'The acquisition brings tighter cost oversight and clearer performance targets.';if(style===0){profile.budget=Math.min(30_000_000,profile.budget+1_500_000);this.rivalCarDevelopment[team.name]=Math.max(0,(this.rivalCarDevelopment[team.name]??0)-0.12);}else if(style===1){profile.budget=Math.min(30_000_000,profile.budget+3_000_000);this.rivalCarDevelopment[team.name]=Math.min(8,(this.rivalCarDevelopment[team.name]??0)+0.18);}else{profile.budget=Math.max(1_500_000,profile.budget-1_000_000);this.rivalCarDevelopment[team.name]=Math.max(0,(this.rivalCarDevelopment[team.name]??0)-0.08);}profile.lastDecision=`Ownership transition: ${style===0?'financial stability and controlled spending':style===1?'long-term investment and accelerated development':'cost discipline and performance accountability'}.`;this.rivalTeamProfiles[team.name]=profile;this.constructorEvolutionHistory.push({year:this.seasonYear,team:team.name,type:'ownership',from,to,impact});this.rivalPaddockNews=[`${team.name} enters a new ownership era as ${to} completes a takeover. ${impact} Its development budget and technical programme have been adjusted accordingly.`,...this.rivalPaddockNews].slice(0,16);}
      }
      if(leadershipRoll<24){
        const type: 'principal'|'technical'=leadershipRoll%2===0?'principal':'technical';
        const pool=type==='principal'?principalPool:technicalPool;
        if(pool.length){const previous=this.constructorEvolutionHistory.filter(item=>item.team===team.name&&item.type===type).slice(-1)[0];const from=previous?.to||(type==='principal'?'Current team principal':'Current technical director');const to=pool[this.hash(`${team.name}|${type}|${this.seasonYear}`)%pool.length];if(to!==from){const profile=this.rivalTeamProfiles[team.name]??this.defaultRivalProfile(team.name,this.seasonYear);let impact:string;if(type==='principal'){const philosophyRoll=this.hash(`${team.name}|principal-style|${this.seasonYear}`)%3;if(philosophyRoll===0){profile.budget=Math.max(1_500_000,profile.budget-750_000);impact='The new principal introduces a cautious rebuild, creating short-term disruption while priorities are reset.';this.rivalCarDevelopment[team.name]=Math.max(0,(this.rivalCarDevelopment[team.name]??0)-0.16);}else if(philosophyRoll===1){profile.budget=Math.min(30_000_000,profile.budget+1_000_000);impact='The new principal secures a modest resource increase and pushes for a more coherent development plan.';this.rivalCarDevelopment[team.name]=Math.min(8,(this.rivalCarDevelopment[team.name]??0)+0.12);}else{impact='The new principal prioritises operational stability; major technical changes are deferred during the transition.';this.rivalCarDevelopment[team.name]=Math.max(0,(this.rivalCarDevelopment[team.name]??0)-0.06);}}else{const technicalFocus:UpgradeKey=(['aero','chassis','reliability'] as UpgradeKey[])[this.hash(`${team.name}|technical-focus|${this.seasonYear}`)%3] as UpgradeKey;profile.focus=technicalFocus;profile[technicalFocus]=Math.min(8,profile[technicalFocus]+1);impact=`The technical department changes its development direction towards ${this.packageCategoryLabel(technicalFocus).toLowerCase()}; integration may take time.`;this.rivalCarDevelopment[team.name]=Math.max(0,(this.rivalCarDevelopment[team.name]??0)-0.04);}profile.lastDecision=impact;this.rivalTeamProfiles[team.name]=profile;this.constructorEvolutionHistory.push({year:this.seasonYear,team:team.name,type,from,to,impact});this.rivalPaddockNews=[`${team.name} appoints ${to} as ${type==='principal'?'team principal':'technical director'}, replacing ${from}. ${impact}`,...this.rivalPaddockNews].slice(0,16);}}
      }
    }
    this.constructorEvolutionHistory=this.constructorEvolutionHistory.slice(-120);
  }
  reviewRivalriesAfterSeason(this: AppComponent):void {
    for(const pair of Object.values(this.paddockDriverRelationships)) {
      const teamFor=(name:string)=>this.constructors.find(team=>team.drivers.some(driver=>driver.name===name))?.name||this.careerDriverMarket.find(driver=>driver.name===name)?.currentTeam||'Free Agent';
      const nextA=teamFor(pair.driverA),nextB=teamFor(pair.driverB);
      if(!nextA||!nextB||nextA==='Free Agent'||nextB==='Free Agent')continue;
      const changed=nextA!==pair.teamA||nextB!==pair.teamB;
      if(!changed)continue;
      const reunited=nextA===nextB;
      pair.teamA=nextA;pair.teamB=nextB;
      // A move is only a story when there was something between them.
      if(this.driverBond(pair.driverA,pair.driverB)?.level==='neutral'&&!pair.contacts)continue;
      const title=reunited?'Former rivals reunite as teammates':'A rivalry crosses team boundaries';
      const detail=reunited?`${pair.driverA} and ${pair.driverB} have joined ${nextA}. Their previous on-track battles now become an internal team-mate comparison.`:`${pair.driverA} and ${pair.driverB} continue their rivalry from ${nextA} and ${nextB}. Their history follows them into a new chapter.`;
      this.recordPaddockStory(pair,title,detail,reunited?'negative':'neutral');
      this.recordDriverCareerMilestone(pair.driverA,nextA, this.driverRatingForName(pair.driverA),'achievement',detail,'Paddock rivalry');
      this.recordDriverCareerMilestone(pair.driverB,nextB, this.driverRatingForName(pair.driverB),'achievement',detail,'Paddock rivalry');
      this.careerCalendarNews.unshift({date:this.careerCalendarDateIso,title,detail,kind:'news'});
      this.careerCalendarNews=this.careerCalendarNews.slice(0,30);
    }
    this.fadePaddockRelationshipsAfterSeason();
    const notable=this.hallOfFameDriverRivalries[0];
    if(notable&&notable.battles>=10&&this.paddockDriverRelationships[this.paddockRelationshipKey(notable.driverA,notable.driverB)]?.history?.[0]?.year===this.seasonYear){const detail=`The rivalry between ${notable.driverA} and ${notable.driverB} has become one of the defining contests of this generation, with ${notable.battles} recorded close battles.`;this.paddockDramaNews=[detail,...this.paddockDramaNews].slice(0,12);this.addCareerMail('management','Paddock historian','A rivalry defines a generation',detail);}
  }
  driverPersonalityState(this: AppComponent, name:string):DriverPersonalityState {
    const saved=this.driverPersonalityStates[name];
    if(saved)return saved;
    const seed=this.hash(`driver-personality-state|${name}`);
    return {name,trust:50+(seed%9)-4,pressureResilience:50+((seed>>3)%9)-4,teamwork:50+((seed>>6)%9)-4,ambitionFlexibility:50+((seed>>9)%9)-4,changes:0,lastEventYear:this.seasonYear,lastShift:'Their long-term relationship with the team is still taking shape.'};
  }
  driverPersonality(this: AppComponent, name:string): string {
    const state=this.driverPersonalityState(name);
    if(state.teamwork>=72&&state.trust>=60)return 'The Team Player';
    if(state.pressureResilience<=32)return 'The Hothead';
    if(state.ambitionFlexibility<=32&&this.driverRelation(name).ambition==='championship')return 'The Ambitious Star';
    if(state.pressureResilience>=72&&state.trust>=55)return 'The Veteran';
    if(state.trust>=72&&state.teamwork<62)return 'The Perfectionist';
    if(state.ambitionFlexibility>=72&&state.pressureResilience>=55)return 'The Future Champion';
    return this.driverCharacterMix(name)[0].personality;
  }
  evolveDriverPersonality(this: AppComponent, name:string,kind:DriverMemoryEvent['kind'],impact:DriverMemoryEvent['impact']):void {
    const state=this.driverPersonalityStates[name]??{...this.driverPersonalityState(name)};
    const positive=impact==='positive',negative=impact==='negative';
    if(kind==='promise-kept'||kind==='driver-backed'||kind==='contract-renewed'){state.trust+=positive?5:negative?-4:0;state.teamwork+=positive?3:0;state.ambitionFlexibility+=positive?2:0;}
    else if(kind==='promise-broken'){state.trust-=negative?9:4;state.pressureResilience-=negative?4:0;state.teamwork-=negative?5:0;state.ambitionFlexibility-=negative?4:0;}
    else if(kind==='team-orders'){state.teamwork+=positive?4:negative?-5:0;state.trust+=positive?2:negative?-3:0;}
    else if(kind==='meeting'){state.trust+=positive?2:negative?-3:0;state.pressureResilience+=positive?1:negative?-2:0;state.ambitionFlexibility+=positive?2:negative?-2:0;}
    else if(kind==='agent-outcome'){state.trust+=positive?1:negative?-2:0;state.pressureResilience+=negative?-1:0;}
    for(const key of ['trust','pressureResilience','teamwork','ambitionFlexibility'] as const)state[key]=Math.max(0,Math.min(100,state[key]));
    state.changes=Math.min(500,state.changes+1);state.lastEventYear=this.seasonYear;
    state.lastShift=positive?'Recent support has strengthened their trust and/or teamwork.':negative?'Recent friction has made them more guarded or reactive.':'Recent discussions have left their outlook cautious rather than changed.';
    this.driverPersonalityStates[name]=state;
  }
  driverPersonalityEvolution(this: AppComponent, name:string):{trust:number;pressureResilience:number;teamwork:number;ambitionFlexibility:number;changes:number;lastEventYear:number;lastShift:string;current:string;base:string;changed:boolean} {
    const state=this.driverPersonalityState(name),base:string=this.driverCharacterMix(name)[0].personality,current=this.driverPersonality(name);
    return {...state,current,base,changed:current!==base||state.changes>=3};
  }
  rivalTeamPhilosophy(this: AppComponent, teamName:string): string {
    const philosophies=['Aggressive developer','Reliability-first operation','Regulation specialist','Driver-led team','Budget-conscious builder'];
    return philosophies[this.hash(`rival-philosophy|${teamName}`)%philosophies.length];
  }

  get retiredDriverLegends(): DriverCareerProfile[] { const self = this as unknown as AppComponent; return Object.values(self.driverCareerProfiles).filter(profile=>profile.retired).sort((a,b)=>(b.legacyTrust??0)-(a.legacyTrust??0)||b.seasons-a.seasons).slice(0,8); }
  get totalRivalDevelopment(): number { const self = this as unknown as AppComponent; return self.rivalPaddockCards.reduce((sum, team) => sum + team.development, 0); }
  /** The rival car bars zoom in on the range the grid actually covers, so a one-point gap is visible. */
  get rivalBarRange(): { min: number; max: number } { const self = this as unknown as AppComponent; const ratings = [...self.rivalPaddockCards.map(rival => rival.rating), self.effectiveConstructorRating]; return { min: Math.floor(Math.min(...ratings) - 2), max: Math.ceil(Math.max(...ratings) + 0.5) }; }
  rivalBarPercent(this: AppComponent, rating: number): number { const range = this.rivalBarRange; return Math.max(0, Math.min(100, (rating - range.min) / Math.max(1, range.max - range.min) * 100)); }
  rivalGapLabel(this: AppComponent, rating: number): string { const gap = Math.round((rating - this.effectiveConstructorRating) * 10) / 10; return gap === 0 ? 'level with you' : gap > 0 ? `${gap.toFixed(1)} ahead of you` : `${Math.abs(gap).toFixed(1)} behind you`; }
  get rivalPaddockCards(): RivalPaddockCard[] {
    const self = this as unknown as AppComponent;
    return self.constructors.filter(team => team.name !== self.selectedCareerConstructorName).map(team => {
      const profile = self.rivalTeamProfiles[team.name] ?? self.defaultRivalProfile(team.name, self.seasonYear);
      const focusLevel = profile[profile.focus];
      const regulationStatus = self.currentRegulation.year <= self.startSeason || profile.adaptedYear === self.currentRegulation.year ? 'Adapted' : 'Studying new rules';
      return {name:team.name,color:team.color,rating:self.rivalRating(team.name,team.rating),development:self.rivalRating(team.name,team.rating)-carDesign.carRating(self.carDesignOf(team.name),carDesign.noLevels()),focus:profile.focus,focusLevel,regulationStatus,budget:profile.budget,lastDecision:profile.lastDecision};
    }).sort((a,b)=>b.rating-a.rating || a.name.localeCompare(b.name));
  }
  get rivalTeamIntelligence(): {name:string;color:string;rating:number;development:number;developmentLabel:string;focus:UpgradeKey;focusLevel:number;regulationStatus:string;budget:number;lastDecision:string;drivers:string[];championshipPosition:number|null;points:number;previousPosition:number|null;boardStyle:string;boardExpectation:string;opportunity:string;risk:string}[] {
    const self = this as unknown as AppComponent;
    const previous=self.careerSeasonHistory.slice().sort((a,b)=>b.year-a.year)[0];
    const standings=self.constructorStandings.slice().sort((a,b)=>b.points-a.points);
    return self.rivalPaddockCards.map(team=>{
      const constructor=self.constructors.find(item=>item.name===team.name);
      const standingIndex=standings.findIndex(item=>item.name===team.name);
      const priorIndex=(previous?.constructorStandings??[]).slice().sort((a,b)=>b.points-a.points).findIndex(item=>item.name===team.name);
      const profile=self.rivalTeamProfiles[team.name]??self.defaultRivalProfile(team.name,self.seasonYear);
      const boardSeed=self.hash(`${self.careerSaveId}|${team.name}|board-personality`)%3;
      const boardStyle=['Patient builder','Demanding board','Commercial first'][boardSeed];
      const boardExpectation:ManagerObjective=team.rating>=90?'title':team.rating>=84?'top3':team.rating>=76?'top6':'top10';
      const development=Number((team.development||0).toFixed(1));
      const developmentLabel=development>=6?'Aggressive upgrades':development>=3?'Steady investment':development>0?'Early development':'Limited visible progress';
      const gap=team.rating-self.effectiveConstructorRating;
      const opportunity=team.budget>=18_000_000&&team.rating<86?'Strong resource base with room to turn investment into results.':gap>=5?'A faster car gives you a credible platform to fight near the front.':development>=4?'An active development trajectory could reward a long-term rebuild.':team.rating>=self.effectiveConstructorRating-3?'A competitive move with limited immediate performance risk.':'A rebuilding opportunity that may need patience and technical investment.';
      const risk=boardStyle==='Demanding board'&&team.rating<88?'High expectations may leave little time for a rebuild.':team.regulationStatus==='Studying new rules'?'Regulation adaptation is still in progress; early-season pace may be uncertain.':team.budget<10_000_000?'A comparatively tight development budget could restrict upgrades.':boardStyle==='Commercial first'?'Commercial stability may matter as much as pure championship results.':'Check whether the sporting objective matches the current car and resources.';
      return {name:team.name,color:team.color,rating:team.rating,development,developmentLabel,focus:team.focus,focusLevel:team.focusLevel,regulationStatus:team.regulationStatus,budget:team.budget,lastDecision:team.lastDecision,drivers:(constructor?.drivers??[]).map(driver=>driver.name),championshipPosition:standingIndex>=0?standingIndex+1:null,points:standingIndex>=0?standings[standingIndex].points:0,previousPosition:priorIndex>=0?priorIndex+1:null,boardStyle,boardExpectation:self.managerObjectiveLabel(boardExpectation),opportunity,risk};
    }).sort((a,b)=>(a.championshipPosition??99)-(b.championshipPosition??99)||b.rating-a.rating||a.name.localeCompare(b.name));
  }
  get rivalCompetitiveOrder(): {rank:number;name:string;color:string;rating:number;focus:string;regulationStatus:string;momentum:string;budget:number;lastDecision:string;positionChange:number|null}[] {
    const self = this as unknown as AppComponent;
    const prior=self.careerSeasonHistory.slice().sort((a,b)=>b.year-a.year)[0];
    const priorRows=(prior?.constructorStandings??[]).slice().sort((a,b)=>b.points-a.points);
    const currentRows=self.constructorStandings.slice().sort((a,b)=>b.points-a.points);
    const order=self.rivalPaddockCards.slice().sort((a,b)=>{const ai=currentRows.findIndex(row=>row.name===a.name),bi=currentRows.findIndex(row=>row.name===b.name);if(ai>=0&&bi>=0)return ai-bi;if(ai>=0)return -1;if(bi>=0)return 1;return b.rating-a.rating||a.name.localeCompare(b.name);});
    return order.map((team,index)=>{
      const oldIndex=priorRows.findIndex(row=>row.name===team.name);
      const currentIndex=currentRows.findIndex(row=>row.name===team.name);
      const profile=self.rivalTeamProfiles[team.name]??self.defaultRivalProfile(team.name,self.seasonYear);
      const priorRating=self.constructors.find(item=>item.name===team.name)?.rating??team.rating;
      const delta=team.rating-priorRating;
      const momentum=delta>=1.25?'Gaining ground':delta<=-0.5?'Losing ground':'Holding position';
      return {rank:index+1,name:team.name,color:team.color,rating:Math.round(team.rating*10)/10,focus:self.packageCategoryLabel(team.focus),regulationStatus:team.regulationStatus,momentum,budget:team.budget,lastDecision:team.lastDecision,positionChange:oldIndex>=0&&currentIndex>=0?oldIndex-currentIndex:null};
    });
  }
  get hallOfFameSeasons(): CareerSeasonRecord[] {
    const self = this as unknown as AppComponent;
    const archived=self.careerSeasonHistory.filter(record=>record&&Number.isFinite(record.year));
    if(self.completedRaces.length && self.seasonComplete && !archived.some(record=>record.year===self.seasonYear)) archived.push({year:self.seasonYear,racesCompleted:self.completedRaces.length,teamPoints:self.fantasyTotal,budgetAtFinish:self.careerBudget,finalPosition:self.finalFantasyStanding?.position??null,constructorStandings:self.championshipStandings.map(row=>({name:row.name,points:row.points})),driverStandings:self.driverStandings.map(row=>({name:row.name,team:row.team,points:row.points})),raceResults:self.completedRaces.map(race=>({round:race.round,name:race.name,winner:race.winner,winnerTeam:[...(race.results??[]),...(race.fantasyResults??[])].find(result=>result.name===race.winner)?.team,teamPoints:race.fantasyPoints,fastestLapDriver:[...(race.results??[]),...(race.fantasyResults??[])].find(result=>result.fastestLap)?.name,qualifyingResults:[...(race.qualifying??[]),...(race.fantasyQualifying??[])].map(result=>({name:result.name,position:result.position})),driverResults:[...(race.results??[]),...(race.fantasyResults??[])].map(result=>({name:result.name,position:result.position,points:result.points,status:result.status,fastestLap:!!result.fastestLap}))}))});
    return archived.sort((a,b)=>a.year-b.year);
  }
  get hallOfFameConstructorChampions(): {name:string;titles:number;years:number[]}[] { const self = this as unknown as AppComponent; return self.tallyChampions(season=>season.constructorStandings); }
  get hallOfFameDriverChampions(): {name:string;titles:number;years:number[]}[] { const self = this as unknown as AppComponent; return self.tallyChampions(season=>season.driverStandings); }
  get hallOfFameRaceWinners(): {name:string;wins:number;lastWinYear:number}[] {
    const self = this as unknown as AppComponent;
    const counts=new Map<string,{name:string;wins:number;lastWinYear:number}>();
    const seasons=self.hallOfFameSeasons;
    for(const season of seasons){for(const race of season.raceResults??[]){const name=(race.winner??'').replace(/\s*\(Your Team\)$/,'').trim();if(!name||name==='—')continue;const entry=counts.get(name)??{name,wins:0,lastWinYear:season.year};entry.wins++;entry.lastWinYear=Math.max(entry.lastWinYear,season.year);counts.set(name,entry);}}
    if(!seasons.some(season=>season.year===self.seasonYear)){for(const race of self.completedRaces){const name=(race.winner??'').replace(/\s*\(Your Team\)$/,'').trim();if(!name||name==='—')continue;const entry=counts.get(name)??{name,wins:0,lastWinYear:self.seasonYear};entry.wins++;entry.lastWinYear=Math.max(entry.lastWinYear,self.seasonYear);counts.set(name,entry);}}
    return [...counts.values()].sort((a,b)=>b.wins-a.wins||b.lastWinYear-a.lastWinYear||a.name.localeCompare(b.name));
  }
  get hallOfFameDriverPodiums(): {name:string;podiums:number}[] {
    const self = this as unknown as AppComponent;
    const counts=new Map<string,number>();
    for(const season of self.hallOfFameSeasons) for(const race of season.raceResults??[]) for(const result of race.driverResults??[]) if(result.position>=1&&result.position<=3) counts.set(result.name,(counts.get(result.name)??0)+1);
    return [...counts.entries()].map(([name,podiums])=>({name,podiums})).sort((a,b)=>b.podiums-a.podiums||a.name.localeCompare(b.name));
  }
  get hallOfFamePoles(): {name:string;poles:number}[] {
    const self = this as unknown as AppComponent;
    const counts=new Map<string,number>();
    for(const season of self.hallOfFameSeasons) for(const race of season.raceResults??[]) { const pole=race.qualifyingResults?.find(result=>result.position===1); if(pole?.name) counts.set(pole.name,(counts.get(pole.name)??0)+1); }
    return [...counts.entries()].map(([name,poles])=>({name,poles})).sort((a,b)=>b.poles-a.poles||a.name.localeCompare(b.name));
  }
  get hallOfFameFastestLaps(): {name:string;fastestLaps:number}[] {
    const self = this as unknown as AppComponent;
    const counts=new Map<string,number>();
    for(const season of self.hallOfFameSeasons) for(const race of season.raceResults??[]) { const name=race.fastestLapDriver??race.driverResults?.find(result=>result.fastestLap)?.name; if(name) counts.set(name,(counts.get(name)??0)+1); }
    return [...counts.entries()].map(([name,fastestLaps])=>({name,fastestLaps})).sort((a,b)=>b.fastestLaps-a.fastestLaps||a.name.localeCompare(b.name));
  }
  get hallOfFameConstructorWins(): {name:string;wins:number}[] {
    const self = this as unknown as AppComponent;
    const counts=new Map<string,number>();
    for(const season of self.hallOfFameSeasons) for(const race of season.raceResults??[]) { const team=race.winnerTeam; if(team) counts.set(team,(counts.get(team)??0)+1); }
    return [...counts.entries()].map(([name,wins])=>({name,wins})).sort((a,b)=>b.wins-a.wins||a.name.localeCompare(b.name));
  }
  get hallOfFameDriverRivalries(): {driverA:string;driverB:string;score:number;battles:number;events:number;tension:number;respect:number;teams:string;latestStory:string;years:number[]}[] {
    const self = this as unknown as AppComponent;
    return Object.values(self.paddockDriverRelationships).map(pair => {
      const history=pair.history||[];
      const years=[...new Set(history.map(item=>item.year))].sort((a,b)=>a-b);
      const score=Math.round(pair.battles*5+pair.events*2+pair.tension*0.35+pair.respect*0.15);
      return {driverA:pair.driverA,driverB:pair.driverB,score,battles:pair.battles,events:pair.events,tension:pair.tension,respect:pair.respect,teams:`${pair.teamA} / ${pair.teamB}`,latestStory:pair.latestStory,years};
    }).filter(pair=>pair.battles>=2||pair.events>=3).sort((a,b)=>b.score-a.score||b.battles-a.battles).slice(0,8);
  }
  get hallOfFameBestTeamSeason(): {year:number;points:number;positionLabel:string}|null {
    const self = this as unknown as AppComponent;
    const best=self.hallOfFameSeasons.filter(record=>record.racesCompleted>0).sort((a,b)=>b.teamPoints-a.teamPoints||a.year-b.year)[0];
    return best?{year:best.year,points:best.teamPoints,positionLabel:best.finalPosition?`P${best.finalPosition}`:'unclassified'}:null;
  }
  get rivalTeamStrategyProfiles(): {name:string;philosophy:string;technicalPlan:string;financialApproach:string;driverApproach:string;academyApproach:string;reaction:string;commercialReputation:number;sponsorPortfolio:string;sponsorValue:number}[] {
    const self = this as unknown as AppComponent;
    return self.constructors.filter(team=>team.name!==self.selectedCareerConstructorName).map(team=>{
      const philosophy=self.rivalTeamPhilosophy(team.name);
      const profile=self.rivalTeamProfiles[team.name]??self.defaultRivalProfile(team.name,self.seasonYear);
      const previous=self.careerSeasonHistory.filter(season=>season.year<self.seasonYear).sort((a,b)=>b.year-a.year)[0];
      const position=(previous?.constructorStandings??[]).sort((a,b)=>b.points-a.points).findIndex(row=>row.name===team.name)+1;
      const plans:Record<string,{technicalPlan:string;financialApproach:string;driverApproach:string;academyApproach:string}>={
        'Aggressive developer':{technicalPlan:'High-upside aero and chassis packages',financialApproach:'Spend assertively to chase performance',driverApproach:'Attract proven pace and accept higher salary risk',academyApproach:'Promote only when a prospect is immediately competitive'},
        'Reliability-first operation':{technicalPlan:'Durability, mechanical consistency and low failure risk',financialApproach:'Protect resources for dependable operations',driverApproach:'Prefer consistent, low-error drivers',academyApproach:'Develop prospects gradually through reserve roles'},
        'Regulation specialist':{technicalPlan:'Prepare early for major technical rule changes',financialApproach:'Reserve capital for adaptation windows',driverApproach:'Prioritise feedback and technical understanding',academyApproach:'Use academy talent when it fits the new technical era'},
        'Driver-led team':{technicalPlan:'Shape chassis direction around driver feedback',financialApproach:'Invest where it improves driver confidence and performance',driverApproach:'Build around a clear lead driver',academyApproach:'Develop a long-term successor for the lead seat'},
        'Budget-conscious builder':{technicalPlan:'Target efficient upgrades with measurable returns',financialApproach:'Preserve cash and avoid expensive development races',driverApproach:'Seek value contracts and emerging talent',academyApproach:'Give academy graduates a realistic route to the grid'}
      };
      const plan=plans[philosophy];
      const reaction=position===0?'No archived championship position yet':position<=3?'Defend a front-running position':position>=7?'Board expects a recovery campaign':'Maintain steady progress';
      const sponsors=self.rivalSponsorPortfolios[team.name]??[];const commercialReputation=self.rivalSponsorReputation[team.name]??50;return {name:team.name,philosophy,technicalPlan:plan.technicalPlan,financialApproach:plan.financialApproach,driverApproach:plan.driverApproach,academyApproach:plan.academyApproach,reaction:`${reaction} · Current R&D focus: ${self.packageCategoryLabel(profile.focus)}`,commercialReputation,sponsorPortfolio:sponsors.map(deal=>`${deal.brand} (${deal.category})`).join(' · ')||'No active commercial partners',sponsorValue:sponsors.reduce((sum,deal)=>sum+deal.annualValue,0)};
    }).sort((a,b)=>a.name.localeCompare(b.name));
  }
  get effectiveConstructorRating(): number { const self = this as unknown as AppComponent; return self.managedTeamRating(self.selectedCareerConstructor?.rating ?? 0); }
  get rivalConstructor(): {name:string;points:number} | null {
    const self = this as unknown as AppComponent;
    const rows = self.constructorStandings;
    if (!rows.length) return null;
    return [...rows].sort((a,b) => Math.abs(a.points - self.fantasyTotal) - Math.abs(b.points - self.fantasyTotal))[0] ?? null;
  }
}
