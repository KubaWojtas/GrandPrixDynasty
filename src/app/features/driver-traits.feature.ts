import * as driverTraits from '../domain/driver-traits';
import type { DriverTrait } from '../domain/driver-traits';
import type { DriverSkill } from '../domain/driver-types';
import * as raceWeather from '../domain/race-weather';
import type { Race, RaceLapSnapshot } from '../app.models';
import type { AppComponent } from '../app.component';

export type DriverTraitsView = { traits: { label: string; text: string; good: boolean }[]; learning: string };

/**
 * What drivers have learned: their traits, what those do in a race and how a race adds to them, for every driver.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class DriverTraitsFeature {
  driverTraitState(this: AppComponent, name: string): driverTraits.TraitState {
    const profile = this.driverAttributeProfile(name, this.driverRatingForName(name));
    // Also for careers from before traits.
    profile.traits ??= driverTraits.startingTraits(name, profile.attributes, this.driverOverallFromAttributes(profile.attributes), this.hash(`${this.careerSaveId}|${name}|traits`));
    return { traits: profile.traits, progress: profile.traitProgress ??= {} };
  }
  hasTrait(this: AppComponent, name: string, trait: DriverTrait): boolean { return this.driverTraitState(name).traits.includes(trait); }
  /** Points on top of a skill in the moment of the race where it counts. */
  traitEdge(this: AppComponent, name: string, skill: DriverSkill): number { return driverTraits.traitEdge(this.driverTraitState(name).traits, skill); }
  /** The race wire names a trait at work once a race. `more` ends the sentence, for example with the car he keeps behind. */
  showTrait(this: AppComponent, planned: RaceLapSnapshot, race: Race, name: string, trait: DriverTrait, more = ''): void {
    const start = `TRAIT: ${name} ${driverTraits.TRAITS[trait].wire}`;
    if (this.hasTrait(name, trait) && !(race.raceEvents ?? []).some(event => event.startsWith(start))) this.logLiveRaceEvent(planned, race, `${start}${more} on lap ${planned.lap}.`);
  }

  /** What every driver showed in this race. Needs the laps, so call it before they are dropped. */
  learnTraitsFromRace(this: AppComponent, race: Race): void {
    const snapshots = race.liveSnapshots ?? [], totalLaps = race.totalLaps ?? snapshots.length;
    if (!snapshots.length) return;
    const wetness = raceWeather.trackWetness(this.skyOf(race));
    const mistakes = new Set((race.raceEvents ?? []).flatMap(event => { const slip = /^(.+?) (?:locks up|has a moment and runs wide) on lap (\d+)/.exec(event); return slip ? [`${slip[1]}|${slip[2]}`] : []; }));
    const laps = new Map<string, driverTraits.TraitLap[]>(), grid = new Map<string, number>(), own = new Set<string>();
    for (const { lap, entries } of snapshots) {
      const running = entries.filter(car => car.status !== 'DNF').sort((a, b) => a.position - b.position);
      const gap = (front?: typeof running[number], back?: typeof running[number]) => front?.elapsedSeconds != null && back?.elapsedSeconds != null ? Math.max(0, back.elapsedSeconds - front.elapsedSeconds) : null;
      running.forEach((car, at) => {
        if (lap === 1) grid.set(car.name, car.startingGridPosition ?? car.position);
        if (car.fantasy) own.add(car.name);
        const seen = laps.get(car.name) ?? [];
        seen.push({ lap, position: car.position, tyreAge: car.tyreAge, pitStops: car.pitStops, wet: (wetness[lap - 1] ?? 0) > raceWeather.SLICKS_WORK, ahead: gap(running[at - 1], car), behind: gap(car, running[at + 1]), chaser: running[at + 1]?.name, mistake: mistakes.has(`${car.name}|${lap}`) });
        laps.set(car.name, seen);
      });
    }
    for (const [name, driven] of laps) {
      const state = this.driverTraitState(name), profile = this.driverAttributeProfile(name, this.driverRatingForName(name));
      const next = driverTraits.learnFromRace(state, driverTraits.raceEvidence(grid.get(name) ?? driven[0].position, driven, totalLaps), profile.attributes, this.driverOverallFromAttributes(profile.attributes));
      profile.traits = next.traits;
      profile.traitProgress = next.progress;
      if (own.has(name) && (next.learned || next.lost)) this.tellTraitChange(name, next.learned, next.lost);
    }
  }
  tellTraitChange(this: AppComponent, name: string, learned?: DriverTrait, lost?: DriverTrait): void {
    const trait = driverTraits.TRAITS[(learned ?? lost)!], good = learned ? trait.edge > 0 : trait.edge < 0;
    const subject = learned ? `${name}: ${trait.label.toLowerCase()}` : `${name} is no longer the same under pressure`;
    const body = learned
      ? `${name} has a new trait after the last months: ${trait.label.toLowerCase()}. ${trait.text}${good ? '' : ' Calm races at the end of a Grand Prix can turn this around.'}`
      : good ? `${name} no longer cracks under pressure. His last races showed that he can handle a close fight at the end.` : `${name} has lost his cool head. He made mistakes in close fights at the end of his last races.`;
    this.driverDevelopmentNews = [body, ...this.driverDevelopmentNews].slice(0, 12);
    this.addCareerMail('training', 'Race engineer', subject, body);
  }

  /** For the driver profile. What is changing is only known for your own drivers. */
  driverTraitsView(this: AppComponent, name: string, own: boolean): DriverTraitsView {
    const state = this.driverTraitState(name);
    return { traits: state.traits.map(trait => ({ label: driverTraits.TRAITS[trait].label, text: driverTraits.TRAITS[trait].text, good: driverTraits.TRAITS[trait].edge > 0 })), learning: own ? driverTraits.learningLine(state) : '' };
  }
}
