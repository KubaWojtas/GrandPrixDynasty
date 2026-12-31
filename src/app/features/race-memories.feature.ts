import type { Race } from '../app.models';
import { memoryAfter, memoryBefore, seasonMemories, type OwnRace } from '../domain/race-memories';
import type { AppComponent } from '../app.component';

/** What a first win or a milestone race adds to a driver's morale. */
const MEMORY_LIFT = 3;

/**
 * What the team remembers: worked out from the saved races of your career, so nothing extra is kept.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class RaceMemoriesFeature {
  /** Your drivers in a race, or nobody when the team raced it before you came. */
  ownDriversOf(this: AppComponent, race: Race): string[] { return race.beforeYou ? [] : (race.fantasyResults ?? []).map(result => result.name); }
  ownRace(this: AppComponent, race: Race): OwnRace {
    return { year: this.seasonYear, round: race.round, race: race.name, league: this.leagueState?.id ?? '',
      own: race.beforeYou ? [] : (race.fantasyResults ?? []).map(result => ({ name: result.name, position: result.position, out: result.status === 'DNF' })) };
  }
  /** Every race you led a team in, oldest first. Seasons from before `own` was kept use the line-up at the end of that year. */
  ownRaces(this: AppComponent): OwnRace[] {
    const earlier = this.careerSeasonHistory.filter(season => season.year < this.seasonYear).sort((a, b) => a.year - b.year).flatMap(season => (season.raceResults ?? []).map(race => {
      const names = race.own ?? season.driverLineup ?? [];
      return { year: season.year, round: race.round, race: race.name, league: season.league ?? '',
        own: (race.driverResults ?? []).filter(result => names.includes(result.name)).map(result => ({ name: result.name, position: result.position, out: result.status === 'DNF' })) };
    }));
    return [...earlier, ...this.completedRaces.map(race => this.ownRace(race))].filter(race => race.own.length);
  }
  /** One memory for the next race on Home, or ''. Saved races carry the full name, the calendar the short one. */
  nextRaceMemory(this: AppComponent): string {
    if (this.seasonComplete) return '';
    return memoryBefore(this.ownRaces(), { year: this.seasonYear, race: `${this.nextRace.name} Grand Prix`, league: this.leagueState?.id ?? '', drivers: this.fantasyDriverAssets.map(asset => this.driverName(asset)) });
  }
  /** What the race on the podium page meant for your career, or ''. */
  raceMemory(this: AppComponent, race: Race): string {
    if (race.beforeYou || !race.fantasyResults?.length) return '';
    return memoryAfter(this.ownRaces().filter(item => item.year < this.seasonYear || item.round < race.round), this.ownRace(race)).text;
  }
  /** Runs before the race joins the career: a first win or a milestone lifts the driver. */
  liftFromMemories(this: AppComponent, race: Race): void {
    for (const name of memoryAfter(this.ownRaces(), this.ownRace(race)).lifted) this.driverMorale[name] = Math.min(100, this.driverMoraleValue(name) + MEMORY_LIFT);
  }
  /** One mail each winter, when the season has just been archived. */
  sendSeasonMemories(this: AppComponent): void {
    const subject = `Looking back at ${this.seasonYear}`;
    if (this.careerMail.some(mail => mail.subject === subject)) return;
    const body = seasonMemories(this.ownRaces(), this.seasonYear);
    if (body) this.addCareerMail('management', 'Your team', subject, body);
  }
}
