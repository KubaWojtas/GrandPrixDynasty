import type { AppComponent } from '../app.component';
import type { Race } from '../app.models';
import { announcedTimePenalties } from '../domain/classification';
import type { FinishFilm } from '../domain/finish-film';

export type Film = FinishFilm;

/**
 * The short full-screen films of a race. They show what the game already decided and change nothing in it.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class FilmsFeature {
  /** The finish, once per race: when the last lap is driven and nothing waits for an answer. */
  showFinish(this: AppComponent): void {
    if (!this.liveRaceOver || this.pendingRaceDecision || this.raceFastForwarding || this.films.some(film => film.kind === 'finish')) return;
    const film = this.finishFilm(this.pendingRace!);
    if (film) this.films = [...this.films, film];
  }
  finishFilm(this: AppComponent, race: Race): FinishFilm | null {
    const last = race.liveSnapshots?.at(-1), own = last?.entries.filter(car => car.fantasy) ?? [];
    if (!last || !own.length) return null;
    const penalties = announcedTimePenalties(last.events), time = (car: typeof own[number]) => car.elapsedSeconds ?? 0;
    const home = last.entries.filter(car => car.status !== 'DNF').sort((a, b) => time(a) - time(b) || a.position - b.position);
    const official = [...home].sort((a, b) => time(a) + (penalties.get(a.name) ?? 0) - time(b) - (penalties.get(b.name) ?? 0) || a.position - b.position);
    return {
      kind: 'finish', race: race.sprintRace ? race.name.replace('Grand Prix', 'sprint') : race.name, color: this.carColor(),
      cars: home.map(car => ({ name: car.name, color: car.fantasy ? this.carColor() : this.teamColor(car.team), own: car.fantasy, gap: time(car) - time(home[0]) })),
      own: own.map(car => {
        const place = home.indexOf(car) + 1, officialPlace = official.indexOf(car) + 1;
        return { name: car.name, team: car.team, place, official: officialPlace, points: place ? this.pointsForPlace(race, officialPlace) : 0 };
      }),
    };
  }
  /** The film on screen is over. A race goes on at once when its next lap was waiting for it. */
  leaveFilm(this: AppComponent): void {
    const [film, ...next] = this.films;
    this.films = next;
    if (film?.kind === 'finish') this.finishRace();
    if (next.length || !this.lapWaitsForFilm) return;
    this.lapWaitsForFilm = false;
    if (this.autoRaceHandle) { this.stopAutoRace(); this.autoRace(); }
  }
}
