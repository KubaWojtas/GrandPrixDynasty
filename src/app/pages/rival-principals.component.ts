import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { AppComponent } from '../app.component';

/**
 * The other team principals: the call you can answer, what they remember about you and what they think of you.
 * It sits on its element in the parent template (attribute selector).
 */
@Component({
  selector: '[gpdRivalPrincipals]',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './rival-principals.component.html'
})
export class RivalPrincipalsComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
  readonly trackTeam = (_: number, row: { team: string }) => row.team;
}
