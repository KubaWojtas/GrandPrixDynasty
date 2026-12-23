import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { AppComponent } from '../app.component';

/**
 * The account dialog: local save export and import, sign-in and cloud saves.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdAccountDialog]',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './account-dialog.component.html'
})
export class AccountDialogComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
}
