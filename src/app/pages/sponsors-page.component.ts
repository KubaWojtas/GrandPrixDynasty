import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { AppComponent } from '../app.component';

/**
 * The sponsors page: partners, offers and business deals.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdSponsorsPage]',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './sponsors-page.component.html'
})
export class SponsorsPageComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
}
