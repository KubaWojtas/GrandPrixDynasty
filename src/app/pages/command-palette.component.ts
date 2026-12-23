import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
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
export class CommandPaletteComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
}
