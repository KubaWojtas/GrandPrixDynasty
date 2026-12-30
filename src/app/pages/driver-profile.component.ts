import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { AppComponent } from '../app.component';
import { DriverCareerComponent } from '../profiles/driver-career.component';
import { DriverCompareComponent } from '../profiles/driver-compare.component';

/**
 * The driver profile popup: overview, contract, relationships, career and compare.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdDriverProfile]',
  standalone: true,
  imports: [CommonModule, DriverCareerComponent, DriverCompareComponent],
  templateUrl: './driver-profile.component.html'
})
export class DriverProfileComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
  /** The same value the main template has here. */
  @Input({ required: true }) profile!: NonNullable<ReturnType<AppComponent['driverProfileView']>>;
  /** The round chosen in "This season", for the driver it was chosen for. */
  picked = { name: '', round: 0 };
  /** The race written out under the season: the chosen round, or the last one. */
  shownRace() {
    const races = this.profile.season.races;
    return (this.picked.name === this.profile.name && races.find(race => race.round === this.picked.round)) || races[races.length - 1];
  }
}
