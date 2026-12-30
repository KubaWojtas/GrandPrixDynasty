import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { strongest, styleName, type ManagerStats, type ManagerStyle } from '../domain/manager';

/** The white paddock pass with your name, team and best stats. */
@Component({
  selector: 'gpd-manager-pass',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './manager-pass.component.html'
})
export class ManagerPassComponent {
  @Input() name = '';
  @Input() team = '';
  @Input() nationality = '';
  @Input({ required: true }) style!: ManagerStyle;
  @Input({ required: true }) stats!: ManagerStats;
  /** Bars for the best three stats; without them they are one sentence. */
  @Input() bars = false;

  get styleName(): string { return styleName(this.style); }
  get best() { return strongest(this.stats); }
  get bestText(): string { const [a, b, c] = this.best.map(stat => stat.name.toLowerCase()); return `${a}, ${b} and ${c}`; }
  /** A beginner with nothing yet has no best stats. */
  get hasStats(): boolean { return this.best.some(stat => this.stats[stat.key] > 0); }
  /** The first name on its own line. */
  get nameLines(): string[] { const [first, ...rest] = (this.name.trim() || 'Your name').split(/\s+/); return rest.length ? [first, rest.join(' ')] : [first]; }
}
