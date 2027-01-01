import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { AppComponent } from '../app.component';

/**
 * The evening in race week: one small choice. The drawing of the place is in the header.
 * It sits on its element in the parent template (attribute selector).
 */
@Component({
  selector: '[gpdRaceEvening]',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './race-evening.component.html'
})
export class RaceEveningComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
}
