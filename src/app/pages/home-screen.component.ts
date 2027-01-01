import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import type { AppComponent } from '../app.component';
import { browserStorage, readBest } from '../domain/draft-state';
import type { HomeGridCar } from '../domain/home-grid';
import { readHomeSummary, type HomeSummary } from '../domain/home-summary';
import { hasLocalBackend } from '../local-backend';
import { TopCarComponent } from '../pit-wall/top-car.component';

type Action = (game: AppComponent) => void;

/**
 * The first screen: continue a career, or start one.
 * It opens before the game has loaded: until then it shows the summary of the last save, and a press waits.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdHomeScreen]',
  standalone: true,
  imports: [CommonModule, TopCarComponent],
  templateUrl: './home-screen.component.html'
})
export class HomeScreenComponent implements OnChanges {
  /** The game, or null while it loads. */
  @Input({ required: true }) g!: AppComponent | null;
  /** The game did not load, so nothing is on its way. */
  @Input() failed = false;
  /** Something to do as soon as the game is there. */
  @Output() ask = new EventEmitter<Action>();
  /** Worked out once: the career stands still while this screen is open. */
  summary: HomeSummary = readHomeSummary(browserStorage);
  ownCars: HomeGridCar[] = [];
  /** The button that waits for the game. */
  waiting = '';
  /** The best score of draft mode, null before the first draft season. */
  draftBest: number | null = null;
  readonly accountsAvailable = hasLocalBackend(globalThis.location?.hostname ?? '');
  readonly kerb = Array.from({ length: 80 }, (_, index) => index);

  readonly leave: Action = game => game.leaveHomeScreen();
  readonly openDraft: Action = game => { game.draftOpen = true; };
  readonly openSettings: Action = game => game.openSettingsPanel();
  readonly openAccount: Action = game => game.openProfilePanel();
  readonly downloadBackup: Action = game => game.exportCareerSave();
  readonly replaceCareer: Action = game => game.pickReplacementCareer();

  ngOnChanges(): void {
    if (this.g) { this.summary = this.g.homeSummary(); this.waiting = ''; }
    this.draftBest = readBest(browserStorage);
    // Your cars are named once there is a championship to show.
    this.ownCars = this.summary.place ? this.summary.cars.filter(car => car.own) : [];
  }

  /** Does it now, or as soon as the game has loaded. Of several presses the last one counts. */
  run(button: string, action: Action): void {
    if (this.g) { action(this.g); return; }
    this.waiting = button;
    this.ask.emit(action);
  }
  label(button: string, text: string): string { return this.waiting === button && !this.failed ? 'Loading…' : text; }
  importSave(event: Event): void { this.run('import', game => void game.importCareerSave(event)); }
  carName(_: number, car: HomeGridCar): string { return car.name; }

  /** A name stands beside the track, level with its car. High up, the right side of the track is off the screen. */
  nameOnRight(car: HomeGridCar): boolean { return car.place % 2 === 0 && car.place - this.slide(6) > 5; }
  nameTransform(car: HomeGridCar): string {
    const from = car.place % 2 ? -64 : 64, to = this.nameOnRight(car) ? 170 : -180;
    return `translate(${to} ${26 + car.place * 74 + (from - to) * Math.tan(24 * Math.PI / 180)}) rotate(-24)`;
  }

  /** How many grid places to move up the track, so the first of your cars is in view. */
  slide(ahead: number): number { return Math.max(0, this.summary.cars.findIndex(car => car.own) - ahead); }
}
