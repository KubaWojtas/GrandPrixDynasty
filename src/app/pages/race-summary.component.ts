import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { AppComponent } from '../app.component';
import { PitWallPanelsComponent } from '../pit-wall/pit-wall-panels.component';
import { RaceHighlightsComponent } from '../pit-wall/race-highlights.component';

/**
 * The review after a race: results and the debrief.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdRaceSummary]',
  standalone: true,
  imports: [CommonModule, PitWallPanelsComponent, RaceHighlightsComponent],
  templateUrl: './race-summary.component.html'
})
export class RaceSummaryComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
  /** The same value the main template has here. */
  @Input({ required: true }) raceSummary!: NonNullable<AppComponent['lastRaceSummary']>;
}
