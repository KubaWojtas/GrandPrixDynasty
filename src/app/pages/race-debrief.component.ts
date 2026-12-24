import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { AppComponent } from '../app.component';

/**
 * The debrief of a race this season: how your drivers did, what the engineers saw and the lesson the team takes.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdRaceDebrief]',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './race-debrief.component.html'
})
export class RaceDebriefComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
  /** The race on show. */
  @Input({ required: true }) race!: NonNullable<AppComponent['selectedHistoryRace']>;
}
