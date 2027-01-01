import { NgFor, NgIf } from '@angular/common';
import { Component, Input, OnChanges, OnDestroy } from '@angular/core';
import type { AppComponent } from '../app.component';
import { closeUpOf, type CloseUp, type CloseUpCar } from '../domain/battle-camera';
import { eventLabel } from '../domain/event-camera';
import { replayLaps, type HighlightLap, type RaceHighlights } from '../domain/race-highlights';
import { surname } from '../domain/storylines';
import { BattleCameraComponent } from './battle-camera.component';
import { EventCameraComponent, type EventCloseUp } from './event-camera.component';
import { TrackMapComponent, type TrackMapCar } from './track-map.component';

/** How long a replayed lap takes, a lap with a pass or an event close up, and how long the cars stand still before and after a moment. */
const LAP_MS = 2000, CLOSE_MS = 4000, PAUSE_MS = 700;

/** The key moments of the last race, with a map that replays them. */
@Component({
  selector: 'gpd-race-highlights',
  standalone: true,
  imports: [NgFor, NgIf, TrackMapComponent, BattleCameraComponent, EventCameraComponent],
  templateUrl: './race-highlights.component.html'
})
export class RaceHighlightsComponent implements OnChanges, OnDestroy {
  /** The game, for the team colours. */
  @Input({ required: true }) g!: AppComponent;
  @Input({ required: true }) highlights!: RaceHighlights;

  lapMs = LAP_MS;
  /** The close fight on the lap that is shown, or null. */
  fight: CloseUp | null = null;
  /** The event on that lap. It goes before the fight. */
  event: EventCloseUp | null = null;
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

  /** A single moment was asked for, so it plays at once. */
  ngOnChanges(): void { this.stop(); if (this.highlights.moments.length === 1) this.play(0); else this.open(0); }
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
    if (step < this.laps.length) { this.show(this.laps[step]); return this.wait(() => this.drive(step + 1), this.lapMs); }
    if (this.playing === 'all' && this.active + 1 < this.highlights.moments.length) return this.wait(() => this.play(this.active + 1, 'all'), PAUSE_MS);
    this.stop();
  }

  private wait(then: () => void, ms: number): void { clearTimeout(this.timer); this.timer = setTimeout(then, ms); }

  private show(lap: HighlightLap): void {
    this.shown = lap;
    this.flag = lap.flag ? { kind: lap.flag, car: '' } : null;
    this.fight = this.closeUp(lap);
    this.event = this.eventOn(lap);
    this.lapMs = this.event || this.fight?.result ? CLOSE_MS : LAP_MS;
    this.cars = lap.cars.map(([number, gap], index) => {
      const car = this.highlights.cars[number];
      return { name: car.name, label: `P${index + 1} ${surname(car.name)}`, color: this.color(car), own: car.own, gap, leader: index === 0 };
    });
  }

  private color(car: { team: string; own: boolean }): string { return car.own ? '#f53b45' : this.g.teamColor(car.team); }

  private car(index: number): CloseUpCar { const { name, team, own } = this.highlights.cars[index]; return { name: surname(name), own, color: this.color({ team, own }) }; }

  private eventOn(lap: HighlightLap): EventCloseUp | null {
    const found = this.highlights.moments[this.active].events?.find(event => event.lap === lap.lap);
    if (!found || lap === this.laps[0]) return null;
    const names = found.cars.map(([number, position]) => ({ name: this.highlights.cars[number].name, position }));
    return { ...found, label: eventLabel({ ...found, cars: names }), cars: found.cars.map(([number, position]) => ({ ...this.car(number), position })) };
  }

  private closeUp(lap: HighlightLap): CloseUp | null {
    const found = this.highlights.moments[this.active].fights?.find(fight => fight[0] === lap.lap), standing = lap === this.laps[0];
    // The replay opens standing still, so a pass on that lap is already over.
    if (!found || (standing && found[4] < 0)) return null;
    const [number, chaser, target, from, to, position] = found;
    return closeUpOf({ lap: number, from: standing ? to : from, to, position }, this.car(chaser), this.car(target));
  }
}
