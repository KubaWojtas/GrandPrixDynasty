import type { AppComponent } from '../app.component';
import type { CareerMarketDriver } from '../app.models';
import { newCareerId } from '../domain/career-seed';
import * as rules from '../domain/own-team';

/** What you fill in on "Build your team". `saveId` fixes which drivers are free, so the career starts with the same ones. */
export type OwnTeamDraft = { name: string; color: string; engine: string; drivers: [string, string]; saveId: string };
export const newOwnTeamDraft = (): OwnTeamDraft => ({ name: '', color: rules.OWN_TEAM_COLORS[0].color, engine: 'Honda', drivers: ['', ''], saveId: '' });

/**
 * Building your own team: the screen before the career, and the twelfth team on the grid.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class OwnTeamFeature {
  /** "Build your team" is on screen, instead of the team picker. */
  makingTeam(this: AppComponent): boolean { return this.teamMakerOpen && !this.homeScreenOpen && !this.careerStarted && this.managerReady; }

  openTeamMaker(this: AppComponent): void {
    const saveId = this.ownTeamDraft.saveId || newCareerId('own-team', Math.random);
    this.ownTeamDraft = { ...this.ownTeamDraft, saveId };
    // The free drivers differ per start season only when a real driver has the same name, so a choice can disappear.
    const free = this.ownTeamAgents().map(agent => agent.name), kept = this.ownTeamDraft.drivers.filter(name => free.includes(name));
    const [first, second] = [...kept, ...free.filter(name => !kept.includes(name))];
    this.ownTeamDraft.drivers = [first, second];
    this.ownTeamProblem = ''; this.teamMakerOpen = true;
    if (typeof window !== 'undefined') window.scrollTo?.(0, 0);
  }
  leaveTeamMaker(this: AppComponent): void { this.teamMakerOpen = false; }

  /** The drivers without a team, best first. */
  ownTeamAgents(this: AppComponent): CareerMarketDriver[] {
    const racing = this.constructors.flatMap(team => team.drivers.map(driver => driver.name));
    return this.startingFreeAgents(this.ownTeamDraft.saveId, racing).sort((a, b) => b.rating - a.rating || a.name.localeCompare(b.name));
  }
  chooseOwnDriver(this: AppComponent, seat: number, name: string): void {
    const drivers: [string, string] = [...this.ownTeamDraft.drivers];
    if (drivers[1 - seat] === name) return;
    drivers[seat] = name;
    this.ownTeamDraft = { ...this.ownTeamDraft, drivers };
  }

  /** Start: puts the team on the grid, starts the career with it and pays for the engine and the drivers. */
  startOwnTeam(this: AppComponent): void {
    const { name, color, engine, drivers } = this.ownTeamDraft, agents = this.ownTeamAgents();
    this.ownTeamProblem = rules.ownTeamNameProblem(name, this.constructors.map(team => team.name));
    const [first, second] = drivers.map(driver => agents.find(agent => agent.name === driver));
    if (this.ownTeamProblem || !first || !second) return;
    this.setOwnTeam(rules.ownTeam(name, color, engine, [first, second]));
    this.startCareer(this.constructors[this.constructors.length - 1]);
    if (!this.careerStarted) { this.setOwnTeam(null); return; }
    this.careerBudget = rules.OWN_TEAM_MONEY;
    const price = rules.ownTeamEngines().find(item => item.name === engine)?.price ?? 0;
    this.recordFinance(`${engine} engine`, price, 'expense');
    for (const driver of [first, second]) this.recordFinance(`${driver.name} signing bonus`, driver.signingBonus, 'expense');
    this.teamMakerOpen = false; this.ownTeamDraft = newOwnTeamDraft();
    this.save();
  }

  /** Puts your own team on the grid as the last team, or takes it off again. */
  setOwnTeam(this: AppComponent, own: rules.OwnTeam | null): void {
    const at = this.constructors.findIndex(team => team.name === this.ownTeam?.name);
    if (at >= 0) this.constructors.splice(at, 1);
    this.ownTeam = own;
    if (own) this.constructors.push(this.team(own.name, own.color, rules.ownCarRating(own.engine), rules.OWN_TEAM_RELIABILITY, own.drivers[0], own.drivers[1]));
    this.captureOriginalConstructorLineups();
  }

  /** You leave the team you made: somebody without a team takes over, so it always has a principal. */
  appointOwnTeamSuccessor(this: AppComponent): void {
    if (!this.ownTeam) return;
    const team = this.ownTeam.name, leading = this.constructors.map(item => this.principalOf(item.name).name);
    const free = [...new Set(this.historicalPrincipalVersions.map(item => item.name))].filter(name => name && !leading.includes(name));
    if (!free.length) return;
    const to = free[this.hash(`${this.careerSaveId}|own-team-successor|${this.seasonYear}`) % free.length];
    this.constructorEvolutionHistory = [...this.constructorEvolutionHistory, { year: this.seasonYear, team, type: 'principal' as const, from: this.manager?.name ?? 'You', to, impact: `${to} takes over the team you started.` }].slice(-120);
  }
}
