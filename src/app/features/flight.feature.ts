import type { AppComponent } from '../app.component';
import { flightBetween, type FlightPlace } from '../domain/flights';
import { realTeamRecord } from '../domain/team-history';
import { weekendDates } from './sprint-weekend.feature';

export type Flight = { from: FlightPlace; to: FlightPlace; km: number; round: number; race: string; dates: string };

/**
 * The flight to the next race: a short film when the calendar reaches race week. It changes nothing in the career.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class FlightFeature {
  /** From the last circuit, or from the town of the team for the first race of a season. A team without a known town has no flight there. */
  flightToNextRace(this: AppComponent): Flight | null {
    const last = this.calendar[this.nextRound - 2];
    if (this.seasonComplete) return null;
    const town = realTeamRecord(this.selectedCareerConstructorName, this.seasonYear)?.base.split(',')[0] ?? '';
    const way = flightBetween(last ? this.circuitProfileForRace(last).key : town, this.nextCircuitProfile.key);
    return way && { ...way, round: this.nextRound, dates: weekendDates(this.calendarDateIsoForRound(this.nextRound)),
      race: this.leagueState ? this.raceLabel() : `${this.nextRace.name} Grand Prix` };
  }
  leaveFlight(this: AppComponent): void {
    this.flight = null;
    this.navigateDock('season', 'race');
  }
}
