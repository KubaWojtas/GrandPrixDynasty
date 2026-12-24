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
}
