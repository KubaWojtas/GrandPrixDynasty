import { CommonModule } from '@angular/common';
import { Component, ElementRef, inject, Input, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { accountState } from '../account/account-state';
import { draftGroups } from '../account/draft-group-state';
import type { AppComponent } from '../app.component';
import { cleanName, driverPicks, GROUP_COLORS, groupTable, groupTitle, NAME_LENGTH, openRounds, readCode, roundNow, showCode, winsText, yourTurn, type DraftGroup, type GroupResult, type GroupRow } from '../domain/draft-groups';
import type { DraftCatalogue } from '../domain/draft-picks';
import { TopCarComponent } from '../pit-wall/top-car.component';

/** Draft with friends: start or join a group, draft your part of a round and compare the seasons. An account is not needed. */
@Component({
  selector: '[gpdDraftFriends]',
  standalone: true,
  imports: [CommonModule, FormsModule, TopCarComponent],
  templateUrl: './draft-friends.component.html'
})
export class DraftFriendsComponent implements OnInit {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  @Input({ required: true }) g!: AppComponent;
  readonly state = draftGroups;
  readonly account = accountState;
  readonly maxName = NAME_LENGTH;
  readonly colors = GROUP_COLORS;
  readonly kerb = Array.from({ length: 40 }, (_, index) => index);
  readonly yourTurn = yourTurn;
  readonly roundNow = roundNow;
  readonly showCode = showCode;
  readonly winsText = winsText;
  readonly driverPicks = driverPicks;
  readCards = (): Promise<DraftCatalogue> => import('../domain/draft-catalogue').then(file => file.DRAFT_CATALOGUE);
  playerName = '';
  groupName = '';
  code = '';
  /** What is missing in the form. */
  missing = '';
  group: DraftGroup | null = null;
  /** The round on screen. */
  round = 1;
  rows: GroupRow[] = [];
  /** Earlier rounds that still wait for you. */
  waiting: number[] = [];
  heading = { title: '', note: '' };
  copied = false;
  private catalogue: DraftCatalogue | null = null;

  ngOnInit(): void { void this.load(); }

  /** Your groups. With only one it opens at once. */
  async load(): Promise<void> {
    if (!await this.state.refresh()) return;
    this.playerName ||= this.state.groups.map(group => group.players[group.me].name)[0] ?? '';
    if (this.state.groups.length === 1 && !this.group) await this.open(this.state.groups[0]);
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

  async open(group: DraftGroup): Promise<void> { this.state.rounds = {}; if (await this.show(this.state.open(group))) { this.round = roundNow(this.group!); this.look(); this.focusTitle(); } }
  async refresh(): Promise<void> {
    const last = this.group && this.round === roundNow(this.group);
    if (this.group && await this.show(this.state.open(this.group)) && last) { this.round = roundNow(this.group); this.look(); }
  }
  private async show(read: Promise<DraftGroup | null>): Promise<boolean> {
    const before = this.group, group = await read;
    // You can have left this page while it was read.
    if (!group || this.group !== before) return false;
    try { this.catalogue ??= await this.readCards(); } catch { this.state.problem = 'The cards could not load. Check your connection and try again.'; return false; }
    this.group = group;
    this.look();
    return true;
  }
  /** Works the table of the round on screen out again. */
  private look(): void {
    this.rows = groupTable(this.catalogue!, this.group!, this.round, this.state.rounds);
    this.heading = groupTitle(this.group!, this.round, this.rows);
    this.waiting = openRounds(this.group!, this.state.rounds);
  }
  see(round: number): void { this.round = round; this.look(); this.focusTitle(); }
  get done(): boolean { return this.state.played(this.group!, this.round); }
  get started(): boolean { return !!this.state.rounds[this.round]?.results[this.group!.me]; }
  get first(): { own: boolean; name: string } { const id = this.group!.order[0]; return { own: id === this.group!.me, name: this.group!.players[id].name }; }

  /** Your own draft, from where you left it. The draft page opens over this one. */
  play(round: number): void {
    const group = this.group!, result = this.state.rounds[round]?.results[group.me] ?? { moves: [], done: false, team: '' };
    this.round = round;
    this.start(round, result, '');
  }
  /** The season of someone who is done. */
  watch(row: GroupRow): void { const result = this.state.rounds[this.round]?.results[row.id]; if (row.picks && result) this.start(this.round, result, row.own ? '' : row.name); }
  private start(round: number, result: GroupResult, player: string): void {
    const group = this.group!, state = this.state;
    state.problem = '';
    this.g.groupDraft = {
      title: `${group.name}, round ${round}`, seed: group.seeds[round - 1], result, player,
      get busy() { return state.busy; }, get problem() { return state.problem; },
      save: next => state.play(group, round, next),
      back: () => { this.g.groupDraft = null; this.g.draftOpen = false; void this.refresh().then(() => this.focusTitle()); },
    };
    this.g.draftOpen = true;
  }
  async newRound(): Promise<void> { if (await this.show(this.state.newRound(this.group!))) this.see(roundNow(this.group!)); }
  async copy(): Promise<void> {
    try { await navigator.clipboard.writeText(showCode(this.group!.code)); this.copied = true; setTimeout(() => this.copied = false, 2000); }
    catch { this.state.problem = 'Your browser did not allow copying. Select the code and copy it yourself.'; }
  }
  async leave(dialog: HTMLDialogElement): Promise<void> { if (await this.state.leave(this.group!)) { dialog.close(); this.group = null; this.focusTitle(); } }
  back(): void { this.state.problem = this.missing = ''; if (this.group) { this.group = null; this.focusTitle(); } else this.g.draftFriendsOpen = false; }
  private focusTitle(): void { setTimeout(() => this.host.nativeElement.querySelector<HTMLElement>('h1')?.focus()); }
}
