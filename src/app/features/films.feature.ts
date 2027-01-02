import type { AppComponent } from '../app.component';
import type { Race, RaceLapSnapshot } from '../app.models';
import { announcedTimePenalties } from '../domain/classification';
import type { FinishFilm } from '../domain/finish-film';
import { lapToShow, type LapFilm } from '../domain/lap-film';
import type { StopFilm } from '../domain/stop-film';
import type { TableFilm } from '../domain/table-film';
import { trackOutlineFor } from '../domain/track-outlines';
import { TYRE_RING } from './pit-wall.feature';

export type Film = FinishFilm | StopFilm | TableFilm | LapFilm;

/**
 * The short full-screen films of a race weekend. They show what the game already decided and change nothing in it.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class FilmsFeature {
  /** The lap that matters in the qualifying session that was just run: a place in the next one, or the start of the race. */
  showLap(this: AppComponent, session: string, next: string): void {
    const rows = this.qualifyingSessionResults.map(row => ({ name: row.name, position: row.position, status: row.status, fantasy: !!row.fantasy, seconds: this.lapTimeSeconds(row.gap) }));
    const lap = lapToShow(rows, !next), race = this.nextRace;
    if (!lap || !trackOutlineFor(race.circuit)) return;
    this.films = [{ kind: 'lap', session, race: this.lowerLeague ? this.raceLabel() : `${race.name} Grand Prix`, circuit: race.circuit, color: this.carColor(),
      own: { name: lap.own.name, seconds: lap.own.seconds, place: lap.own.position }, rival: { name: lap.rival.name, seconds: lap.rival.seconds }, decides: next ? { through: lap.through, next } : null }];
  }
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
      kind: 'finish', race: race.sprintRace ? race.name.replace('Grand Prix', 'sprint') : race.name, sprint: !!race.sprintRace, color: this.carColor(),
      cars: home.map(car => ({ name: car.name, color: car.fantasy ? this.carColor() : this.teamColor(car.team), own: car.fantasy, gap: time(car) - time(home[0]) })),
      own: own.map(car => {
        const place = home.indexOf(car) + 1, officialPlace = official.indexOf(car) + 1;
        return { name: car.name, team: car.team, place, official: officialPlace, points: place ? this.pointsForPlace(race, officialPlace) : 0 };
      }),
    };
  }
  /** A stop of one of your cars. `seconds` is what it costs without trouble; the race log of this lap knows the rest. */
  showStop(this: AppComponent, snapshot: RaceLapSnapshot, race: Race, car: RaceLapSnapshot['entries'][number], seconds: number): void {
    if (!car.fantasy || this.raceFastForwarding) return;
    const find = (pattern: RegExp) => snapshot.events.map(event => pattern.exec(event)).find(match => match?.[1] === car.name && Number(match[3]) === snapshot.lap);
    const slow = find(/^SLOW STOP: (.+) loses ([\d.]+) s in the pits on lap (\d+) because of (.+)\.$/), served = find(/^PENALTY SERVED: (.+) serves (\d+) seconds at the stop on lap (\d+)/);
    const tyre = (name: string) => ({ tyre: name, color: TYRE_RING[name] ?? '#d9dee7' }), before = race.liveSnapshots?.[snapshot.lap - 2]?.entries.find(other => other.name === car.name);
    this.films = [...this.films, { kind: 'stop', lap: snapshot.lap, color: this.carColor(), car, from: before ? tyre(before.tyre) : null, to: tyre(car.tyre), seconds,
      trouble: slow ? { seconds: Number(slow[2]), cause: slow[4] } : null, served: Number(served?.[2] ?? 0) }];
  }
  /** The team championship after the race you just raced. Its results open after it. */
  showTable(this: AppComponent): void {
    const race = this.latestRace, rows = this.teamStandingRows();
    if (!race || !rows.some(row => row.fantasy)) return;
    this.films = [{ kind: 'table', round: race.round, rounds: this.seasonRaceCount, teams: rows.map(row => ({ name: row.name, color: row.color, own: row.fantasy, points: row.points,
      gained: row.fantasy ? race.fantasyPoints : race.results.reduce((sum, result) => sum + (result.team === row.name ? result.points : 0), 0) })) }];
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
