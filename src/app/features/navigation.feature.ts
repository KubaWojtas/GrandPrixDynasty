import { STAFF_KEYS } from '../domain/staff-roles';
import { stable } from './dock.feature';
import type { StaffRole } from '../app.models';
import type {
  CommandPaletteItem,
} from '../app.models';
import type { FreeAgentPage } from './free-agent.feature';
import type { AppComponent } from '../app.component';

/**
 * Dock, command palette, notification centre, profile and settings panels.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class NavigationFeature {

  openProfilePanel(this: AppComponent): void { this.profilePanelOpen = true; this.expandedDockGroup = ''; this.settingsPanelOpen = false; }
  closeProfilePanel(this: AppComponent): void { this.profilePanelOpen = false; }
  openSettingsPanel(this: AppComponent): void { this.settingsPanelOpen = true; this.expandedDockGroup = ''; this.profilePanelOpen = false; }
  closeSettingsPanel(this: AppComponent): void { this.settingsPanelOpen = false; }
  setCareerDifficulty(this: AppComponent, mode: 'casual' | 'realistic'): void { this.gameMode = mode; this.gameModeChosen = true; this.save(); this.toast = mode === 'casual' ? 'Casual career settings applied. Your current save is unchanged.' : 'Realistic career settings applied. Your current save is unchanged.'; setTimeout(() => this.toast = '', 3000); }
  closeNotificationCenter(this: AppComponent): void { this.notificationCenterOpen = false; }
  isNotificationSnoozed(this: AppComponent, id:string):boolean { const snooze=this.notificationSnoozes[id]; if(!snooze)return false; return snooze.untilYear>this.seasonYear || (snooze.untilYear===this.seasonYear && snooze.untilRound>this.nextRound); }

  openCommandPalette(this: AppComponent): void {
    if (!this.freeAgent && (!this.careerStarted || this.weekendMode())) return;
    this.commandPaletteOpen = true;
    this.commandPaletteQuery = '';
    this.commandPaletteIndex = 0;
    this.expandedDockGroup = '';
  }

  closeCommandPalette(this: AppComponent): void { this.commandPaletteOpen = false; this.commandPaletteQuery = ''; this.commandPaletteIndex=0; }

  onCommandQueryChanged(this: AppComponent): void { this.commandPaletteIndex=0; }

  moveCommandSelection(this: AppComponent, delta:number,event:Event): void { event.preventDefault(); const count=this.filteredCommandItems.length; if(count) this.commandPaletteIndex=(this.commandPaletteIndex+delta+count)%count; }

  runSelectedCommand(this: AppComponent): void { const items=this.filteredCommandItems; const item=items[Math.min(this.commandPaletteIndex,Math.max(0,items.length-1))]; if(item) this.executeCommand(item); }

  executeCommand(this: AppComponent, item: CommandPaletteItem): void {
    if(this.freeAgent) { this.closeCommandPalette(); this.openFreeAgentPage(item.tab as FreeAgentPage); return; }
    if(item.action==='qualifying') { this.activeTab='race'; this.expandedDockGroup=''; this.closeCommandPalette(); this.runFullQualifying(); return; }
    if(item.action==='strategy') { this.activeTab='race'; this.expandedDockGroup=''; this.closeCommandPalette(); this.openStrategyScreen(); return; }
    if(item.action==='driver-profile' && item.driverName) { this.openDriverProfile(item.driverName); return; }
    if(item.action==='simulate-season') { this.closeCommandPalette(); this.simulateFullSeason(); return; }
    if(item.tab) this.activeTab=item.tab as typeof this.activeTab;
    // Resolve the owning navigation destination as well as the content tab.
    // Without this, command-palette shortcuts could open the right panel while
    // leaving the wrong dock group highlighted (for example Market from Finances).
    if(item.tab==='team' || item.tab==='drivers' || item.tab==='staff' || item.tab==='people' || item.tab==='market' || item.tab==='academy') this.activeDockSection='team';
    if(item.tab==='development') this.activeDockSection='car';
    if(item.tab==='calendar' || item.tab==='race' || item.tab==='standings') this.activeDockSection='season';
    if(item.tab==='inbox') this.activeDockSection='inbox';
    if(item.tab==='history') this.activeDockSection='business';
    if(item.hqTab) {
      this.careerHqTab=item.hqTab;
      if(['finances','sponsors','transactions','fans','seasonFinance'].includes(item.hqTab)) this.activeDockSection='business';
      if(item.hqTab==='principals') this.activeDockSection='season';
      if(item.id==='regulations') this.carViewTab='regulations';
      if(item.hqTab==='seasonFinance' || item.hqTab==='legacy') this.activeDockSection='team';
      if(['teamOverview','drivers','staff','contracts'].includes(item.hqTab)) this.activeDockSection='team';
      if(item.hqTab==='team') this.activeDockSection='car';
      if(item.hqTab==='development') this.activeDockSection='car';
    }
    if(item.driverName) this.selectedDriverRelationName=item.driverName;
    this.expandedDockGroup='';
    this.closeCommandPalette();
  }

  navigateDock(this: AppComponent, section: 'hq' | 'team' | 'car' | 'business' | 'season' | 'inbox', tab: string): void {
    this.activeDockSection = section;
    this.activeTab = (section === 'business' ? 'history' : section === 'team' && tab === 'contracts' ? 'team' : tab) as typeof this.activeTab;

    // The legacy management panels are still keyed to careerHqTab. Keep that
    // state in sync with the new destination tabs so navigation changes the
    // visible panel as well as the selected tab styling.
    if (section === 'hq') this.careerHqTab = 'overview';
    if (section === 'team') {
      if (tab === 'team') this.careerHqTab = 'teamOverview';
      if (tab === 'drivers') this.careerHqTab = 'drivers';
      if (tab === 'staff') this.careerHqTab = 'staff';
      if (tab === 'contracts') this.careerHqTab = 'contracts';
    }
    if (section === 'car') {
      if (tab === 'development') this.careerHqTab = 'development';
      if (tab === 'team') this.careerHqTab = 'team';
    }
    if (section === 'business') {
      if (tab === 'finances') this.careerHqTab = 'finances';
      else if (tab === 'sponsors') this.careerHqTab = 'sponsors';
      else if (tab === 'transactions') this.careerHqTab = 'transactions';
      else if (tab === 'fans') this.careerHqTab = 'fans';
      else if (tab === 'history') this.careerHqTab = 'finances';
    }
    this.rivalCallReply = null;
    if (section === 'season' && tab === 'principals') { this.activeTab = 'career'; this.careerHqTab = 'principals'; }
    if (section === 'season' && tab === 'world') { this.activeTab = 'career'; this.careerHqTab = 'world'; }
    if (section === 'team' && tab === 'careerLegacy') { this.activeTab = 'career'; this.careerHqTab = 'legacy'; this.jobTab = this.boardWaits() ? 'board' : 'you'; }
    if (section === 'team' && tab === 'careerHistory') { this.activeTab = 'career'; this.careerHqTab = 'seasonFinance'; }
    this.expandedDockGroup = '';
  }

  get notificationCenterItems(): {id:string;title:string;detail:string;category:string;icon:string;priority:'urgent'|'warning'|'info';tab:string;mailId?:string;driverName?:string}[] {
    const self = this as unknown as AppComponent;
    const items:{id:string;title:string;detail:string;category:string;icon:string;priority:'urgent'|'warning'|'info';tab:string;mailId?:string;driverName?:string}[]=[];
    for (const mail of self.inboxMail) if (!mail.read || (mail.action && !mail.action.resolved)) { if(mail.action?.resolved)continue; if(!mail.action && mail.category!=='medical' && mail.category!=='race')continue; items.push({id:`mail-${mail.id}`,title:mail.subject,detail:`${mail.sender} · ${mail.seasonYear}${mail.round ? ` · Round ${mail.round}` : ''}${mail.action && !mail.action.resolved ? ' · Decision required' : ''}`,category:mail.action && !mail.action.resolved ? 'Decision' : mail.category==='medical' ? 'Medical' : mail.category==='race' ? 'Race report' : 'Message',icon:mail.category==='medical'?'✚':mail.category==='race'?'🏁':mail.action&&!mail.action.resolved?'⚑':'✉',priority:mail.action&&!mail.action.resolved ? 'urgent' : mail.category==='medical' ? 'warning' : 'info',tab:'inbox',mailId:mail.id}); }
    if (!self.lowerLeague) for (const driver of self.fantasyDriverAssets) { const name=driver.displayName||driver.name; const contract=self.contractState(driver); if (contract.racesRemaining>0 && contract.racesRemaining<=self.seasonRaceCount && !self.departureAccepted(driver)) items.push({id:`contract-${name}`,title:`Contract decision: ${name}`,detail:`${self.contractYearsRemaining(driver)} contracted season(s) remaining. Review renewal terms before the season ends.`,category:'Driver contract',icon:'↻',priority:contract.racesRemaining<=Math.max(2,Math.ceil(self.seasonRaceCount/4))?'urgent':'warning',tab:'team',driverName:name}); const state=self.powerUnitState(driver); if(state.engineBroken||state.engineWearPercent>=80)items.push({id:`power-${name}`,title:`Power unit: ${name}`,detail:state.engineBroken?'Engine failure recorded. A replacement may be required before the next race.':`Engine health is down to ${100 - Math.round(state.engineWearPercent)}%; review replacement risk before qualifying.`,category:'Technical warning',icon:'⚙',priority:state.engineBroken?'urgent':'warning',tab:'team',driverName:name}); }
    for (const move of self.staffCareerMoves) items.push({id:`staff-move-${move.id}`,title:`Outside offer: ${move.staffName}`,detail:`A rival is interested in your ${self.staffRoleLabel(move.role).toLowerCase()}. Respond before round ${move.expiresRound}.`,category:'Staff retention',icon:'★',priority:move.expiresRound<=self.nextRound+1?'urgent':'warning',tab:'staff'});
    for (const deal of self.sponsorContracts) { if (deal.visibilityRequirement==='showcase' && deal.visibilityReviewYear!==self.seasonYear) items.push({id:`sponsor-${deal.id}`,title:`Sponsor commitment: ${deal.name}`,detail:'Annual visibility showcase is due before the commercial review.',category:'Sponsor deadline',icon:'◇',priority:'warning',tab:'team'}); else if ((deal.satisfaction??75)<=35) items.push({id:`sponsor-satisfaction-${deal.id}`,title:`Sponsor relationship at risk: ${deal.name}`,detail:`Partner satisfaction is ${deal.satisfaction}/100. Review commercial commitments.`,category:'Sponsor deadline',icon:'◇',priority:'urgent',tab:'team'}); }
    for (const project of self.developmentProjects) if (project.duration-project.progress<=1) items.push({id:`project-${project.id}`,title:`R&D delivery approaching`,detail:`${self.projectName(project)} is due within one completed race weekend.`,category:'Technical warning',icon:'⚙',priority:'warning',tab:'development'});
    const rank={urgent:0,warning:1,info:2}; return items.filter(item=>!self.isNotificationSnoozed(item.id)).sort((a,b)=>rank[a.priority]-rank[b.priority] || (a.mailId ? -1:0) - (b.mailId ? -1:0)).slice(0,40);
  }
  get commandPaletteItems(): CommandPaletteItem[] {
    const self = this as unknown as AppComponent;
    const items: CommandPaletteItem[] = self.lowerLeague ? [
      {id:'hq',label:'Home',description:'The table, your drivers, money and goals',category:'Screen',icon:'⌂',tab:'career',hqTab:'overview'},
      {id:'drivers',label:'Drivers',description:'Your two seats, now and next season',category:'Screen',icon:'♙',tab:'drivers',hqTab:'drivers'},
      {id:'development',label:'Car',description:'Engineers and how the teams compare',category:'Screen',icon:'⚙',tab:'development',hqTab:'development'},
      {id:'finance',label:'Money for this season',description:'What you spent, sponsors and payments',category:'Screen',icon:'€',tab:'history',hqTab:'finances'},
      {id:'world',label:'Other leagues',description:'What happens in F1',category:'Screen',icon:'◎',tab:'career',hqTab:'world'},
      {id:'standings',label:'Championship standings',description:'Teams, drivers and season statistics',category:'Screen',icon:'🏆',tab:'standings'},
      {id:'calendar',label:'Season calendar',description:'Race dates',category:'Screen',icon:'▦',tab:'calendar'},
      {id:'inbox',label:'Team inbox',description:'Messages and choices',category:'Screen',icon:'✉',tab:'inbox'},
    ] : [
      {id:'hq',label:'Home',description:'Decisions, calendar, news and standings',category:'Screen',icon:'⌂',tab:'career',hqTab:'overview'},
      {id:'team',label:'Team management',description:'Drivers, staff, contracts and team operations',category:'Screen',icon:'♟',tab:'team',hqTab:'teamOverview'},
      {id:'facilities',label:'Facilities',description:'Factory, wind tunnel, simulator and owner investment proposals',category:'Screen',icon:'⌂',tab:'team',hqTab:'team'},
      {id:'development',label:'Car development',description:'Upgrade packages and active R&D projects',category:'Screen',icon:'⚙',tab:'development',hqTab:'development'},
      {id:'finance',label:'Finances overview',description:'Cash, the next race, and what came in and went out this season',category:'Screen',icon:'€',tab:'history',hqTab:'finances'},
      {id:'principals',label:'Rival principals',description:'What the other team principals think of you, and your deals',category:'Screen',icon:'☎',tab:'career',hqTab:'principals'},
      {id:'finance-fans',label:'Fans',description:'What moves your fan base and whom they come for',category:'Screen',icon:'♥',tab:'history',hqTab:'fans'},
      {id:'finance-transactions',label:'Transaction ledger',description:'Recent income and expenses',category:'Screen',icon:'▤',tab:'history',hqTab:'transactions'},
      {id:'sponsors',label:'Sponsors & partnerships',description:'Partner contracts, offers, targets and commercial operations',category:'Screen',icon:'◎',tab:'history',hqTab:'sponsors'},
      {id:'world',label:'F1 World',description:'Media, paddock politics, rival teams and sponsor reactions',category:'Screen',icon:'🌐',tab:'career',hqTab:'seasonFinance'},
      {id:'career-legacy',label:'Your job',description:'Season goal, your contract, job offers and owners',category:'Screen',icon:'★',tab:'career',hqTab:'legacy'},
      {id:'regulations',label:'Regulations & technical cycles',description:'This season\'s rules, the coming ones and what they cost your car',category:'Screen',icon:'⚖',tab:'development',hqTab:'development'},
      {id:'drivers',label:'Drivers',description:'Morale, relationships, training and comparisons',category:'Screen',icon:'♙',tab:'drivers',hqTab:'drivers'},
      {id:'staff',label:'Staff & leadership',description:'Ambitions, retention, reviews and succession',category:'Screen',icon:'★',tab:'staff'},
      {id:'market',label:'Transfers',description:'Driver market: talk to drivers, and who drives where next season',category:'Screen',icon:'⇄',tab:'market'},
      {id:'academy',label:'Academy',description:'Young drivers, reserves and scouts',category:'Screen',icon:'✧',tab:'academy'},
      {id:'standings',label:'Championship standings',description:'Teams, drivers and season statistics',category:'Screen',icon:'🏆',tab:'standings'},
      {id:'calendar',label:'Season calendar',description:'Race dates, paddock agenda and operations',category:'Screen',icon:'▦',tab:'calendar'},
      {id:'inbox',label:'Team inbox',description:'Messages, offers and pending decisions',category:'Screen',icon:'✉',tab:'inbox'},
    ];
    // Every driver the team knows of opens their profile: your drivers, the market and the academy.
    if (!self.lowerLeague) for (const driver of self.driverComparisonOptions()) items.push({id:`driver-${driver.name}`,label:driver.name,description:`Driver profile · ${driver.rating} rating · ${driver.team}`,category:'Driver',icon:'♙',action:'driver-profile',driverName:driver.name});
    for (const role of STAFF_KEYS) { const staff=self.staffRoster[role]; if(staff) items.push({id:`staff-${role}`,label:staff.name,description:`${self.staffRoleLabel(role)} · staff profile and career status`,category:'Staff',icon:'★',tab:'staff'}); }
    for (const project of self.developmentProjects) { items.push({id:`upgrade-${project.id}`,label:self.projectName(project),description:`Active ${project.category} project · ${project.progress}/${project.duration} progress`,category:'Upgrade',icon:'⚙',tab:'development',hqTab:'development'}); }
    if (!self.seasonComplete && !self.liveRaceActive && self.qualifyingRound !== self.nextRound && !self.qualifyingStage) items.push({id:'action-qualifying',label:'Run qualifying',description:'Start the next qualifying session',category:'Action',icon:'▶',action:'qualifying'});
    if (!self.seasonComplete && self.qualifyingRound === self.nextRound && self.qualifyingResults.length && !self.liveRaceActive) items.push({id:'action-strategy',label:'Open race strategy',description:'Review the grid and plan tyre stops',category:'Action',icon:'⚑',action:'strategy'});
    if (!self.seasonComplete && !self.liveRaceActive && self.qualifyingRound !== self.nextRound && !self.qualifyingStage) items.push({id:'action-simulate',label:'Simulate full season',description:'Run the season simulation to its conclusion',category:'Action',icon:'⏭',action:'simulate-season'});
    return items;
  }
  get filteredCommandItems(): CommandPaletteItem[] {
    const self = this as unknown as AppComponent;
    const query=self.commandPaletteQuery.trim().toLocaleLowerCase();
    const items=(self.freeAgent?self.freeAgentCommands():self.commandPaletteItems).filter(item=>!query || `${item.label} ${item.description} ${item.category} ${item.id}`.toLocaleLowerCase().includes(query));
    // The same objects while nothing changed: leaving the search box refreshes the page, and new rows would lose the click.
    return stable(self, 'command-items', items.slice(0,12));
  }
}
