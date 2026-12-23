import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { AppComponent } from '../app.component';
import { CarDockItemComponent } from '../dock/car-dock-item.component';
import { FinancesDockItemComponent } from '../dock/finances-dock-item.component';
import { HqDockItemComponent } from '../dock/hq-dock-item.component';
import { InboxDockItemComponent } from '../dock/inbox-dock-item.component';
import { SearchDockItemComponent } from '../dock/search-dock-item.component';
import { SeasonDockItemComponent } from '../dock/season-dock-item.component';
import { TeamDockItemComponent } from '../dock/team-dock-item.component';

/**
 * The main navigation dock on the left.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdDock]',
  standalone: true,
  imports: [CommonModule, CarDockItemComponent, FinancesDockItemComponent, HqDockItemComponent, InboxDockItemComponent, SearchDockItemComponent, SeasonDockItemComponent, TeamDockItemComponent],
  templateUrl: './dock.component.html'
})
export class DockComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
}
