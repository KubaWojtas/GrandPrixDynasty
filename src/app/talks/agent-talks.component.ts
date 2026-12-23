import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { AppComponent } from '../app.component';
import { TransferBoardComponent } from './transfer-board.component';

/**
 * Offers that wait for an agent's answer (GPD-23), in three places: the list of open talks on the market page,
 * the answer-by date and the teammate promise in the offer panel, and the answer buttons in the inbox mail.
 * It lives in its own template because the main template is too large for Angular to check in one piece.
 */
@Component({
  selector: 'gpd-agent-talks',
  standalone: true,
  imports: [CommonModule, FormsModule, TransferBoardComponent],
  styles: [':host { display: contents; }'],
  templateUrl: './agent-talks.component.html'
})
export class AgentTalksComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
  @Input({ required: true }) view!: 'list' | 'terms' | 'reply';
  /** The driver in the offer panel, for the terms view. */
  @Input() driver = '';
  /** The answer mail, for the reply view. */
  @Input() mailId = '';
}
