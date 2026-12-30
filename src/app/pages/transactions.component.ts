import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { AppComponent } from '../app.component';
import { LEDGER_LIMIT } from '../domain/ledger';

/**
 * The recent transactions.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdTransactions]',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './transactions.component.html'
})
export class TransactionsComponent {
  readonly limit = LEDGER_LIMIT;
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
}
