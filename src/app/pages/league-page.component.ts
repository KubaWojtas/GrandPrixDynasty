import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { AppComponent } from '../app.component';

/**
 * The pages of a league below F1: home, drivers, car, money and the other leagues.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdLeaguePage]',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './league-page.component.html'
})
export class LeaguePageComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
}
