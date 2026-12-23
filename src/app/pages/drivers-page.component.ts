import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { AppComponent } from '../app.component';

/**
 * The page of one of your drivers.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdDriversPage]',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './drivers-page.component.html'
})
export class DriversPageComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
  /** The same value the main template has here. */
  @Input({ required: true }) driver!: NonNullable<ReturnType<AppComponent['driversPageDriver']>>;
}
