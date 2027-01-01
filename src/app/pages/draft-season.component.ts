import { CommonModule } from '@angular/common';
import { Component, ElementRef, inject, Input, OnInit } from '@angular/core';
import type { AppComponent } from '../app.component';
import { DRAFT_ROLES, type DraftCard, type DraftCatalogue, type DraftPicks, type DraftRole } from '../domain/draft-picks';
import { DRAFT_TEAM_COLOR, draftDriverNote, draftMoments, draftNews, draftRaceChips, draftRaceSummary, draftSeasonNote, draftSeasonTitle, simulateDraftSeason, type DraftDriverStanding, type DraftRound, type DraftSeasonResult } from '../domain/draft-season';
import { SEASON_PLAYED, browserStorage, newDraft, nextRole, pickCard, readBest, readDraft, rerollCards, writeDraft, type DraftState } from '../domain/draft-state';
import { OTHER_CARDS, replayDraft, type GroupResult } from '../domain/draft-groups';
import { TopCarComponent } from '../pit-wall/top-car.component';
import { TrackMapComponent } from '../pit-wall/track-map.component';

const DEFAULT_TEAM_NAME = 'Draft Racing';
/** How long the five lights take to go out before the result shows. */
const LIGHTS_OUT_MS = 500;

type RoleText = { label: string; title: string; kind: string; help: string };
const ROLE_TEXT: Record<DraftRole, RoleText> = {
  driver1: { label: 'Driver 1', title: 'Pick your first driver', kind: 'drivers', help: 'Races the whole season.' },
  driver2: { label: 'Driver 2', title: 'Pick your second driver', kind: 'drivers', help: 'Races the whole season.' },
  reserve: { label: 'Reserve', title: 'Pick your reserve driver', kind: 'drivers', help: 'Only races when a driver is injured.' },
  engine: { label: 'Engine', title: 'Pick your engine', kind: 'engines', help: 'Counts for 70% of your car.' },
  principal: { label: 'Principal', title: 'Pick your team principal', kind: 'team principals', help: 'Counts for 30% of your car, and decides how reliable it is.' },
};

/**
 * A draft in a group of friends. The moves go to the group instead of this browser, and there is one season.
 * `player` is the friend whose finished season you look at, empty for your own.
 */
export interface GroupDraft {
  readonly title: string; readonly seed: string; readonly result: GroupResult; readonly player: string;
  readonly busy: boolean; readonly problem: string;
  /** False when it did not reach the group; then `problem` says why. */
  save(result: GroupResult): Promise<boolean>;
  back(): void;
}

/**
 * Draft mode: five picks from the seasons 2000 to 2026, one light for each.
 * It has its own storage and never reads or writes the career.
 */
@Component({
  selector: '[gpdDraftSeason]',
  standalone: true,
  imports: [CommonModule, TopCarComponent, TrackMapComponent],
  templateUrl: './draft-season.component.html'
})
export class DraftSeasonComponent implements OnInit {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  /** The game, only to go back to the home screen. */
  @Input({ required: true }) g!: AppComponent;
  /** Set when you draft in a group of friends. It stays the same until the page closes, so a late answer never ends up in your own draft. */
  group: GroupDraft | null = null;
  private moves: number[] = [];
  readonly maxName = 24;
  readonly teamColor = DRAFT_TEAM_COLOR;
  readonly kerb = Array.from({ length: 40 }, (_, index) => index);
  /** The cards are a file of their own, so players who never draft do not download them. */
  readCards = (): Promise<DraftCatalogue> => import('../domain/draft-catalogue').then(file => file.DRAFT_CATALOGUE);
  loadFailed = false;
  state: DraftState | null = null;
  /** The marked card, which "Pick" takes. */
  chosen: DraftCard | null = null;
  /** The season of these picks, null until it has run. */
  result: DraftSeasonResult | null = null;
  /** The race on screen when the season is played race by race. */
  race: DraftRound | null = null;
  lightsGoingOut = false;
  /** Small screens only: the whole table instead of the teams around your own. */
  allTeams = false;
  allCars = false;
  /** Between races, whether the standings show the drivers instead of the teams. */
  showDrivers = false;
  /** The round that is folded open under "Best finish per round". */
  openRound: DraftRound | null = null;
  readonly seasonTitle = draftSeasonTitle;
  readonly seasonNote = draftSeasonNote;
  readonly moments = draftMoments;
  readonly driverNote = draftDriverNote;
  readonly raceSummary = draftRaceSummary;
  readonly raceChips = draftRaceChips;
  readonly news = draftNews;
  private catalogue!: DraftCatalogue;

  ngOnInit(): void { void this.load(); }

  async load(): Promise<void> {
    this.loadFailed = false;
    this.group = this.g?.groupDraft ?? null;
    try { this.catalogue = await this.readCards(); } catch { this.loadFailed = true; return; }
    if (this.group) { this.moves = this.group.result.moves; this.show(replayDraft(this.catalogue, this.group.seed, this.group.result)); return; }
    // Stored at once, so opening the page again does not give other cards.
    this.keep(readDraft(browserStorage) ?? this.fresh(readBest(browserStorage)));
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

  /** Whether a small screen leaves this row of the table out: it shows the five teams around your own. */
  farAway(index: number, place: number): boolean {
    const first = Math.min(Math.max(place - 3, 0), 7);
    return !this.allTeams && (index < first || index > first + 4);
  }

  choose(card: DraftCard): void { this.chosen = card; }
  confirm(): void {
    if (!this.state || !this.chosen) return;
    this.move(pickCard(this.state, this.catalogue, this.chosen), this.state.options.indexOf(this.chosen), () => this.focusTitle());
  }
  reroll(): void { if (this.state) this.move(rerollCards(this.state, this.catalogue), OTHER_CARDS); }
  /** In a group a move counts once the group has it, so a reload cannot take it back. */
  private move(next: DraftState, move: number, then = (): void => {}): void {
    if (!this.group) { this.keep(next); then(); return; }
    const moves = [...this.moves, move];
    void this.group.save({ moves, done: false, team: '' }).then(saved => { if (saved) { this.moves = moves; this.keep(next); then(); } });
  }
  rename(name: string): void { if (this.state) { this.state = { ...this.state, teamName: name }; this.store(this.state); } }
  /** What the bar at the bottom does after this race. */
  nextStep(race: DraftRound): { label: string; hint: string } {
    const rounds = this.result?.rounds ?? [], next = rounds[race.round];
    return next ? { label: 'Next race', hint: `${next.race}, round ${next.round}` } : { label: 'See the season result', hint: `All ${rounds.length} races are done` };
  }
  /** The first ten, and your own below them. */
  topTen<Row extends { own: boolean }>(rows: Row[]): Row[] { return rows.filter((row, index) => index < 10 || row.own); }
  finalDrivers(season: DraftSeasonResult): DraftDriverStanding[] { return season.rounds[season.rounds.length - 1].drivers; }
  toggleRound(round: number): void { this.openRound = this.openRound?.round === round ? null : this.result?.rounds[round - 1] ?? null; }
  /** "Close" disappears with the result, so its round takes the focus. */
  closeRound(round: number): void {
    this.openRound = null;
    this.host.nativeElement.querySelectorAll<HTMLElement>('.draft-rounds button')[round - 1]?.focus();
  }
  podiums(season: DraftSeasonResult): number { return season.rounds.filter(round => round.best && round.best <= 3).length; }
  wins(season: DraftSeasonResult): number { return season.rounds.filter(round => round.best === 1).length; }
  ownPlace(race: DraftRound): number { return race.standings.findIndex(row => row.own) + 1; }

  /** The lights go out, then the season runs, or its first race. Without the effect for players who asked for less motion. */
  async lightsOut(raceByRace: boolean): Promise<void> {
    if (this.lightsGoingOut) return;
    if (this.group && !await this.group.save({ moves: this.moves, done: true, team: this.teamName })) return;
    this.lightsGoingOut = true;
    setTimeout(() => { this.lightsGoingOut = false; raceByRace ? this.raceByRace() : this.run(); this.focusTitle(); }, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : LIGHTS_OUT_MS);
  }
  /** Runs a season with these five picks. Every next season has other luck. */
  run(): void {
    if (!this.state || this.role) return;
    this.show({ ...this.state, seasons: this.state.seasons + 1, round: 0 });
    this.countScore();
  }
  /** Starts a season with these five picks at its first race. */
  raceByRace(): void {
    if (this.state && !this.role) this.keep({ ...this.state, seasons: this.state.seasons + 1, round: 1 });
  }
  nextRace(): void {
    if (!this.state || !this.race || !this.result) return;
    if (this.race.round === this.result.rounds.length) this.finishSeason(); else this.keep({ ...this.state, round: this.race.round + 1 });
    this.focusTitle();
  }
  finishSeason(): void {
    if (!this.state || !this.race) return;
    this.show({ ...this.state, round: SEASON_PLAYED });
    this.countScore();
    this.focusTitle();
  }
  /** Another season with the same team, played the way the last one was. */
  again(): void {
    if (this.state?.round) this.raceByRace(); else this.run();
    this.focusTitle();
  }
  startOver(): void { this.keep(this.fresh(this.state?.best ?? null)); this.focusTitle(); }
  close(): void { if (this.group) this.group.back(); else this.g.draftOpen = false; }

  private fresh(best: number | null): DraftState { return newDraft(this.catalogue, `${Date.now()}-${Math.random()}`, best); }
  private countScore(): void { if (this.state && this.result && !this.group) this.keep({ ...this.state, best: Math.max(this.state.best ?? 0, this.result.points) }); }
  private show(state: DraftState): void {
    this.state = state;
    this.chosen = state.options[0] ?? null;
    // The draft and the number of the season give the same season again after a reload, so only the picks are stored.
    this.result = state.seasons && !nextRole(state)
      ? simulateDraftSeason({ name: this.teamName, picks: state.picks as Required<DraftPicks> }, `${state.seed}|season ${state.seasons}`) : null;
    this.race = this.result?.rounds[state.round - 1] ?? null;
    this.openRound = null;
  }
  /** Shows a draft and stores it, so a reload gives the same cards. */
  private keep(state: DraftState): void { this.show(state); this.store(state); }
  /** A draft in a group never touches the one in this browser. */
  private store(state: DraftState): void { if (!this.group) writeDraft(browserStorage, state); }
  /** The pressed button makes place for the next pick, so the title takes the focus and is read out. */
  private focusTitle(): void { setTimeout(() => this.host.nativeElement.querySelector<HTMLElement>('h1')?.focus()); }
}
