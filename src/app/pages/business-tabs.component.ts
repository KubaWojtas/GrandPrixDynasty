import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { AppComponent } from '../app.component';

/**
 * The page tabs of the Business section.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdBusinessTabs]',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './business-tabs.component.html'
})
export class BusinessTabsComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
}
