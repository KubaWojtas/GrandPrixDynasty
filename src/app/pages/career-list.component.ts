import { CommonModule } from '@angular/common';
import { AfterViewInit, Component, ElementRef, EventEmitter, HostListener, Input, Output, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { accountStatus, STATUS_LABELS, type AccountCareer, type AccountStatus } from '../domain/account-careers';
import { CAREER_NAME_LENGTH, playedLabel, type CareerInfo } from '../domain/careers';
import type { AppComponent } from '../app.component';
import type { HomeScreenComponent } from './home-screen.component';

type Card = CareerInfo & { current: boolean; title: string; line: string; color: string; played: string; /** Where it is, once your account is known. */ status: AccountStatus | ''; there: AccountCareer | null };

/** Home screen → Your careers: a card for each career. Like the home screen, it works before the game has loaded. */
@Component({
  selector: '[gpdCareerList]',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './career-list.component.html'
})
export class CareerListComponent implements AfterViewInit {
  @Input({ required: true }) g!: AppComponent | null;
  @Input({ required: true }) home!: HomeScreenComponent;
  @Output() importSave = new EventEmitter<void>();
  @ViewChild('heading') heading?: ElementRef<HTMLElement>;
  /** The career whose menu is open. */
  menu = '';
  /** The career in the rename or delete window. */
  chosen: Card | null = null;
  newName = '';
  readonly nameLength = CAREER_NAME_LENGTH;
  private made: Card[] = [];
  private madeFrom: unknown[] = [];

  ngAfterViewInit(): void { this.heading?.nativeElement.focus(); }

  /** The career you played last comes first. */
  get cards(): Card[] {
    const { current, summary, others, account } = this.home, from = [current, summary, others, account.careers, account.loaded];
    if (from.some((part, index) => part !== this.madeFrom[index])) {
      this.madeFrom = from;
      this.made = [...(summary.started ? [this.card({ id: '', name: '', playedAt: '', ...current, summary }, true)] : []), ...others.map(other => this.card(other, false))];
      const here = new Set(this.made.map(card => card.id));
      if (account.loaded) this.made.push(...account.careers.filter(career => !here.has(career.id)).sort((a, b) => b.playedAt.localeCompare(a.playedAt)).map(career => this.card(career, false, true)));
    }
    return this.made;
  }
  private card(info: CareerInfo, current: boolean, onlyThere = false): Card {
    const { account } = this.home, there = account.careers.find(career => career.id === info.id) ?? null;
    const status = account.loaded && account.user && info.id ? accountStatus(onlyThere ? null : info, there, account.user.id) : '';
    const { summary } = info, team = summary?.freeAgent ? 'No team yet' : summary?.teamName || 'Your career', season = summary?.seasonYear ? `${summary.seasonYear} season` : '';
    return { ...info, current, title: info.name || team, line: info.name ? [team, season].filter(Boolean).join(', ') : season, color: summary?.freeAgent ? '#a9b2c1' : summary?.cars.find(car => car.own)?.color ?? '#a9b2c1', played: playedLabel(info.playedAt), status, there };
  }
  cardId(_: number, card: Card): string { return card.id; }

  toggleMenu(card: Card, event: Event): void { event.stopPropagation(); this.menu = this.menu === card.id ? '' : card.id; }
  @HostListener('document:click') @HostListener('document:keydown.escape') closeMenu(): void { this.menu = ''; }

  readonly playedOn = playedLabel;
  statusLabel(card: Card): string { return card.status && STATUS_LABELS[card.status]; }
  /** Opens the newest version. With two different versions it is the one in this browser, until you choose. */
  open(card: Card): void {
    const { account } = this.home;
    this.home.run(`open ${card.id}`, card.status === 'there' || card.status === 'newer-there' ? async game => { await account.openCareer(game, card.id); } : card.current ? this.home.leave : game => game.openCareer(card.id));
  }
  export(card: Card): void { this.home.run(`export ${card.id}`, card.status === 'there' ? async game => { await this.home.account.export(game, card.id); } : game => game.exportCareer(card.id)); }
  saveToAccount(card: Card): void {
    this.home.run(`save ${card.id}`, async game => { await this.home.account.save(game, card.id, card.there?.revision ?? 0); await this.home.refresh(); });
  }
  /** Two versions of one career: go on with one, or keep both. */
  useHere(dialog: HTMLDialogElement): void { this.change(dialog, 'here', async (game, id) => { await this.home.account.save(game, id, this.chosen?.there?.revision ?? 0); }); }
  useThere(dialog: HTMLDialogElement): void { this.change(dialog, 'there', async (game, id) => { await this.home.account.openCareer(game, id); }); }
  keepBoth(dialog: HTMLDialogElement): void { this.change(dialog, 'both', (game, id) => game.splitCareer(id)); }
  choose(card: Card, dialog: HTMLDialogElement): void { this.chosen = card; this.newName = card.name; dialog.showModal(); }
  rename(dialog: HTMLDialogElement): void { this.change(dialog, 'rename', (game, id) => game.renameCareer(id, this.newName)); }
  remove(dialog: HTMLDialogElement): void { this.change(dialog, 'delete', async (game, id) => { if (this.chosen?.status === 'there') await this.home.account.remove(id); else await game.deleteCareer(id); }); }
  private change(dialog: HTMLDialogElement, button: string, action: (game: AppComponent, id: string) => Promise<void>): void {
    const id = this.chosen?.id;
    if (!id) return;
    this.home.run(button, async game => { await action(game, id); await this.home.refresh(); dialog.close(); });
  }
}
