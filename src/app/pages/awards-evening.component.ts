import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { AppComponent } from '../app.component';
import { RaceHighlightsComponent } from '../pit-wall/race-highlights.component';

/**
 * The awards evening after the last race. The final tables and the money follow it.
 * It sits on its element in the parent template (attribute selector).
 */
@Component({
  selector: '[gpdAwardsEvening]',
  standalone: true,
  imports: [CommonModule, RaceHighlightsComponent],
  templateUrl: './awards-evening.component.html'
})
export class AwardsEveningComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
  /** The pass of the year plays where the stage was. */
  watching = false;
  /** On a phone the stage is above the button, out of sight. */
  showReplay(side: HTMLElement): void { this.watching = true; setTimeout(() => side.scrollIntoView({ block: 'nearest' })); }
}
