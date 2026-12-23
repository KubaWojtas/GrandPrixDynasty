import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { AppComponent } from '../app.component';

/**
 * The race weekend card before the session starts.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdRaceHero]',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './race-hero.component.html'
})
export class RaceHeroComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
}
