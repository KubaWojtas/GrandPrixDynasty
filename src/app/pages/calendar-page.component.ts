import { CommonModule } from '@angular/common';
import { Component, Input, afterNextRender } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { AppComponent } from '../app.component';

/**
 * The season calendar.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdCalendarPage]',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './calendar-page.component.html'
})
export class CalendarPageComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;

  /** On a phone the strip in the header scrolls: start at the next race, with the last results beside it. */
  private readonly startStripAtNextRace = afterNextRender(() => {
    const strip = document.querySelector<HTMLElement>('.season-tiles'), next = strip?.querySelector<HTMLElement>('.tile-next');
    if (strip && next) strip.scrollLeft = next.offsetLeft - (strip.clientWidth - next.clientWidth) / 2;
  });
}
