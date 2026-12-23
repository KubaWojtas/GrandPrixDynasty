import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { AppComponent } from '../app.component';

/**
 * Cash flow: what the next race brings in and costs.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdCashFlow]',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './cash-flow.component.html'
})
export class CashFlowComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
}
