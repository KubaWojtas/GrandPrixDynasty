import { CommonModule } from '@angular/common';
import { Component, Input, OnDestroy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { AppComponent } from '../app.component';
import type { RaceCue } from '../domain/race-sounds';

/**
 * The settings dialog: career depth, career flow, simulation shortcut and starting over.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdSettingsDialog]',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './settings-dialog.component.html'
})
export class SettingsDialogComponent implements OnDestroy {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
  /** One button per sound under "Try the sounds". */
  readonly sounds: { cue: RaceCue; label: string }[] = [
    { cue: 'light', label: 'Start light' }, { cue: 'start', label: 'Start' }, { cue: 'pass', label: 'Car passing' }, { cue: 'stop', label: 'Pit stop' },
    { cue: 'radio', label: 'Radio' }, { cue: 'safety-car', label: 'Safety Car' }, { cue: 'red', label: 'Red flag' }, { cue: 'contact', label: 'Contact' },
    { cue: 'rain', label: 'Rain' }, { cue: 'crowd-win', label: 'Crowd' },
  ];
  ngOnDestroy(): void { this.g.stopRaceSound(); }
}
