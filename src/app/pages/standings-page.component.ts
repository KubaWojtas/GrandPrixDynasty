import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { AppComponent } from '../app.component';
import { RaceDebriefComponent } from './race-debrief.component';

/**
 * The championship standings.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdStandingsPage]',
  standalone: true,
  imports: [CommonModule, RaceDebriefComponent],
  templateUrl: './standings-page.component.html'
})
export class StandingsPageComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
}
