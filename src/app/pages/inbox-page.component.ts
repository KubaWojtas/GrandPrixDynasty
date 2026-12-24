import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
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
export class InboxPageComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
}
