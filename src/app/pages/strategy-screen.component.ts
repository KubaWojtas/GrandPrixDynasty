import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { AppComponent } from '../app.component';

/**
 * The race strategy screen before the start.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdStrategyScreen]',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './strategy-screen.component.html'
})
export class StrategyScreenComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
}
