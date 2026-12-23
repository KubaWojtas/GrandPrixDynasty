import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { AppComponent } from '../app.component';
import { PitWallPanelsComponent } from '../pit-wall/pit-wall-panels.component';
import { TrackMapComponent } from '../pit-wall/track-map.component';

/**
 * The big page header with the title, the summary and the side figures.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdPageHeader]',
  standalone: true,
  imports: [CommonModule, PitWallPanelsComponent, TrackMapComponent],
  templateUrl: './page-header.component.html'
})
export class PageHeaderComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
}
