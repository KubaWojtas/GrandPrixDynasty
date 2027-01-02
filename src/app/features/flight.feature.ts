import type { AppComponent } from '../app.component';
import { flightBetween, type FlightPlace } from '../domain/flights';
import { weekendDates } from './sprint-weekend.feature';

export type Flight = { from: FlightPlace; to: FlightPlace; km: number; round: number; race: string; dates: string };

/**
 * The flight to the next race: a short film when the calendar reaches race week. It changes nothing in the career.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class FlightFeature {
  /** The first race of a season has no race to fly from. */
  flightToNextRace(this: AppComponent): Flight | null {
    const last = this.calendar[this.nextRound - 2];
    if (!last || this.seasonComplete) return null;
    const way = flightBetween(this.circuitProfileForRace(last).key, this.nextCircuitProfile.key);
    return way && { ...way, round: this.nextRound, dates: weekendDates(this.calendarDateIsoForRound(this.nextRound)),
      race: this.leagueState ? this.raceLabel() : `${this.nextRace.name} Grand Prix` };
  }
  leaveFlight(this: AppComponent): void {
    this.flight = null;
    this.navigateDock('season', 'race');
  }
}
