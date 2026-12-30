import { CommonModule } from '@angular/common';
import { Component, ElementRef, inject, Input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { AppComponent } from '../app.component';
import { MANAGER_STATS, MANAGER_STYLES, MAX_START_POINTS, NATIONALITIES, START_POINTS, totalPoints } from '../domain/manager';
import { TopCarComponent } from '../pit-wall/top-car.component';
import { ManagerPassComponent } from '../pit-wall/manager-pass.component';

/**
 * "Who are you?": your name, style and ten stats. Comes before the team picker, and once in an older career.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdManagerMaker]',
  standalone: true,
  imports: [CommonModule, FormsModule, TopCarComponent, ManagerPassComponent],
  templateUrl: './manager-maker.component.html'
})
export class ManagerMakerComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
  readonly stats = MANAGER_STATS;
  readonly styles = MANAGER_STYLES;
  readonly starts = START_POINTS;
  readonly nationalities = NATIONALITIES;
  readonly most = MAX_START_POINTS;
  readonly kerb = Array.from({ length: 40 }, (_, index) => index);
  get used(): number { return totalPoints(this.g.managerDraft.stats); }

  finish(): void {
    this.g.finishManager();
    if (this.g.managerProblem) this.host.nativeElement.querySelector<HTMLElement>('#manager-name')?.focus();
  }
}
