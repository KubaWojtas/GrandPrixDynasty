import * as pricing from '../domain/pricing';
import type {
  Constructor,
  CommandPaletteItem,
} from '../app.models';
import type { AppComponent } from '../app.component';

/**
 * Dock, command palette, notification centre, profile and settings panels.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class NavigationFeature {
  toggleDockGroup(this: AppComponent, group: 'team' | 'people' | 'championship'): void {
    this.expandedDockGroup = this.expandedDockGroup === group ? '' : group;
  }

  openProfilePanel(this: AppComponent): void { this.profilePanelOpen = true; this.expandedDockGroup = ''; this.settingsPanelOpen = false; }
  closeProfilePanel(this: AppComponent): void { this.profilePanelOpen = false; }
  openSettingsPanel(this: AppComponent): void { this.settingsPanelOpen = true; this.expandedDockGroup = ''; this.profilePanelOpen = false; }
  closeSettingsPanel(this: AppComponent): void { this.settingsPanelOpen = false; }
  setCareerDifficulty(this: AppComponent, mode: 'casual' | 'realistic'): void { this.gameMode = mode; this.gameModeChosen = true; this.save(); this.toast = mode === 'casual' ? 'Casual career settings applied. Your current save is unchanged.' : 'Realistic career settings applied. Your current save is unchanged.'; setTimeout(() => this.toast = '', 3000); }
  toggleConstructorPreview(this: AppComponent, teamName: string): void { this.expandedConstructorPreview = this.expandedConstructorPreview === teamName ? '' : teamName; }
  constructorPreviewBudget(this: AppComponent, team: Constructor): number { return pricing.constructorPreviewBudget(team); }
  constructorPreviewPhilosophy(this: AppComponent, team: Constructor): string { return team.rating >= 92 ? 'Win now' : team.reliability >= 84 ? 'Consistency first' : 'Build for the future'; }
  constructorPreviewPhilosophyDetail(this: AppComponent, team: Constructor): string { return team.rating >= 92 ? 'Pressure to convert pace into titles.' : team.reliability >= 84 ? 'Protect points and steadily improve the car.' : 'Develop the package and create a stronger base.'; }
  constructorPreviewGoal(this: AppComponent, team: Constructor): string { return team.rating >= 92 ? 'Fight for both championships' : team.rating >= 88 ? 'Regular podiums and top-three finish' : team.rating >= 83 ? 'Challenge for the top five' : 'Score consistently and progress'; }
  constructorPreviewGoalDetail(this: AppComponent, team: Constructor): string { return team.rating >= 92 ? 'The board expects wins and a title challenge.' : team.rating >= 88 ? 'The board expects podium contention.' : team.rating >= 83 ? 'The board expects visible progress.' : 'The board values development and financial control.'; }
  openInboxAlert(this: AppComponent, item: {id:string;title:string;detail:string;category:string;icon:string;priority:'urgent'|'warning'|'info';tab:string;mailId?:string;driverName?:string}): void {
    this.closeProfilePanel();
    this.goToAlertTarget(item);
  }
  /** Opens the tab an alert points at and, for mail alerts, reveals that message with the inbox filters cleared. */
  goToAlertTarget(this: AppComponent, item:{tab:string;mailId?:string}): void {
    this.expandedDockGroup = ''; this.activeTab = item.tab as typeof this.activeTab;
    if (item.tab === 'team') this.careerHqTab = 'team';
    if (item.tab === 'development') this.careerHqTab = 'development';
    if (item.mailId) { const mail = this.careerMail.find(entry => entry.id === item.mailId); if (mail) { mail.read = true; this.expandedCareerMailId = mail.id; this.clearInboxFilters(); } }
    this.save();
  }
  toggleNotificationCenter(this: AppComponent): void { this.notificationCenterOpen = !this.notificationCenterOpen; if (this.notificationCenterOpen) { this.expandedDockGroup = ''; this.notificationCenterView = 'active'; } }
  closeNotificationCenter(this: AppComponent): void { this.notificationCenterOpen = false; }
  notificationCategoryGroup(this: AppComponent, category:string): 'decision'|'technical'|'contracts'|'sponsors'|'messages' { const value=category.toLowerCase(); if(value.includes('decision'))return 'decision';if(value.includes('technical')||value.includes('r&d')||value.includes('power unit'))return 'technical';if(value.includes('contract')||value.includes('staff'))return 'contracts';if(value.includes('sponsor'))return 'sponsors';return 'messages'; }
  isNotificationSnoozed(this: AppComponent, id:string):boolean { const snooze=this.notificationSnoozes[id]; if(!snooze)return false; return snooze.untilYear>this.seasonYear || (snooze.untilYear===this.seasonYear && snooze.untilRound>this.nextRound); }
  snoozeNotification(this: AppComponent, item:{id:string;title:string;detail:string;category:string;icon:string;priority:'urgent'|'warning'|'info';tab:string;mailId?:string}):void { if(item.priority==='urgent')return;const untilRound=this.nextRound<this.seasonRaceCount?this.nextRound+1:1,untilYear=this.nextRound<this.seasonRaceCount?this.seasonYear:this.seasonYear+1;this.notificationSnoozes[item.id]={untilYear,untilRound};this.notificationSnoozedHistory=[{...item,dateLabel:`Snoozed at ${this.seasonYear} · Round ${this.nextRound}`,historyType:'snoozed' as const},...this.notificationSnoozedHistory.filter(entry=>entry.id!==item.id)].slice(0,40);this.save(); }
  openHistoryMail(this: AppComponent, mailId:string):void { this.closeNotificationCenter();this.activeTab='inbox';this.clearInboxFilters();const mail=this.careerMail.find(item=>item.id===mailId);if(mail){mail.read=true;this.expandedCareerMailId=mail.id;}this.save(); }
  openNotification(this: AppComponent, item:{id:string;tab:string;mailId?:string;driverName?:string}): void { this.closeNotificationCenter(); if (item.id.startsWith('power-')) { this.openCarParts(); return; } this.goToAlertTarget(item); }

  openCommandPalette(this: AppComponent): void {
    if (!this.careerStarted || this.weekendMode()) return;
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
    if(item.action==='qualifying') { this.activeTab='race'; this.expandedDockGroup=''; this.closeCommandPalette(); this.runFullQualifying(); return; }
    if(item.action==='strategy') { this.activeTab='race'; this.expandedDockGroup=''; this.closeCommandPalette(); this.openStrategyScreen(); return; }
    if(item.action==='driver-profile' && item.driverName) { this.openDriverProfile(item.driverName); return; }
    if(item.action==='simulate-season') { this.closeCommandPalette(); this.simulateFullSeason(); return; }
    if(item.tab) this.activeTab=item.tab as typeof this.activeTab;
    // Resolve the owning navigation destination as well as the content tab.
    // Without this, command-palette shortcuts could open the right panel while
    // leaving the wrong dock group highlighted (for example Market from Finances).
    if(item.tab==='team' || item.tab==='drivers' || item.tab==='staff' || item.tab==='people' || item.tab==='market') this.activeDockSection='team';
    if(item.tab==='development') this.activeDockSection='car';
    if(item.tab==='calendar' || item.tab==='race' || item.tab==='standings' || item.tab==='analysis') this.activeDockSection='season';
    if(item.tab==='inbox') this.activeDockSection='inbox';
    if(item.tab==='history') this.activeDockSection='business';
    if(item.hqTab) {
      this.careerHqTab=item.hqTab;
      if(['finances','cashFlow','commitments','sponsors','transactions','reports','seasonFinance'].includes(item.hqTab)) this.activeDockSection='business';
      if(item.hqTab==='seasonFinance' || item.hqTab==='legacy' || item.hqTab==='regulations') this.activeDockSection='season';
      if(['teamOverview','drivers','staff','contracts'].includes(item.hqTab)) this.activeDockSection='team';
      if(item.hqTab==='team') this.activeDockSection=item.id==='facilities'?'car':'team';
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
      else if (tab === 'cashFlow') this.careerHqTab = 'cashFlow';
      else if (tab === 'commitments') this.careerHqTab = 'commitments';
      else if (tab === 'sponsors') this.careerHqTab = 'sponsors';
      else if (tab === 'transactions') this.careerHqTab = 'transactions';
      else if (tab === 'reports') this.careerHqTab = 'reports';
      else if (tab === 'history') this.careerHqTab = 'reports';
    }
    if (section === 'season' && tab === 'history') this.careerHqTab = 'regulations';
    if (section === 'season' && tab === 'world') { this.activeTab = 'career'; this.careerHqTab = 'world'; }
    if (section === 'season' && tab === 'careerLegacy') { this.activeTab = 'career'; this.careerHqTab = 'legacy'; }
    if (section === 'season' && tab === 'careerHistory') { this.activeTab = 'career'; this.careerHqTab = 'seasonFinance'; }
    this.expandedDockGroup = '';
  }

  openDockDestination(this: AppComponent, tab: string, hqTab?: 'team' | 'contracts' | 'development' | 'seasonFinance' | 'finances' | 'cashFlow' | 'commitments' | 'sponsors' | 'transactions' | 'reports' | 'regulations'): void {
    this.activeTab = tab as typeof this.activeTab;
    if (hqTab) this.careerHqTab = hqTab;
    this.expandedDockGroup = '';
  }
  changeCalendarMonth(this: AppComponent, delta: number): void { this.calendarMonthOffset = Math.max(-24, Math.min(36, this.calendarMonthOffset + delta)); }
}
