import type { AppComponent } from '../app.component';
import * as homeCrowd from '../domain/home-crowd';
import { surname } from '../domain/storylines';
import { teamStrengthRank } from '../domain/weekend-goals';
import { stable } from './dock.feature';

export type HomeRaceRow = { title: string; detail: string; tag: string; tone: string };
export type HomeRaceCard = { name: string; title: string; numbers: string; /** Where the scale points, from 0 (weighs on him) to 100 (lifts him). */ at: number; rows: HomeRaceRow[]; choice: homeCrowd.HomeChoice | '' };

/** Points go to the first ten. */
const LAST_POINTS_PLACE = 10;

/**
 * The home race of a driver: what the crowd does to him and how you handle it.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class HomeRaceFeature {
  /** Only in F1, and only in his own country. */
  isHomeRace(this: AppComponent, name: string): boolean {
    return !this.leagueState && !this.seasonComplete && !!this.nextRace.country && this.nextRace.country === homeCrowd.homeCountry(name);
  }
  /** Where the cars of this team should finish on average, going by how fast they are. */
  teamExpectedFinish(this: AppComponent, team: string): number {
    return 2 * teamStrengthRank(this.constructors.map(item => ({ name: item.name, rating: this.rivalRating(item.name, item.rating) })), team) - 0.5;
  }
  /** His finishes in the last three races of this season that he finished, against what his car should do. */
  recentForm(this: AppComponent, name: string): { races: number; form: homeCrowd.Form } {
    const own = this.fantasyDriverAssets.some(asset => this.driverName(asset) === name);
    const places = this.completedRaces.flatMap(race => {
      const car = [...(race.fantasyResults ?? []), ...(race.results ?? [])].find(result => result.name === name);
      return car && car.status !== 'DNF' && car.position > 0 ? [car.position - this.teamExpectedFinish(own ? this.selectedCareerConstructorName : car.team)] : [];
    }).slice(-3);
    return { races: places.length, form: homeCrowd.formFrom(places) };
  }
  homeRaceKey(this: AppComponent): string { return `${this.seasonYear}-${this.nextRound}`; }
  homeRaceChoice(this: AppComponent, name: string): homeCrowd.HomeChoice | undefined {
    return this.homeRaceChoices.race === this.homeRaceKey() ? this.homeRaceChoices.drivers[name] : undefined;
  }
  /** What goes into the crowd's effect on this driver in the next race. Null when he is not at home there. */
  homeRaceSituation(this: AppComponent, name: string): homeCrowd.HomeSituation | null {
    if (!this.isHomeRace(name)) return null;
    const own = this.fantasyDriverAssets.some(asset => this.driverName(asset) === name);
    const team = own ? this.selectedCareerConstructorName : this.constructors.find(item => item.drivers.some(driver => driver.name === name))?.name ?? '';
    return { personality: this.driverPersonality(name), composure: this.driverNerve(name), style: this.driverStyle(name), title: this.driverTitlePressure(name),
      form: this.recentForm(name).form, expected: this.teamExpectedFinish(team) <= LAST_POINTS_PLACE, choice: own ? this.homeRaceChoice(name) : undefined };
  }
  homeDrivers(this: AppComponent): string[] { return this.fantasyDriverAssets.map(asset => this.driverName(asset)).filter(name => this.isHomeRace(name)); }
  /** What the next race means for those of your drivers who are at home there, or ''. */
  homeRaceLine(this: AppComponent): string {
    return this.homeDrivers().map(name => homeCrowd.homeLine(name, homeCrowd.crowdTotal(this.homeRaceSituation(name)!))).join(' ');
  }

  homeRaceOpen(this: AppComponent): boolean { return this.activeTab === 'career' && this.careerHqTab === 'homeRace' && !this.leagueView(); }
  openHomeRace(this: AppComponent): void { this.navigateDock('hq', 'career'); this.careerHqTab = 'homeRace'; }
  leaveHomeRace(this: AppComponent): void { if (this.weekendMode()) this.navigateDock('season', 'race'); else this.navigateDock('hq', 'career'); }
  homeRaceHero(this: AppComponent): { title: string; sub: string } {
    const names = this.homeDrivers().map(surname), one = names.length < 2;
    return { title: one ? 'His home race' : 'Their home race', sub: names.length ? `The grandstands are full for ${names.join(' and ')}. That can lift ${one ? 'him' : 'them'}, or weigh on ${one ? 'him' : 'them'}.` : 'None of your drivers is at home in the next race.' };
  }
  homeRaceCards(this: AppComponent): HomeRaceCard[] {
    return stable(this, 'home-race-cards', this.homeDrivers().map(name => {
      const situation = this.homeRaceSituation(name)!, total = homeCrowd.crowdTotal(situation), parts = homeCrowd.crowdParts(situation), { races, form } = this.recentForm(name);
      const last = races === 1 ? 'his last race' : `his last ${races === 2 ? 'two' : 'three'} races`;
      const row = (title: string, detail: string, effect: homeCrowd.Effect): HomeRaceRow => ({ title, detail, ...homeCrowd.effectTag(effect) });
      const nature = homeCrowd.effectTag(parts.character).tag, expects = homeCrowd.effectTag(parts.expectations).tag;
      return {
        name, title: homeCrowd.crowdTitle(total), numbers: homeCrowd.crowdNumbers(total), at: homeCrowd.scaleAt(total), choice: this.homeRaceChoice(name) ?? '',
        rows: [
          row('His character', nature === 'Lift' ? 'He stays calm when it gets loud' : nature === 'Pressure' ? 'Noise and attention get to him' : nature === 'Both' ? 'The noise makes him faster, and wilder' : 'The noise does not change him', parts.character),
          row('His form', !races ? 'No finish yet this season' : form > 0 ? `Better than his car in ${last}` : form < 0 ? `Below his car in ${last}` : `Where his car belongs in ${last}`, parts.form),
          row('Expectations', !situation.expected ? 'This car is not sure of points' : `Everybody expects points here${expects === 'Lift' ? ', and he handles that well' : ''}`, parts.expectations),
        ],
      };
    }));
  }
  /** Closed from the moment qualifying starts. */
  homeChoiceLocked(this: AppComponent): boolean { return this.wingLevelLocked; }
  /** Choosing the same again takes the choice back. */
  chooseHomeRace(this: AppComponent, name: string, choice: homeCrowd.HomeChoice): void {
    if (this.homeChoiceLocked() || !this.homeDrivers().includes(name)) return;
    const drivers = this.homeRaceChoices.race === this.homeRaceKey() ? { ...this.homeRaceChoices.drivers } : {};
    if (drivers[name] === choice) delete drivers[name]; else drivers[name] = choice;
    this.homeRaceChoices = { race: this.homeRaceKey(), drivers };
    this.save();
  }
}
