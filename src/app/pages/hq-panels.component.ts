import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { AppComponent } from '../app.component';
import { CarPageComponent } from './car-page.component';
import { CashFlowComponent } from './cash-flow.component';
import { CommitmentsComponent } from './commitments.component';
import { FinanceOverviewComponent } from './finance-overview.component';
import { FinanceReportsComponent } from './finance-reports.component';
import { HistoryPageComponent } from './history-page.component';
import { RegulationsPageComponent } from './regulations-page.component';
import { SponsorsPageComponent } from './sponsors-page.component';
import { TransactionsComponent } from './transactions.component';

/**
 * The panels of the headquarters pages: history, regulations, sponsors, money and the car.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdHqPanels]',
  standalone: true,
  imports: [CommonModule, CarPageComponent, CashFlowComponent, CommitmentsComponent, FinanceOverviewComponent, FinanceReportsComponent, HistoryPageComponent, RegulationsPageComponent, SponsorsPageComponent, TransactionsComponent],
  templateUrl: './hq-panels.component.html'
})
export class HqPanelsComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
}
