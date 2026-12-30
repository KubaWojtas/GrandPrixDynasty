import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { AppComponent } from '../app.component';

/**
 * The Compare tab of the driver profile: the driver side by side with your own drivers. It lives in its own
 * template because the main template is too large for Angular to type-check in one piece.
 */
@Component({
  selector: 'gpd-driver-compare',
  standalone: true,
  imports: [CommonModule],
  styles: [':host { display: contents; }'],
  templateUrl: './driver-compare.component.html'
})
export class DriverCompareComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
  /** The driver whose profile is open. */
  @Input({ required: true }) name!: string;
  /** Your driver on the other side; the first one until another is chosen. */
  chosen = '';
  /** Your drivers he can be put next to. */
  others(): string[] { return this.g.fantasyDriverAssets.map(asset => asset.displayName || asset.name).filter(name => name !== this.name); }
  against(): string { const others = this.others(); return others.includes(this.chosen) ? this.chosen : others[0] ?? ''; }
}
