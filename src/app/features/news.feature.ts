import type { AppComponent } from '../app.component';
import { isNewsMail } from '../domain/career-inbox';
import { stable } from './dock.feature';

export type PaddockNewsItem = { key: string; dateIso: string; when: string; source: string; title: string; detail: string };

/** How many stories the News page keeps. */
const NEWS_LIMIT = 60;

/**
 * The News page: stories about the paddock and other teams, next to the inbox.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class NewsFeature {
  /** Paddock mail and the weekly stories from the calendar, newest first. */
  paddockNews(this: AppComponent): PaddockNewsItem[] { return stable(this, 'paddock-news', this.buildPaddockNews()); }

  buildPaddockNews(this: AppComponent): PaddockNewsItem[] {
    const stories: Omit<PaddockNewsItem, 'key' | 'when'>[] = [];
    for (const mail of this.careerMail.filter(isNewsMail)) {
      const sent = Date.parse(`${mail.dateLabel} 12:00 UTC`);
      const dateIso = /^\d{1,2} \w{3} \d{4}$/.test(mail.dateLabel) && Number.isFinite(sent) ? new Date(sent).toISOString().slice(0, 10) : `${mail.seasonYear}-01-01`;
      for (const item of mail.digestItems?.length ? mail.digestItems : [mail]) stories.push({ dateIso, source: item.sender, title: item.subject, detail: item.body });
    }
    // The twice-monthly "Paddock briefing" only repeats which race is next.
    for (const item of this.careerCalendarNews) if ((item.kind === 'news' || item.kind === 'market') && item.title !== 'Paddock briefing') stories.push({ dateIso: item.date, source: 'Paddock press', title: item.title, detail: item.detail });
    const seen = new Set<string>();
    return stories
      .map(story => ({ ...story, key: `${story.dateIso}|${story.title}`, when: this.shortDate(story.dateIso, true) }))
      .filter(story => !seen.has(story.key) && !!seen.add(story.key))
      .sort((a, b) => b.dateIso.localeCompare(a.dateIso))
      .slice(0, NEWS_LIMIT);
  }

  openNews(this: AppComponent): void {
    this.inboxView = 'news';
    this.newsSeenKey = this.paddockNews()[0]?.key ?? '';
    this.save();
  }

  trackNews(this: AppComponent, _index: number, item: PaddockNewsItem): string { return item.key; }

  /** True when a story came in since the player last opened the News page. */
  get hasFreshNews(): boolean { const self = this as unknown as AppComponent; const newest=self.paddockNews()[0]; return !!newest&&newest.key!==self.newsSeenKey; }
  get careerHqNewsFeed(): {kind:'development'|'confirmed'|'rumour';tag:string;headline:string;detail:string;source:string;when:string}[] {
    const self = this as unknown as AppComponent;
    const items:{kind:'development'|'confirmed'|'rumour';tag:string;headline:string;detail:string;source:string;when:string;order:number}[]=[];
    for(const project of self.developmentProjects){
      const pack=self.projectPackage(project);if(!pack)continue;
      items.push({kind:'development',tag:'R&D UPDATE',headline:`${pack.name}: ${Math.round(self.projectProgressPercent(project))}% complete`,detail:`${self.partStatus(project)}. ${project.onlyOne ? 'Both cars have it after the next race.' : `The part can be on the car in about ${self.developmentDaysRemaining(project)} days if it passes its test.`}`,source:'Team engineering',when:`${self.seasonYear} · Round ${self.nextRound}`,order:1000+project.progress});
    }
    for(const report of self.developmentReports.slice(0,2))items.push({kind:'development',tag:'UPGRADE INSTALLED',headline:`${report.packageName} reaches the car`,detail:`${report.statLabel||'Car capability'} changed from ${Math.round(report.beforeStat??0)} to ${Math.round(report.afterStat??0)}. ${report.replacedPackage?`It replaces ${report.replacedPackage}.`:'A new technical package has been installed.'}`,source:'Technical department',when:`${report.year} · Round ${report.round}`,order:900+report.year*30+report.round});
    for(const news of self.academyNews.slice(0,2))items.push({kind:'confirmed',tag:'DRIVER ACADEMY',headline:news.message,detail:'An update from the junior and reserve driver programme.',source:'Academy desk',when:`${news.year} · Round ${news.round}`,order:800+news.year*30+news.round});
    for(const story of self.driverMarketNews.slice(0,2))items.push({kind:'confirmed',tag:'DRIVER MARKET',headline:story,detail:'A confirmed development in the simulated driver market.',source:'Paddock wire',when:`${self.seasonYear} · Round ${self.nextRound}`,order:700});
    const teams=self.constructors.filter(team=>team.name!==self.selectedCareerConstructorName);
    const prospects=[...self.academyProspects,...self.academyRoster,...self.careerDriverMarket.filter(driver=>driver.currentTeam==='Free Agent').map(driver=>({name:driver.name})),...self.constructors.flatMap(team=>team.drivers).filter(driver=>!self.fantasyDriverAssets.some(asset=>(asset.displayName||asset.name)===driver.name)).map(driver=>({name:driver.name}))];
    if(teams.length&&prospects.length){
      const seed=self.hash(`${self.careerSaveId}|hq-press-rumour|${self.seasonYear}|${self.nextRound}`);
      const team=teams[seed%teams.length];const prospect=prospects[Math.floor(seed/Math.max(1,teams.length))%prospects.length];
      items.push({kind:'rumour',tag:'JOURNALIST RUMOUR',headline:`${team.name} linked with ${prospect.name} in youth-driver move`,detail:`Paddock reporters believe ${team.name} could be monitoring the young driver’s progress. There is no confirmed agreement, and this story does not change any contract or team roster.`,source:'The Paddock Ledger · speculative',when:`${self.seasonYear} · Round ${self.nextRound}`,order:600});
    }
    if(teams.length){
      const seed=self.hash(`${self.careerSaveId}|hq-media-rival|${self.seasonYear}|${self.nextRound}`);const rival=teams[(seed>>>3)%teams.length];
      const profile=self.rivalTeamProfiles[rival.name]??self.defaultRivalProfile(rival.name,self.seasonYear);
      items.push({kind:'rumour',tag:'MEDIA SPECULATION',headline:`Questions raised over ${rival.name}’s next upgrade direction`,detail:`Journalists are debating whether the team will prioritise ${profile.focus==='aero'?'aerodynamics':profile.focus==='chassis'?'chassis performance':profile.focus==='engine'?'engine power':'reliability'} before the next development cycle. This is paddock speculation, not an official team announcement.`,source:'Grand Prix Journal · opinion',when:`${self.seasonYear} · Round ${self.nextRound}`,order:500});
    }
    return items.sort((a,b)=>b.order-a.order).slice(0,6).map(({order,...item})=>item);
  }
}
