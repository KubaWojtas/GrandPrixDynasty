import type { AccountCareer } from '../domain/account-careers';
import type { AccountUser, CareerAccount } from '../domain/account-save';
import type { CareerInfo } from '../domain/careers';
import type { AppComponent } from '../app.component';
import { accountsAvailable } from './firebase-config';

/** Like Firebase itself, this is not part of the first load. */
const saving = () => import('../domain/account-save');
/** In words for the player, also when nothing more could be loaded. */
const explain = async (error: unknown): Promise<string> => { try { return (await saving()).problemText(error); } catch { return 'Your account could not be reached. Check your connection and try again.'; } };

const SIGNED_IN_KEY = 'gpd-signed-in';
const remembered = (): boolean => { try { return !!localStorage.getItem(SIGNED_IN_KEY); } catch { return false; } };
const remember = (signedIn: boolean): void => { try { if (signedIn) localStorage.setItem(SIGNED_IN_KEY, '1'); else localStorage.removeItem(SIGNED_IN_KEY); } catch { /* Then the next visit starts signed out. */ } };

/** Who is signed in and which careers are in the account. There is one for the whole page, so it outlives the home screen. */
export class AccountState {
  readonly available = accountsAvailable();
  user: AccountUser | null = null;
  careers: AccountCareer[] = [];
  /** The careers in the account are known. Until then, or without a connection, the cards say nothing about it. */
  loaded = false;
  busy = false;
  problem = '';
  message = '';
  private account: Promise<CareerAccount> | null = null;
  private started = false;

  connect = async (): Promise<CareerAccount> => (await import('./firebase-account')).firebaseAccount();
  private open(): Promise<CareerAccount> { return this.account ??= this.connect().catch(error => { this.account = null; throw error; }); }

  /** Once per visit: goes on signed in when you were. Firebase stays away from everyone else. */
  async start(): Promise<void> {
    if (this.started || !this.available || !remembered()) return;
    this.started = true;
    await this.run(async account => { this.user = await account.user(); if (this.user) await this.load(account); else remember(false); });
  }
  /** Loads Firebase before it is needed: a browser only opens the Google window right after a press. */
  prepare(): void { this.problem = this.message = ''; void this.open().catch(() => {}); }

  /** One thing at a time. Returns whether it worked; if not, `problem` says why. */
  async run(work: (account: CareerAccount) => Promise<void>): Promise<boolean> {
    if (this.busy) return false;
    this.busy = true; this.problem = this.message = '';
    try { await work(await this.open()); return true; }
    catch (error) { this.problem = await explain(error); return false; }
    finally { this.busy = false; }
  }
  private async load(account: CareerAccount): Promise<void> { this.careers = await account.list(); this.loaded = true; }
  refresh(): Promise<boolean> { return this.run(account => this.load(account)); }

  signIn(how: (account: CareerAccount) => Promise<AccountUser>): Promise<boolean> {
    return this.run(async account => {
      this.user = await how(account); this.started = true; remember(true);
      // Signed in is signed in, also when the list does not come.
      await this.load(account).catch(async error => { this.problem = await explain(error); });
    });
  }
  sendReset(email: string): Promise<boolean> { return this.run(async account => { await account.sendReset(email); this.message = 'If there is an account with this address, an email with a link is on its way.'; }); }
  private forget(): void { this.user = null; this.careers = []; this.loaded = false; remember(false); }
  signOut(): Promise<boolean> { return this.run(async account => { await account.signOut(); this.forget(); }); }
  deleteAccount(password: string): Promise<boolean> {
    return this.run(async account => {
      // Halfway, some careers can be gone already.
      try { await account.deleteAccount(password); } catch (error) { this.loaded = false; await this.load(account).catch(() => {}); throw error; }
      this.forget();
    });
  }

  /** Saves a career of this browser over `expected`, the version the player has seen in the account. */
  save(game: AppComponent, id: string, expected: number): Promise<boolean> {
    return this.run(async account => {
      const userId = this.user!.id, { info, save, stored } = await game.careerToSave(id);
      try {
        const revision = await account.save({ id, name: info.name, playedAt: info.playedAt, summary: info.summary }, await (await saving()).packCareer(save), expected);
        // Without the link, the older version in this browser is never taken for the one in the account.
        if (stored) await game.linkCareer(id, { account: userId, revision, playedAt: info.playedAt, name: info.name });
      } finally { await this.load(account).catch(() => {}); }
    });
  }
  /** Opens the version in the account. The career you were playing goes to the shelf. */
  openCareer(game: AppComponent, id: string): Promise<boolean> {
    return this.run(async account => { const { info, save } = await this.fetch(account, id); await game.openFromAccount(info, save); });
  }
  export(game: AppComponent, id: string): Promise<boolean> { return this.run(async account => game.downloadCareer((await this.fetch(account, id)).save)); }
  remove(id: string): Promise<boolean> { return this.run(async account => { await account.remove(id); await this.load(account); }); }

  private async fetch(account: CareerAccount, id: string): Promise<{ info: CareerInfo; save: string }> {
    const found = await account.read(id);
    if (!found) { await this.load(account); throw Object.assign(new Error('Gone.'), { code: 'career/gone' }); }
    const { revision, ...career } = found.career;
    return { info: { ...career, cloud: { account: this.user!.id, revision, playedAt: career.playedAt, name: career.name } }, save: await (await saving()).unpackCareer(found.data) };
  }
}
export const accountState = new AccountState();
