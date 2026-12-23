import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { AppComponent } from '../app.component';
import { PitWallPanelsComponent } from '../pit-wall/pit-wall-panels.component';

/**
 * The staff page: your key staff, hiring and disputes.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdStaffPage]',
  standalone: true,
  imports: [CommonModule, FormsModule, PitWallPanelsComponent],
  templateUrl: './staff-page.component.html'
})
export class StaffPageComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
}
