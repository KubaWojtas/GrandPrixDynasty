import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { AppComponent } from '../app.component';

/**
 * The race week: briefings, practice and the weekend overview.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdRaceWeek]',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './race-week.component.html'
})
export class RaceWeekComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
}
