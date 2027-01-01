import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { AppComponent } from '../app.component';
import { HOME_CHOICES } from '../domain/home-crowd';

/**
 * The home race of one or both of your drivers: what the crowd does to him, and how you handle it.
 * It sits on its element in the parent template (attribute selector).
 */
@Component({
  selector: '[gpdHomeRace]',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './home-race.component.html'
})
export class HomeRaceComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
  readonly choices = HOME_CHOICES;
}
