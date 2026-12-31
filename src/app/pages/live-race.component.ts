import { CommonModule } from '@angular/common';
import { Component, DoCheck, Input, OnDestroy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { AppComponent } from '../app.component';

/**
 * The live race: track, order, radio and your calls.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdLiveRace]',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './live-race.component.html'
})
export class LiveRaceComponent implements DoCheck, OnDestroy {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
  /** The same value the main template has here. */
  @Input({ required: true }) liveRace!: NonNullable<AppComponent['pendingRace']>;

  /** The sounds follow what this page shows, and stop when you leave it. */
  ngDoCheck(): void { this.g.followRaceSound(); }
  ngOnDestroy(): void { this.g.stopRaceSound(); }
}
