import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { AppComponent } from '../app.component';
import { HqDockItemComponent } from '../dock/hq-dock-item.component';
import { InboxDockItemComponent } from '../dock/inbox-dock-item.component';
import { SearchDockItemComponent } from '../dock/search-dock-item.component';
import { SeasonDockItemComponent } from '../dock/season-dock-item.component';
import { ManagerPassComponent } from '../pit-wall/manager-pass.component';
import { CommandPaletteComponent } from './command-palette.component';
import { LeaguePageComponent } from './league-page.component';

/**
 * The game while you have no team: job offers, your reputation, letters and the results of every league.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdFreeAgent]',
  standalone: true,
  imports: [CommonModule, CommandPaletteComponent, HqDockItemComponent, InboxDockItemComponent, LeaguePageComponent, ManagerPassComponent, SearchDockItemComponent, SeasonDockItemComponent],
  templateUrl: './free-agent.component.html'
})
export class FreeAgentComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
}
