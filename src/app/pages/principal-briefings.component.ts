import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { AppComponent } from '../app.component';

/**
 * The team principal briefings on the home page.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdPrincipalBriefings]',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './principal-briefings.component.html'
})
export class PrincipalBriefingsComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
}
