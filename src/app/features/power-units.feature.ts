import * as allocation from '../domain/power-unit-allocation';

/** Average wear per lap of the live race model, used for laps that are simulated rather than watched. */
const PLANNED_ENGINE_WEAR_PER_LAP = 0.24;
const PLANNED_GEARBOX_WEAR_PER_LAP = 0.22;
import type {
  Result,
  Race,
  PowerUnitState,
  FantasyAsset,
} from '../app.models';
import type { AppComponent } from '../app.component';

/**
 * Strategy choices, starting grid, power units and gearboxes.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class PowerUnitsFeature {
  strategyChoice(this: AppComponent, asset: FantasyAsset): string { const choice = this.fantasyStrategyChoices[asset.displayName ?? asset.name] ?? 'balanced'; return choice === 'conservative' && !this.oneStopAllowed ? 'balanced' : choice; }
  /** Until the player picks a tyre, each car starts on the compound of the engineer's plan. */
  startingTyreChoice(this: AppComponent, asset: FantasyAsset): string { return this.fantasyStartingTyres[asset.displayName ?? asset.name] ?? this.strategyChartStartingTyre; }
  setStartingTyre(this: AppComponent, asset: FantasyAsset, tyre: string): void {
    this.fantasyStartingTyres[asset.displayName ?? asset.name] = ['Soft','Medium','Hard'].includes(tyre) ? tyre : 'Medium';
    this.save();
  }
  setStrategyChoice(this: AppComponent, asset: FantasyAsset, choice: string): void {
    this.fantasyStrategyChoices[asset.displayName ?? asset.name] = ['balanced','aggressive','conservative'].includes(choice) ? choice : 'balanced';
    this.save();
  }

  powerUnitKey(this: AppComponent, asset: FantasyAsset): string { return `${asset.name}|${asset.season ?? 'current'}|${asset.constructorName ?? asset.detail}`; }
  powerUnitState(this: AppComponent, asset: FantasyAsset): PowerUnitState {
    const driverName = asset.displayName || asset.name;
    const key = this.powerUnitKey(asset);
    if (!this.powerUnitStates[key]) {
      const sameDisplayNameCount = this.fantasyDriverAssets.filter(other => (other.displayName || other.name) === driverName).length;
      const legacyState = sameDisplayNameCount === 1 ? this.powerUnitStates[driverName] : undefined;
      this.powerUnitStates[key] = legacyState ? {...legacyState, driverName} : {driverName, engineWearPercent:0, gearboxWearPercent:0, engineBroken:false, engineReplacements:0, gearboxReplacements:0, gridPenaltyNextRace:0};
      if (legacyState) delete this.powerUnitStates[driverName];
    }
    this.powerUnitStates[key].driverName = driverName;
    this.powerUnitStates[key].gearboxReplacements ??= 0;
    return this.powerUnitStates[key];
  }
  startingGridPosition(this: AppComponent, asset: FantasyAsset): number {
    const name = asset.displayName || asset.name;
    const liveEntry = this.liveRaceLapSnapshot?.entries.find(entry => entry.fantasy && entry.name === name);
    if (liveEntry?.startingGridPosition != null) return liveEntry.startingGridPosition;
    return this.raceGridPositionForResult(this.qualifyingDisplayResults.find(result => result.fantasy && result.name === name));
  }
  raceGridPositionForResult(this: AppComponent, result?: Result): number {
    if (!result) return 0;
    const order = this.qualifyingDisplayResults.map(item => ({...item}));
    for (const asset of this.fantasyDriverAssets) {
      const name = asset.displayName || asset.name; const penalty = this.powerUnitState(asset).gridPenaltyNextRace;
      if (penalty <= 0) continue;
      const index = order.findIndex(item => item.fantasy && item.name === name);
      if (index < 0) continue; const [driver] = order.splice(index, 1); order.splice(Math.min(order.length, index + penalty), 0, driver);
    }
    return order.findIndex(item => item.fantasy === result.fantasy && item.name === result.name) + 1;
  }
  startingGridPenalty(this: AppComponent, asset: FantasyAsset): string {
    const name = asset.displayName || asset.name;
    return this.appliedGridPenaltyEvents.find(event => event.includes(name)) ?? (this.pendingRace?.raceEvents ?? []).find(event => event.includes('GRID PENALTY') && event.includes(name)) ?? 'Qualifying position';
  }
  migrateLegacyQualifyingPenalties(this: AppComponent): void {
    // An earlier version stored the penalised order as if it were the qualifying classification. Repair
    // a saved pre-race weekend by restoring those drivers to their original qualifying places.
    if (this.pendingRace || this.qualifyingRound !== this.nextRound) return;
    const marked = this.fantasyQualifyingResults.filter(result => result.status.includes('5-place engine penalty'));
    if (!marked.length) return;
    const order = this.qualifyingDisplayResults.map(result => ({...result}));
    for (const result of marked) {
      const index = order.findIndex(item => item.fantasy && item.name === result.name);
      if (index > 0) { const [driver] = order.splice(index, 1); order.splice(Math.max(0, index - 5), 0, driver); }
      const asset = this.fantasyDriverAssets.find(item => (item.displayName || item.name) === result.name);
      if (asset) this.powerUnitState(asset).gridPenaltyNextRace = Math.max(5, this.powerUnitState(asset).gridPenaltyNextRace);
    }
    this.qualifyingResults = order.filter(result => !result.fantasy).map(result => ({...result, position:order.indexOf(result) + 1, status:'Qualified'}));
    this.fantasyQualifyingResults = order.filter(result => result.fantasy).map(result => ({...result, position:order.indexOf(result) + 1, status:'Qualified'}));
  }
  canReplaceEngine(this: AppComponent, asset: FantasyAsset): boolean { const state = this.powerUnitState(asset); return !this.liveRaceActive && !this.pendingRace && !this.seasonComplete && this.qualifyingRound !== this.nextRound && (state.engineBroken || state.engineWearPercent >= 55 || state.engineReplacements === 0); }
  canReplaceGearbox(this: AppComponent, asset: FantasyAsset): boolean { const state = this.powerUnitState(asset); return !this.liveRaceActive && !this.pendingRace && !this.seasonComplete && this.qualifyingRound !== this.nextRound && (state.gearboxWearPercent >= 45 || state.gearboxReplacements === 0); }
  replaceEngine(this: AppComponent, asset: FantasyAsset): void {
    const state = this.powerUnitState(asset);
    if (!this.canReplaceEngine(asset)) return;
    const replacementCost = allocation.engineReplacementCost(state.engineReplacements); if (this.careerBudget < replacementCost) { this.toast = `Insufficient budget for an engine replacement (€${(replacementCost / 1_000_000).toFixed(2)}m).`; setTimeout(() => this.toast = '', 3500); return; } this.recordFinance(`${state.driverName} engine replacement`, replacementCost, 'expense');
    const penalty = allocation.enginePenaltyFor(state.engineReplacements);
    state.engineWearPercent = 0; state.engineBroken = false; state.engineReplacements += 1; state.gridPenaltyNextRace += penalty;
    this.save();
    this.toast = `${state.driverName}: new engine fitted · ${penalty ? `+${penalty} grid places after qualifying (beyond the ${allocation.ENGINE_ALLOCATION}-engine allocation)` : `engine ${allocation.unitsUsed(state.engineReplacements)} of ${allocation.ENGINE_ALLOCATION}, no penalty`}`;
    setTimeout(() => this.toast = '', 4200);
  }
  replaceGearbox(this: AppComponent, asset: FantasyAsset): void {
    const state = this.powerUnitState(asset); if (!this.canReplaceGearbox(asset)) return;
    const replacementCost = allocation.gearboxReplacementCost(state.gearboxReplacements || 0); if (this.careerBudget < replacementCost) { this.toast = `Insufficient budget for a gearbox replacement (€${Math.round(replacementCost / 1000)}k).`; setTimeout(() => this.toast = '', 3500); return; } this.recordFinance(`${state.driverName} gearbox replacement`, replacementCost, 'expense');
    const penalty = allocation.gearboxPenaltyFor(state.gearboxReplacements);
    state.gearboxWearPercent = 0; state.gearboxReplacements += 1; state.gridPenaltyNextRace += penalty; this.save();
    this.toast = `${state.driverName}: new gearbox fitted · ${penalty ? `+${penalty} grid places after qualifying` : `gearbox ${allocation.unitsUsed(state.gearboxReplacements)} of ${allocation.GEARBOX_ALLOCATION}, no penalty`}`;
    setTimeout(() => this.toast = '', 4200);
  }
  /** Penalty text for the replace buttons: free while within the season allocation. */
  enginePenaltyLabel(this: AppComponent, asset: FantasyAsset): string { const penalty = allocation.enginePenaltyFor(this.powerUnitState(asset).engineReplacements); return penalty ? `+${penalty} GRID` : 'NO PENALTY'; }
  gearboxPenaltyLabel(this: AppComponent, asset: FantasyAsset): string { const penalty = allocation.gearboxPenaltyFor(this.powerUnitState(asset).gearboxReplacements || 0); return penalty ? `+${penalty} GRID` : 'NO PENALTY'; }
  engineAllocationLabel(this: AppComponent, asset: FantasyAsset): string { const state = this.powerUnitState(asset); return `Engine ${allocation.unitsUsed(state.engineReplacements)} of ${allocation.ENGINE_ALLOCATION} · gearbox ${allocation.unitsUsed(state.gearboxReplacements || 0)} of ${allocation.GEARBOX_ALLOCATION}`; }

  /** The same change rule the AI teams use, applied to your car (comfort level 70% engine, 76% gearbox). */
  engineChangeAdvised(this: AppComponent, asset: FantasyAsset): boolean { const state = this.powerUnitState(asset); return allocation.partChangeAdvised({ wear: state.engineWearPercent, replacements: state.engineReplacements, allocation: allocation.ENGINE_ALLOCATION, remainingRaces: this.seasonRaceCount - this.completedRaces.length, wearPerRace: allocation.ENGINE_WEAR_PER_RACE, comfort: 70, failed: state.engineBroken }); }
  gearboxChangeAdvised(this: AppComponent, asset: FantasyAsset): boolean { const state = this.powerUnitState(asset); return allocation.partChangeAdvised({ wear: state.gearboxWearPercent, replacements: state.gearboxReplacements || 0, allocation: allocation.GEARBOX_ALLOCATION, remainingRaces: this.seasonRaceCount - this.completedRaces.length, wearPerRace: allocation.GEARBOX_WEAR_PER_RACE, comfort: 76 }); }

  /** Engines and gearboxes are changed on the car page. In the race weekend a failed engine is fitted on the weekend screen. */
  openCarParts(this: AppComponent): void {
    const weekend = this.weekendMode();
    if (weekend) this.navigateDock('season', 'race');
    else { this.navigateDock('car', 'development'); this.carViewTab = 'spec'; }
    if (typeof document !== 'undefined') setTimeout(() => document.querySelector(weekend ? '.pw-engine-alert' : '.race-units')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
  }
  /** One mail for each worn part, and another if the engine then fails. */
  carPartMailKey(this: AppComponent, asset: FantasyAsset, part: 'engine' | 'gearbox'): string {
    const state = this.powerUnitState(asset);
    return `car-part-${this.seasonYear}-${this.driverName(asset)}-${part}-${(part === 'engine' ? state.engineReplacements : state.gearboxReplacements) || 0}${part === 'engine' && state.engineBroken ? '-failed' : ''}`;
  }
  carPartMailRead(this: AppComponent, asset: FantasyAsset, part: 'engine' | 'gearbox'): boolean {
    const key = this.carPartMailKey(asset, part);
    return this.careerMail.some(mail => mail.eventKey === key && mail.read);
  }
  /** After a race: the race engineer writes when a part should be changed. */
  sendCarPartMail(this: AppComponent): void {
    if (this.seasonComplete) return;
    for (const asset of this.fantasyDriverAssets) for (const part of ['engine', 'gearbox'] as const) {
      if (!(part === 'engine' ? this.engineChangeAdvised(asset) : this.gearboxChangeAdvised(asset))) continue;
      const eventKey = this.carPartMailKey(asset, part);
      if (this.careerMail.some(mail => mail.eventKey === eventKey)) continue;
      const state = this.powerUnitState(asset), name = this.driverName(asset), failed = part === 'engine' && state.engineBroken;
      const health = 100 - Math.round(part === 'engine' ? state.engineWearPercent : state.gearboxWearPercent);
      const penalty = part === 'engine' ? allocation.enginePenaltyFor(state.engineReplacements) : allocation.gearboxPenaltyFor(state.gearboxReplacements || 0);
      const price = penalty ? `A new one costs ${penalty} grid places at the next race.` : 'A new one is still within the season allowance, so there is no grid penalty.';
      this.addCareerMail('technical', 'Race engineer', failed ? `${name}'s engine has failed` : `${name}'s ${part} is worn`,
        `${failed ? 'The engine cannot be used again. Fit a new one before qualifying.' : `The ${part} is at ${health}% health. You can change it now, or carry on with it at a higher risk of a breakdown.`} ${price} You change it on the car page.`);
      this.careerMail[0].eventKey = eventKey;
    }
  }

  /** After a race, every AI car stores its wear and its team decides on new parts for the next round. */
  settleAiPowerUnits(this: AppComponent, completed: Race): void {
    const finalSnapshot = completed.liveSnapshots?.[completed.liveSnapshots.length - 1];
    const remainingRaces = Math.max(0, this.seasonRaceCount - completed.round);
    const changes: string[] = [];
    for (const entry of finalSnapshot?.entries ?? []) {
      if (entry.fantasy) continue;
      const before = this.aiPowerUnits[entry.name] ?? allocation.freshAiPowerUnit();
      const worn = { ...before, engineWearPercent: Math.min(100, entry.engineWearPercent ?? before.engineWearPercent), gearboxWearPercent: Math.min(100, entry.gearboxWearPercent ?? before.gearboxWearPercent) };
      const engineFailed = entry.status === 'DNF' && (completed.raceEvents ?? []).some(event => event.includes(entry.name) && /power unit failure/i.test(event));
      const plan = allocation.planAiPowerUnit(worn, { team: entry.team, engineFailed, remainingRaces });
      this.aiPowerUnits[entry.name] = plan.state;
      if (plan.penalty) changes.push(`${entry.name} (${entry.team}) takes a new ${plan.newEngine ? 'engine' : 'gearbox'} beyond the allocation: +${plan.penalty} grid places next race.`);
    }
    if (changes.length) {
      this.careerCalendarNews.unshift({ date: this.careerCalendarDateIso, title: 'Grid penalties for the next race', detail: changes.join(' '), kind: 'news' });
      this.careerCalendarNews = this.careerCalendarNews.slice(0, 30);
    }
  }

  carryPowerUnitWearIntoRace(this: AppComponent, race: Race): void {
    for (const snapshot of race.liveSnapshots ?? []) for (const entry of snapshot.entries) {
      if (!entry.fantasy) {
        // AI cars carry their own wear from race to race, exactly like yours.
        const ai = this.aiPowerUnits[entry.name];
        if (!ai) continue;
        entry.engineWearPercent = Math.min(100, ai.engineWearPercent + (entry.engineWearPercent ?? snapshot.lap * PLANNED_ENGINE_WEAR_PER_LAP));
        entry.gearboxWearPercent = Math.min(100, ai.gearboxWearPercent + (entry.gearboxWearPercent ?? snapshot.lap * PLANNED_GEARBOX_WEAR_PER_LAP));
        continue;
      }
      const state = this.powerUnitStates[entry.powerUnitKey ?? entry.name];
      if (!state) continue;
      entry.engineWearPercent = Math.min(100, state.engineWearPercent + (entry.engineWearPercent ?? snapshot.lap * PLANNED_ENGINE_WEAR_PER_LAP));
      entry.gearboxWearPercent = Math.min(100, state.gearboxWearPercent + (entry.gearboxWearPercent ?? snapshot.lap * PLANNED_GEARBOX_WEAR_PER_LAP));
    }
  }
}
