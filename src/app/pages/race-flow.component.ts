import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { AppComponent } from '../app.component';

/**
 * The steps of a race weekend after qualifying.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdRaceFlow]',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './race-flow.component.html'
})
export class RaceFlowComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
}
