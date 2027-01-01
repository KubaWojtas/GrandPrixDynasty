import { CommonModule } from '@angular/common';
import { AfterViewInit, Component, ElementRef, EventEmitter, HostListener, Input, Output, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CAREER_NAME_LENGTH, playedLabel, type CareerInfo } from '../domain/careers';
import type { AppComponent } from '../app.component';
import type { HomeScreenComponent } from './home-screen.component';

type Card = CareerInfo & { current: boolean; title: string; line: string; color: string; played: string };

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
    const { current, summary, others } = this.home, from = [current, summary, others];
    if (from.some((part, index) => part !== this.madeFrom[index])) {
      this.madeFrom = from;
      this.made = [...(summary.started ? [this.card({ id: '', name: '', playedAt: '', ...current, summary }, true)] : []), ...others.map(other => this.card(other, false))];
    }
    return this.made;
  }
  private card(info: CareerInfo, current: boolean): Card {
    const { summary } = info, team = summary?.freeAgent ? 'No team yet' : summary?.teamName || 'Your career', season = summary?.seasonYear ? `${summary.seasonYear} season` : '';
    return { ...info, current, title: info.name || team, line: info.name ? [team, season].filter(Boolean).join(', ') : season, color: summary?.freeAgent ? '#a9b2c1' : summary?.cars.find(car => car.own)?.color ?? '#a9b2c1', played: playedLabel(info.playedAt) };
  }
  cardId(_: number, card: Card): string { return card.id; }

  toggleMenu(card: Card, event: Event): void { event.stopPropagation(); this.menu = this.menu === card.id ? '' : card.id; }
  @HostListener('document:click') @HostListener('document:keydown.escape') closeMenu(): void { this.menu = ''; }

  open(card: Card): void { this.home.run(`open ${card.id}`, card.current ? this.home.leave : game => game.openCareer(card.id)); }
  export(card: Card): void { this.home.run(`export ${card.id}`, game => game.exportCareer(card.id)); }
  choose(card: Card, dialog: HTMLDialogElement): void { this.chosen = card; this.newName = card.name; dialog.showModal(); }
  rename(dialog: HTMLDialogElement): void { this.change(dialog, 'rename', (game, id) => game.renameCareer(id, this.newName)); }
  remove(dialog: HTMLDialogElement): void { this.change(dialog, 'delete', (game, id) => game.deleteCareer(id)); }
  private change(dialog: HTMLDialogElement, button: string, action: (game: AppComponent, id: string) => Promise<void>): void {
    const id = this.chosen?.id;
    if (!id) return;
    this.home.run(button, async game => { await action(game, id); await this.home.refresh(); dialog.close(); });
  }
}
