import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { AppComponent } from '../app.component';

/**
 * The start screen: pick the starting season and the team to manage.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdCareerStart]',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './career-start.component.html'
})
export class CareerStartComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
}
