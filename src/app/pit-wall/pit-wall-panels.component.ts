import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { AppComponent } from '../app.component';
import { BattleCameraComponent } from './battle-camera.component';
import { EventCameraComponent } from './event-camera.component';
import { TopCarComponent } from './top-car.component';
import { PlaceSceneComponent } from './place-scene.component';
import { TrackMapComponent } from './track-map.component';

/**
 * The pit wall panels from the Penpot concepts: the right side of the page header, the weekend flow,
 * and the panels at the top of Drivers, Staff, Market, Contracts and the race weekend.
 * They live in their own template because the main template is too large for Angular to type-check in one piece.
 * Every value and action comes from the game component passed in as `g`.
 */
@Component({
  selector: 'gpd-pit-wall',
  standalone: true,
  imports: [CommonModule, TrackMapComponent, PlaceSceneComponent, TopCarComponent, BattleCameraComponent, EventCameraComponent],
  styles: [':host { display: contents; }'],
  templateUrl: './pit-wall-panels.component.html'
})
export class PitWallPanelsComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
  /** Which part to show. */
  @Input({ required: true }) view!: 'hero-side' | 'flow' | 'drivers-top' | 'contracts-top' | 'race-top' | 'results-hero';
}
