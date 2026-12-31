import { raceHighlights } from '../domain/race-highlights';
import type { Race } from '../app.models';
import type { AppComponent } from '../app.component';

/**
 * The key moments of the last race.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class RaceHighlightsFeature {
  /** Runs before the lap snapshots are dropped. Only the last race keeps its highlights, so saves stay small. */
  keepRaceHighlights(this: AppComponent, race: Race): void {
    for (const earlier of this.completedRaces) delete earlier.highlights;
    const highlights = raceHighlights({ circuit: this.nextRace.circuit, snapshots: race.liveSnapshots ?? [], events: race.raceEvents ?? [], results: [...race.results, ...race.fantasyResults] });
    if (highlights) race.highlights = highlights;
  }
}
