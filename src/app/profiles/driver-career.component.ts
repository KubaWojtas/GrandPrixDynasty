import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { DriverProfileView } from '../features/driver-profile.feature';

/**
 * The Career tab of the driver profile: biography, key moments, injuries and every season. It lives in its own
 * template because the main template is too large for Angular to type-check in one piece.
 */
@Component({
  selector: 'gpd-driver-career',
  standalone: true,
  imports: [CommonModule],
  styles: [':host { display: contents; }'],
  templateUrl: './driver-career.component.html'
})
export class DriverCareerComponent {
  /** The profile on the screen. */
  @Input({ required: true }) profile!: DriverProfileView;
}
