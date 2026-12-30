import { CommonModule } from '@angular/common';
import { Component, ElementRef, inject, Input, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { AppComponent } from '../app.component';
import type { CareerMarketDriver } from '../app.models';
import { carSeconds, signedSeconds } from '../domain/car-seconds';
import { MAX_TEAM_NAME, OWN_TEAM_COLORS, OWN_TEAM_MONEY, OWN_TEAM_RELIABILITY, ownCarRating, ownTeamEngines } from '../domain/own-team';
import { TopCarComponent } from '../pit-wall/top-car.component';

/**
 * "Build your team": the name, colour, engine and drivers of a new team. Comes after the team picker.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdTeamMaker]',
  standalone: true,
  imports: [CommonModule, FormsModule, TopCarComponent],
  templateUrl: './team-maker.component.html',
  host: { '[class.choosing-driver]': 'seat !== null', '[style.--team]': 'g.ownTeamDraft.color' }
})
export class TeamMakerComponent implements OnInit {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
  readonly colors = OWN_TEAM_COLORS;
  readonly engines = ownTeamEngines();
  readonly money = OWN_TEAM_MONEY;
  readonly reliability = OWN_TEAM_RELIABILITY;
  readonly longest = MAX_TEAM_NAME;
  readonly kerb = Array.from({ length: 40 }, (_, index) => index);
  agents: CareerMarketDriver[] = [];
  /** The car you are choosing a driver for, or null on the form itself. */
  seat: number | null = null;
  picked = '';

  ngOnInit(): void { this.agents = this.g.ownTeamAgents(); }

  get rating(): number { return ownCarRating(this.g.ownTeamDraft.engine); }
  get gap(): string { return signedSeconds(carSeconds(Math.max(...this.g.constructors.map(team => team.rating)) - this.rating)); }
  get drivers(): CareerMarketDriver[] { return this.g.ownTeamDraft.drivers.flatMap(name => this.agents.find(agent => agent.name === name) ?? []); }
  /** What is left, also while you look at another driver. */
  get left(): number {
    const names = this.g.ownTeamDraft.drivers.map((name, seat) => seat === this.seat ? this.picked : name);
    const signing = this.agents.filter(agent => names.includes(agent.name)).reduce((sum, agent) => sum + agent.signingBonus, 0);
    return this.money - (this.engines.find(item => item.name === this.g.ownTeamDraft.engine)?.price ?? 0) - signing;
  }

  change(seat: number): void { this.seat = seat; this.picked = this.g.ownTeamDraft.drivers[seat]; this.focusOn('.team-maker-agents [aria-pressed=true]'); }
  choose(): void { if (this.seat !== null) this.g.chooseOwnDriver(this.seat, this.picked); this.back(); }
  back(): void {
    if (this.seat === null) { this.g.leaveTeamMaker(); return; }
    const seat = this.seat;
    this.seat = null;
    this.focusOn(`#team-maker-seat-${seat}`);
  }
  start(): void {
    this.g.startOwnTeam();
    if (this.g.ownTeamProblem) this.focusOn('#team-maker-name');
  }
  private focusOn(selector: string): void { setTimeout(() => this.host.nativeElement.querySelector<HTMLElement>(selector)?.focus()); }
}
