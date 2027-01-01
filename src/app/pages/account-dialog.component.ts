import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { accountsAvailable } from '../account/firebase-config';
import type { AppComponent } from '../app.component';

/**
 * The save options: export and import a backup, and the way to your careers and your account.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdAccountDialog]',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './account-dialog.component.html'
})
export class AccountDialogComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
  readonly accountsAvailable = accountsAvailable();
}
