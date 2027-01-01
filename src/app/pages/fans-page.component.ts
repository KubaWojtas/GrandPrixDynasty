import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { AppComponent } from '../app.component';
import { surname } from '../domain/storylines';

/**
 * The fans: what moved the fan base this season, and what losing the favourite would do.
 * It sits on its element in the parent template (attribute selector).
 */
@Component({
  selector: '[gpdFansPage]',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './fans-page.component.html'
})
export class FansPageComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
  readonly surname = surname;
  /** The whole list instead of the newest lines. */
  all = false;
}
