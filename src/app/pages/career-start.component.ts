import { ManagerPassComponent } from '../pit-wall/manager-pass.component';
import { knownText, reputationFrom } from '../domain/free-agent';
import { CommonModule } from '@angular/common';
import { LADDER } from '../domain/leagues';
import { Component, ElementRef, inject, Input, OnInit } from '@angular/core';
import type { AppComponent } from '../app.component';
import type { Constructor } from '../app.models';
import type { StartSeasonYear } from '../domain/start-seasons';
import { OWN_TEAM_COLORS, OWN_TEAM_MONEY } from '../domain/own-team';
import { pickerTeams, type PickerTeam } from '../domain/team-picker';
import type { StartLeague } from '../features/league.feature';
import { TopCarComponent } from '../pit-wall/top-car.component';

/**
 * The team picker: choose the starting season and the team to manage.
 * A wide screen shows the list and the chosen team side by side. A small screen shows one of the two.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdCareerStart]',
  standalone: true,
  imports: [CommonModule, ManagerPassComponent, TopCarComponent],
  templateUrl: './career-start.component.html',
  host: { '[class.team-opened]': 'opened' }
})
export class CareerStartComponent implements OnInit {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
  teams: PickerTeam<Constructor>[] = [];
  chosen!: PickerTeam<Constructor>;
  /** Small screens only: the chosen team is on screen instead of the list. */
  opened = false;
  /** "Build your own team" is chosen instead of a team. */
  own = false;
  /** "Start without a team" is chosen instead of a team. */
  noTeam = false;
  readonly leagues: StartLeague[] = ['F1', ...LADDER];
  /** The teams of a league below F1, or null while the F1 teams are on screen. */
  league: ReturnType<AppComponent['leagueStartTeams']> | null = null;
  chosenLeague: ReturnType<AppComponent['leagueStartTeams']>[number] | null = null;
  readonly ownMoney = OWN_TEAM_MONEY;
  readonly ownColor = OWN_TEAM_COLORS[0].color;
  readonly kerb = Array.from({ length: 40 }, (_, index) => index);

  ngOnInit(): void { this.loadTeams(); }

  /** Ratings and drivers differ per season. The chosen team stays chosen. */
  pickSeason(year: StartSeasonYear): void { this.g.chooseStartSeason(year); this.loadTeams(); }
  pickLeague(id: StartLeague): void { this.g.chooseStartLeague(id); this.own = this.noTeam = false; this.loadTeams(); }
  teamColor(): string { return this.noTeam ? '#5b6472' : this.chosenLeague ? this.chosenLeague.team.color : this.own ? this.ownColor : this.chosen.team.color; }
  openLeague(item: ReturnType<AppComponent['leagueStartTeams']>[number]): void { this.chosenLeague = item; this.noTeam = false; this.opened = true; this.moveFocus('.team-picker-all'); }
  open(item: PickerTeam<Constructor>): void { this.chosen = item; this.own = this.noTeam = false; this.opened = true; this.moveFocus('.team-picker-all'); }
  openNoTeam(): void { this.noTeam = true; this.own = false; this.opened = true; this.moveFocus('.team-picker-all'); }
  reputation(): number { return reputationFrom(this.g.managerDraft.stats); }
  knownText(): string { return knownText(this.reputation()); }
  openOwn(): void { this.noTeam = false; this.own = true; this.opened = true; this.moveFocus('.team-picker-all'); }
  close(): void { this.opened = false; this.moveFocus('[aria-pressed=true].team-picker-row'); }

  private loadTeams(): void {
    this.league = this.g.startLeague === 'F1' ? null : this.g.leagueStartTeams(this.g.startLeague);
    this.chosenLeague = this.league ? this.league.find(item => item.name === this.chosenLeague?.name) ?? this.league[0] : null;
    if (this.league) return;
    this.teams = pickerTeams(this.g.constructors);
    this.chosen = this.teams.find(item => item.team.name === this.chosen?.team.name) ?? this.teams[0];
  }
  /** On a small screen the pressed button disappears. On a wide screen "All teams" is hidden, so nothing moves. */
  private moveFocus(selector: string): void {
    setTimeout(() => {
      const target = this.host.nativeElement.querySelector<HTMLElement>(selector);
      if (!target?.offsetParent) return;
      if (this.opened) window.scrollTo(0, 0);
      target.focus();
    });
  }
}
