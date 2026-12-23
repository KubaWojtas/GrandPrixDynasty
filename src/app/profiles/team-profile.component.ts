import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { AppComponent } from '../app.component';

/**
 * The team profile popup. It lives in its own template because the main template is too large for Angular to
 * type-check in one piece. Every value and action comes from the game component passed in as `g`.
 */
@Component({
  selector: 'gpd-team-profile',
  standalone: true,
  imports: [CommonModule],
  styles: [':host { display: contents; }'],
  templateUrl: './team-profile.component.html'
})
export class TeamProfileComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
}
