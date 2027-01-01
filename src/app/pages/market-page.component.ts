import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { AppComponent } from '../app.component';
import { AgentTalksComponent } from '../talks/agent-talks.component';
import { TransferBoardComponent } from '../talks/transfer-board.component';

/**
 * Transfers: contract talks, the drivers you can sign and the grid of next season.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdMarketPage]',
  standalone: true,
  imports: [CommonModule, FormsModule, AgentTalksComponent, TransferBoardComponent],
  templateUrl: './market-page.component.html'
})
export class MarketPageComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
}
