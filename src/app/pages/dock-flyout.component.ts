import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { AppComponent } from '../app.component';
import type { DockSection } from '../features/dock.feature';

/**
 * The menu with the pages of a dock section.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdDockFlyout]',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './dock-flyout.component.html'
})
export class DockFlyoutComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
  /** The dock section whose pages are listed; the parent only shows the menu while one is open. */
  @Input({ required: true }) section!: DockSection;
}
