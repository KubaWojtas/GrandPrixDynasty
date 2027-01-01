import type { AppComponent } from '../app.component';
import * as evenings from '../domain/race-evenings';
import { stable } from './dock.feature';

export type EveningOption = { key: evenings.EveningKind; label: string; detail: string; chosen: boolean; blocked: boolean };

/**
 * The evening in race week: a place of its own for every Grand Prix, with one small choice that counts when qualifying starts.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class RaceEveningFeature {
  /** The place of the next Grand Prix. Null outside an F1 career and at a circuit without one. */
  eveningPlace(this: AppComponent): evenings.EveningPlace | null {
    if (!this.careerStarted || this.leagueState || this.freeAgent || this.seasonComplete) return null;
    return evenings.EVENING_PLACES[this.nextCircuitProfile.key] ?? null;
  }
  eveningKey(this: AppComponent): string { return `${this.seasonYear}-${this.nextRound}`; }
  eveningChosen(this: AppComponent): evenings.EveningKind | '' { return this.raceEvening.race === this.eveningKey() ? this.raceEvening.choice : ''; }
  /** Closed from the first qualifying session of the weekend, which on a sprint weekend is on Friday. */
  eveningLocked(this: AppComponent): boolean { return this.wingLevelLocked || this.raceEvening.race === this.eveningKey() && this.raceEvening.settled; }
  /** The row on Home, in the week before the race. */
  eveningSoon(this: AppComponent): evenings.EveningPlace | null { return this.calendarDaysUntilRaceWeekend <= 7 && !this.eveningLocked() ? this.eveningPlace() : null; }

  eveningOpen(this: AppComponent): boolean { return this.activeTab === 'career' && this.careerHqTab === 'evening' && !!this.eveningPlace() && !this.leagueView(); }
  openEvening(this: AppComponent): void { this.navigateDock('hq', 'career'); this.careerHqTab = 'evening'; }

  /** Who is let down when the crew trains. Without sponsors it is always the fans. */
  eveningCrewCost(this: AppComponent): 'fans' | 'sponsors' { return this.sponsorContracts.length ? this.eveningPlace()?.crewCost ?? 'fans' : 'fans'; }
  eveningOptions(this: AppComponent): EveningOption[] {
    return stable(this, 'evening-options', (this.eveningPlace()?.choices ?? []).map(([key, label]) => {
      const blocked = key === 'sponsors' && !this.sponsorContracts.length;
      return { key, label, blocked, chosen: this.eveningChosen() === key,
        detail: blocked ? 'You have no sponsors right now.' : evenings.eveningDetail(key, { fans: this.fanGain(evenings.EVENING.fans), crewCost: this.eveningCrewCost() }) };
    }));
  }
  eveningChosenLabel(this: AppComponent): string { return this.eveningOptions().find(option => option.chosen)?.label ?? ''; }
  /** Choosing the same again takes the choice back. */
  chooseEvening(this: AppComponent, key: evenings.EveningKind): void {
    const option = this.eveningOptions().find(item => item.key === key);
    if (!option || option.blocked || this.eveningLocked()) return;
    this.raceEvening = { race: this.eveningKey(), choice: option.chosen ? '' : key, settled: false };
    this.save();
  }

  /** Runs when the first qualifying session starts: fans, sponsors and morale change now, the seconds follow during the weekend. */
  settleEvening(this: AppComponent): void {
    const place = this.eveningPlace();
    if (!place || this.raceEvening.race === this.eveningKey() && this.raceEvening.settled) return;
    const choice = this.eveningChosen();
    const sponsors = (change: number) => { this.sponsorContracts = this.sponsorContracts.map(deal => ({ ...deal, satisfaction: Math.max(0, Math.min(100, (deal.satisfaction ?? 75) + change)) })); };
    if (choice === 'fans') this.gainFans(evenings.EVENING.fans, place.title, this.eveningChosenLabel());
    if (choice === 'sponsors') sponsors(evenings.EVENING.sponsors);
    if (choice === 'drivers') for (const asset of this.fantasyDriverAssets) { const name = this.driverName(asset); this.driverMorale[name] = Math.min(100, this.driverMoraleValue(name) + evenings.EVENING.morale); }
    if (choice === 'crew') { if (this.eveningCrewCost() === 'fans') this.moveFans(-evenings.EVENING.fansLost, place.title, 'You kept the doors closed'); else sponsors(-evenings.EVENING.sponsorsLost); }
    this.raceEvening = { race: this.eveningKey(), choice, settled: true };
  }
  /** Seconds on each of your stops in the Grand Prix; the sprint is not part of it. */
  eveningStopSeconds(this: AppComponent): number { return this.sprintPending() ? 0 : evenings.stopSeconds(this.eveningChosen()); }
  eveningQualifyingSeconds(this: AppComponent): number { return evenings.qualifyingSeconds(this.eveningChosen()); }
}
