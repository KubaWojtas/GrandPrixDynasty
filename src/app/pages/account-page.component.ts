import { CommonModule } from '@angular/common';
import { AfterViewInit, Component, ElementRef, Input, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PRIVACY_CONTACT } from '../account/firebase-config';
import { PASSWORD_LENGTH } from '../domain/account-careers';
import type { AccountUser, CareerAccount } from '../domain/account-save';
import type { AppComponent } from '../app.component';
import type { HomeScreenComponent } from './home-screen.component';

type Mode = 'sign-in' | 'create' | 'reset' | 'privacy';

/** Home screen → Sign in or Your account. Works before the game has loaded, like the rest of the home screen. */
@Component({
  selector: '[gpdAccountPage]',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './account-page.component.html'
})
export class AccountPageComponent implements AfterViewInit {
  @Input({ required: true }) g!: AppComponent | null;
  @Input({ required: true }) home!: HomeScreenComponent;
  @ViewChild('heading') heading?: ElementRef<HTMLElement>;
  mode: Mode = 'sign-in';
  email = '';
  password = '';
  readonly passwordLength = PASSWORD_LENGTH;
  readonly contact = PRIVACY_CONTACT;

  get account() { return this.home.account; }
  ngAfterViewInit(): void { this.heading?.nativeElement.focus(); }
  show(mode: Mode): void { this.mode = mode; this.password = ''; this.account.problem = this.account.message = ''; }
  back(): void { if (this.mode === 'privacy') this.show('sign-in'); else { this.account.problem = this.account.message = ''; this.home.page = ''; } }

  google(): Promise<void> { return this.enter(account => account.signInWithGoogle()); }
  async submit(): Promise<void> {
    const email = this.email.trim(), { password } = this;
    if (!email) { this.account.problem = 'Enter your email address.'; return; }
    if (this.mode === 'reset') { await this.account.sendReset(email); return; }
    if (this.mode === 'create' && password.length < PASSWORD_LENGTH) { this.account.problem = `Use a password of at least ${PASSWORD_LENGTH} characters.`; return; }
    await this.enter(account => this.mode === 'create' ? account.create(email, password) : account.signIn(email, password));
  }
  private async enter(how: (account: CareerAccount) => Promise<AccountUser>): Promise<void> {
    if (!await this.account.signIn(how)) return;
    this.password = '';
    this.home.page = 'careers';
  }
  async signOut(): Promise<void> { if (await this.account.signOut()) this.home.page = ''; }
  async deleteAccount(dialog: HTMLDialogElement): Promise<void> {
    if (!await this.account.deleteAccount(this.password)) return;
    this.password = ''; dialog.close(); this.home.page = '';
  }
  askDelete(dialog: HTMLDialogElement): void { this.password = ''; this.account.problem = ''; dialog.showModal(); }
}
