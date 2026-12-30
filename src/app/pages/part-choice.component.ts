import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { AppComponent } from '../app.component';

/**
 * The window where you choose how much risk a new part takes.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdPartChoice]',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './part-choice.component.html'
})
export class PartChoiceComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
  /** The part and risk chosen so far. */
  @Input({ required: true }) choice!: NonNullable<AppComponent['partChoice']>;
}
