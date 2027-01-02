import { CommonModule } from '@angular/common';
import { Component, DoCheck, ElementRef, inject, Input, OnInit } from '@angular/core';
import type { AppComponent } from '../app.component';
import { benchChoice, benchDriver, DRAFT_ROLES, type DraftCard, type DraftCatalogue, type DraftDriverRole, type DraftPicks, type DraftRole } from '../domain/draft-picks';
import { draftDriverNote, draftMoments, draftNews, draftRaceChips, draftRaceSummary, draftSeasonNote, draftSeasonTitle, simulateDraftSeason, type DraftDriverStanding, type DraftRound, type DraftSeasonResult } from '../domain/draft-season';
import { SEASON_PLAYED, browserStorage, newDraft, nextRole, pickCard, readBest, readDraft, renewDraft, rerollCards, writeDraft, type DraftState } from '../domain/draft-state';
import { cardLink, chemistry, signed, type ChemistryLink } from '../domain/draft-chemistry';
import { DRAFT_VERSION } from '../domain/draft-memory';
import { FRIEND_COLORS } from '../domain/draft-groups';
import { TrackMapComponent } from '../pit-wall/track-map.component';
import { dealCards, flyCard } from './deal-cards';
import { TeamBoardComponent } from '../pit-wall/team-board.component';

const DEFAULT_TEAM_NAME = 'Draft Racing';
/** How long the lights are out and the car drives off before the result shows. */
const LIGHTS_OUT_MS = 900;

type RoleText = { label: string; title: string; kind: string; help: string };
const ROLE_TEXT: Record<DraftRole, RoleText> = {
  driver1: { label: 'Driver 1', title: 'Pick your first driver', kind: 'drivers', help: 'Races the whole season.' },
  driver2: { label: 'Driver 2', title: 'Pick your second driver', kind: 'drivers', help: 'Races the whole season.' },
  reserve: { label: 'Reserve', title: 'Pick your reserve driver', kind: 'drivers', help: 'Only races when a driver is injured, and adds no chemistry.' },
  engine: { label: 'Engine', title: 'Pick your engine', kind: 'engines', help: 'Counts for 70% of your car.' },
  principal: { label: 'Principal', title: 'Pick your team principal', kind: 'team principals', help: 'Counts for 30% of your car, and decides how reliable it is.' },
};

/**
 * The one season of a draft with friends, told for your team. The picks were made on the page of the group.
 * `round` is the race the whole group is at, and changes when the host goes on. `host` is the name of that player, or null when it is you.
 * `called` turns true when the next draft has started without you.
 */
export interface GroupSeasonView {
  readonly title: string; readonly name: string; readonly picks: DraftPicks; readonly result: DraftSeasonResult; readonly round: number;
  readonly called: boolean; readonly host: string | null; readonly busy: boolean; readonly problem: string;
  /** Takes everyone to this round. Only for the host. */
  race(round: number): void;
  back(): void;
}

/**
 * Draft mode: five picks from the seasons 2000 to 2026, one light for each.
 * It has its own storage and never reads or writes the career.
 */
@Component({
  selector: '[gpdDraftSeason]',
  standalone: true,
  imports: [CommonModule, TeamBoardComponent, TrackMapComponent],
  templateUrl: './draft-season.component.html'
})
export class DraftSeasonComponent implements OnInit, DoCheck {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  /** The game, only to go back to the home screen. */
  @Input({ required: true }) g!: AppComponent;
  /** Set for the season of a group of friends. It stays the same until the page closes, so it never ends up in your own draft. */
  group: GroupSeasonView | null = null;
  readonly maxName = 24;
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
  readonly signed = signed;
  catalogue!: DraftCatalogue;
  /** The cards on offer, with what each of them brings the team. */
  offers: { card: DraftCard; link: ChemistryLink | null }[] = [];

  ngOnInit(): void { void this.load(); }
  /** The host went on to another race: this screen goes along. */
  ngDoCheck(): void {
    if (!this.group || !this.state || this.group.round === this.state.round) return;
    this.show({ ...this.state, round: this.group.round });
    this.focusTitle();
  }

  async load(): Promise<void> {
    this.loadFailed = false;
    this.group = this.g?.groupSeason ?? null;
    if (this.group) { const { name, picks, round } = this.group; this.keep({ seed: '', picks, options: [], rerolled: false, teamName: name, seasons: 1, round, best: null, version: DRAFT_VERSION }); return; }
    try { this.catalogue = await this.readCards(); } catch { this.loadFailed = true; return; }
    // Stored at once, so opening the page again does not give other cards.
    const stored = readDraft(browserStorage);
    this.keep(stored ? renewDraft(stored, this.catalogue) : this.fresh(readBest(browserStorage)));
    if (!stored) this.deal();
  }

  get role(): DraftRole | null { return this.state && nextRole(this.state); }
  get text(): RoleText { return ROLE_TEXT[this.role ?? 'driver1']; }
  get teamName(): string { return this.state?.teamName.trim().slice(0, this.maxName) || DEFAULT_TEAM_NAME; }
  /** Only these picks can make a link with the ones before. */
  get links(): boolean { return this.role === 'driver2' || this.role === 'engine' || this.role === 'principal'; }

  lights(): { role: DraftRole; label: string; card?: DraftCard; now: boolean; status: string }[] {
    return DRAFT_ROLES.map(role => {
      const card = this.state?.picks[role], now = role === this.role;
      return { role, label: ROLE_TEXT[role].label, card, now, status: card ? 'Picked' : now ? 'Picking now' : 'Not picked yet' };
    });
  }

  /** The team of a friend: no real team has one of these colours. */
  friend({ color, own }: { color: string; own: boolean }): boolean { return !own && FRIEND_COLORS.includes(color); }
  /** Whether a small screen leaves this row of the table out: it shows the five teams around your own. */
  farAway(index: number, place: number, teams: number): boolean {
    const first = Math.min(Math.max(place - 3, 0), teams - 5);
    return !this.allTeams && (index < first || index > first + 4);
  }

  choose(card: DraftCard): void { this.chosen = card; }
  confirm(): void {
    if (!this.state || !this.chosen) return;
    const page = this.host.nativeElement;
    flyCard(page.querySelector('.draft-card[aria-pressed=true]'), page.querySelector(`[data-slot=${this.role}]`));
    this.keep(pickCard(this.state, this.catalogue, this.chosen));
    this.deal();
    this.focusTitle();
  }
  /** New cards come on the table. What tells about the marked card waits until they are open. */
  private deal(): void { setTimeout(() => { const page = this.host.nativeElement; dealCards(page.querySelector('.draft-cards'), page.querySelectorAll<HTMLElement>('.draft-slot.maybe, .draft-board line:not(.sure), .draft-tag:not(.sure), .draft-cards > .ui-btn-main')); }); }
  readonly benchChoice = benchChoice;
  byName(_: number, { card }: { card: DraftCard }): string { return card.name; }
  /** Before the season: this driver becomes the reserve, and the reserve races. */
  bench(role: DraftDriverRole): void { if (this.state && !this.role && !this.lightsGoingOut) this.keep({ ...this.state, picks: benchDriver(this.state.picks, role) }); }
  reroll(): void { if (this.state) { this.keep(rerollCards(this.state, this.catalogue)); this.deal(); } }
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
  lightsOut(raceByRace: boolean): void {
    if (this.lightsGoingOut) return;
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
    if (this.group) { this.group.race(this.race.round + 1); return; }
    if (this.race.round === this.result.rounds.length) this.finishSeason(); else this.keep({ ...this.state, round: this.race.round + 1 });
    this.focusTitle();
  }
  finishSeason(): void {
    if (!this.state || !this.race) return;
    if (this.group) { this.group.race(SEASON_PLAYED); return; }
    this.keep({ ...this.state, round: SEASON_PLAYED });
    this.countScore();
    this.focusTitle();
  }
  /** Another season with the same team, played the way the last one was. */
  again(): void {
    if (this.state?.round) this.raceByRace(); else this.run();
    this.focusTitle();
  }
  startOver(): void { this.keep(this.fresh(this.state?.best ?? null)); this.deal(); this.focusTitle(); }
  close(): void { if (this.group) this.group.back(); else this.g.draftOpen = false; }

  private fresh(best: number | null): DraftState { return newDraft(this.catalogue, `${Date.now()}-${Math.random()}`, best); }
  private countScore(): void { if (this.state && this.result) this.keep({ ...this.state, best: Math.max(this.state.best ?? 0, this.result.points) }); }
  private show(state: DraftState): void {
    this.state = state;
    this.chosen = state.options[0] ?? null;
    const role = nextRole(state);
    this.offers = state.options.map(card => ({ card, link: role && cardLink(this.catalogue, state.picks, role, card) }));
    // The draft and the number of the season give the same season again after a reload, so only the picks are stored.
    this.result = this.group ? this.group.result : state.seasons && !nextRole(state)
      ? simulateDraftSeason({ name: this.teamName, picks: state.picks as Required<DraftPicks>, chemistry: chemistry(this.catalogue, state.picks) }, `${state.seed}|season ${state.seasons}`) : null;
    this.race = this.result?.rounds[state.round - 1] ?? null;
    this.openRound = null;
  }
  /** Shows a draft and stores it, so a reload gives the same cards. */
  private keep(state: DraftState): void { this.show(state); this.store(state); }
  /** The season of a group never touches your own draft. */
  private store(state: DraftState): void { if (!this.group) writeDraft(browserStorage, state); }
  /** The pressed button makes place for the next pick, so the title takes the focus and is read out. */
  private focusTitle(): void { setTimeout(() => this.host.nativeElement.querySelector<HTMLElement>('h1')?.focus()); }
}
