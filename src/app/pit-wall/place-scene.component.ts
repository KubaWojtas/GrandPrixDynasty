import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { EveningLook } from '../domain/race-evenings';

/** A drawing of a Grand Prix in the evening: six scenes that take their colours and flags from the place. Decoration only. */
@Component({
  selector: 'gpd-place-scene',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './place-scene.component.html',
  host: { 'aria-hidden': 'true' }
})
export class PlaceSceneComponent {
  @Input({ required: true }) look!: EveningLook;
  /** x, top and width of each building. */
  readonly buildings = [[0, 190, 72], [72, 150, 58], [130, 210, 84], [214, 120, 56], [270, 180, 92], [362, 140, 60], [422, 220, 82], [504, 165, 62], [566, 200, 74]];
  /** Lit windows: building, column, row. */
  readonly windows = [[0, 0, 0], [0, 1, 2], [0, 0, 4], [1, 0, 1], [1, 1, 1], [1, 1, 4], [2, 0, 0], [2, 2, 1], [2, 1, 3], [3, 0, 1], [3, 1, 3], [3, 0, 5], [4, 0, 0], [4, 2, 1], [4, 1, 2], [4, 2, 4], [5, 1, 0], [5, 0, 3], [5, 1, 5], [6, 0, 1], [6, 2, 2], [7, 1, 0], [7, 0, 2], [7, 1, 4], [8, 0, 0], [8, 1, 1], [8, 1, 3]]
    .map(([building, column, row]) => ({ x: this.buildings[building][0] + 13 + column * 22, y: this.buildings[building][1] + 18 + row * 28 }));
  readonly people = Array.from({ length: 130 }, (_, i) => ({ x: 20 + i % 26 * 24, y: 302 + Math.floor(i / 26) * 27, color: (i * 3 + Math.floor(i / 26)) % 4 }));
  /** Where the flags are: on poles behind the grandstand, and on a line everywhere else. */
  readonly poles = [50, 175, 300, 425, 550];
  readonly line = Array.from({ length: 11 }, (_, i) => ({ x: 22 + i * 56, y: 109 + Math.round(26 * Math.sin(Math.PI * (i + .5) / 11)) }));
  readonly trees = [[10, 250, 70], [70, 220, 90], [150, 260, 64], [215, 230, 84], [300, 250, 74], [380, 215, 94], [470, 255, 68], [535, 225, 88], [600, 250, 70]];
  readonly tents = [[90, 400], [250, 430], [470, 405]];
  readonly boats = [[70, 385, 1], [330, 430, 1.25]];
}
