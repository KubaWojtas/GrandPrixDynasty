import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { AppComponent } from '../app.component';

/**
 * The News view of the inbox: stories about the paddock and other teams.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdNewsPage]',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './news-page.component.html'
})
export class NewsPageComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
}
