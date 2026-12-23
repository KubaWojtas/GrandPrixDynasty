import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { AppComponent } from '../app.component';

/**
 * The qualifying session between Q1 and Q3.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdQualifyingSession]',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './qualifying-session.component.html'
})
export class QualifyingSessionComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
}
