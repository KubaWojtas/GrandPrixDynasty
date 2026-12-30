import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { AppComponent } from '../app.component';
import { TopCarComponent } from '../pit-wall/top-car.component';

/**
 * The car page: the car, development, rivals and rules.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdCarPage]',
  standalone: true,
  imports: [CommonModule, TopCarComponent],
  templateUrl: './car-page.component.html'
})
export class CarPageComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
}
