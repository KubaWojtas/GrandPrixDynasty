import { CommonModule } from '@angular/common';
import { Component, ElementRef, inject, Input, OnInit } from '@angular/core';
import type { AppComponent } from '../app.component';
import type { Constructor } from '../app.models';
import type { StartSeasonYear } from '../domain/start-seasons';
import { OWN_TEAM_COLORS, OWN_TEAM_MONEY } from '../domain/own-team';
import { pickerTeams, type PickerTeam } from '../domain/team-picker';
import { TopCarComponent } from '../pit-wall/top-car.component';

/**
 * The team picker: choose the starting season and the team to manage.
 * A wide screen shows the list and the chosen team side by side. A small screen shows one of the two.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdCareerStart]',
  standalone: true,
  imports: [CommonModule, TopCarComponent],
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
  readonly ownMoney = OWN_TEAM_MONEY;
  readonly ownColor = OWN_TEAM_COLORS[0].color;
  readonly kerb = Array.from({ length: 40 }, (_, index) => index);

  ngOnInit(): void { this.loadTeams(); }

  /** Ratings and drivers differ per season. The chosen team stays chosen. */
  pickSeason(year: StartSeasonYear): void { this.g.chooseStartSeason(year); this.loadTeams(); }
  open(item: PickerTeam<Constructor>): void { this.chosen = item; this.own = false; this.opened = true; this.moveFocus('.team-picker-all'); }
  openOwn(): void { this.own = true; this.opened = true; this.moveFocus('.team-picker-all'); }
  close(): void { this.opened = false; this.moveFocus('[aria-pressed=true].team-picker-row'); }

  private loadTeams(): void {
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
