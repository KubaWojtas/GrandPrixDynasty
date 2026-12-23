import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { AppComponent } from '../app.component';

/**
 * The talk with the owner about a building.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdFacilityTalk]',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './facility-talk.component.html'
})
export class FacilityTalkComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
  /** The same value the main template has here. */
  @Input({ required: true }) talk!: NonNullable<AppComponent['facilityTalk']>;
}
