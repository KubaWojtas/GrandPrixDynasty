import { CommonModule } from '@angular/common';
import { Component, OnInit, ViewChild, ViewContainerRef } from '@angular/core';
import type { AppComponent } from '../app.component';
import { REPLACE_CAREER_KEY } from '../domain/home-summary';
import { HomeScreenComponent } from '../pages/home-screen.component';

/**
 * The first thing the browser loads: the home screen, without the game. The game comes right behind it, then the
 * pages. Keep imports of game logic out of this file and the home screen, or the start gets slow again.
 */
@Component({
  selector: 'gpd-root',
  standalone: true,
  imports: [CommonModule, HomeScreenComponent],
  templateUrl: './start.component.html'
})
export class StartComponent implements OnInit {
  @ViewChild('place', { read: ViewContainerRef, static: true }) place!: ViewContainerRef;
  game: AppComponent | null = null;
  /** What did not load, for the message. */
  failed = '';
  /** This load follows "Replace career", so the game opens on team selection. */
  readonly choosingTeam = opensOnTeamSelection();
  /** What the player pressed before the game was there. */
  private asked: ((game: AppComponent) => void) | null = null;

  readGame = () => import('../app.component').then(file => file.AppComponent);
  readPages = () => import('./load-pages').then(file => file.loadPages());

  ngOnInit(): void { void this.load(); }
  async load(): Promise<void> {
    try {
      const game = this.place.createComponent(await this.readGame()).instance;
      this.game = game;
      this.asked?.(game);
    } catch (error) { console.error(error); this.failed = 'The game'; return; }
    try { await this.readPages(); }
    catch (error) { console.error(error); this.failed = 'A part of the game'; }
  }
  whenReady(action: (game: AppComponent) => void): void { this.asked = action; }
  reload(): void { window.location.reload(); }
}

function opensOnTeamSelection(): boolean { try { return !!sessionStorage.getItem(REPLACE_CAREER_KEY); } catch { return false; } }
