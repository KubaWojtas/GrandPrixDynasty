import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { AppComponent } from '../app.component';
import { effectText, MANAGER_STATS, type ManagerStat } from '../domain/manager';
import { ManagerPassComponent } from '../pit-wall/manager-pass.component';

/**
 * Team, Your job, You: your pass, your ten stats, what this season pays and your career.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdManagerPage]',
  standalone: true,
  imports: [CommonModule, ManagerPassComponent],
  templateUrl: './manager-page.component.html'
})
export class ManagerPageComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
  readonly stats = MANAGER_STATS;

  effect(stat: ManagerStat): string { return effectText(stat, this.g.managerStat(stat)); }
  added(stat: ManagerStat): number { return this.g.manager?.spent[stat] ?? 0; }
  /** The points there were to spend, and what is left of them. */
  get spending(): { left: number; all: number } | null {
    const manager = this.g.manager;
    if (!manager) return null;
    const spent = Object.values(manager.spent).reduce((sum, value) => sum + value, 0);
    return manager.points || this.g.seasonComplete && spent ? { left: manager.points, all: manager.points + spent } : null;
  }
  get onCourse(): number { return this.g.managerRules().filter(rule => rule.met).reduce((sum, rule) => sum + rule.points, 0); }
}
