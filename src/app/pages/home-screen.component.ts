import { CommonModule } from '@angular/common';
import { Component, Input, OnInit } from '@angular/core';
import type { AppComponent } from '../app.component';
import { browserStorage, readBest } from '../domain/draft-state';
import { homeGrid, type HomeGridCar } from '../domain/home-grid';
import { TopCarComponent } from '../pit-wall/top-car.component';

/**
 * The first screen: continue a career, or start one.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdHomeScreen]',
  standalone: true,
  imports: [CommonModule, TopCarComponent],
  templateUrl: './home-screen.component.html'
})
export class HomeScreenComponent implements OnInit {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
  /** Worked out once: the career stands still while this screen is open. */
  cars: HomeGridCar[] = [];
  ownCars: HomeGridCar[] = [];
  status = '';
  place = '';
  /** The best score of draft mode, null before the first draft season. */
  draftBest: number | null = null;
  readonly kerb = Array.from({ length: 80 }, (_, index) => index);

  ngOnInit(): void {
    const g = this.g, raced = g.completedRaces.length > 0;
    this.draftBest = readBest(browserStorage);
    this.cars = homeGrid(g.constructors, g.careerStarted ? g.driverStandings : null, raced);
    this.ownCars = raced ? this.cars.filter(car => car.own) : [];
    if (g.freeAgent) { const count = g.freeAgent.offers.length; this.status = `${g.shortDate(g.careerCalendarDateIso, true)}. ${count ? `${count} team${count === 1 ? ' wants' : 's want'} to talk` : 'You look for a team'}.`; }
    if (!g.careerStarted) return;
    this.status = `${g.seasonComplete ? '' : `Round ${g.nextRound} of ${g.calendar.length}. `}${g.nextRaceSentence()}.`;
    this.place = raced && g.finalFantasyStanding ? `P${g.finalFantasyStanding.position} in the constructors’ championship.` : '';
  }

  /** A name stands beside the track, level with its car. High up, the right side of the track is off the screen. */
  nameOnRight(car: HomeGridCar): boolean { return car.place % 2 === 0 && car.place - this.slide(6) > 5; }
  nameTransform(car: HomeGridCar): string {
    const from = car.place % 2 ? -64 : 64, to = this.nameOnRight(car) ? 170 : -180;
    return `translate(${to} ${26 + car.place * 74 + (from - to) * Math.tan(24 * Math.PI / 180)}) rotate(-24)`;
  }

  /** How many grid places to move up the track, so the first of your cars is in view. */
  slide(ahead: number): number { return Math.max(0, this.cars.findIndex(car => car.own) - ahead); }
}
