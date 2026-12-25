import { CommonModule } from '@angular/common';
import { AfterViewInit, Component, ElementRef, Input, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { AppComponent } from '../app.component';

/**
 * The quick navigation search.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdCommandPalette]',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './command-palette.component.html'
})
export class CommandPaletteComponent implements AfterViewInit {
  @ViewChild('commandSearch') private search?: ElementRef<HTMLInputElement>;
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;

  /** Straight away and not in a timer: a phone only opens its keyboard while it is still handling the tap. */
  ngAfterViewInit(): void { this.search?.nativeElement.focus(); }
}
