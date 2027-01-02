import { CommonModule } from '@angular/common';
import { Component, ElementRef, inject, Input, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { accountState } from '../account/account-state';
import { draftGroups } from '../account/draft-group-state';
import type { AppComponent } from '../app.component';
import { allPicked, bestLeft, cleanName, draftTable, EARLIER_DRAFT, fieldText, FRIEND_COLORS, groupRows, groupSeason, lobbyTitle, NAME_LENGTH, PICK_SECONDS, pickTitle, playable, readCode, resultTitle, seasonDone, seasonTitle, seatOfPick, seatsOf, showCode, tableOrder, winsText,
  type DraftGroup, type DraftTable, type GroupDraft, type GroupRow, type GroupSeat } from '../domain/draft-groups';
import { benchChoice, DRAFT_DRIVER_ROLES, DRAFT_ROLES, type DraftCard, type DraftCatalogue, type DraftPicks } from '../domain/draft-picks';
import type { DraftSeasonResult } from '../domain/draft-season';
import { cardLink, signed, type ChemistryLink } from '../domain/draft-chemistry';
import { pageOutdated } from '../domain/page-version';
import { SEASON_PLAYED } from '../domain/draft-state';
import { TopCarComponent } from '../pit-wall/top-car.component';
import { TeamBoardComponent } from '../pit-wall/team-board.component';
import { dealCards } from './deal-cards';

/** How long the others wait for each other before they pick for someone whose time is up, so they do not all do it at once. */
const PICK_FOR_MS = 1500;

/** Draft with friends: start or join a group, pick in turn from the same open cards, and compare the teams. An account is not needed. */
@Component({
  selector: '[gpdDraftFriends]',
  standalone: true,
  imports: [CommonModule, FormsModule, TeamBoardComponent, TopCarComponent],
  templateUrl: './draft-friends.component.html'
})
export class DraftFriendsComponent implements OnInit, OnDestroy {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  @Input({ required: true }) g!: AppComponent;
  readonly state = draftGroups;
  readonly account = accountState;
  readonly maxName = NAME_LENGTH;
  readonly colors = FRIEND_COLORS;
  readonly kerb = Array.from({ length: 40 }, (_, index) => index);
  readonly roles = DRAFT_ROLES;
  readonly showCode = showCode;
  readonly winsText = winsText;
  readonly fieldText = fieldText;
  readCards = (): Promise<DraftCatalogue> => import('../domain/draft-catalogue').then(file => file.DRAFT_CATALOGUE);
  /** An older page works out other races than the friends see, so it stops until it is reloaded. */
  outdated = false;
  checkVersion = pageOutdated;
  readonly signed = signed;
  /** What every open card brings your own team, in the order of the table. Empty for someone without a team. */
  links: (ChemistryLink | null)[] = [];
  playerName = '';
  groupName = '';
  code = '';
  /** What is missing in the form. */
  missing = '';
  group: DraftGroup | null = null;
  /** What is on screen: the players before the first draft, the picking, all teams until the season is finished, or how it ended. */
  phase: 'lobby' | 'picking' | 'season' | 'result' = 'lobby';
  /** The draft on screen, counted from 1. */
  number = 1;
  heading = { title: '', note: '' };
  after = '';
  seats: GroupSeat[] = [];
  table: DraftTable | null = null;
  /** The places on the table in the order they show. */
  order: number[] = [];
  /** The players in the order of this round. */
  turns: { seat: GroupSeat; status: string; now: boolean }[] = [];
  /** The place of the marked card on the table. */
  chosen: number | null = null;
  secondsLeft = PICK_SECONDS;
  rows: GroupRow[] = [];
  /** The season of the draft on screen, once it is finished. */
  season: DraftSeasonResult | null = null;
  copied = '';
  catalogue: DraftCatalogue | null = null;
  private stop = (): void => {};
  private clock = setInterval(() => this.tick(), 500);
  /** Until then nobody is picked for from here, so a refusal is not repeated at once. */
  private waitUntil = 0;

  ngOnInit(): void {
    const code = readCode(window.location.hash.replace('#draft=', ''));
    // The link has done its work: a reload opens the home screen again.
    if (code) { this.code = showCode(code); window.history.replaceState(null, '', window.location.pathname); }
    void this.load();
  }
  ngOnDestroy(): void { this.stop(); clearInterval(this.clock); }

  /** Your groups. With only one it opens at once, and so does the one a friend sent you. */
  async load(): Promise<void> {
    if (!await this.state.refresh()) return;
    this.playerName ||= this.state.groups.map(group => group.players[group.me].name)[0] ?? '';
    const invited = readCode(this.code), known = invited ? this.state.groups.find(group => group.code === invited) : this.state.groups.length === 1 ? this.state.groups[0] : null;
    if (known && !this.group) { this.code = ''; await this.open(known); }
  }
  async create(): Promise<void> {
    const player = this.player(), name = cleanName(this.groupName);
    if (!player) return;
    if (!name) { this.missing = 'Give your group a name.'; return; }
    await this.enter(this.state.create(name, player));
  }
  async join(): Promise<void> {
    const player = this.player(), code = readCode(this.code);
    if (!player) return;
    if (!code) { this.missing = 'That is not a complete code. It has eight letters and digits.'; return; }
    await this.enter(this.state.join(code, player));
  }
  private player(): string { const name = cleanName(this.playerName); this.missing = name ? '' : 'Fill in your name first.'; return name; }
  private async enter(made: Promise<DraftGroup | null>): Promise<void> { const group = await made; if (group) { this.groupName = this.code = ''; await this.open(group); } }

  /** Opens a group and follows it: every pick and every new player shows by itself. */
  async open(group: DraftGroup): Promise<void> {
    try { this.catalogue ??= await this.readCards(); } catch { this.state.problem = 'The cards could not load. Check your connection and try again.'; return; }
    this.stop();
    this.group = group;
    void this.check();
    this.see(this.drafts.length);
    if (this.racing && !this.outdated) this.watchSeason();
    this.stop = this.state.watch(group, now => this.show(now));
  }
  private show(group: DraftGroup): void {
    const before = this.group?.draft, phase = this.phase, role = this.table?.role;
    this.group = group;
    if (this.outdated) return;
    if (before !== group.draft) void this.check();
    // A new draft takes the place of an old one you were looking at.
    if (before?.seed !== group.draft?.seed) this.number = this.drafts.length;
    if (before?.seed !== group.draft?.seed || before?.picks.length !== group.draft?.picks.length) { this.chosen = null; this.state.problem = ''; }
    this.look();
    if (this.table && (before?.seed !== group.draft?.seed || this.table.role !== role)) this.deal();
    // The host went on to a race: everyone with a team goes along, also from this page.
    if (this.racing && before?.round !== group.draft?.round && !this.g.groupSeason) this.watchSeason();
    else if (phase !== this.phase && !this.g.groupSeason) this.focusTitle();
  }
  /** A new version can go online during a draft, so this is asked again after every change. */
  private async check(): Promise<void> {
    if (this.outdated || !await this.checkVersion() || !this.group) return;
    this.outdated = true;
    this.g.groupSeason = null; this.g.draftOpen = false;
    this.focusTitle();
  }
  /** Comes back in this group. */
  reload(): void { window.location.hash = `draft=${this.group!.code}`; window.location.reload(); }
  /** All drafts of this group, the last one included. */
  get drafts(): GroupDraft[] { const { past, draft } = this.group!; return draft ? [...past, draft] : past; }
  get latest(): boolean { return this.number >= this.drafts.length; }
  get first(): { own: boolean; name: string } { const id = this.group!.order[0]; return { own: id === this.group!.me, name: this.group!.players[id].name }; }
  get yourTurn(): boolean { return this.phase === 'picking' && this.seats[this.table!.seat].own; }

  /** Works out what is on screen. */
  private look(): void {
    const group = this.group!, catalogue = this.catalogue!, draft = this.drafts[this.number - 1];
    this.season = this.table = null;
    if (!draft) { this.phase = 'lobby'; this.seats = seatsOf(group, group.order); this.heading = lobbyTitle(group); return; }
    this.seats = seatsOf(group, draft.seats);
    if (!allPicked(draft)) {
      const table = this.table = draftTable(catalogue, draft), count = draft.seats.length, { title, note, after } = pickTitle(this.seats, table);
      this.order = tableOrder(draft, table);
      this.rows = groupRows(catalogue, group, draft, null);
      const own = this.rows.find(row => row.own)?.picks;
      this.links = table.cards.map(({ card, seat }) => own && !own[table.role] && seat === null ? cardLink(catalogue, own, table.role, card) : null);
      this.phase = 'picking'; this.heading = { title, note }; this.after = after;
      this.turns = draft.seats.map((_, index) => {
        const pick = table.round * count + index, seat = this.seats[seatOfPick(count, pick)];
        return { seat, now: pick === draft.picks.length, status: pick < draft.picks.length ? 'Picked' : pick === draft.picks.length ? 'Picking' : pick === draft.picks.length + 1 ? 'Next' : '' };
      });
      this.tick();
      return;
    }
    const known = playable(draft), seen = !this.latest || seasonDone(draft) || !known;
    if (seen && known) this.season = groupSeason(catalogue, group, draft);
    this.rows = groupRows(catalogue, group, draft, this.season);
    this.phase = seen ? 'result' : 'season';
    this.heading = !known ? EARLIER_DRAFT : seen ? resultTitle(catalogue, group, this.rows, this.drafts.slice(0, this.number)) : seasonTitle(group, draft);
  }
  see(number: number): void { this.number = Math.max(1, number); this.look(); this.focusTitle(); }

  /** The clock. When it has run out, the best card left is picked: by the player, and otherwise by whoever else is watching. */
  private tick(): void {
    const { group, table } = this;
    if (!group || !table || this.outdated) return;
    const since = this.state.since(group), now = this.seats[table.seat], gone = !group.players[now.id];
    this.secondsLeft = gone ? 0 : Math.min(PICK_SECONDS, Math.max(0, Math.ceil(PICK_SECONDS - since / 1000)));
    if (this.secondsLeft || this.state.busy || Date.now() < this.waitUntil) return;
    const turn = now.own ? 0 : (group.order.indexOf(group.me) + 1) * PICK_FOR_MS;
    if (since < (gone ? 0 : PICK_SECONDS * 1000) + turn) return;
    this.waitUntil = Date.now() + 3000;
    void this.state.pickFor(group, bestLeft(table));
  }
  get time(): string { return `${Math.floor(this.secondsLeft / 60)}:${`${this.secondsLeft % 60}`.padStart(2, '0')}`; }
  choose(place: number): void { if (this.yourTurn && this.table!.cards[place].seat === null) this.chosen = place; }
  async confirm(): Promise<void> { if (this.chosen !== null) await this.state.pick(this.group!, this.chosen); }
  readonly benchChoice = benchChoice;
  byName(_: number, { card }: { card: DraftCard }): string { return card.name; }
  /** Your team while you can still change who is the reserve. */
  get ownPicks(): DraftPicks | null { return this.phase === 'season' && !this.group!.draft!.round ? this.rows.find(row => row.own)?.picks ?? null : null; }
  /** This driver becomes your reserve. The group keeps it as the pick he came from. */
  async bench(name: string): Promise<void> {
    const group = this.group!, draft = group.draft!, picks = draftTable(this.catalogue!, { ...draft, bench: {} }).teams[draft.seats.indexOf(group.me)];
    await this.state.bench(group, DRAFT_DRIVER_ROLES.find(role => picks[role]!.name === name)!);
  }
  /** The host takes the whole group to this round. */
  async race(round: number): Promise<void> { await this.state.race(this.group!, round); }
  async start(): Promise<void> { await this.state.start(this.group!); }
  /** Which picks of a team still have to come, for the list of teams. */
  toCome(picks: DraftPicks): string {
    const names = { driver1: 'first driver', driver2: 'second driver', reserve: 'reserve', engine: 'engine', principal: 'principal' }, left = DRAFT_ROLES.filter(role => !picks[role]).map(role => names[role]).join(', ');
    return left && `${left[0].toUpperCase()}${left.slice(1)} to come`;
  }

  seeTeams(): void { this.host.nativeElement.querySelector('.friends-teams')?.scrollIntoView(); }

  /** The races of the last draft are being run, and you have a team in them. */
  get racing(): boolean { return this.phase === 'season' && !!this.group!.draft!.round && this.seated; }
  /** Opens the season over this page: at the race the group is at, or the end of one that is finished. */
  watchSeason(): void {
    const group = this.group!, state = this.state, draft = this.drafts[this.number - 1], seat = draft.seats.indexOf(group.me), last = this.latest, friends = this;
    let round = last ? draft.round! : SEASON_PLAYED;
    state.problem = '';
    this.g.groupSeason = {
      title: group.name, name: this.seats[seat].name, picks: draftTable(this.catalogue!, draft).teams[seat], result: this.season ?? groupSeason(this.catalogue!, group, draft),
      get round() { const now = friends.group?.draft; return round = last && now?.seed === draft.seed ? now.round! : round; },
      get called() { return last && friends.group?.draft?.seed !== draft.seed; },
      get host() { const first = friends.first; return first.own ? null : first.name; },
      get busy() { return state.busy; },
      get problem() { return state.problem; },
      race: next => void friends.race(next),
      back: () => { this.g.groupSeason = null; this.g.draftOpen = false; if (this.group) this.look(); this.focusTitle(); },
    };
    this.g.draftOpen = true;
  }
  readonly seasonEnd = SEASON_PLAYED;
  get seated(): boolean { return this.seats.some(seat => seat.own); }

  async copy(what: 'link' | 'code'): Promise<void> {
    const code = this.group!.code;
    try { await navigator.clipboard.writeText(what === 'code' ? showCode(code) : `${window.location.origin}${window.location.pathname}#draft=${code}`); this.copied = what; setTimeout(() => this.copied = '', 2000); }
    catch { this.state.problem = 'Your browser did not allow copying. Select the code and copy it yourself.'; }
  }
  async leave(dialog: HTMLDialogElement): Promise<void> {
    // Stops first: a group you have left cannot be followed.
    this.stop();
    if (await this.state.leave(this.group!)) { dialog.close(); this.close(); } else this.stop = this.state.watch(this.group!, now => this.show(now));
  }
  back(): void { this.state.problem = this.missing = ''; if (this.group) this.close(); else this.g.draftFriendsOpen = false; }
  private close(): void { this.stop(); this.stop = () => {}; this.group = this.table = null; this.focusTitle(); }
  /** New cards come on the table. The page shows them first. */
  private deal(): void { setTimeout(() => dealCards(this.host.nativeElement.querySelector('.friends-cards'))); }
  private focusTitle(): void { setTimeout(() => this.host.nativeElement.querySelector<HTMLElement>('h1')?.focus()); }
}
