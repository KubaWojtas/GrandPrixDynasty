import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { AppComponent } from '../app.component';

/**
 * A past race from the archive.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdRaceArchive]',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './race-archive.component.html'
})
export class RaceArchiveComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
  /** The race on show; the parent only shows this page while one is selected. */
  @Input({ required: true }) race!: NonNullable<AppComponent['selectedHistoryRace']>;
}
