import { Component } from '@angular/core';
import * as circuitProfiles from '../domain/circuit-profiles';
import { heatHazard, minimumStops, seasonCircuit } from '../domain/race-rules';
import type { CarCharacter, CircuitProfile, WingLevel } from '../domain/circuit-profiles';
import type { AppComponent } from '../app.component';
import * as carDesign from '../domain/car-design';

/** Wing levels the player can pick; 'auto' follows the race engineer's recommendation. */
export type WingLevelChoice = 'auto' | WingLevel;

/**
 * Circuit character, car-to-track fit and the weekend wing level. Every team's car has a power edge (engine)
 * and a downforce edge (aero); each circuit rewards them differently, so the running order changes from track
 * to track. The player sets one wing level for both cars before qualifying; rival teams use their engineer's pick.
 */
@Component({ template: '' })
export class CircuitSetupFeature {
  /** The profile of a race as it is run this season, from its name and circuit. */
  circuitProfileForRace(this: AppComponent, race: { name: string; circuit?: string }): CircuitProfile {
    return seasonCircuit(circuitProfiles.circuitProfile(race.name, race.circuit ?? ''), this.seasonYear);
  }

  /** The special rules of the next race, in plain words. */
  raceRuleNotes(this: AppComponent): string[] {
    const { maxStint, laps } = this.nextCircuitProfile, notes: string[] = [];
    if (maxStint) notes.push(`Tyre limit: one set of dry tyres may do at most ${maxStint} laps here. A dry race of ${laps} laps needs at least two stops. The team calls a car in when its set reaches the limit.`);
    const sunday = this.weekendForecast[2];
    if (sunday && heatHazard(sunday.temperature)) notes.push(`Heat hazard: ${sunday.temperature}°C is expected on Sunday. Every car carries a cooling system for the driver and is a little slower.`);
    return notes;
  }
  /** False where the tyre limit makes a race with one stop impossible. */
  get oneStopAllowed(): boolean { const self = this as unknown as AppComponent; return minimumStops(self.strategyRaceLaps, self.nextCircuitProfile.maxStint) < 2; }

  /**
   * A team's car character. In a career it follows from how strong the engine is compared with the aerodynamics, so
   * it changes with upgrades and new rules.
   */
  teamCarCharacter(this: AppComponent, teamName: string): CarCharacter {
    const car = circuitProfiles.carCharacter(teamName);
    if (!this.careerStarted || !this.constructors.some(team => team.name === teamName)) return car;
    car.engineSupplier = this.engineSupplierOf(teamName);
    const lean = carDesign.powerLean(this.carDesignOf(teamName), this.carLevelsOf(teamName));
    return { ...car, powerEdge: lean, downforceEdge: 0 - lean };
  }

  /** The team whose car a player's entry drives: the career team, or (outside a career) the asset's own team. */
  playerEntryTeamName(this: AppComponent, driverName: string): string {
    if (this.careerStarted) return this.selectedCareerConstructorName;
    const asset = this.fantasyDriverAssets.find(item => (item.displayName || item.name) === driverName);
    return asset?.constructorName ?? '';
  }

  /** The wing level a car runs this weekend: the player's choice for their cars, the engineer's pick for rivals. */
  wingLevelFor(this: AppComponent, teamName: string, fantasy: boolean): WingLevel {
    if (fantasy && this.wingLevelChoice !== 'auto') return this.wingLevelChoice;
    const rainChance = this.weekendForecast[2]?.rainChance ?? 0;
    return circuitProfiles.recommendedWingLevel(this.teamCarCharacter(teamName), this.nextCircuitProfile, rainChance);
  }

  /** Lap-time change (seconds, negative is faster) from how a team's car and wing level suit the next circuit. */
  trackFitFor(this: AppComponent, teamName: string, fantasy: boolean): number {
    return circuitProfiles.trackFitSeconds(this.teamCarCharacter(teamName), this.nextCircuitProfile, this.wingLevelFor(teamName, fantasy));
  }

  /** Sets the weekend wing level. Locked once qualifying starts (parc fermé). */
  setWingLevel(this: AppComponent, choice: WingLevelChoice): void {
    if (this.wingLevelLocked) {
      this.toast = 'Parc fermé: the wing level is locked from qualifying until the race is over.';
      setTimeout(() => this.toast = '', 3000);
      return;
    }
    if (!['auto', 'low', 'medium', 'high'].includes(choice)) return;
    this.wingLevelChoice = choice;
    this.save();
  }

  /** "0.12 s/lap faster", "0.05 s/lap slower" or "no change", for a lap-time difference in seconds. */
  formatLapDelta(this: AppComponent, seconds: number): string {
    if (Math.abs(seconds) < 0.005) return 'no change';
    return `${Math.abs(seconds).toFixed(2)} s/lap ${seconds < 0 ? 'faster' : 'slower'}`;
  }

  /** Describes a car edge of about -1 to +1 in words. */
  carEdgeWord(this: AppComponent, edge: number): string {
    return edge >= 0.5 ? 'very strong' : edge >= 0.2 ? 'strong' : edge <= -0.5 ? 'very weak' : edge <= -0.2 ? 'weak' : 'average';
  }

  /** One line for the race log and debrief about how the player's car suits the circuit. */
  playerTrackFitEvent(this: AppComponent): string {
    const profile = this.nextCircuitProfile;
    const wing = circuitProfiles.WING_SETUPS[this.effectiveWingLevel].label.toLowerCase();
    const fit = this.playerTrackFitSeconds;
    const verdict = fit < -0.03 ? 'suits' : fit > 0.03 ? 'does not suit' : 'is a neutral fit for';
    return `SETUP: ${this.teamName || 'Your team'} runs ${wing}. The car ${verdict} ${profile.shortName} (${this.formatLapDelta(fit)} from track fit).`;
  }
}
