import { CommonModule } from '@angular/common';
import { Component, ElementRef, inject, Input, OnInit } from '@angular/core';
import type { AppComponent } from '../app.component';
import { DRAFT_ROLES, type DraftCard, type DraftCatalogue, type DraftRole } from '../domain/draft-picks';
import { browserStorage, newDraft, nextRole, pickCard, readBest, readDraft, rerollCards, writeDraft, type DraftState } from '../domain/draft-state';
import { TopCarComponent } from '../pit-wall/top-car.component';

const DEFAULT_TEAM_NAME = 'Draft Racing';

type RoleText = { label: string; title: string; kind: string; help: string };
const ROLE_TEXT: Record<DraftRole, RoleText> = {
  driver1: { label: 'Driver 1', title: 'Pick your first driver', kind: 'drivers', help: 'Races the whole season.' },
  driver2: { label: 'Driver 2', title: 'Pick your second driver', kind: 'drivers', help: 'Races the whole season.' },
  reserve: { label: 'Reserve', title: 'Pick your reserve driver', kind: 'drivers', help: 'Only races when a driver is injured.' },
  engine: { label: 'Engine', title: 'Pick your engine', kind: 'engines', help: 'Counts for 70% of your car.' },
  principal: { label: 'Principal', title: 'Pick your team principal', kind: 'team principals', help: 'Counts for 30% of your car, and decides how reliable it is.' },
};

/**
 * Draft mode: five picks from the seasons 2000 to 2026, one light for each.
 * It has its own storage and never reads or writes the career.
 */
@Component({
  selector: '[gpdDraftSeason]',
  standalone: true,
  imports: [CommonModule, TopCarComponent],
  templateUrl: './draft-season.component.html'
})
export class DraftSeasonComponent implements OnInit {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  /** The game, only to go back to the home screen. */
  @Input({ required: true }) g!: AppComponent;
  readonly maxName = 24;
  readonly teamColor = '#e5b053';
  readonly kerb = Array.from({ length: 40 }, (_, index) => index);
  /** The cards are a file of their own, so players who never draft do not download them. */
  readCards = (): Promise<DraftCatalogue> => import('../domain/draft-catalogue').then(file => file.DRAFT_CATALOGUE);
  loadFailed = false;
  state: DraftState | null = null;
  /** The marked card, which "Pick" takes. */
  chosen: DraftCard | null = null;
  private catalogue!: DraftCatalogue;

  ngOnInit(): void { void this.load(); }

  async load(): Promise<void> {
    this.loadFailed = false;
    try { this.catalogue = await this.readCards(); } catch { this.loadFailed = true; return; }
    this.show(readDraft(browserStorage) ?? this.fresh(readBest(browserStorage)));
  }

  get role(): DraftRole | null { return this.state && nextRole(this.state); }
  get text(): RoleText { return ROLE_TEXT[this.role ?? 'driver1']; }
  get teamName(): string { return this.state?.teamName.trim().slice(0, this.maxName) || DEFAULT_TEAM_NAME; }
  /** What two drivers are worth together, while the second one is picked. */
  get average(): number | null {
    const first = this.state?.picks.driver1;
    return this.role === 'driver2' && first && this.chosen ? Math.round((first.rating + this.chosen.rating) / 2) : null;
  }

  lights(): { role: DraftRole; label: string; card?: DraftCard; now: boolean; status: string }[] {
    return DRAFT_ROLES.map(role => {
      const card = this.state?.picks[role], now = role === this.role;
      return { role, label: ROLE_TEXT[role].label, card, now, status: card ? 'Picked' : now ? 'Picking now' : 'Not picked yet' };
    });
  }

  choose(card: DraftCard): void { this.chosen = card; }
  confirm(): void {
    if (!this.state || !this.chosen) return;
    this.keep(pickCard(this.state, this.catalogue, this.chosen));
    this.focusTitle();
  }
  reroll(): void { if (this.state) this.keep(rerollCards(this.state, this.catalogue)); }
  rename(name: string): void { if (this.state) { this.state = { ...this.state, teamName: name }; writeDraft(browserStorage, this.state); } }
  startOver(): void { this.keep(this.fresh(this.state?.best ?? null)); this.focusTitle(); }
  close(): void { this.g.draftOpen = false; }

  private fresh(best: number | null): DraftState { return newDraft(this.catalogue, `${Date.now()}-${Math.random()}`, best); }
  private show(state: DraftState): void { this.state = state; this.chosen = state.options[0] ?? null; }
  /** Shows a draft and stores it, so a reload gives the same cards. */
  private keep(state: DraftState): void { this.show(state); writeDraft(browserStorage, state); }
  /** The pressed button makes place for the next pick, so the title takes the focus and is read out. */
  private focusTitle(): void { setTimeout(() => this.host.nativeElement.querySelector<HTMLElement>('h1')?.focus()); }
}
