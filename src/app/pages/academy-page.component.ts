import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { AppComponent } from '../app.component';
import { TransferBoardComponent } from '../talks/transfer-board.component';

/**
 * The academy: your juniors and reserves, and the scouts.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdAcademyPage]',
  standalone: true,
  imports: [CommonModule, FormsModule, TransferBoardComponent],
  templateUrl: './academy-page.component.html'
})
export class AcademyPageComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
}
