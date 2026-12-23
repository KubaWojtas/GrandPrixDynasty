import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { AppComponent } from '../app.component';

/**
 * The regulations page: rule changes and how you adapt.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdRegulationsPage]',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './regulations-page.component.html'
})
export class RegulationsPageComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
}
