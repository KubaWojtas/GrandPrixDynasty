import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { AppComponent } from '../app.component';

/**
 * The home page: the season so far and what to do next.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdHome]',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './home.component.html'
})
export class HomeComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
}
