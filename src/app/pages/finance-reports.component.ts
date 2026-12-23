import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { AppComponent } from '../app.component';

/**
 * The finance reports per season.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdFinanceReports]',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './finance-reports.component.html'
})
export class FinanceReportsComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
}
