import { NgFor, NgIf } from '@angular/common';
import { Component, Input, OnChanges, OnDestroy } from '@angular/core';
import type { AppComponent } from '../app.component';
import { replayLaps, type HighlightLap, type RaceHighlights } from '../domain/race-highlights';
import { surname } from '../domain/storylines';
import { TrackMapComponent, type TrackMapCar } from './track-map.component';

/** How long a replayed lap takes, and how long the cars stand still before and after a moment. */
const LAP_MS = 2000, PAUSE_MS = 700;

/** The key moments of the last race, with a map that replays them. */
@Component({
  selector: 'gpd-race-highlights',
  standalone: true,
  imports: [NgFor, NgIf, TrackMapComponent],
  templateUrl: './race-highlights.component.html'
})
export class RaceHighlightsComponent implements OnChanges, OnDestroy {
  /** The game, for the team colours. */
  @Input({ required: true }) g!: AppComponent;
  @Input({ required: true }) highlights!: RaceHighlights;

  readonly lapMs = LAP_MS;
  readonly surname = surname;
  active = 0;
  playing: 'one' | 'all' | null = null;
  shown: HighlightLap | null = null;
  cars: TrackMapCar[] = [];
  flag: { kind: 'sc' | 'red'; car: string } | null = null;
  /** A new number makes a new map, so a replay starts from where the cars were then and not from the last replay. */
  replays = [0];
  private laps: HighlightLap[] = [];
  private timer: ReturnType<typeof setTimeout> | undefined;

  ngOnChanges(): void { this.stop(); this.open(0); }
  ngOnDestroy(): void { clearTimeout(this.timer); }

  play(index: number, mode: 'one' | 'all' = 'one'): void {
    this.open(index);
    this.playing = mode;
    this.wait(() => this.drive(1), PAUSE_MS);
  }

  stop(): void { clearTimeout(this.timer); this.playing = null; }

  private open(index: number): void {
    const moment = this.highlights.moments[index], needed = replayLaps(moment, this.highlights.totalLaps);
    this.active = index;
    this.laps = this.highlights.laps.filter(lap => needed.includes(lap.lap));
    this.replays = [this.replays[0] + 1];
    this.show(this.laps[0]);
  }

  private drive(step: number): void {
    if (step < this.laps.length) { this.show(this.laps[step]); return this.wait(() => this.drive(step + 1), LAP_MS); }
    if (this.playing === 'all' && this.active + 1 < this.highlights.moments.length) return this.wait(() => this.play(this.active + 1, 'all'), PAUSE_MS);
    this.stop();
  }

  private wait(then: () => void, ms: number): void { clearTimeout(this.timer); this.timer = setTimeout(then, ms); }

  private show(lap: HighlightLap): void {
    this.shown = lap;
    this.flag = lap.flag ? { kind: lap.flag, car: '' } : null;
    this.cars = lap.cars.map(([number, gap], index) => {
      const car = this.highlights.cars[number];
      return { name: car.name, label: `P${index + 1} ${surname(car.name)}`, color: car.own ? '#f53b45' : this.g.teamColor(car.team), own: car.own, gap, leader: index === 0 };
    });
  }
}
