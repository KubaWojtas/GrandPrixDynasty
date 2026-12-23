import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { AppComponent } from '../app.component';

/**
 * The paddock around transfers (GPD-23): next season's grid, rumours by journalist, signings still to announce,
 * staff on gardening leave and the rookie practice count, on the market page; and the buttons in a mail that asks
 * for a decision (an option, a performance clause, an announcement, a press question, a junior's contract).
 * It lives in its own template because the main template is too large for Angular to check in one piece.
 */
@Component({
  selector: 'gpd-transfer-board',
  standalone: true,
  imports: [CommonModule],
  styles: [':host { display: contents; }'],
  templateUrl: './transfer-board.component.html'
})
export class TransferBoardComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
  @Input({ required: true }) view!: 'board' | 'choice';
  /** The mail, for the choice view. */
  @Input() mailId = '';
}
