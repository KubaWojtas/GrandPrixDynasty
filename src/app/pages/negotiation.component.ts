import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { AppComponent } from '../app.component';

/**
 * The private meeting for a contract or a sponsor deal.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdNegotiation]',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './negotiation.component.html'
})
export class NegotiationComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
  /** The same value the main template has here. */
  @Input({ required: true }) flow!: NonNullable<AppComponent['negotiationFlow']>;
}
