import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { AppComponent } from '../app.component';

/**
 * The board and your job: objectives, confidence and job offers.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdBoardPage]',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './board-page.component.html'
})
export class BoardPageComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
}
