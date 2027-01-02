import { RECURRING_INJURY } from '../domain/driver-injuries';
import * as driverMarket from '../domain/driver-market';
import * as marketSeats from '../domain/market-seats';
import { unusedDriverName } from '../domain/driver-names';
import { scoutNote } from '../domain/driver-character';
import { careerPathHint, rookiePotential } from '../domain/driver-ageing';
import * as finance from '../domain/finance';
import * as pricing from '../domain/pricing';
import * as contractNegotiation from '../domain/contract-negotiation';
import type {
  Driver,
  Constructor,
  Race,
  CareerChronicleEntry,
  CareerSeasonRecord,
  CareerMarketDriver,
  MarketCompetingOffer,
  MarketNegotiationTalk,
  PreContractAgreement,
  DriverScoutReport,
  CareerScout,
  ScoutCandidate,
  DriverAttributeKey,
} from '../app.models';
import * as managerRules from '../domain/manager';
import type { AppComponent } from '../app.component';

/**
 * Driver market, transfer window, scouting department and driver comparison.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class DriverMarketFeature {
  captureOriginalConstructorLineups(this: AppComponent): void { this.originalConstructorLineups = Object.fromEntries(this.constructors.map(team => [team.name, team.drivers.map(driver => ({...driver})) as [Driver,Driver]])); }
  resetConstructorLineups(this: AppComponent): void { for (const team of this.constructors) { const original = this.originalConstructorLineups[team.name]; if (original) team.drivers = original.map(driver => ({...driver,team:team.name})) as [Driver,Driver]; } }
  restoreConstructorLineups(this: AppComponent, saved: any): void { if (!Array.isArray(saved)) return; for (const row of saved) { if (!row || typeof row.name !== 'string' || !Array.isArray(row.drivers) || row.drivers.length !== 2) continue; const team = this.constructors.find(item => item.name === row.name); if (!team) continue; const drivers = row.drivers.filter((driver:any) => driver && typeof driver.name === 'string' && Number.isFinite(driver.rating)).slice(0,2); if (drivers.length === 2) team.drivers = drivers.map((driver:any) => ({name:driver.name,rating:Math.max(40,Math.min(99,Math.round(driver.rating))),team:team.name})) as [Driver,Driver]; } this.repairDuplicateLineupDrivers(); }
  /**
   * Saves made while finished rival injury covers kept re-running can hold the same driver in two seats.
   * Each later copy is replaced by a driver from that team's original lineup who is not racing anywhere,
   * or else by the best free agent.
   */
  repairDuplicateLineupDrivers(this: AppComponent): void {
    const seen = new Set<string>();
    for (const team of this.constructors) {
      team.drivers.forEach((driver, seat) => {
        if (!seen.has(driver.name)) { seen.add(driver.name); return; }
        const racing = new Set(this.constructors.flatMap(item => item.drivers.map(other => other.name)));
        const original = (this.originalConstructorLineups[team.name] ?? []).find(candidate => !racing.has(candidate.name) && !this.driverCareerProfile(candidate.name).retired);
        const freeAgent = this.careerDriverMarket.filter(item => item.currentTeam === 'Free Agent' && !racing.has(item.name) && !this.driverCareerProfile(item.name).retired).sort((x, y) => y.rating - x.rating)[0];
        const replacement = original ? { name: original.name, rating: original.rating } : freeAgent ? { name: freeAgent.name, rating: freeAgent.rating } : null;
        if (!replacement) return;
        team.drivers[seat] = { ...replacement, team: team.name };
        if (!original && freeAgent) freeAgent.currentTeam = team.name;
        seen.add(replacement.name);
      });
    }
  }
  marketSalary(this: AppComponent, rating: number): number { return pricing.salaryForRating(rating); }
  // ---- How often rival drivers move ------------------------------------------------------------------------------
  // In real F1 two or three drivers change team in a winter, some winters none (2024) and some many (2025),
  // and the driver a top team is built around stays for years. These rules keep the rival grid that calm.

  /** The stronger driver of a rival team: the one the team is built around. */
  rivalTeamLeader(this: AppComponent, team: Constructor): string {
    return [...team.drivers].sort((a, b) => b.rating - a.rating)[0]?.name ?? '';
  }

  /** The leader of one of the four strongest rival teams. Like Verstappen, Leclerc or Norris, he signs long deals and stays. */
  isProtectedLeader(this: AppComponent, name: string): boolean {
    const ranked = [...this.constructors].sort((a, b) => b.rating - a.rating);
    const index = ranked.findIndex(team => team.name !== this.selectedCareerConstructorName && team.drivers.some(driver => driver.name === name));
    return index >= 0 && index <= 3 && this.rivalTeamLeader(ranked[index]) === name;
  }

  /** Whether this rival driver leads his team. */
  leadsRivalTeam(this: AppComponent, name: string): boolean {
    const team = this.constructors.find(item => item.name !== this.selectedCareerConstructorName && item.drivers.some(driver => driver.name === name));
    return !!team && this.rivalTeamLeader(team) === name;
  }

  /** Contract length in seasons for a rival driver: a leader signs for three to five seasons, a second driver for one or two. */
  rivalContractYears(this: AppComponent, team: Constructor, name: string, key: string): number {
    // Reads the profile without creating one: while the market is first set up, profiles are made later with the right potential.
    const age = Number(this.driverCareerProfiles[name]?.age) || 27;
    const seed = this.hash(`${this.careerSaveId}|${key}|${team.name}|${name}|contract-years`);
    if (this.rivalTeamLeader(team) === name) return age >= 35 ? 2 : 3 + (seed % 3 === 0 ? 1 : 0) + (age <= 25 && (seed >> 3) % 2 ? 1 : 0);
    return age >= 34 ? 1 : 1 + (seed % 2);
  }

  /** How many seats rival teams change by choice this winter: usually two or three, a calm winter now and then, a busy one sometimes. */
  rivalMoveBudget(this: AppComponent, year: number): number {
    const roll = this.hash(`${this.careerSaveId}|${year}|rival-move-budget`) % 100;
    return roll < 12 ? 0 : roll < 30 ? 1 : roll < 62 ? 2 : roll < 88 ? 3 : 5;
  }

  /** The drivers without a team when a career starts. The same career id always gives the same drivers. */
  startingFreeAgents(this: AppComponent, saveId: string, known: readonly string[]): CareerMarketDriver[] {
    const agents: CareerMarketDriver[] = [];
    const firstNames = ['Alex','Mateo','Theo','Nico','Luca','Rafael','Jamie','Elias','Noah','Milan','Arthur','Enzo'];
    const lastNames = ['Moreau','Keller','Novak','Silva','Bennett','Laurent','Kovac','Costa','Meyer','Sato','Lind','Rossi'];
    for (let i=0;i<8;i++) {
      const seed = this.hash(`${saveId}|academy-market|${i}`);
      const name = `${firstNames[seed % firstNames.length]} ${lastNames[(seed >>> 5) % lastNames.length]}`;
      if (known.includes(name) || agents.some(driver => driver.name === name)) continue;
      const rating = 70 + ((seed >>> 10) % 13);
      const salary = this.marketSalary(rating);
      agents.push({id:`market-free-${i}-${name.toLowerCase().replace(/[^a-z0-9]+/g,'-')}`,name,rating,potential:Math.min(98,rating + 8 + ((seed >>> 16) % 12)),currentTeam:'Free Agent',annualSalary:salary,signingBonus:Math.round(salary * 0.12),racesRemaining:0});
    }
    return agents;
  }
  seedCareerDriverMarket(this: AppComponent): void {
    const currentNames = new Set(this.fantasyDriverAssets.map(driver => driver.displayName || driver.name));
    this.careerDriverMarket = [];
    for (const team of this.constructors) for (const driver of team.drivers) {
      if (team.name === this.selectedCareerConstructorName || currentNames.has(driver.name)) continue;
      const seed = this.hash(`${this.careerSaveId}|driver-market|${driver.name}`);
      const salary = this.marketSalary(driver.rating);
      this.careerDriverMarket.push({id:`market-${driver.name.toLowerCase().replace(/[^a-z0-9]+/g,'-')}`,name:driver.name,rating:driver.rating,potential:Math.min(99,driver.rating + 2 + seed % 9),currentTeam:team.name,annualSalary:salary,signingBonus:Math.round(salary * 0.15),racesRemaining:this.seasonRaceCount*Math.max(1,this.rivalContractYears(team,driver.name,'start')-(seed%2))});
    }
    this.driverMarketSequence = 0;
    const known = [...currentNames, ...this.careerDriverMarket.map(driver => driver.name), ...this.parkedDriverNames(), ...(this.parkedLeagues?.f1.reserves ?? []).map(driver => driver.name)];
    this.careerDriverMarket.push(...this.startingFreeAgents(this.careerSaveId, known));
    this.driverMarketNews = [`${this.seasonYear} driver market opened. Rival contracts, free agents and academy prospects are available for review.`];
  }
  /** A rival that loses a driver to another team signs the best driver who is free. */
  fillVacatedSeat(this: AppComponent, team:Constructor, leaver:string, year:number, exclude=''):void {
    const seat=team.drivers.findIndex(driver=>driver.name===leaver);
    const seats=this.raceSeats();
    const replacement=this.careerDriverMarket.filter(item=>item.currentTeam==='Free Agent'&&item.name!==exclude&&!seats.has(item.name)&&!this.driverCareerProfile(item.name).retired).sort((a,b)=>this.aiDriverMarketScore(b)-this.aiDriverMarketScore(a)||a.name.localeCompare(b.name))[0];
    if(seat<0||!replacement)return;
    team.drivers[seat]={name:replacement.name,rating:replacement.rating,team:team.name};
    replacement.currentTeam=team.name;replacement.racesRemaining=this.seasonRaceCount*2;
    this.driverTransferHistory.unshift({year,driver:replacement.name,from:'Free Agent',to:team.name,rating:replacement.rating,reason:`replaces ${leaver}`});
  }
  resolveRivalOffseasonTransferWindow(this: AppComponent):void {
    const targetYear=this.seasonYear+1;
    const marker=`Rival transfer window: ${targetYear}`;
    if(this.driverMarketNews.some(item=>item.includes(marker)))return;
    // Deals rival teams made during the season come first, and count towards this winter's changes.
    const agreedEarlier=this.agentTalks.rivalDeals.filter(deal=>deal.year===targetYear).length;
    this.applyRivalDriverDeals(targetYear);
    const budget=Math.max(0,this.rivalMoveBudget(targetYear)-agreedEarlier);
    // The winter break heals everyone, so stand-ins hand their seats back before teams change drivers.
    this.driverHealthStatuses={};
    for(const cover of this.rivalEmergencyCoverLog)if(cover.roundsRemaining>0)this.finishRivalEmergencyCover(cover);
    const userTeam=this.selectedCareerConstructorName;
    const rivals=this.constructors.filter(team=>team.name!==userTeam);
    const moves:string[]=[];
    const used=new Set<string>();
    const teamStrength=(team:any)=>Math.round(team.drivers.reduce((sum:number,d:any)=>sum+(Number(d.rating)||0),0)/Math.max(1,team.drivers.length));
    for(const team of [...rivals].sort((a,b)=>teamStrength(a)-teamStrength(b))){
      if(moves.length>=budget)break;
      if(!Array.isArray(team.drivers)||team.drivers.length<2)continue;
      const weakest=[...team.drivers].sort((a,b)=>a.rating-b.rating)[0];
      // A driver who has signed with you for next season stays put until he joins you.
      const signedWithYou=(name:string)=>this.preContractAgreements.some(item=>item.status==='pending'&&item.driverName===name);
      if(signedWithYou(weakest.name))continue;
      const rosterAverage=teamStrength(team);
      const incumbent=this.careerDriverMarket.find(item=>item.name===weakest.name);
      const incumbentRelation=this.driverRelation(weakest.name);
      const incumbentContract=this.driverContracts[weakest.name];
      const incumbentHasSecurity=(incumbent?.racesRemaining||0)>this.seasonRaceCount;
      const renewalRoll=this.hash(`${this.careerSaveId}|${team.name}|${weakest.name}|${targetYear}|renewal-choice`)%100;
      const loyaltyRetention=Math.max(0,Math.min(35,Math.round((incumbentRelation.loyalty-50)*0.45)));
      const retentionChance=Math.max(18,Math.min(90,42+loyaltyRetention+(incumbentHasSecurity?22:0)+((incumbentContract?.termYears??0)>=3?8:0)+(weakest.rating>=rosterAverage-2?12:0)+(this.recurringInjury(weakest.name)?RECURRING_INJURY.renewalChance:0)));
      const candidatePool=this.careerDriverMarket.filter(item=>
        !used.has(item.name)&&!signedWithYou(item.name)&&item.currentTeam!==userTeam&&item.currentTeam!==team.name&&
        // A top team's leader stays; another team's leader only moves to a clearly faster car.
        !this.isProtectedLeader(item.name)&&!(this.leadsRivalTeam(item.name)&&this.carGapToBest(team.name)>this.carGapToBest(item.currentTeam)-0.3)&&
        (item.currentTeam==='Free Agent'||(item.racesRemaining>0&&item.racesRemaining<=this.seasonRaceCount))&&
        !this.driverAlreadyOnMyTeam(item)&&!this.driverCareerProfile(item.name).retired&&
        item.rating>=weakest.rating+2&&
        // Nobody under contract moves to a slower car.
        (item.currentTeam==='Free Agent'||this.carGapToBest(item.currentTeam)+1>=this.carGapToBest(team.name))&&
        !driverMarket.transferRefusal({driverRating:item.rating,carGap:this.carGapToBest(team.name),teammateRating:Math.max(0,...team.drivers.filter(driver=>driver.name!==weakest.name).map(driver=>driver.rating)),feud:team.drivers.some(driver=>driver.name!==weakest.name&&this.driverBond(item.name,driver.name)?.level==='hostile')})
      ).map(item=>{
        const relation=this.driverRelation(item.name);
        const agent=this.driverAgentProfile(item.name);
        const sportingFit=(item.rating-weakest.rating)*2.8+Math.max(0,item.potential-item.rating)*0.45;
        const salaryPressure=Math.max(0,item.annualSalary-this.marketSalary(Math.max(weakest.rating,rosterAverage))*1.45)/1000000*2.2;
        const loyaltyPenalty=item.currentTeam!=='Free Agent'?Math.max(0,relation.loyalty-55)*0.22:0;
        const ambitionFit=relation.ambition==='championship'&&teamStrength(team)<85? -3:0;
        const interestBonus=Math.min(8,agent.rivalInterest*0.08);
        const injuryRisk=this.recurringInjury(item.name)?RECURRING_INJURY.signingScore:0;
        const score=sportingFit+interestBonus+ambitionFit-salaryPressure-loyaltyPenalty+injuryRisk;
        return {item,score};
      }).sort((a,b)=>b.score-a.score||b.item.rating-a.item.rating||a.item.name.localeCompare(b.item.name));
      const best=candidatePool[0];
      if(!best||best.score<5)continue;
      const decisionRoll=this.hash(`${this.careerSaveId}|${team.name}|${best.item.name}|${targetYear}|market-decision`)%100;
      const ambitionFactor=Math.max(-8,Math.min(10,Math.round((best.item.rating-rosterAverage)*0.7)));
      const moveChance=Math.max(12,Math.min(78,36+ambitionFactor+(best.item.currentTeam==='Free Agent'?12:0)-loyaltyRetention-(incumbentHasSecurity?18:0)));
      if(decisionRoll>=moveChance)continue;
      if(renewalRoll<retentionChance&&weakest.rating>=best.item.rating-3)continue;
      const seat=team.drivers.findIndex(driver=>driver.name===weakest.name);
      if(seat<0)continue;
      const candidate=best.item;
      const fromTeam=candidate.currentTeam;
      const oldMarket=this.careerDriverMarket.find(item=>item.name===weakest.name);
      team.drivers[seat]={name:candidate.name,rating:candidate.rating,team:team.name};
      candidate.currentTeam=team.name;
      candidate.racesRemaining=this.seasonRaceCount*this.rivalContractYears(team,candidate.name,`move-${targetYear}`);
      candidate.annualSalary=Math.max(candidate.annualSalary,Math.round((candidate.rating*55_000)/25_000)*25_000);
      if(oldMarket){oldMarket.currentTeam='Free Agent';oldMarket.racesRemaining=0;}
      else this.careerDriverMarket.push({id:`rival-out-${targetYear}-${weakest.name.toLowerCase().replace(/[^a-z0-9]+/g,'-')}`,name:weakest.name,rating:weakest.rating,potential:Math.min(99,weakest.rating+5),currentTeam:'Free Agent',annualSalary:this.marketSalary(weakest.rating),signingBonus:Math.round(this.marketSalary(weakest.rating)*0.12),racesRemaining:0});
      used.add(candidate.name);
      const leftTeam=rivals.find(item=>item.name===fromTeam);
      if(leftTeam)this.fillVacatedSeat(leftTeam,candidate.name,targetYear);
      this.driverTransferHistory.unshift({year:targetYear,driver:candidate.name,from:fromTeam,to:team.name,rating:candidate.rating,reason:fromTeam==='Free Agent'?'free-agent signing':'sporting upgrade'});
      this.driverTransferHistory.unshift({year:targetYear,driver:weakest.name,from:team.name,to:'Free Agent',rating:weakest.rating,reason:`seat lost to ${candidate.name}`});
      moves.push(`${team.name} signed ${candidate.name} (${candidate.rating} OVR) after weighing sporting gains, salary pressure and driver loyalty; ${weakest.name} enters free agency.`);
    }
    // Renewal and succession decisions happen for teams that did not make a transfer.
    // Teams with an expiring contract can retain a trusted incumbent rather than enter the market by default.
    const renewed:string[]=[];
    for(const team of rivals){
      if(moves.some(move=>move.startsWith(`${team.name} signed `)))continue;
      for(const driver of team.drivers){
        const market=this.careerDriverMarket.find(item=>item.name===driver.name&&item.currentTeam===team.name);
        const contract=this.driverContracts[driver.name];
        const remaining=market?.racesRemaining??contract?.racesRemaining??0;
        if(remaining>this.seasonRaceCount)continue;
        const relation=this.driverRelation(driver.name);
        const profile=this.driverCareerProfile(driver.name);
        const seed=this.hash(`${this.careerSaveId}|${targetYear}|${team.name}|${driver.name}|renewal`)%100;
        const age=Number(profile.age)||27;
        const renewalChance=Math.max(22,Math.min(91,48+Math.round((relation.loyalty-50)*0.45)+(driver.rating>=teamStrength(team)-2?12:0)+(age<=24?8:age>=34?-10:0)-(profile.retired?100:0)));
        if(seed>=renewalChance||profile.retired)continue;
        const years=this.rivalContractYears(team,driver.name,`renew-${targetYear}`);
        const salary=Math.round(Math.max(market?.annualSalary||0,this.marketSalary(driver.rating))*(driver.rating>=88?1.08:1.04)/100_000)*100_000;
        this.driverContracts[driver.name]={driverName:driver.name,annualSalary:salary,racesRemaining:this.seasonRaceCount*years,originalTermRaces:this.seasonRaceCount*years,renewals:(contract?.renewals||0)+1,termYears:years,contractEndYear:targetYear+years-1};
        if(market){market.annualSalary=salary;market.racesRemaining=this.seasonRaceCount*years;}
        renewed.push(`${team.name} renewed ${driver.name} for ${years} season${years===1?'':'s'} after reviewing loyalty, age and sporting value.`);
      }
    }
    if(renewed.length){
      moves.push(...renewed.slice(0,4));
      for(const story of renewed.slice(0,4)){
        this.driverMarketNews=[story,...this.driverMarketNews].slice(0,15);
        this.driverTransferHistory.unshift({year:targetYear,driver:story.match(/renewed (.+?) for/)?.[1]||'Unknown driver',from:story.split(' renewed')[0],to:story.split(' renewed')[0],rating:this.careerDriverMarket.find(item=>item.name===(story.match(/renewed (.+?) for/)?.[1]||''))?.rating||0,reason:'contract renewal'});
      }
    }
    const successionNotes:string[]=[];
    const promotions:string[]=[];
    for(const team of rivals){
      if(moves.some(move=>move.startsWith(`${team.name} signed `)))continue;
      const weakest=[...team.drivers].sort((a,b)=>a.rating-b.rating)[0];
      const prospect=this.rivalAcademyProspects.filter(item=>item.team===team.name&&item.age>=19&&item.rating>=weakest.rating-1&&!this.raceSeats().has(item.name)).sort((a,b)=>(b.rating+(b.potential-b.rating)*0.25)-(a.rating+(a.potential-a.rating)*0.25))[0];
      if(!prospect)continue;
      const successionRoll=this.hash(`${this.careerSaveId}|${targetYear}|${team.name}|${prospect.id}|succession`)%100;
      // A mature prospect can earn a real seat; the remaining cases stay as plans rather than instant promotions.
      if(successionRoll<8){
        const seat=team.drivers.findIndex(driver=>driver.name===weakest.name);
        if(seat<0)continue;
        team.drivers[seat]={name:prospect.name,rating:prospect.rating,team:team.name};
        this.driverCareerProfile(prospect.name).age=prospect.age;this.driverCareerProfile(prospect.name).potential=prospect.potential;
        const displaced=this.careerDriverMarket.find(item=>item.name===weakest.name);
        if(displaced){displaced.currentTeam='Free Agent';displaced.racesRemaining=0;}
        else this.careerDriverMarket.push({id:`rival-graduate-out-${targetYear}-${weakest.name.toLowerCase().replace(/[^a-z0-9]+/g,'-')}`,name:weakest.name,rating:weakest.rating,potential:this.driverCareerProfile(weakest.name).potential,currentTeam:'Free Agent',annualSalary:this.marketSalary(weakest.rating),signingBonus:Math.round(this.marketSalary(weakest.rating)*0.12),racesRemaining:0});
        this.careerDriverMarket=this.careerDriverMarket.filter(item=>item.name!==prospect.name);
        this.careerDriverMarket.push({id:`rival-graduate-${targetYear}-${prospect.id}`,name:prospect.name,rating:prospect.rating,potential:prospect.potential,currentTeam:team.name,annualSalary:this.marketSalary(prospect.rating),signingBonus:0,racesRemaining:this.seasonRaceCount*2});
        this.driverContracts[prospect.name]={driverName:prospect.name,annualSalary:this.marketSalary(prospect.rating),racesRemaining:this.seasonRaceCount*2,originalTermRaces:this.seasonRaceCount*2,renewals:0,termYears:2,contractEndYear:targetYear+1};
        this.driverTransferHistory.unshift({year:targetYear,driver:prospect.name,from:`${team.name} Academy`,to:team.name,rating:prospect.rating,reason:'academy promotion'});
        this.driverTransferHistory.unshift({year:targetYear,driver:weakest.name,from:team.name,to:'Free Agent',rating:weakest.rating,reason:`seat opened for academy graduate ${prospect.name}`});
        this.rivalAcademyProspects=this.rivalAcademyProspects.filter(item=>item.id!==prospect.id);
        const story=`${team.name} promoted academy graduate ${prospect.name} (${prospect.rating} rating, ${prospect.potential} potential) into the race line-up; ${weakest.name} enters free agency.`;
        promotions.push(story);
      } else if(successionRoll<40){
        successionNotes.push(`${team.name} are assessing academy graduate ${prospect.name} (${prospect.rating} rating, ${prospect.potential} potential) as a succession option for ${weakest.name}'s seat.`);
      }
    }
    if(promotions.length){
      moves.push(...promotions.slice(0,3));
      this.driverMarketNews=[...promotions,...this.driverMarketNews].slice(0,15);
      for(const story of promotions.slice(0,3))this.addCareerMail('management','Driver market','Academy graduate promoted to F1',story);
    }
    const summary=moves.length?`${marker}: ${moves.join(' ')}`:`${marker}: most teams retained their line-ups; no move offered a convincing balance of performance, contract security and salary value.`;
    this.driverMarketNews=[...successionNotes.map(note=>`Succession planning: ${note}`),summary,...this.driverMarketNews].slice(0,15);
    this.driverTransferHistory=this.driverTransferHistory.slice(0,100);
    if(moves.length){this.careerChronicle.unshift({year:targetYear,category:'market',title:'Rival driver transfer window',detail:summary} as any);this.careerChronicle=this.careerChronicle.slice(0,100);}
    for(const note of successionNotes.slice(0,3))this.careerCalendarNews.unshift({date:this.careerCalendarDateIso,title:'Rival succession planning',detail:note,kind:'market'});
    this.careerCalendarNews.unshift({date:this.careerCalendarDateIso,title:'Rival transfer window',detail:summary,kind:'market'});
    this.addCareerMail('management','Paddock intelligence','Rival transfer window resolved',summary);
  }
  suggestedDriverSuccessionSeat(this: AppComponent):0|1 { const candidates=this.fantasyDriverAssets.map((asset,index)=>({index,remaining:this.contractState(asset).racesRemaining})).filter(item=>item.remaining<=this.seasonRaceCount&&!this.seatSignedForNextSeason(item.index)).sort((a,b)=>a.remaining-b.remaining||a.index-b.index);return (candidates[0]?.index??this.selectedDriverSeat) as 0|1; }
  driverSuccessionSeatName(this: AppComponent):string { const asset=this.fantasyDriverAssets[this.marketNegotiationSeat];return asset?(asset.displayName||asset.name):'the selected seat'; }
  marketNegotiationSeatNeedsSuccession(this: AppComponent):boolean { const asset=this.fantasyDriverAssets[this.marketNegotiationSeat];return !!asset&&this.contractState(asset).racesRemaining<=this.seasonRaceCount; }
  /** How many car-rating points a team's car is behind the best car of this moment. */
  carGapToBest(this: AppComponent, teamName: string): number {
    const rating = (team: { name: string; rating: number }) => team.name === this.selectedCareerConstructorName ? this.managedTeamRating(team.rating) : this.rivalRating(team.name, team.rating);
    const team = this.constructors.find(item => item.name === teamName);
    return team ? Math.max(...this.constructors.map(rating)) - rating(team) : 0;
  }
  /** Why a driver does not want this seat in your team, or an empty text when they will talk. */
  marketDriverRefusal(this: AppComponent, driver: CareerMarketDriver, seat: number): string {
    if (this.comebackEnding(driver.name) === 'open') return '';
    const teammate = this.fantasyDriverAssets[seat === 0 ? 1 : 0];
    const refusal = driverMarket.transferRefusal({driverRating:driver.rating,carGap:this.carGapToBest(this.selectedCareerConstructorName),teammateRating:teammate?.rating ?? 0,feud:!!teammate && this.driverBond(driver.name, teammate.displayName || teammate.name)?.level === 'hostile'});
    if (refusal === 'feud') return `${driver.name} cannot stand ${teammate.displayName || teammate.name} and refuses to be their teammate.`;
    if (refusal === 'car') return `${driver.name} wants a faster car than yours. Close the gap to the best team first.`;
    return refusal === 'teammate' ? `${driver.name} does not want to share a team with ${teammate.displayName || teammate.name}.` : '';
  }
  /** Between race weekends you can talk to anyone. In the winter free agents can agree to join for the new season. */
  canOpenMarketTalks(this: AppComponent, driver:CareerMarketDriver):boolean { return this.canManageTeamOrders||(this.offseasonActive&&!this.careerDismissed&&driver.currentTeam==='Free Agent'); }
  /** A driver without a team during the season: he can take a seat as soon as you agree. */
  canJoinAtOnce(this: AppComponent, driver:CareerMarketDriver):boolean { return driver.currentTeam==='Free Agent'&&!this.offseasonActive; }
  /** Who joins at once takes the seat you chose; anyone else the seat whose contract ends first. */
  marketTalkSeat(this: AppComponent, driver:CareerMarketDriver):0|1 { return this.canJoinAtOnce(driver)?this.marketNegotiationSeat:this.suggestedDriverSuccessionSeat(); }
  startMarketNegotiation(this: AppComponent, driver:CareerMarketDriver):void { const blocked=this.agentTalkBlock(driver.name);if(blocked){this.ownerTalkedTo(driver.name);this.showTalkToast(blocked);return;} const target=this.careerDriverMarket.find(item=>item.id===driver.id);if(target){const refusal=this.marketDriverRefusal(target,this.marketTalkSeat(target));if(refusal){this.ownerTalkedTo(target.name);this.toast=refusal;setTimeout(()=>this.toast='',4000);return;}}if(!target||!this.canOpenMarketTalks(target)||this.liveRaceActive||this.pendingRace||this.qualifyingRound===this.nextRound||!!this.qualifyingStage){this.toast=this.offseasonActive?'Drivers under contract can only be approached once the new season has started.':'Market talks are only available between race weekends.';setTimeout(()=>this.toast='',4000);return;}if(this.contractTalkCooldowns[`market|${target.name}`]===`${this.seasonYear}-${this.nextRound}`){this.toast=`${target.name}'s agent ended the last talks and will not negotiate again until after the next race weekend.`;return;}this.marketNegotiationSeat=this.marketTalkSeat(target);this.marketNegotiationTalk=null;this.marketNegotiationDriverId=target.id;this.marketNegotiationApproach='competitive';this.marketNegotiationOfferAnnual=contractNegotiation.roundSalary(target.annualSalary*0.9);this.marketNegotiationYears=2;this.marketNegotiationCounterAnnual=0;this.marketNegotiationRole='equal';this.marketNegotiationBonusPct=10;this.marketNegotiationTarget='podium';this.marketNegotiationDevelopmentPromise='none';this.marketNegotiationExitClause='none';this.marketNegotiationRaceStartGuarantee='none';this.marketNegotiationUpgradePriority='shared';this.marketNegotiationNumberOnePath='none';this.marketNegotiationCompetingOffers=[];this.marketNegotiationExclusiveUntilRound=target.currentTeam!=='Free Agent'&&target.racesRemaining>0&&target.racesRemaining<=this.seasonRaceCount?this.nextRound:0;this.marketNegotiationStep='offer';this.activeTab='market';setTimeout(()=>document.querySelector('.market-negotiation-panel')?.scrollIntoView({behavior:'smooth',block:'start'}));const agent=this.driverAgentProfile(target.name);agent.lastContactYear=this.seasonYear;agent.lastContactRound=this.nextRound;this.ownerTalkedTo(target.name);this.marketNegotiationMessage=target.currentTeam==='Free Agent'?`${target.name} is available immediately. Their representative wants a clear sporting role and a credible salary package.`:this.isPreContractTarget(target)?`${target.name} is under contract at ${target.currentTeam}. During the season he can only agree to join you for ${this.seasonYear+1}.${this.driverMarketBuyout(target)?` Releasing him from his contract costs ${this.shortMoney(this.driverMarketBuyout(target))}.`:''} The signing bonus${this.driverMarketBuyout(target)?' and the release fee are':' is'} paid when he signs.`:`${target.name} is under contract at ${target.currentTeam}. The indicative buyout is ${this.driverMarketBuyout(target).toLocaleString('en-GB')} EUR; the agent is willing to hear your proposal, but no transfer is agreed yet.`;this.save(); }
  /** The agent's position for the open market talks, created on the first offer. */
  ensureMarketNegotiationTalk(this: AppComponent, target:CareerMarketDriver):MarketNegotiationTalk { if(this.marketNegotiationTalk)return this.marketNegotiationTalk; const relation=this.driverRelation(target.name),style=this.driverAgentStyle(target.name); this.marketNegotiationTalk={floor:contractNegotiation.floorRatio(50,Math.max(0,Math.min(1,style.leverage/12))),preferredYears:contractNegotiation.preferredDriverYears(relation.ambition,this.ensureHiddenDriverProfile(target.name).hiddenTrait),concession:0,patience:this.agentPatience(target.name,contractNegotiation.startingPatience(50,style.patience)),finalWarning:false,counterYears:this.marketNegotiationYears}; return this.marketNegotiationTalk; }
  /** What the agent asks for right now at the chosen contract length. */
  marketAgentAsk(this: AppComponent, target:CareerMarketDriver):number { const talk=this.ensureMarketNegotiationTalk(target); return contractNegotiation.currentAsk(this.marketDemandEstimate(target,'competitive'),talk.floor,talk.concession,this.marketNegotiationYears,talk.preferredYears); }
  marketOfferMillions(this: AppComponent):number { return Math.round(this.marketNegotiationOfferAnnual/10_000)/100; }
  setMarketOfferMillions(this: AppComponent, value:number|string):void { const millions=Number(value); if(Number.isFinite(millions)&&millions>0)this.marketNegotiationOfferAnnual=contractNegotiation.roundSalary(Math.min(60,millions)*1_000_000); }
  adjustMarketOffer(this: AppComponent, steps:number):void { this.marketNegotiationOfferAnnual=contractNegotiation.roundSalary(this.marketNegotiationOfferAnnual+steps*contractNegotiation.salaryStep(this.marketNegotiationOfferAnnual)); }
  /** Back to the offer form after a counter, starting halfway between the last offer and the counter. */
  reviseMarketOffer(this: AppComponent):void { if(this.marketNegotiationStep!=='counter')return; if(this.marketNegotiationTalk?.counterYears)this.marketNegotiationYears=this.marketNegotiationTalk.counterYears; this.marketNegotiationOfferAnnual=contractNegotiation.roundSalary((this.marketNegotiationOfferAnnual+this.marketNegotiationCounterAnnual)/2); this.marketNegotiationStep='offer'; this.save(); }
  /** The agent walked away after too many low offers: no talks with this driver until after the next round. */
  endMarketTalksByAgent(this: AppComponent, target:CareerMarketDriver):void { this.treatAgent(target.name,'talks-ended'); this.contractTalkCooldowns={...this.contractTalkCooldowns,[`market|${target.name}`]:`${this.seasonYear}-${this.nextRound}`}; this.recordAgentOutcome(target.name,'Ended market talks after repeated low salary offers.','rejected'); this.driverAgentNews=[`${target.name}'s agent ended talks with ${this.selectedCareerConstructorName} after repeated low offers.`,...this.driverAgentNews].slice(0,12); this.cancelMarketNegotiation(); this.toast=`${target.name}'s agent ended the talks. Try again after the next race weekend.`; setTimeout(()=>this.toast='',4000); }
  driverNegotiationPersonality(this: AppComponent, name:string):{label:string;preference:string;salaryAdjustment:number;packageAdjustment:number} { const relation=this.driverRelation(name),state=this.driverPersonalityState(name),trait=this.ensureHiddenDriverProfile(name).hiddenTrait||'professional';let salaryAdjustment=0,packageAdjustment=0;let preference='Values a balanced offer with a credible sporting plan.';if(relation.ambition==='championship'){preference='Championship ambition: wants a convincing route to wins, a leading role and a competitive car.';packageAdjustment+=this.marketNegotiationRole==='number-one'?8:this.marketNegotiationRole==='number-two'?-9:1;salaryAdjustment+=this.marketNegotiationTarget==='championship'?-0.025:0.035;}else if(relation.ambition==='stability'){preference='Values security: a longer contract and clear place in the team matter more than headline salary.';packageAdjustment+=this.marketNegotiationYears>=3?7:-3;salaryAdjustment+=this.marketNegotiationYears>=3?-0.025:0.025;}else if(relation.ambition==='leadership'){preference='Wants influence: number-one status and a meaningful voice in the project carry extra weight.';packageAdjustment+=this.marketNegotiationRole==='number-one'?9:this.marketNegotiationRole==='number-two'?-8:2;}else{preference='Values flexibility: a fair deal that leaves room for life beyond racing is attractive.';packageAdjustment+=this.marketNegotiationYears<=2?5:-2;}if(trait==='ambitious'){preference+=' Their ambitious personality makes sporting status especially important.';packageAdjustment+=this.marketNegotiationRole==='number-one'?5:this.marketNegotiationRole==='number-two'?-6:0;salaryAdjustment+=this.marketNegotiationTarget==='championship'?-0.015:0.025;}else if(trait==='team-player'){preference+=' Their team-first nature favours equal status and shared success.';packageAdjustment+=this.marketNegotiationRole==='equal'?6:this.marketNegotiationRole==='number-one'?1:-4;}else if(trait==='perfectionist'){preference+=' They respond well to a specific technical development commitment.';packageAdjustment+=this.marketNegotiationDevelopmentPromise==='none'?0:6;salaryAdjustment+=this.marketNegotiationDevelopmentPromise==='none'?0:-0.02;}else if(trait==='model-citizen'||trait==='professional'){preference+=' Trust, stability and a respectful long-term relationship reduce their salary demands.';salaryAdjustment-=relation.loyalty>=60?0.025:0.005;packageAdjustment+=this.marketNegotiationYears>=3?3:0;}else if(trait==='fickle'){preference+=' They are less comfortable with long commitments and value flexibility and immediate rewards.';packageAdjustment+=this.marketNegotiationYears<=2?5:-6;packageAdjustment+=this.marketNegotiationBonusPct>=10?3:0;}else if(trait==='pressure-sensitive'){preference+=' They prefer realistic performance targets and can be wary of high-pressure championship demands.';salaryAdjustment+=this.marketNegotiationTarget==='championship'?0.035:0;packageAdjustment+=this.marketNegotiationTarget==='points'?4:this.marketNegotiationTarget==='championship'?-5:0;}else if(trait==='independent'){preference+=' They want autonomy and a clear voice in the technical direction.';packageAdjustment+=this.marketNegotiationDevelopmentPromise!=='none'?4:0;packageAdjustment+=this.marketNegotiationRole==='number-one'?3:0;}else if(trait==='workaholic'){preference+=' They are motivated by an ambitious technical programme and championship-level targets.';packageAdjustment+=this.marketNegotiationDevelopmentPromise!=='none'?4:0;packageAdjustment+=this.marketNegotiationTarget==='championship'?3:0;}else if(trait==='resilient'){preference+=' They are comfortable with a longer rebuild if the project has a credible direction.';packageAdjustment+=this.marketNegotiationYears>=3?4:0;}if(this.marketNegotiationRaceStartGuarantee==='full-season')packageAdjustment+=relation.ambition==='stability'?7:3;else if(this.marketNegotiationRaceStartGuarantee==='minimum-75')packageAdjustment+=4;if(this.marketNegotiationUpgradePriority==='first-call')packageAdjustment+=trait==='perfectionist'||trait==='independent'?7:2;if(this.marketNegotiationNumberOnePath==='performance-review')packageAdjustment+=relation.ambition==='leadership'||relation.ambition==='championship'?8:3;if(state.trust<35)salaryAdjustment+=0.025;if(state.ambitionFlexibility<35&&relation.ambition==='championship')packageAdjustment+=2;return {label:this.driverPersonality(name),preference,salaryAdjustment,packageAdjustment}; }
  marketDemandEstimate(this: AppComponent, target:CareerMarketDriver,approach:'project'|'competitive'|'premium'='competitive'):number {const agent=this.driverAgentProfile(target.name);const sportingBonus=approach==='project'?0.02:approach==='premium'?0.07:0.04;const roleAdjustment=this.marketNegotiationRole==='number-one'?-0.035:this.marketNegotiationRole==='number-two'&&agent.style==='ambition-first'?0.12:this.marketNegotiationRole==='number-two'?0.025:0;const bonusAdjustment=this.marketNegotiationBonusPct/100*0.22;const targetAdjustment=this.marketNegotiationTarget==='championship'?0.055:this.marketNegotiationTarget==='points'?-0.015:0.015;const clauseAdjustment=this.marketNegotiationExitClause==='missed-target'?-0.025:this.marketNegotiationExitClause==='no-title'?-0.01:0;const personality=this.driverNegotiationPersonality(target.name);return Math.max(500_000,Math.round(target.annualSalary*(1+this.talkForm(target.name))*this.agentPriceFactor(target.name)*managerRules.driverAsk(this.managerStat('negotiating'))*(1+agent.demandMultiplier*0.035+agent.rivalInterest/1000+(agent.style==='hard-bargain'?0.08:agent.style==='ambition-first'?0.045:agent.style==='relationship'?-0.015:0.015)-sportingBonus-(this.teamReputation>=70?0.015:0)+roleAdjustment-bonusAdjustment+targetAdjustment+clauseAdjustment-(this.marketNegotiationDevelopmentPromise==='none'?0:0.025)+personality.salaryAdjustment+this.teammateSalaryShift(target.name,this.marketNegotiationSeat)+this.injurySalaryShift(target.name))/100_000)*100_000); }
  prepareMarketCompetition(this: AppComponent, target:CareerMarketDriver):void { if(this.marketNegotiationCompetingOffers.length)return;const offers:MarketCompetingOffer[]=[];const teamRating=(name:string)=>Math.round(this.rivalPaddockCards.find(team=>team.name===name)?.rating??(this.constructors.find(team=>team.name===name)?.drivers.reduce((sum,d)=>sum+d.rating,0)||this.teamReputation));const current=this.driverContracts[target.name];const agent=this.driverAgentProfile(target.name);const relation=this.driverRelation(target.name);if(target.currentTeam!=='Free Agent'&&target.currentTeam!==this.selectedCareerConstructorName){const renewalRoll=this.hash(`${this.careerSaveId}|${target.name}|${this.seasonYear}|incumbent-renewal`)%100;const renewalChance=Math.max(20,Math.min(88,48+Math.round((relation.loyalty-50)*0.45)+(target.racesRemaining<=this.seasonRaceCount?12:0)+(this.recurringInjury(target.name)?RECURRING_INJURY.renewalChance:0)));if(renewalRoll<renewalChance){const salary=Math.round(target.annualSalary*(1.05+(this.hash(`${target.name}|renewal-salary|${this.seasonYear}`)%16)/100)/100_000)*100_000;offers.push({team:target.currentTeam,annualSalary:salary,years:Math.max(1,Math.min(5,(current?.termYears||2)+(relation.loyalty>=65?1:0))),role:current?.role||'equal',bonusPct:current?.annualPerformanceBonus&&target.annualSalary?Math.round(current.annualPerformanceBonus/target.annualSalary*100):10,teamRating:teamRating(target.currentTeam),source:'incumbent-renewal',loyaltyBonus:Math.max(0,Math.round((relation.loyalty-50)*0.24))});}}const rivals=this.rivalPaddockCards.filter(team=>team.name!==this.selectedCareerConstructorName&&team.name!==target.currentTeam).sort((a,b)=>b.rating-a.rating);if(rivals.length&&!this.marketNegotiationExclusiveActive(target)){const rival=rivals[this.hash(`${this.careerSaveId}|${target.name}|${this.seasonYear}|competing-rival`)%Math.min(3,rivals.length)];const interestRoll=this.hash(`${target.name}|${rival.name}|${this.seasonYear}|bid-interest`)%100;const bidChance=Math.min(92,28+(target.rating>=85?20:0)+Math.round(agent.rivalInterest*0.35)+(relation.ambition==='championship'?12:0)+(this.recurringInjury(target.name)?RECURRING_INJURY.bidChance:0));if(interestRoll<bidChance){const salary=Math.round(target.annualSalary*(1.08+(this.hash(`${target.name}|${rival.name}|bid-salary|${this.seasonYear}`)%23)/100)/100_000)*100_000;const role:MarketCompetingOffer['role']=target.rating>=rival.rating+4?'number-one':target.rating<rival.rating-12?'number-two':'equal';offers.push({team:rival.name,annualSalary:salary,years:2+(this.hash(`${target.name}|${rival.name}|bid-years|${this.seasonYear}`)%3),role,bonusPct:[5,10,20][this.hash(`${target.name}|${rival.name}|bid-bonus|${this.seasonYear}`)%3],teamRating:rival.rating,source:'rival-bid',loyaltyBonus:0});}}this.marketNegotiationCompetingOffers=offers.slice(0,2);if(offers.length){agent.competingTeams=[...new Set([...agent.competingTeams,...offers.map(offer=>offer.team)])].slice(-5);this.driverAgentNews=[`${target.name}: ${offers.length} competing package(s) surfaced during talks with ${this.selectedCareerConstructorName}. The driver will weigh sporting prospects, status, contract security and money.`,...this.driverAgentNews].slice(0,12);}}
  marketPackageScore(this: AppComponent, salary:number,years:number,role:'number-one'|'equal'|'number-two',bonusPct:number,rating:number,loyaltyBonus=0,developmentPromiseBonus=0):number {return driverMarket.packageScore({salary,currentSalary:this.marketNegotiationDriver?.annualSalary,years,role,bonusPct,rating,loyaltyBonus,developmentPromiseBonus});}
  marketCompetingOfferScore(this: AppComponent, offer:MarketCompetingOffer):number {const driver=this.marketNegotiationDriver;const personality=driver?this.driverNegotiationPersonality(driver.name):null;return driverMarket.competingOfferScore(offer,driver?.annualSalary,personality?.label)+(driver?this.driverWishPull(driver.name,offer.team):0);}
  marketBestCompetingOffer(this: AppComponent):MarketCompetingOffer|null {return driverMarket.bestOffer(this.marketNegotiationCompetingOffers,offer=>this.marketCompetingOfferScore(offer));}
  marketUserPackageScore(this: AppComponent):number {const rating=this.rivalPaddockCards.find(team=>team.name===this.selectedCareerConstructorName)?.rating??this.teamReputation;const personality=this.marketNegotiationDriver?this.driverNegotiationPersonality(this.marketNegotiationDriver.name):null;return this.marketPackageScore(this.marketNegotiationOfferAnnual,this.marketNegotiationYears,this.marketNegotiationRole,this.marketNegotiationBonusPct,rating,0,this.marketNegotiationDevelopmentPromise==='none'?0:5)+(personality?.packageAdjustment??0)+(this.marketNegotiationRaceStartGuarantee==='full-season'?5:this.marketNegotiationRaceStartGuarantee==='minimum-75'?3:0)+(this.marketNegotiationUpgradePriority==='first-call'?3:0)+(this.marketNegotiationNumberOnePath==='performance-review'?5:0)+(this.marketNegotiationDriver?this.driverWishPull(this.marketNegotiationDriver.name,this.selectedCareerConstructorName):0)+this.talkTermsPull();}
  submitMarketNegotiationOffer(this: AppComponent):void { const target=this.marketNegotiationDriver;if(!target||!this.marketNegotiationStep||!['offer','rejected'].includes(this.marketNegotiationStep))return;const agent=this.driverAgentProfile(target.name);this.prepareMarketCompetition(target);const demand=this.marketDemandEstimate(target,'competitive');const talk=this.ensureMarketNegotiationTalk(target);const offer=this.marketNegotiationOfferAnnual;const competing=this.marketBestCompetingOffer();const userScore=this.marketUserPackageScore();const agreed=!!talk.agreedSalary&&offer>=talk.agreedSalary;if(!agreed&&competing&&this.marketCompetingOfferScore(competing)>=userScore+4){const salaryFloor=Math.round(Math.max(demand,competing.annualSalary*(1+Math.max(0,this.marketCompetingOfferScore(competing)-userScore)/120))/100_000)*100_000;this.marketNegotiationStep='counter';this.marketNegotiationCounterAnnual=salaryFloor;talk.counterYears=this.marketNegotiationYears;this.marketNegotiationMessage=`The agent has a stronger competing package from ${competing.team} (${competing.source==='incumbent-renewal'?'renewal offer':'rival bid'}). It offers €${competing.annualSalary.toLocaleString('en-GB')}/year, ${competing.years} year(s), ${competing.role==='number-one'?'number-one status':competing.role==='number-two'?'support status':'equal status'}, a ${competing.bonusPct}% bonus and a ${competing.teamRating}/100 sporting project. The driver is comparing the whole package, not salary alone. Improve your terms or accept the agent's counter; the deal is not guaranteed.`;agent.lastOutcome=`Competing package from ${competing.team} currently leads the driver's preference.`;agent.competingTeams=[...new Set([...agent.competingTeams,competing.team])].slice(-5);this.save();return;}const reply=contractNegotiation.replyToOffer({offer:{salary:offer,years:this.marketNegotiationYears},demand,floor:talk.floor,preferredYears:talk.preferredYears,concession:talk.concession,patience:talk.patience,finalWarning:talk.finalWarning});talk.patience=reply.patience;talk.concession=reply.concession;talk.finalWarning=!!reply.counter?.final;if(reply.tone==='accepted'){this.marketNegotiationStep='ready';this.marketNegotiationMessage=`The agent accepts the salary in principle. Role: ${this.marketNegotiationRole==='number-one'?'number-one driver':this.marketNegotiationRole==='number-two'?'support driver':'equal status'}; ${this.marketNegotiationBonusPct}% annual performance bonus if the ${this.marketNegotiationTarget} target is met; ${this.marketNegotiationExitClause==='none'?'no performance exit clause':this.marketNegotiationExitClause==='missed-target'?'exit option if the agreed target is missed':'exit option if the constructors’ title is missed'}. Confirm the full package or revise it.`;agent.lastOutcome=`Accepted salary in principle: ${offer.toLocaleString('en-GB')} EUR.`;agent.rejectedOffers=Math.max(0,agent.rejectedOffers-1);this.driverMarketNews=[`${target.name}'s representative accepted salary terms in principle with ${this.selectedCareerConstructorName}.`,...this.driverMarketNews].slice(0,10);}else if(reply.tone==='walked-away'){this.endMarketTalksByAgent(target);return;}else{const counter=reply.counter!;this.marketNegotiationStep='counter';this.marketNegotiationCounterAnnual=counter.salary;talk.counterYears=counter.years;const figure=`€${counter.salary.toLocaleString('en-GB')} a year for ${counter.years} year${counter.years===1?'':'s'}`;this.marketNegotiationMessage=reply.tone==='close'?`“We are close. ${counter.final?`${figure} is our final position.`:`Make it ${figure} and we have a deal.`}”`:reply.tone==='gap'?`“That is short of what ${target.name} is worth. ${counter.final?`${figure} is the final figure; a lower offer ends the talks.`:`We could do ${figure}.`}”`:`“That offer is not serious. ${figure} is the figure.” The agent's patience is running out.`;agent.lastOutcome=`Counteroffer requested: ${counter.salary.toLocaleString('en-GB')} EUR per year.`;if(reply.tone==='lowball'){agent.rejectedOffers=Math.min(20,agent.rejectedOffers+1);agent.demandMultiplier=Math.min(1.5,agent.demandMultiplier+0.025);this.driverAgentNews=[`${target.name}'s agent dismissed a low salary offer and raised expectations for future talks.`,...this.driverAgentNews].slice(0,12);}}agent.lastContactYear=this.seasonYear;agent.lastContactRound=this.nextRound;this.save(); }
  acceptMarketCounteroffer(this: AppComponent):void { if(this.marketNegotiationStep!=='counter'||!this.marketNegotiationDriver)return;this.marketNegotiationOfferAnnual=this.marketNegotiationCounterAnnual;if(this.marketNegotiationTalk?.counterYears)this.marketNegotiationYears=this.marketNegotiationTalk.counterYears;if(this.marketNegotiationTalk)this.marketNegotiationTalk.agreedSalary=this.marketNegotiationCounterAnnual;this.marketNegotiationStep='ready';this.marketNegotiationMessage='You accepted the counteroffer. The agent prefers your overall package in principle; confirm the transfer to complete the deal.';this.save(); }
  marketNegotiationConfirmLabel(this: AppComponent, driver:CareerMarketDriver):string { return this.isPreContractTarget(driver)?`AGREE PRE-CONTRACT · STARTS ${this.seasonYear+1}`:`CONFIRM SIGNING · €${this.marketNegotiationTotalCost(driver).toLocaleString('en-GB')}`; }
  marketNegotiationTotalCost(this: AppComponent, driver:CareerMarketDriver):number { return driverMarket.negotiationTotalCost(driver,this.marketNegotiationOfferAnnual,this.seasonRaceCount,this.isPreContractTarget(driver)); }
  marketNegotiationCanComplete(this: AppComponent, driver:CareerMarketDriver):boolean { if(this.marketNegotiationStep!=='ready')return false;if(this.isPreContractTarget(driver))return this.careerStarted&&(!this.seasonComplete||this.offseasonActive)&&!this.liveRaceActive&&!this.pendingRace&&this.qualifyingRound!==this.nextRound&&!this.qualifyingStage&&!this.fantasyDriverAssets.some(item=>(item.displayName||item.name)===driver.name)&&!this.seatSignedForNextSeason(this.marketNegotiationSeat,driver.name)&&!this.marketDriverRefusal(driver,this.marketNegotiationSeat)&&this.careerBudget>=this.marketNegotiationTotalCost(driver);return this.canSignMarketDriver(driver,this.marketNegotiationSeat)&&this.careerBudget>=this.marketNegotiationTotalCost(driver); }
  completeMarketNegotiation(this: AppComponent):void { const target=this.marketNegotiationDriver;if(!target||!this.marketNegotiationCanComplete(target))return;const competing=this.marketBestCompetingOffer();const agreed=!!this.marketNegotiationTalk?.agreedSalary&&this.marketNegotiationOfferAnnual>=this.marketNegotiationTalk.agreedSalary;if(!agreed&&competing&&this.marketCompetingOfferScore(competing)>=this.marketUserPackageScore()+4){this.marketNegotiationStep='rejected';this.marketNegotiationMessage=`${target.name} chose ${competing.team}'s stronger overall package. No contract or transfer fee was committed. You can revise the offer if negotiations remain open.`;this.driverMarketNews=[this.marketNegotiationMessage,...this.driverMarketNews].slice(0,10);this.save();return;}if(!this.mayBreakDeal(target.currentTeam,'driver'))return;if(this.isPreContractTarget(target)){const signingBonus=Math.max(target.signingBonus,Math.round(this.marketNegotiationOfferAnnual*0.12));const agreement:PreContractAgreement={id:`precontract-${this.seasonYear}-${target.id}-${this.marketNegotiationSeat}`,driverId:target.id,driverName:target.name,sourceTeam:target.currentTeam,seat:this.marketNegotiationSeat,annualSalary:this.marketNegotiationOfferAnnual,years:this.marketNegotiationYears,role:this.marketNegotiationRole,bonusPct:this.marketNegotiationBonusPct,target:this.marketNegotiationTarget,exitClause:this.marketNegotiationExitClause,signingBonus,agreedYear:this.seasonYear,effectiveYear:this.seasonYear+1,status:'pending',developmentPromise:this.marketNegotiationDevelopmentPromise,developmentPromiseBaseline:this.marketNegotiationDevelopmentPromise==='none'?undefined:this.carPartCount(this.marketNegotiationDevelopmentPromise),developmentPromiseDueYear:this.marketNegotiationDevelopmentPromise==='none'?undefined:this.seasonYear+2,raceStartGuarantee:this.marketNegotiationRaceStartGuarantee,upgradePriority:this.marketNegotiationUpgradePriority,numberOnePath:this.marketNegotiationNumberOnePath,numberOnePathDueYear:this.marketNegotiationNumberOnePath==='none'?undefined:this.seasonYear+2};this.preContractAgreements=[...this.preContractAgreements.filter(item=>item.driverId!==target.id),agreement];this.tookFromRival(target.currentTeam,'driver',target.name);const buyout=this.driverMarketBuyout(target);this.recordFinance(`Pre-contract signing bonus · ${target.name}`,signingBonus,'expense');if(buyout)this.recordFinance(`Driver transfer buyout · ${target.name}`,buyout,'expense');agreement.bonusPaid=true;agreement.result=`${target.name} agreed to join ${this.selectedCareerConstructorName} from ${this.seasonYear+1}. The signing bonus of ${this.shortMoney(signingBonus)}${buyout?` and ${this.shortMoney(buyout)} to release him from ${target.currentTeam} at the end of the season`:''} ${buyout?'are':'is'} paid now.`;this.driverMarketNews=[agreement.result,...this.driverMarketNews].slice(0,12);this.addCareerChronicle(this.seasonYear,'market','Pre-contract agreed',agreement.result);this.addCareerMail('management','Sporting director','Pre-contract agreement reached',`${agreement.result} The current team can still compete to retain the driver before the deal takes effect.`);this.marketNegotiationMessage='';this.marketNegotiationStep=null;this.marketNegotiationDriverId='';this.marketNegotiationCompetingOffers=[];this.marketNegotiationExclusiveUntilRound=0;this.save();return;}const salary=this.marketNegotiationOfferAnnual;const agent=this.driverAgentProfile(target.name);target.annualSalary=salary;target.signingBonus=Math.max(target.signingBonus,Math.round(salary*0.12));this.signMarketDriver(target,this.marketNegotiationSeat);const newContract=this.driverContracts[target.name];if(newContract){newContract.role=this.marketNegotiationRole;newContract.raceStartGuarantee=this.marketNegotiationRaceStartGuarantee;newContract.upgradePriority=this.marketNegotiationUpgradePriority;newContract.numberOnePath=this.marketNegotiationNumberOnePath;newContract.numberOnePathDueYear=this.marketNegotiationNumberOnePath==='none'?undefined:this.seasonYear+1;}if(newContract&&(this.marketNegotiationRole==='number-one'||this.marketNegotiationUpgradePriority==='first-call'))this.triggerDriverContractPolitics(target.name,this.marketNegotiationRole==='number-one'?'number-one':'upgrade-priority');if(newContract&&this.marketNegotiationDevelopmentPromise!=='none'){newContract.developmentPromise=this.marketNegotiationDevelopmentPromise;newContract.developmentPromiseBaseline=this.carPartCount(this.marketNegotiationDevelopmentPromise);newContract.developmentPromiseDueYear=this.seasonYear+1;newContract.developmentPromiseResolved=false;}if(this.fantasyDriverAssets.some(asset=>(asset.displayName||asset.name)===target.name)){const signedContract=this.driverContracts[target.name];if(signedContract){signedContract.role=this.marketNegotiationRole;signedContract.annualPerformanceBonus=Math.round(salary*this.marketNegotiationBonusPct/100);signedContract.performanceTarget=this.marketNegotiationTarget;signedContract.exitClause=this.marketNegotiationExitClause;signedContract.developmentPromise=this.marketNegotiationDevelopmentPromise;signedContract.developmentPromiseBaseline=this.marketNegotiationDevelopmentPromise==='none'?undefined:this.carPartCount(this.marketNegotiationDevelopmentPromise);signedContract.developmentPromiseDueYear=this.marketNegotiationDevelopmentPromise==='none'?undefined:this.seasonYear+1;signedContract.developmentPromiseResolved=false;signedContract.raceStartGuarantee=this.marketNegotiationRaceStartGuarantee;signedContract.upgradePriority=this.marketNegotiationUpgradePriority;signedContract.numberOnePath=this.marketNegotiationNumberOnePath;signedContract.numberOnePathDueYear=this.marketNegotiationNumberOnePath==='none'?undefined:this.seasonYear+1;}if(this.marketNegotiationRole==='number-one')this.driverMorale[target.name]=Math.min(100,(this.driverMorale[target.name]??65)+4);else if(this.marketNegotiationRole==='number-two')this.driverMorale[target.name]=Math.max(0,(this.driverMorale[target.name]??65)-2);agent.lastOutcome=`Signed by ${this.selectedCareerConstructorName} for ${salary.toLocaleString('en-GB')} EUR per year with ${this.marketNegotiationRole} status.`;this.recordAgentOutcome(target.name,agent.lastOutcome,'accepted');this.driverAgentNews=[`${target.name} has signed for ${this.selectedCareerConstructorName} after multi-step talks.`,...this.driverAgentNews].slice(0,12);this.marketNegotiationMessage='';this.marketNegotiationStep=null;this.marketNegotiationDriverId='';this.marketNegotiationExclusiveUntilRound=0;this.save();} }
  walkAwayMarketNegotiation(this: AppComponent):void {const target=this.marketNegotiationDriver;if(target){const agent=this.driverAgentProfile(target.name);agent.lastOutcome='Your team walked away from contract talks.';agent.demandMultiplier=Math.max(1,agent.demandMultiplier-0.005);this.driverAgentNews=[`Talks with ${target.name} ended without a deal. The driver remains on the market.`,...this.driverAgentNews].slice(0,12);}this.cancelMarketNegotiation();this.save();}
  cancelMarketNegotiation(this: AppComponent):void {this.marketNegotiationDriverId='';this.marketNegotiationExclusiveUntilRound=0;this.marketNegotiationStep=null;this.marketNegotiationOfferAnnual=0;this.marketNegotiationYears=2;this.marketNegotiationCounterAnnual=0;this.marketNegotiationMessage='';this.marketNegotiationCompetingOffers=[];this.marketNegotiationTalk=null;this.save();}
  scoutFocusLabel(this: AppComponent, focus:CareerScout['focus']):string { return this.scoutFocusOptions.find(option=>option.value===focus)?.label || 'All-rounder'; }
  scoutingDepartmentQuality(this: AppComponent):number { if(!this.careerScouts.length)return 55;return Math.round(this.careerScouts.reduce((sum,scout)=>sum+scout.rating+Math.min(8,scout.experience*0.7),0)/this.careerScouts.length); }
  scoutingAnnualPayroll(this: AppComponent):number { return this.careerScouts.reduce((sum,scout)=>sum+scout.annualSalary,0); }
  canHireScout(this: AppComponent, candidate:ScoutCandidate):boolean { return this.careerStarted&&(!this.seasonComplete||this.offseasonActive)&&!this.liveRaceActive&&!this.pendingRace&&this.qualifyingRound!==this.nextRound&&!this.qualifyingStage&&this.careerScouts.length<3&&!this.careerScouts.some(s=>s.id===candidate.id)&&this.careerBudget>=candidate.signingCost; }
  hireScout(this: AppComponent, candidate:ScoutCandidate):void { if(!this.canHireScout(candidate)){this.toast=this.careerScouts.length>=3?'Your scouting department is full (maximum three scouts).':this.careerBudget<candidate.signingCost?'Insufficient budget for this scout.':'Scout hiring is available between race weekends.';setTimeout(()=>this.toast='',3500);return;}this.recordFinance(`Scouting department signing · ${candidate.name}`,candidate.signingCost,'expense');this.careerScouts.push({id:candidate.id,name:candidate.name,rating:candidate.rating,focus:candidate.focus,annualSalary:candidate.annualSalary,experience:0,reportsCompleted:0,hiredYear:this.seasonYear});this.driverScoutingNews=[`${candidate.name} joined the scouting department (${candidate.rating} ability, ${this.scoutFocusLabel(candidate.focus)} specialist).`,...this.driverScoutingNews].slice(0,8);this.save(); }
  setScoutFocus(this: AppComponent, scout:CareerScout,focus:CareerScout['focus']):void { scout.focus=focus;this.driverScoutingNews=[`${scout.name} has been reassigned to ${this.scoutFocusLabel(focus)} scouting.`,...this.driverScoutingNews].slice(0,8);this.save(); }
  scoutCandidateHired(this: AppComponent, candidate:ScoutCandidate):boolean { return this.careerScouts.some(scout=>scout.id===candidate.id); }
  /** Who races for which team right now, your own line-up included. */
  raceSeats(this: AppComponent): Map<string, string> {
    const own = this.careerStarted ? this.selectedCareerConstructorName : '';
    const seats = new Map<string, string>();
    for (const team of this.constructors) if (team.name !== own) for (const driver of team.drivers) seats.set(driver.name, team.name);
    if (own) for (const asset of this.fantasyDriverAssets) seats.set(asset.displayName || asset.name, own);
    return seats;
  }
  /** Every name this career has used, retired drivers and all academies included. A new driver never gets one of these. */
  takenDriverNames(this: AppComponent): Set<string> {
    return new Set([
      ...Object.keys(this.driverCareerProfiles), ...this.raceSeats().keys(),
      ...Object.values(this.originalConstructorLineups).flatMap(lineup => lineup.map(driver => driver.name)),
      ...[...this.careerDriverMarket, ...this.academyRoster, ...this.academyProspects, ...this.rivalAcademyProspects].map(driver => driver.name),
      ...this.rivalEmergencyCoverLog.map(cover => cover.originalDriver.name), ...this.parkedDriverNames(),
    ]);
  }
  matchDriverMarketToSeats(this: AppComponent): void {
    const standingAside = new Set(this.rivalEmergencyCoverLog.filter(cover => cover.roundsRemaining > 0).map(cover => cover.originalDriver.name));
    if (this.raceDaySubstitution) standingAside.add(this.raceDaySubstitution.unavailableDriverName);
    this.careerDriverMarket = marketSeats.marketMatchingSeats(this.careerDriverMarket, this.raceSeats(), standingAside);
  }
  driverAlreadyOnMyTeam(this: AppComponent, driver:CareerMarketDriver):boolean { return driver.currentTeam===this.selectedCareerConstructorName||this.fantasyDriverAssets.some(asset=>(asset.displayName||asset.name)===driver.name); }
  scoutSpecialismBonus(this: AppComponent, scout:CareerScout,target:CareerMarketDriver):number { if(scout.focus==='young-talent'&&(this.driverCareerProfiles[target.name]?.age||26)<=23)return 4;if(scout.focus==='free-agents'&&target.currentTeam==='Free Agent')return 4;const team=(target.currentTeam||'').toLowerCase();if(scout.focus==='europe'&&['ferrari','mercedes','mclaren','aston martin','alpine','sauber','rb','red bull','williams','haas'].some(t=>team.includes(t)))return 2;if(scout.focus==='americas'&&/american|canada|mexico|brazil|argentina|united states/i.test(`${target.currentTeam} ${target.name}`))return 3;if(scout.focus==='asia'&&/japan|china|thai|australia|new zealand|asia/i.test(`${target.currentTeam} ${target.name}`))return 3;return scout.focus==='all-rounder'?1:0; }
  bestScoutFor(this: AppComponent, target:CareerMarketDriver):CareerScout|null { if(!this.careerScouts.length)return null;return this.careerScouts.slice().sort((a,b)=>(b.rating+this.scoutSpecialismBonus(b,target)+Math.min(8,b.experience*0.7))-(a.rating+this.scoutSpecialismBonus(a,target)+Math.min(8,a.experience*0.7)))[0]; }
  driverScoutCost(this: AppComponent, level:'quick'|'full'): number { return pricing.driverScoutCost(level); }
  canScoutDriver(this: AppComponent, driver: CareerMarketDriver, level:'quick'|'full'='quick'): boolean { return this.careerStarted && !this.seasonComplete && !this.liveRaceActive && !this.pendingRace && this.qualifyingRound !== this.nextRound && !this.qualifyingStage && (!this.driverScoutReports[driver.id] || (level === 'full' && this.driverScoutReports[driver.id].level === 'quick')) && this.careerBudget >= this.driverScoutCost(level) && driver.currentTeam !== this.selectedCareerConstructorName && !this.fantasyDriverAssets.some(item => (item.displayName || item.name) === driver.name); }
  scoutDriver(this: AppComponent, driver: CareerMarketDriver, level:'quick'|'full'='quick'): void {
    const target = this.careerDriverMarket.find(item => item.id === driver.id);
    if (!target || !this.canScoutDriver(target, level)) { this.toast = this.driverScoutReports[driver.id] ? 'This driver already has a scouting report.' : 'Scouting is available between race weekends when the budget allows.'; setTimeout(() => this.toast = '', 3500); return; }
    const cost = this.driverScoutCost(level); this.recordFinance(`Driver scouting · ${target.name}`, cost, 'expense');
    const seed = this.hash(`${this.careerSaveId}|scout|${target.id}|${this.seasonYear}`);
    const scout=this.bestScoutFor(target);
    const quality=Math.min(99,(scout?.rating||55)+(scout?this.scoutSpecialismBonus(scout,target):0)+Math.min(8,(scout?.experience||0)*0.7)+managerRules.scoutingQuality(this.managerStat('scouting')));
    const uncertainty = level === 'full' ? Math.max(1,Math.ceil((96-quality)/14)) : Math.max(3,Math.ceil((96-quality)/5));
    const low = Math.max(target.rating, target.potential - uncertainty - (level === 'full' ? 0 : seed % Math.max(1,Math.ceil(uncertainty/2))));
    const high = Math.min(99, target.potential + (level === 'full' ? Math.max(1,Math.ceil(uncertainty/2)) : uncertainty + (seed % Math.max(1,Math.ceil(uncertainty/2)))));
    const estimate = Math.round((low + high) / 2);
    const interest = Math.max(20, Math.min(98, 42 + Math.round(this.teamReputation * 0.28) + (seed % 22) - (target.currentTeam === 'Free Agent' ? 0 : 14)));
    const fit = Math.max(35, Math.min(98, 58 + Math.round((target.rating - 78) * 1.2) + (seed % 18) - (this.driverRivalry >= 70 ? 6 : 0)));
    const attributeProfile=this.driverAttributeProfile(target.name,target.rating,target.potential);
    const sortedAttributes=this.driverAttributeDefinitions.map(stat=>({key:stat.key,label:stat.label,value:attributeProfile.attributes[stat.key]})).sort((a,b)=>b.value-a.value);
    const attributeStrengths=sortedAttributes.slice(0,3).map(item=>item.label);
    const developmentAreas=sortedAttributes.slice(-2).reverse().map(item=>item.label);
    // Attribute ratings are estimates, not the simulation's true hidden values. Better scouts
    // reduce the uncertainty, but even a full report never exposes the exact attribute score.
    const attributeRanges:Partial<Record<DriverAttributeKey,{low:number;high:number;estimate:number}>>={};
    for(const item of sortedAttributes){
      const attributeSeed=this.hash(`${this.careerSaveId}|attribute-scout|${target.id}|${item.key}|${level}|${this.seasonYear}`);
      const radius=level==='full'?Math.max(1,Math.ceil((98-quality)/18)):Math.max(3,Math.ceil((98-quality)/7));
      const bias=(attributeSeed% (radius*2+1))-radius;
      const estimated=Math.max(35,Math.min(99,item.value+bias));
      attributeRanges[item.key]={low:Math.max(35,estimated-radius),high:Math.min(99,estimated+radius),estimate:estimated};
    }
    const attributeRatings=undefined;
    const insight=` Estimated strengths: ${attributeStrengths.slice(0,2).join(' and ')}. Possible development area: ${developmentAreas[0]}. Attribute ratings are approximate ranges, not exact values.`;
    const report = level === 'full' ? `${target.name} has been fully evaluated by ${scout?.name||'the general scouting pool'} (quality ${quality}/100). Estimated potential range: ${low}–${high}; this remains an assessment, not a guaranteed ceiling. Attribute estimates have been narrowed, but uncertainty remains. Estimated interest in joining: ${interest}%.${careerPathHint(this.driverCareerProfile(target.name).age,this.driverCareerPath(target.name))}${scoutNote(this.driverHiddenScores(target.name))}${insight}` : `${target.name} has been assessed by ${scout?.name||'the general scouting pool'} (quality ${quality}/100). Potential is estimated between ${low} and ${high}; a full evaluation can narrow the range. Attribute impressions remain broad at this stage.${insight}`;
    this.driverScoutReports[target.id] = {driverId:target.id,driverName:target.name,level,potentialLow:low,potentialHigh:high,potentialEstimate:estimate,interest,fit,report,scoutedYear:this.seasonYear,attributeStrengths,developmentAreas,attributeRatings,attributeRanges,scoutName:scout?.name||'General scouting pool',scoutQuality:quality};
    if(scout){scout.reportsCompleted++;if(scout.reportsCompleted%3===0)scout.experience=Math.min(12,scout.experience+1);}
    this.driverScoutingNews = [`${level === 'full' ? 'Full scouting report' : 'Initial scouting report'} completed for ${target.name} · ${cost.toLocaleString('en-GB')} EUR.`,...this.driverScoutingNews].slice(0,8);
    this.addCareerMail('management','Talent scout',`${level === 'full' ? 'Full report' : 'Initial report'}: ${target.name}`,report);
    this.save();
  }
  updateScoutingFromRace(this: AppComponent, race:Race):void {
    const raceKey=`${this.careerSaveId}|${this.seasonYear}|${race.round}|${race.name}`;
    const qualifying=race.qualifying??[];
    const results=race.results??[];
    const wet=(race.weather??'Dry')!=='Dry';
    const snapshots=race.liveSnapshots??[];
    const observations:string[]=[];
    for(const report of Object.values(this.driverScoutReports)){
      if(report.lastObservedRaceKey===raceKey)continue;
      const result=results.find(item=>item.name===report.driverName);
      const quali=qualifying.find(item=>item.name===report.driverName);
      if(!result)continue;
      const grid=quali?.position??result.position;
      const finish=result.status==='DNF'?Math.max(20,result.position||20):result.position;
      const positionGain=grid-finish;
      const tyreEntries=snapshots.flatMap(snapshot=>snapshot.entries.filter(entry=>entry.name===report.driverName));
      const finalTyreCondition=tyreEntries.length?Number(tyreEntries[tyreEntries.length-1].tyreConditionPercent):NaN;
      const driverPitStops=Number(result.pitStops??0);
      const evidence:Partial<Record<DriverAttributeKey,{score:number;summary:string}>>={
        qualifying:quali?{score:Math.max(45,Math.min(98,88-(Math.max(1,quali.position)-1)*1.15+(quali.position<=5?3:0))),summary:`qualified P${quali.position}`}:undefined,
        racePace:{score:Math.max(45,Math.min(98,78+positionGain*1.8+(result.status==='DNF'?-10:0))),summary:`grid P${grid} → finish P${finish}`},
        consistency:{score:Math.max(45,Math.min(97,86-Math.abs(positionGain)*2.1-(result.status==='DNF'?12:0))),summary:Math.abs(positionGain)<=2?`stable result around grid P${grid}`:`position moved ${Math.abs(positionGain)} places from grid`},
        tyreManagement:{score:Math.max(45,Math.min(97,Number.isFinite(finalTyreCondition)?55+finalTyreCondition*0.34-driverPitStops*2:82-driverPitStops*4)),summary:`${driverPitStops} pit stop(s)${Number.isFinite(finalTyreCondition)?`, final tyre condition ${Math.round(finalTyreCondition)}%`:''}`}
      };
      if(wet)evidence.wetWeather={score:Math.max(45,Math.min(98,80+positionGain*2.1+(result.status==='DNF'?-12:0))),summary:`wet-weather result: grid P${grid} to finish P${finish}`};
      const updates:string[]=[];
      for(const [key,item] of Object.entries(evidence) as [DriverAttributeKey,{score:number;summary:string}][]){
        if(!item)continue;
        const range=report.attributeRanges?.[key];
        if(!range)continue;
        const observationsSoFar=report.observationCount??0;
        const quality=Math.max(50,Math.min(99,report.scoutQuality??55));
        const weight=Math.max(0.12,Math.min(0.32,0.3-(quality-50)*0.003));
        const updatedEstimate=Math.max(range.low,Math.min(range.high,Math.round(range.estimate*(1-weight)+item.score*weight)));
        const shrink=observationsSoFar%2===1?1:0;
        const newRadius=Math.max(1,Math.ceil((range.high-range.low)/2)-shrink);
        report.attributeRanges![key]={low:Math.max(range.low,updatedEstimate-newRadius),high:Math.min(range.high,updatedEstimate+newRadius),estimate:updatedEstimate};
        updates.push(`${key}: ${item.summary}`);
      }
      if(!updates.length)continue;
      report.observationCount=(report.observationCount??0)+1;
      report.lastObservedRaceKey=raceKey;
      const summary=`${race.name}: ${updates.slice(0,3).join('; ')}.`;
      report.evidenceHistory=[{year:this.seasonYear,round:race.round,raceName:race.name,summary},...(report.evidenceHistory??[])].slice(0,6);
      report.report=`${report.report.split(' Race observations:')[0]} Race observations: ${report.observationCount}. Latest: ${summary} Estimates are gradually refined by race evidence; the driver's exact attributes and potential remain hidden.`;
      observations.push(`${report.driverName}: scout assessment updated after ${race.name} (${report.observationCount} observed race(s)).`);
    }
    if(observations.length){
      this.driverScoutingNews=[...observations,...this.driverScoutingNews].slice(0,8);
      this.addCareerMail('management','Talent scout',`Race evidence updated scouting reports · ${race.name}`,observations.join(' '),race.round);
    }
  }
  driverScoutReport(this: AppComponent, driver: CareerMarketDriver): DriverScoutReport | null { return this.driverScoutReports[driver.id] || null; }
  driverComparisonOptions(this: AppComponent): {name:string;rating:number;team:string;potential:number;age:number;role:string}[] {
    const entries:{name:string;rating:number;team:string;potential:number;age:number;role:string}[]=[];
    for(const asset of this.fantasyDriverAssets){const name=asset.displayName||asset.name;const profile=this.driverAttributeProfile(name,asset.rating);entries.push({name,rating:asset.rating,team:this.selectedCareerConstructorName,potential:profile.potential,age:this.driverCareerProfile(name).age,role:'Race seat'});}
    for(const driver of this.careerDriverMarket){if(entries.some(item=>item.name===driver.name)||driver.currentTeam==='Retired')continue;const profile=this.driverAttributeProfile(driver.name,driver.rating,driver.potential);entries.push({name:driver.name,rating:driver.rating,team:driver.currentTeam,potential:profile.potential,age:this.driverCareerProfile(driver.name).age,role:driver.currentTeam==='Free Agent'?'Free agent':'Contracted'});}
    for(const junior of [...this.academyRoster,...this.academyProspects]){if(entries.some(item=>item.name===junior.name))continue;const profile=this.driverAttributeProfile(junior.name,junior.rating,junior.potential);entries.push({name:junior.name,rating:junior.rating,team:'Academy',potential:profile.potential,age:junior.age,role:'Academy'});}
    return entries.sort((a,b)=>b.rating-a.rating||a.name.localeCompare(b.name));
  }
  driverComparisonName(this: AppComponent, seat:0|1): string { const options=this.driverComparisonOptions();const selected=seat===0?this.selectedComparisonDriverA:this.selectedComparisonDriverB;if(selected&&options.some(item=>item.name===selected))return selected;const activeNames=this.fantasyDriverAssets.map(item=>item.displayName||item.name);const fallback=activeNames[seat]||options[seat]?.name||options[0]?.name||'';if(seat===0)this.selectedComparisonDriverA=fallback;else this.selectedComparisonDriverB=fallback;return fallback; }
  setDriverComparisonName(this: AppComponent, seat:0|1,name:string): void { if(!this.driverComparisonOptions().some(item=>item.name===name))return;if(seat===0)this.selectedComparisonDriverA=name;else this.selectedComparisonDriverB=name;this.save(); }
  driverComparisonInfo(this: AppComponent, name:string): {name:string;rating:number;team:string;potential:number;age:number;role:string}|null { return this.driverComparisonOptions().find(item=>item.name===name)||null; }
  driverComparisonAttribute(this: AppComponent, name:string,key:DriverAttributeKey): number { const info=this.driverComparisonInfo(name);return this.driverAttributeValue(name,key,info?.rating||60); }
  driverComparisonStrengths(this: AppComponent, name:string): string[] { const info=this.driverComparisonInfo(name);if(!info)return [];return this.driverAttributeDefinitions.map(stat=>({label:stat.label,value:this.driverComparisonAttribute(name,stat.key)})).sort((a,b)=>b.value-a.value).slice(0,3).map(item=>item.label); }
  driverComparisonPotentialLabel(this: AppComponent, name:string): string { const market=this.careerDriverMarket.find(item=>item.name===name);const report=market?this.driverScoutReports[market.id]:undefined;if(report)return `${report.potentialLow}–${report.potentialHigh} (scout estimate)`;return 'Unknown · scouting required'; }
  canScoutFull(this: AppComponent, driver: CareerMarketDriver): boolean { return this.canScoutDriver(driver,'full'); }
  driverMarketBuyout(this: AppComponent, driver: CareerMarketDriver): number { return finance.driverMarketBuyout(driver,this.seasonRaceCount); }
  driverMarketSigningBonus(this: AppComponent, driver: CareerMarketDriver): number { return driverMarket.discountedSigningBonus(driver.signingBonus,this.paddockPoliticsUsed.includes(`${this.seasonYear}:talent-summit`)); }
  driverMarketTotalCost(this: AppComponent, driver: CareerMarketDriver): number { return this.driverMarketBuyout(driver) + this.driverMarketSigningBonus(driver); }
  canSignMarketDriver(this: AppComponent, driver: CareerMarketDriver, seat: number): boolean { const current = this.fantasyDriverAssets[seat]; return !!current && this.careerStarted && !this.seasonComplete && !this.liveRaceActive && !this.pendingRace && this.raceDaySubstitution?.seat !== seat && this.qualifyingRound !== this.nextRound && !this.qualifyingStage && !this.sprintRaced() && driver.currentTeam !== this.selectedCareerConstructorName && !this.fantasyDriverAssets.some(item => (item.displayName || item.name) === driver.name) && this.careerBudget >= this.driverMarketTotalCost(driver) && !this.marketDriverRefusal(driver, seat); }
  signMarketDriver(this: AppComponent, driver: CareerMarketDriver, seat: number): void {
    this.ownerTalkedTo(driver.name);
    const target = this.careerDriverMarket.find(item => item.id === driver.id);
    // A race seat needs a super licence, however the driver is signed (GPD-23).
    const licence = target ? this.marketLicenceBlock(target) : '';
    if (licence) { this.toast = licence; setTimeout(() => this.toast = '', 4500); return; }
    if (!target || !this.canSignMarketDriver(target, seat)) { this.toast = 'This transfer is not currently available. Check the budget and make transfers before qualifying.'; setTimeout(() => this.toast = '', 3500); return; }
    const currentAsset = this.fantasyDriverAssets[seat];
    const oldName = currentAsset.displayName || currentAsset.name;
    const oldContract = this.contractState(currentAsset);
    const selectedTeam = this.constructors.find(team => team.name === this.selectedCareerConstructorName);
    if (!selectedTeam) return;
    const sourceTeam = target.currentTeam === 'Free Agent' ? undefined : this.constructors.find(team => team.name === target.currentTeam);
    const sourceSlot = sourceTeam?.drivers.findIndex(item => item.name === target.name) ?? -1;
    const rosterIndex = this.fantasyRoster.findIndex(asset => asset.type.startsWith('DRIVER') && (asset.displayName || asset.name) === oldName);
    if ((target.currentTeam !== 'Free Agent' && !sourceTeam) || (sourceTeam && sourceSlot < 0) || rosterIndex < 0) { this.toast = 'The driver’s current team or your seat could not be verified. No transfer was made.'; setTimeout(() => this.toast = '', 3500); return; }
    const buyout = this.driverMarketBuyout(target);
    const signingBonus = this.driverMarketSigningBonus(target);
    if (buyout) this.recordFinance(`Driver transfer buyout · ${target.name}`, buyout, 'expense');
    if (signingBonus) this.recordFinance(`Driver signing bonus · ${target.name}`, signingBonus, 'expense');
    const outgoing: Driver = {name:oldName,rating:currentAsset.rating,team:sourceTeam?.name ?? 'Free Agent'};
    if (sourceTeam && sourceSlot >= 0) {
      const sourceDrivers = [...sourceTeam.drivers] as [Driver,Driver];
      sourceDrivers[sourceSlot] = {...outgoing,team:sourceTeam.name};
      sourceTeam.drivers = sourceDrivers;
      this.tookFromRival(sourceTeam.name, 'driver', target.name);
    }
    const selectedDrivers = [...selectedTeam.drivers] as [Driver,Driver];
    selectedDrivers[seat] = {name:target.name,rating:target.rating,team:selectedTeam.name};
    selectedTeam.drivers = selectedDrivers;
    const rosterAsset = this.fantasyRoster[rosterIndex];
    const nextRoster = [...this.fantasyRoster];
    nextRoster[rosterIndex] = {...rosterAsset,name:target.name,displayName:target.name,rating:target.rating,season:this.seasonYear,constructorName:selectedTeam.name,detail:`${selectedTeam.name} · ${this.seasonYear} race driver`};
    this.fantasyRoster = nextRoster;
    const termRaces=this.racesForContractYears(this.marketNegotiationYears); this.driverContracts[target.name] = {driverName:target.name,annualSalary:target.annualSalary,racesRemaining:termRaces,originalTermRaces:termRaces,renewals:0,termYears:this.marketNegotiationYears,contractEndYear:this.seasonYear+this.marketNegotiationYears-1};
    if (sourceTeam) {
      this.careerDriverMarket = this.careerDriverMarket.filter(item => item.id !== target.id);
      this.careerDriverMarket.push({id:`market-${oldName.toLowerCase().replace(/[^a-z0-9]+/g,'-')}-${this.seasonYear}-${this.nextRound}`,name:oldName,rating:currentAsset.rating,potential:Math.min(99,currentAsset.rating + 4),currentTeam:sourceTeam.name,annualSalary:oldContract.annualSalary,signingBonus:Math.round(oldContract.annualSalary * 0.15),racesRemaining:Math.max(0,oldContract.racesRemaining)});
    } else {
      this.careerDriverMarket = this.careerDriverMarket.filter(item => item.id !== target.id);
      this.careerDriverMarket.push({id:`market-free-${oldName.toLowerCase().replace(/[^a-z0-9]+/g,'-')}-${this.seasonYear}-${this.nextRound}`,name:oldName,rating:currentAsset.rating,potential:Math.min(99,currentAsset.rating + 4),currentTeam:'Free Agent',annualSalary:oldContract.annualSalary,signingBonus:Math.round(oldContract.annualSalary * 0.12),racesRemaining:0});
    }
    this.matchDriverMarketToSeats();
    this.showSignings([oldName, ...this.seatNames().filter(name => name !== target.name)]);
    this.driverMarketNews = [`${target.name} signed for ${selectedTeam.name}, replacing ${oldName}. ${sourceTeam ? `${oldName} moves to ${sourceTeam.name}.` : `${oldName} enters free agency.`}`,...this.driverMarketNews].slice(0,10);
    this.save();
    this.toast = `${target.name} signed for Driver ${seat + 1}. Total transfer cost: ${(buyout + signingBonus).toLocaleString('en-GB')} EUR.`;
    setTimeout(() => this.toast = '', 4500);
  }
  advanceCareerDriverMarket(this: AppComponent, round: number): void {
    this.matchDriverMarketToSeats();
    this.careerDriverMarket = this.careerDriverMarket.map(driver => {
      if (driver.currentTeam === 'Free Agent' || driver.currentTeam === this.selectedCareerConstructorName || driver.racesRemaining <= 0) return driver;
      const remaining = driver.racesRemaining - 1;
      if (remaining === 0) this.driverMarketNews = [`R${round}: ${driver.name}'s contract with ${driver.currentTeam} has expired. They can now move without a buyout.`,...this.driverMarketNews].slice(0,10);
      return {...driver,racesRemaining:remaining};
    });
  }
  generateSeasonRookies(this: AppComponent, year:number): CareerMarketDriver[] {
    const firstNames=['Luca','Theo','Elias','Mateo','Nico','Rafael','Alex','Noah','Milan','Jonas','Leo','Enzo','Oscar','Adrian','Felix','Ivo'];
    const surnames=['Moreau','Novak','Costa','Lindberg','Varga','Sato','Petrov','Silva','De Wilde','Keller','Marin','Haddad','Kovac','Laurent','Berg','Rossi'];
    const existing=this.takenDriverNames();
    const rookies:CareerMarketDriver[]=[];
    // Drivers who came up from F2 take the places of invented newcomers.
    const fromF2=this.careerDriverMarket.filter(driver=>driver.id.startsWith(`market-league-${year}-`)).length;
    for(let slot=0;slot<3-fromF2;slot++){
      const seed=this.hash(`${this.careerSaveId}|${year}|rookie|${slot}`);
      let name=`${firstNames[seed%firstNames.length]} ${surnames[(seed>>>7)%surnames.length]}`;
      name=unusedDriverName(seed,existing,name);
      existing.add(name);
      const rating=64+((seed>>>11)%9),potential=rookiePotential(Math.min(96,rating+10+((seed>>>19)%13)),seed);
      const rookie:CareerMarketDriver={id:`rookie-${year}-${slot}-${seed.toString(16)}`,name,rating,potential,currentTeam:'Free Agent',annualSalary:Math.round((1_100_000+((seed>>>4)%1_100_000))/50_000)*50_000,signingBonus:250_000+((seed>>>17)%250_000),racesRemaining:0};
      rookies.push(rookie);
      this.driverCareerProfiles[name]={name,age:19+((seed>>>23)%3),potential,experience:0,seasons:0,retired:false};
      const type=this.newDriverType(name),attributes=this.skillsForType(name,type,rating);
      this.driverAttributeProfiles[name]={name,type,potential,attributes,history:[]};
    }
    this.careerDriverMarket=[...this.careerDriverMarket,...rookies];
    if(rookies.length)this.driverMarketNews=[...rookies.map(d=>`${d.name}, age ${this.driverCareerProfiles[d.name].age}, has entered the driver market as a rookie for ${year} (rating ${d.rating}; potential remains undisclosed until scouting).`),...this.driverMarketNews].slice(0,12);
    return rookies;
  }
  addCareerChronicle(this: AppComponent, year:number,category:CareerChronicleEntry['category'],title:string,body:string):void {
    const id=`${this.careerSaveId}|${year}|${category}|${title}`;
    if(this.careerChronicle.some(item=>item.id===id))return;
    this.careerChronicle=[{id,year,category,title,body},...this.careerChronicle].slice(0,60);
  }
  createOffseasonChronicle(this: AppComponent, previous:CareerSeasonRecord,year:number,rookies:CareerMarketDriver[]):void {
    if(this.careerChronicleProcessedYears.includes(year))return;
    const standings=previous.constructorStandings??[];
    const champion=standings[0];
    const runnerUp=standings[1];
    if(champion)this.addCareerChronicle(year,'championship',`${previous.year} champion: ${champion.name}`,`${champion.name} finished on ${champion.points} points${runnerUp?`, ahead of ${runnerUp.name} on ${runnerUp.points}`:''}. The paddock enters ${year} with a new benchmark to chase.`);
    const teamEntry=standings.find(row=>row.name===this.selectedCareerConstructorName);
    if(teamEntry)this.addCareerChronicle(year,'team',`${this.selectedCareerConstructorName}: ${teamEntry.points} points`,teamEntry.name===champion?.name?'The title-winning campaign raises expectations. Sponsors and rivals will judge the team against this standard.':`The team finished ${previous.finalPosition?`P${previous.finalPosition}`:'without a recorded position'}. The new season is a chance to respond through development, recruitment and race execution.`);
    const marketMoves=this.driverMarketNews.filter(item=>item.includes(String(year))||item.includes('retired')||item.includes('renewed')).slice(0,3);
    for(const move of marketMoves)this.addCareerChronicle(year,'market','Driver market movement',move);
    if(rookies.length)this.addCareerChronicle(year,'rookie',`${rookies.length} new rookie(s) enter the paddock`,`${rookies.map(d=>`${d.name} (${d.rating} rating; potential unknown)`).join(' and ')} ${rookies.length===1?'is':'are'} available as free agent talent. Scout them to receive an estimated potential range before committing to a long-term deal.`);
    this.addCareerChronicle(year,'regulations',`Technical focus: ${this.currentRegulation.title}`,`${this.currentRegulation.description} ${this.currentRegulation.adapted?'Your design is currently marked as adapted.':'Your team still needs to assess the adaptation cost and performance trade-off.'}`);
    const strongestRival=standings.find(row=>row.name!==this.selectedCareerConstructorName);
    if(strongestRival)this.addCareerChronicle(year,'rivalry',`The benchmark is ${strongestRival.name}`,`${strongestRival.name} was the highest-placed rival in ${previous.year}. Its engineering programme and driver line-up will shape the challenge this season.`);
    this.careerChronicleProcessedYears=[...this.careerChronicleProcessedYears,year].slice(-30);
    const newest=this.careerChronicle.filter(item=>item.year===year).slice(0,4);
    this.addCareerMail('management','Paddock desk',`${year} season briefing`,newest.map(item=>`${item.title}: ${item.body}`).join('\n\n'),1);
  }
  processAiDriverMarket(this: AppComponent): void {
    this.matchDriverMarketToSeats();
    const year = this.seasonYear;
    const previous = this.careerSeasonHistory.filter(record => record.year < year).sort((a,b)=>b.year-a.year)[0];
    const standings = previous?.constructorStandings ?? [];
    const teamPosition = new Map(standings.map((row,index)=>[row.name,index+1]));
    // Careers started before ratings followed the driver can still have an old rating on the grid.
    for(const team of this.constructors)for(const driver of team.drivers){const market=this.careerDriverMarket.find(item=>item.name===driver.name&&item.currentTeam===team.name);if(market)driver.rating=market.rating;}
    // Driver confidence is persistent: a strong campaign builds loyalty, while poor results and being the weaker seat increase pressure.
    for(const team of this.constructors){
      if(team.name===this.selectedCareerConstructorName)continue;
      const position=teamPosition.get(team.name)??10;
      const averageRating=team.drivers.reduce((sum,driver)=>sum+driver.rating,0)/Math.max(1,team.drivers.length);
      for(const driver of team.drivers){
        const oldMorale=this.driverMorale[driver.name]??65;
        const resultDelta=position<=3?4:position>=8?-5:position>=6?-2:1;
        const seatDelta=driver.rating>=averageRating?2:-2;
        this.driverMorale[driver.name]=Math.max(0,Math.min(100,oldMorale+resultDelta+seatDelta));
      }
    }
    const moves:string[]=[];
    const movedTeams=new Set<string>();
    // Changes by choice share the winter's number with the signings already made in the winter window. Filling a retired driver's seat does not count.
    const windowSignings=this.driverTransferHistory.filter(item=>item.year===year&&(item.reason==='free-agent signing'||item.reason==='sporting upgrade')).length;
    let choiceLeft=Math.max(0,this.rivalMoveBudget(year)-windowSignings);
    const updateMarketSeat=(team:Constructor,seat:number,incoming:CareerMarketDriver,reason:string):void=>{
      const outgoing=team.drivers[seat];
      const outgoingRetired=this.driverCareerProfile(outgoing.name).retired;
      const outgoingMarket=this.careerDriverMarket.find(item=>item.name===outgoing.name&&item.currentTeam===team.name);
      const teamDrivers=[...team.drivers] as [Driver,Driver];
      teamDrivers[seat]={name:incoming.name,rating:incoming.rating,team:team.name};
      team.drivers = teamDrivers;
      if(outgoingMarket){outgoingMarket.currentTeam='Free Agent';outgoingMarket.racesRemaining=0;outgoingMarket.signingBonus=Math.round(outgoingMarket.annualSalary*0.12);}
      else if(outgoing.name!==incoming.name&&!outgoingRetired){this.careerDriverMarket.push({id:`market-${year}-${outgoing.name.toLowerCase().replace(/[^a-z0-9]+/g,'-')}`,name:outgoing.name,rating:outgoing.rating,potential:Math.max(outgoing.rating,this.driverCareerProfile(outgoing.name).potential),currentTeam:'Free Agent',annualSalary:this.marketSalary(outgoing.rating),signingBonus:Math.round(this.marketSalary(outgoing.rating)*0.12),racesRemaining:0});}
      incoming.currentTeam=team.name;incoming.racesRemaining=this.seasonRaceCount;incoming.signingBonus=Math.round(incoming.annualSalary*0.15);
      const aiYears=1+(this.hash(`${year}|${team.name}|${incoming.name}|term`)%3);const aiTermRaces=this.seasonRaceCount*aiYears;this.driverContracts[incoming.name]={driverName:incoming.name,annualSalary:incoming.annualSalary,racesRemaining:aiTermRaces,originalTermRaces:aiTermRaces,renewals:0,termYears:aiYears,contractEndYear:year+aiYears-1};
      delete this.driverContracts[outgoing.name];
      const story=`${team.name} signed ${incoming.name} for ${year}; ${outgoing.name} ${outgoingRetired?'has retired from racing':'moves to free agency'}. ${reason}`;
      moves.push(story);
      movedTeams.add(team.name);
    };
    // A retired driver leaves an empty seat. The best teams choose a replacement first.
    const teamsInOrder=this.constructors.filter(team=>team.name!==this.selectedCareerConstructorName).sort((a,b)=>(teamPosition.get(a.name)??10)-(teamPosition.get(b.name)??10));
    for(const team of teamsInOrder)for(let seat=0;seat<team.drivers.length;seat++){
      if(!this.driverCareerProfile(team.drivers[seat].name).retired)continue;
      const replacement=this.careerDriverMarket.filter(item=>item.currentTeam==='Free Agent'&&!this.driverCareerProfile(item.name).retired&&!this.driverAlreadyOnMyTeam(item))
        .sort((a,b)=>this.aiDriverMarketScore(b)-this.aiDriverMarketScore(a)||a.name.localeCompare(b.name))[0];
      if(replacement)updateMarketSeat(team,seat,replacement,'The team needed a new driver for the vacant seat.');
    }

    // Rival scouting departments compete for promising free agents before the user's team can act.
    // The AI uses noisy internal estimates rather than treating hidden potential as certain.
    const rivalScoutingStories:string[]=[];
    if(!this.rivalScoutingProcessedYears.includes(year)){
      const scoutingTeams=this.constructors.filter(team=>team.name!==this.selectedCareerConstructorName)
        .sort((a,b)=>(teamPosition.get(b.name)??10)-(teamPosition.get(a.name)??10));
      let rivalSignings=0;
      for(const team of scoutingTeams){
        if(rivalSignings>=1||choiceLeft<=0)break;
        const position=teamPosition.get(team.name)??10;
        const seatOptions=team.drivers.map((driver,index)=>({driver,index,age:this.driverCareerProfile(driver.name).age,market:this.careerDriverMarket.find(item=>item.name===driver.name&&item.currentTeam===team.name)}))
          .sort((a,b)=>a.driver.rating-b.driver.rating);
        const seat=seatOptions[0];
        if(!seat||movedTeams.has(team.name)||position<4&&seat.driver.rating>=84)continue;
        const freeAgents=this.careerDriverMarket.filter(item=>item.currentTeam==='Free Agent'&&!this.driverCareerProfile(item.name).retired&&!this.driverAlreadyOnMyTeam(item));
        const assessed=freeAgents.map(candidate=>{
          const profile=this.driverCareerProfile(candidate.name);
          const scoutSeed=this.hash(`${this.careerSaveId}|rival-scout|${year}|${team.name}|${candidate.id}`);
          const scoutQuality=68+(scoutSeed%25);
          const uncertainty=Math.max(3,Math.ceil((100-scoutQuality)/4));
          const noisyEstimate=Math.max(candidate.rating,Math.min(99,profile.potential+((scoutSeed>>>7)%(uncertainty*2+1))-uncertainty));
          const upside=profile.age<=23?0.34:profile.age<=27?0.22:profile.age<=30?0.1:0.02;
          const agePenalty=profile.age>=36?9:profile.age>=33?4:0;
          const estimatedScore=candidate.rating+Math.max(0,noisyEstimate-candidate.rating)*upside-agePenalty+(this.driverMorale[candidate.name]??65)*0.025;
          return {candidate,profile,scoutQuality,noisyEstimate,estimatedScore,scoutSeed};
        }).sort((a,b)=>b.estimatedScore-a.estimatedScore||a.candidate.name.localeCompare(b.candidate.name));
        const best=assessed[0];
        if(!best)continue;
        const incumbentScore=this.aiDriverMarketScore(seat.market??{id:'',name:seat.driver.name,rating:seat.driver.rating,potential:seat.driver.rating,currentTeam:team.name,annualSalary:0,signingBonus:0,racesRemaining:0});
        const signingThreshold=position>=8?1.5:position>=6?3:5;
        const chance=Math.min(90,24+Math.round((best.scoutQuality-65)*1.7)+(position>=8?18:position>=6?9:0)+(best.profile.age<=23?10:0));
        if(best.estimatedScore<incumbentScore+signingThreshold||best.scoutSeed%100>=chance)continue;
        const estimatedLow=Math.max(best.candidate.rating,best.noisyEstimate-this.uncertaintyForRival(best.scoutQuality));
        const estimatedHigh=Math.min(99,best.noisyEstimate+this.uncertaintyForRival(best.scoutQuality));
        const reason=best.profile.age<=23?`Their scouting team saw long-term upside (internal estimate ${estimatedLow}–${estimatedHigh}), despite uncertainty about the driver's ceiling.`:`Their scouting team rated the driver as a stronger immediate option after its evaluation.`;
        updateMarketSeat(team,seat.index,best.candidate,reason);
        const story=`${team.name} moved first for ${best.candidate.name}: its scouts identified a promising free agent and recommended a signing before rival interest increased.`;
        rivalScoutingStories.push(story);
        rivalSignings++;
        choiceLeft--;
      }
      this.rivalScoutingProcessedYears=[...this.rivalScoutingProcessedYears,year].slice(-30);
      if(rivalScoutingStories.length){
        this.rivalScoutingNews=[...rivalScoutingStories,...this.rivalScoutingNews].slice(0,10);
        this.driverScoutingNews=[...rivalScoutingStories.map(story=>`Rival intelligence: ${story}`),...this.driverScoutingNews].slice(0,8);
        this.addCareerMail('management','Rival scouting network',`${year} talent race: rival teams moved early`,rivalScoutingStories.join('\n\n')+'\n\nPromising free agents may disappear before your own scouting and negotiation process is complete.');
        for(const story of rivalScoutingStories)this.addCareerChronicle(year,'market','Rival scouts win the race for talent',story);
      } else {
        this.rivalScoutingNews=[`${year}: rival scouting departments reviewed the free-agent pool, but no signing cleared their sporting and budget thresholds.`,...this.rivalScoutingNews].slice(0,10);
      }
    }

    // Expired contracts can be renewed or replaced, with deterministic outcomes per career save.
    for (const team of this.constructors) {
      if (team.name === this.selectedCareerConstructorName || movedTeams.has(team.name)) continue;
      for (let seat=0;seat<team.drivers.length;seat++) {
        const driver=team.drivers[seat];
        const market=this.careerDriverMarket.find(item=>item.name===driver.name&&item.currentTeam===team.name);
        if(!market||market.racesRemaining>0)continue;
        const seed=this.hash(`${this.careerSaveId}|${year}|${team.name}|${driver.name}|ai-market`);
        const position=teamPosition.get(team.name)??10;
        const age=this.driverCareerProfile(driver.name).age;
        const morale=this.driverMorale[driver.name]??65;
        const relation=this.driverRelation(driver.name);
        const ambitionMismatch=relation.ambition==='championship'&&position>=6?14:relation.ambition==='leadership'&&this.driverContracts[driver.name]?.role!=='number-one'?8:0;
        const movementChance=Math.max(2,Math.min(92,(driver.rating<82?28:driver.rating<88?16:driver.rating<93?8:3)+(age>=35?25:age>=32?12:0)+(position>=7?15:position>=5?7:0)+(morale<40?18:morale<55?8:morale>=85?-8:0)+Math.round((100-relation.loyalty)*0.16)+ambitionMismatch));
        const candidate=this.careerDriverMarket.filter(item=>item.currentTeam==='Free Agent'&&item.name!==driver.name&&!this.driverCareerProfile(item.name).retired).sort((a,b)=>this.aiDriverMarketScore(b)-this.aiDriverMarketScore(a)||a.name.localeCompare(b.name))[0];
        const candidateScore=candidate?this.aiDriverMarketScore(candidate):0;
        const incumbentScore=this.aiDriverMarketScore(market);
        const relationshipPressure=relation.loyalty<32||(relation.ambition==='championship'&&position>=8)||(relation.ambition==='leadership'&&this.driverContracts[driver.name]?.role==='number-two');
        if(candidate&&choiceLeft>0&&!this.isProtectedLeader(driver.name)&&candidateScore>=incumbentScore+(relationshipPressure?0:2)&&seed%100<movementChance){
          updateMarketSeat(team,seat,candidate,relation.loyalty<32?'The relationship had deteriorated and the driver chose a fresh start.':ambitionMismatch>0?'The driver wanted a more ambitious sporting project and the team could not offer the expected role.':morale<45?'The driver had lost confidence after a difficult season and the team chose a fresh direction.':position>=7?'The team is reshaping its line-up after a difficult campaign.':'The team is investing in a new driver pairing.');
          choiceLeft--;
          break;
        }else{
          const renewedYears=this.rivalContractYears(team,driver.name,`ai-renew-${year}`);market.racesRemaining = this.seasonRaceCount*renewedYears;
          const activeContract=this.driverContracts[driver.name];if(activeContract){activeContract.racesRemaining=market.racesRemaining;activeContract.originalTermRaces=market.racesRemaining;activeContract.termYears=renewedYears;activeContract.contractEndYear=year+renewedYears-1;}
          if(seed%100<18)moves.push(`${driver.name} has agreed to stay with ${team.name} for ${year} after contract talks.`);
        }
      }
    }

    // Teams also react to performance and age before contracts expire. Limit the number of changes so the grid evolves rather than being reshuffled completely every winter.
    let proactiveMoves=0;
    const teamsByNeed=this.constructors.filter(team=>team.name!==this.selectedCareerConstructorName).sort((a,b)=>(teamPosition.get(b.name)??10)-(teamPosition.get(a.name)??10));
    for(const team of teamsByNeed){
      if(proactiveMoves>=1||choiceLeft<=0)break;
      if(movedTeams.has(team.name))continue;
      const position=teamPosition.get(team.name)??10;
      const seatCandidates=team.drivers.map((driver,index)=>({driver,index,age:this.driverCareerProfile(driver.name).age,market:this.careerDriverMarket.find(item=>item.name===driver.name&&item.currentTeam===team.name)}))
        .sort((a,b)=>(b.age>=35?2:b.age>=32?1:0)-(a.age>=35?2:a.age>=32?1:0)||a.driver.rating-b.driver.rating);
      const target=seatCandidates[0];
      if(!target||target.age<34&&target.driver.rating>=80||position<5&&target.driver.rating>=84)continue;
      const seed=this.hash(`${this.careerSaveId}|${year}|${team.name}|${target.driver.name}|politics`);
      const morale=this.driverMorale[target.driver.name]??65;
      const chance=Math.min(78,(target.age>=38?42:target.age>=35?24:0)+(target.driver.rating<78?22:target.driver.rating<82?12:0)+(position>=8?16:position>=6?8:0)+(morale<40?14:morale<55?7:0));
      if(seed%100>=chance)continue;
      const candidate=this.careerDriverMarket.filter(item=>item.currentTeam==='Free Agent'&&item.name!==target.driver.name&&!this.driverCareerProfile(item.name).retired)
        .map(item=>({item,score:this.aiDriverMarketScore(item)})).filter(entry=>entry.score>=this.aiDriverMarketScore(target.market??{id:'',name:target.driver.name,rating:target.driver.rating,potential:this.driverCareerProfile(target.driver.name).potential,currentTeam:team.name,annualSalary:0,signingBonus:0,racesRemaining:0})+3)
        .sort((a,b)=>b.score-a.score||a.item.name.localeCompare(b.item.name));
      if(!candidate.length)continue;
      updateMarketSeat(team,target.index,candidate[0].item,morale<45?'Low driver confidence accelerated a change in the garage.':target.age>=35?'The team is planning for the next generation after a veteran season.':'Pressure after the previous season prompted a driver-line-up review.');
      proactiveMoves++;
      choiceLeft--;
    }
    if(moves.length){
      this.driverMarketNews=[...moves.map(move=>`${year} silly season: ${move}`),...this.driverMarketNews].slice(0,12);
      const notable=moves.filter(move=>move.includes('signed'));
      if(notable.length)this.addCareerMail('management','Paddock desk',`${year} driver-market shake-up`,notable.slice(0,4).join('\n\n'),1);
      for(const move of moves.slice(0,3))this.addCareerChronicle(year,'market','Silly season: driver movement',move);
    }
    this.processLivingDriverMarket(year, teamPosition);
  }
  processLivingDriverMarket(this: AppComponent, year:number, teamPosition:Map<string,number>):void {
    const marker=`Living driver market: ${year}`;
    if(this.driverMarketNews.some(item=>item.includes(marker)))return;
    const stories:string[]=[];
    for(const team of this.constructors){
      if(team.name===this.selectedCareerConstructorName)continue;
      const position=teamPosition.get(team.name)??10;
      for(const driver of team.drivers){
        const market=this.careerDriverMarket.find(item=>item.name===driver.name&&item.currentTeam===team.name);
        if(!market||market.racesRemaining<=0||market.racesRemaining>this.seasonRaceCount*2)continue;
        const relation=this.driverRelation(driver.name);
        const morale=this.driverMorale[driver.name]??65;
        const age=this.driverCareerProfile(driver.name).age;
        const ambitionPressure=relation.ambition==='championship'&&position>=6?12:relation.ambition==='leadership'&&this.driverContracts[driver.name]?.role!=='number-one'?8:0;
        const pressure=Math.max(0,Math.min(95,(55-morale)*0.9+ambitionPressure+(position>=8?8:position>=6?4:0)+(age>=34?5:0)));
        const roll=this.hash(`${this.careerSaveId}|living-market|${year}|${team.name}|${driver.name}`)%100;
        if(pressure<18||roll>=pressure)continue;
        const likelyTeams=this.constructors.filter(rival=>rival.name!==team.name&&rival.name!==this.selectedCareerConstructorName)
          .map(rival=>({rival,need:Math.max(...rival.drivers.map(item=>item.rating))-Math.min(...rival.drivers.map(item=>item.rating)),position:teamPosition.get(rival.name)??10}))
          .sort((a,b)=>b.need-a.need||a.position-b.position);
        const interested=likelyTeams[0]?.rival.name;
        const story=`${driver.name} is attracting early transfer attention ahead of the ${year+1} season. ${morale<40?'Their confidence has fallen':ambitionPressure?'Their ambitions may no longer match the current seat':"Their representatives are assessing the team's sporting direction"}; ${interested?`${interested} is monitoring the situation`:'several teams are reviewing their options'}. No agreement has been reached.`;
        stories.push(story);
      }
    }
    // Your own drivers can force the renewal conversation before the final season.
    // This is a request for talks, not an automatic contract change or transfer.
    for(const asset of this.fantasyDriverAssets){
      const name=asset.displayName||asset.name;
      const contract=this.contractState(asset);
      if(this.storyCoversContract(name))continue;
      if(contract.racesRemaining<=0||contract.racesRemaining>this.seasonRaceCount*2)continue;
      const relation=this.driverRelation(name),agent=this.driverAgentProfile(name);
      const morale=this.driverMoraleValue(name);
      const demandPressure=Math.max(0,Math.min(95,(52-relation.loyalty)*0.55+(48-morale)*0.45+agent.rivalInterest*0.22+agent.brokenPromises*5+(relation.ambition==='championship'&&this.teamReputation<65?12:0)));
      const roll=this.hash(`${this.careerSaveId}|renewal-demand|${year}|${name}`)%100;
      if(demandPressure<24||roll>=demandPressure)continue;
      const eventKey=`driver-renewal-demand-${year}-${name.toLowerCase().replace(/[^a-z0-9]+/g,'-')}`;
      const annualDemand=Math.round(contract.annualSalary*(1.08+Math.min(0.18,demandPressure/500))/100_000)*100_000;
      const reason=relation.loyalty<40?'Trust has fallen and the driver wants clarity about their future.':agent.rivalInterest>=35?'Rival interest has strengthened the agent’s negotiating position.':'The driver wants a stronger sporting commitment before entering their final contract season.';
      this.addCareerActionMail(eventKey,'Driver agent',`${name}: renewal decision requested`,`${name} and their representative want to discuss a new contract before the current deal expires. Current salary: €${contract.annualSalary.toLocaleString('en-GB')} per year. Indicative salary expectation: €${annualDemand.toLocaleString('en-GB')} per year. ${reason} You can open formal retention talks, promise a car-development review, or ask them to wait. No terms have been agreed.`,{kind:'driver-demand',targetId:name,label:'Review renewal request',demandDriverName:name,demandAnnualSalary:annualDemand,demandRole:contract.role||'equal',demandYears:Math.max(2,Math.min(4,contract.termYears||2))},1);
      const note=`${name}'s representatives requested early renewal talks. Indicative salary expectation €${annualDemand.toLocaleString('en-GB')} per year; no agreement has been reached.`;
      this.driverRelationsNews=[note,...this.driverRelationsNews].slice(0,12);
      this.driverMarketNews=[note,...this.driverMarketNews].slice(0,12);
    }
    const freeAgents=this.careerDriverMarket.filter(driver=>driver.currentTeam==='Free Agent'&&!this.driverCareerProfile(driver.name).retired&&!this.driverAlreadyOnMyTeam(driver));
    const prospect=freeAgents.filter(driver=>this.driverCareerProfile(driver.name).age<=24&&driver.potential>=driver.rating+5)
      .sort((a,b)=>(b.potential-b.rating)-(a.potential-a.rating)||b.rating-a.rating)[0];
    if(prospect){
      const seed=this.hash(`${this.careerSaveId}|living-market-prospect|${year}|${prospect.id}`)%100;
      if(seed<35)stories.push(`${prospect.name} is emerging as a paddock-wide prospect. Multiple scouting departments are monitoring the young free agent, but no rival has made a formal offer.`);
    }
    const headline=stories.length?stories.slice(0,4):[`Living driver market: ${year} · rival teams reviewed contract situations, but no significant new interest emerged.`];
    this.driverMarketNews=[...headline.map(item=>`${marker} · ${item}`),...this.driverMarketNews].slice(0,12);
    if(stories.length){
      this.driverRelationsNews=[...stories,...this.driverRelationsNews].slice(0,12);
      this.addCareerMail('management','Paddock intelligence',`${year} early transfer signals`,stories.slice(0,4).join('\n\n')+'\n\nThese are monitoring signals, not confirmed offers. Driver availability and interest will be reassessed when contracts approach expiry.');
      for(const story of stories.slice(0,3))this.addCareerChronicle(year,'market','Early transfer interest',story);
    }
  }
  uncertaintyForRival(this: AppComponent, quality:number):number { return Math.max(2,Math.ceil((100-quality)/10)); }
  aiDriverMarketScore(this: AppComponent, driver:CareerMarketDriver):number {
    const profile=this.driverCareerProfile(driver.name);
    const agePenalty=profile.age>=38?10:profile.age>=35?5:profile.age>=32?2:0;
    const growth=profile.age<=24?Math.max(0,profile.potential-driver.rating)*0.28:profile.age<=28?Math.max(0,profile.potential-driver.rating)*0.16:0;
    const morale=this.driverMorale[driver.name]??65;
    return driver.rating+growth-agePenalty+(morale-65)*0.035;
  }

  get driverMarketCandidates(): CareerMarketDriver[] {
    const self = this as unknown as AppComponent;
    const userNames = new Set(self.fantasyDriverAssets.map(driver => driver.displayName || driver.name));
    return self.careerDriverMarket.filter(driver => !userNames.has(driver.name) && driver.currentTeam !== self.selectedCareerConstructorName && (self.driverMarketFilter === 'all' || (self.driverMarketFilter === 'free' ? driver.currentTeam === 'Free Agent' : driver.currentTeam !== 'Free Agent' && driver.racesRemaining <= self.seasonRaceCount))).sort((a,b) => Number(b.currentTeam === 'Free Agent') - Number(a.currentTeam === 'Free Agent') || Number(a.racesRemaining <= self.seasonRaceCount) - Number(b.racesRemaining <= 6) || b.rating - a.rating || a.name.localeCompare(b.name));
  }
  get marketExpiringCount():number { const self = this as unknown as AppComponent; return self.fantasyDriverAssets.filter(driver=>self.contractState(driver).racesRemaining<=self.seasonRaceCount).length; }
  get marketRivalInterestCount():number { const self = this as unknown as AppComponent; return self.fantasyDriverAssets.filter(driver=>self.driverAgentProfile(driver.displayName||driver.name).rivalInterest>=25).length; }
  get marketNegotiationDriver():CareerMarketDriver|null { const self = this as unknown as AppComponent; return self.careerDriverMarket.find(driver=>driver.id===self.marketNegotiationDriverId)||null; }
  get offseasonTransferFreeAgents():CareerMarketDriver[] { const self = this as unknown as AppComponent; return self.careerDriverMarket.filter(driver=>driver.currentTeam==='Free Agent'&&!self.driverCareerProfile(driver.name).retired&&!self.driverAlreadyOnMyTeam(driver)).sort((a,b)=>b.rating-a.rating).slice(0,5); }
  get offseasonTransferExpiringDrivers():CareerMarketDriver[] { const self = this as unknown as AppComponent; return self.careerDriverMarket.filter(driver=>driver.currentTeam!=='Free Agent'&&driver.racesRemaining>0&&driver.racesRemaining<=self.seasonRaceCount&&!self.driverAlreadyOnMyTeam(driver)).sort((a,b)=>b.rating-a.rating).slice(0,5); }
  get offseasonTransferWindowSummary():string { const self = this as unknown as AppComponent; const free=self.careerDriverMarket.filter(driver=>driver.currentTeam==='Free Agent'&&!self.driverCareerProfile(driver.name).retired&&!self.driverAlreadyOnMyTeam(driver)).length;const expiring=self.careerDriverMarket.filter(driver=>driver.currentTeam!=='Free Agent'&&driver.racesRemaining>0&&driver.racesRemaining<=self.seasonRaceCount&&!self.driverAlreadyOnMyTeam(driver)).length;return `${free} free agent(s) available · ${expiring} contracts entering their final season`; }
  get selectedScoutingDriver():CareerMarketDriver|null { const self = this as unknown as AppComponent; return self.careerDriverMarket.find(driver=>driver.id===self.selectedScoutingDriverId)||null; }
  get driverScoutReportCount(): number { const self = this as unknown as AppComponent; return Object.keys(self.driverScoutReports).length; }
  get rivalDriverRecruitmentWatch(): {team:string;driver:string;rating:number;age:number;morale:number;contractRaces:number;status:'HOT'|'WATCH'|'STABLE';risk:number;reason:string}[] {
    const self = this as unknown as AppComponent;
    const standings=self.constructorStandings.slice().sort((a,b)=>b.points-a.points);
    const positionByTeam=new Map(standings.map((row,index)=>[row.name,index+1]));
    const rows:{team:string;driver:string;rating:number;age:number;morale:number;contractRaces:number;status:'HOT'|'WATCH'|'STABLE';risk:number;reason:string}[]=[];
    for(const team of self.constructors){
      if(team.name===self.selectedCareerConstructorName)continue;
      const average=team.drivers.reduce((sum,driver)=>sum+driver.rating,0)/Math.max(1,team.drivers.length);
      const teamPosition=positionByTeam.get(team.name)??10;
      for(const driver of team.drivers){
        const profile=self.driverCareerProfile(driver.name);
        if(profile.retired)continue;
        const market=self.careerDriverMarket.find(item=>item.name===driver.name&&item.currentTeam===team.name);
        const contract=self.driverContracts[driver.name];
        const contractRaces=Math.max(0,market?.racesRemaining??contract?.racesRemaining??0);
        const morale=Math.max(0,Math.min(100,self.driverMorale[driver.name]??65));
        const contractPressure=contractRaces===0?30:contractRaces<=self.seasonRaceCount?24:contractRaces<=self.seasonRaceCount*2?12:0;
        const agePressure=profile.age>=38?24:profile.age>=35?17:profile.age>=32?8:0;
        const performancePressure=driver.rating<average-3?12:driver.rating<average?6:0;
        const resultPressure=teamPosition>=8?12:teamPosition>=6?6:0;
        const moralePressure=morale<35?18:morale<50?11:morale<60?5:0;
        const risk=Math.min(100,contractPressure+agePressure+performancePressure+resultPressure+moralePressure);
        const reason=contractRaces===0?'Contract has expired; a renewal or replacement decision is due.':contractRaces<=self.seasonRaceCount?'Contract ends this season, so negotiations may decide the seat.':morale<40?'Low morale could make the driver receptive to a fresh project.':profile.age>=35?'The team may consider succession planning for an experienced driver.':teamPosition>=8&&driver.rating<average?'Poor team results and a weaker seat make this line-up worth monitoring.':'No immediate trigger; this is a longer-term paddock watch.';
        rows.push({team:team.name,driver:driver.name,rating:driver.rating,age:profile.age,morale,contractRaces,status:risk>=45?'HOT':risk>=22?'WATCH':'STABLE',risk,reason});
      }
    }
    return rows.sort((a,b)=>b.risk-a.risk||a.contractRaces-b.contractRaces||a.driver.localeCompare(b.driver)).slice(0,10);
  }
  get eligibleEmergencyFreeAgents():CareerMarketDriver[] { const self = this as unknown as AppComponent; const seats=self.raceSeats();return self.careerDriverMarket.filter(driver=>driver.currentTeam==='Free Agent'&&!seats.has(driver.name)&&!self.isDriverMedicallyUnavailable(driver.name)&&driver.rating>=60&&!self.driverCareerProfile(driver.name).retired&&self.driverCareerProfile(driver.name).age>=18).sort((a,b)=>b.rating-a.rating).slice(0,6); }
}
