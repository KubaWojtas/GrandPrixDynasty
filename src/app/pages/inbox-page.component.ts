import { CommonModule } from '@angular/common';
import { Component, Input, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { AppComponent } from '../app.component';
import { NewsPageComponent } from './news-page.component';
import { AgentTalksComponent } from '../talks/agent-talks.component';

/**
 * The inbox: mail, decisions and news.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdInboxPage]',
  standalone: true,
  imports: [CommonModule, FormsModule, AgentTalksComponent, NewsPageComponent],
  templateUrl: './inbox-page.component.html'
})
export class InboxPageComponent implements OnInit {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;

  /** The first message is on screen at once, so it counts as opened. Later, because the dock has already drawn its counter. */
  ngOnInit(): void {
    void Promise.resolve().then(() => { const mail = this.g.selectedCareerMail; if (this.g.inboxView === 'inbox' && mail && !mail.read) this.g.openCareerMail(mail.id); });
  }
}
