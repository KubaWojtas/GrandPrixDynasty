import { forecastWind } from '../domain/race-wind';
import type { ForecastDay } from '../app.models';
import * as circuitProfiles from '../domain/circuit-profiles';
import { mostRaceWins, constructorsAward, standingsNote } from '../domain/season-awards';
import { seasonScores } from '../domain/season-scores';
import * as lapPace from '../domain/lap-pace';
import type {
  Result,
  Race,
  FantasyAsset } from '../app.models';
import type { AppComponent } from '../app.component';

/**
 * Weekend briefing, strategy screen, debrief, awards, standings and data centre.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class WeekendAndStatsFeature {
  seasonObjectiveTitleForRace(this: AppComponent, race: Race): string { return this.weekendGoalRecordFor(this.seasonYear, race.round)?.title ?? this.weekendGoalForRound(race.round)?.title ?? 'Weekend goal'; }
  seasonObjectiveMet(this: AppComponent, race: Race): boolean { return !!this.weekendGoalRecordFor(this.seasonYear, race.round)?.met; }
  seasonObjectiveResultAdvice(this: AppComponent, race: Race): string {
    const record = this.weekendGoalRecordFor(this.seasonYear, race.round);
    if (!record) return 'No goal was set for this weekend.';
    const reward = record.met ? `Reward: €${Math.round(record.rewardBudget / 1000)}k and board confidence +${record.boardChange}.` : record.boardChange < 0 ? `Board confidence ${record.boardChange}.` : 'No reward this time.';
    return `${record.summary} ${reward}`;
  }
  openStrategyScreen(this: AppComponent): void { this.strategyScreenOpen = true; this.save(); }
  clampStrategyLap(this: AppComponent, value: number, min: number, max: number): number { return Math.max(min, Math.min(max, Math.round(value))); }
  strategyTyreAge(this: AppComponent, kind: 'one'|'two', lap: number): number {
    if (kind === 'one') return lap <= this.strategyPitLapOne ? lap : lap - this.strategyPitLapOne;
    if (lap <= this.strategyPitLapTwoA) return lap;
    if (lap <= this.strategyPitLapTwoB) return lap - this.strategyPitLapTwoA;
    return lap - this.strategyPitLapTwoB;
  }
  strategyCompoundAt(this: AppComponent, kind: 'one'|'two', lap: number): string {
    return this.strategyPlanTyres(kind)[this.strategyPlanStops(kind).filter(stop => lap > stop).length];
  }
  /** A custom pit lap counts only at the race it was set for. */
  strategyCustomLap(this: AppComponent, lap: number): number { return this.strategyPlanRound === this.nextRound ? lap : 0; }
  /** Start a fresh plan when the player first changes it at a new race, so laps from another circuit are not reused. */
  claimStrategyPlan(this: AppComponent): void {
    if (this.strategyPlanRound === this.nextRound) return;
    this.customStrategyPitLapOne = 0; this.customStrategyPitLapTwoA = 0; this.customStrategyPitLapTwoB = 0;
    this.strategyLaterTyres = { one: ['Hard'], two: ['Medium', 'Hard'] };
    this.strategyPlanRound = this.nextRound;
  }
  strategyPlanStops(this: AppComponent, kind: 'one'|'two'): number[] { return kind === 'one' ? [this.strategyPitLapOne] : [this.strategyPitLapTwoA, this.strategyPitLapTwoB]; }
  /**
   * The tyre for every stint of a plan. A dry race needs two different compounds, so a plan on one compound
   * gets the best other tyre for its last stint, as the race does.
   */
  strategyPlanTyres(this: AppComponent, kind: 'one'|'two'): lapPace.DryCompound[] {
    const start = (['Soft','Medium','Hard'].includes(this.strategyChartStartingTyre) ? this.strategyChartStartingTyre : 'Soft') as lapPace.DryCompound;
    const later = this.strategyPlanRound === this.nextRound ? this.strategyLaterTyres[kind] : (kind === 'one' ? ['Hard'] : ['Medium', 'Hard']) as lapPace.DryCompound[];
    const stints = kind === 'one' ? 1 : 2;
    const tyres = [start, ...Array.from({ length: stints }, (_, index) => later[index] ?? 'Hard')];
    return this.withTwoDryCompounds(tyres, this.strategyRaceLaps - this.strategyPlanStops(kind)[stints - 1]);
  }
  withTwoDryCompounds(this: AppComponent, tyres: lapPace.DryCompound[], lastStintLaps: number): lapPace.DryCompound[] {
    if (tyres.length < 2 || tyres.some(tyre => tyre !== tyres[0])) return tyres;
    return [...tyres.slice(0, -1), lapPace.bestCompoundForStint(Math.max(1, lastStintLaps), [tyres[0]], this.strategyWearFactor)];
  }
  /** Whether the player picked one compound for every stint, so the last one was changed to follow the rules. */
  strategyPlanTyreRuleApplied(this: AppComponent, kind: 'one'|'two'): boolean {
    const later = this.strategyPlanRound === this.nextRound ? this.strategyLaterTyres[kind] : [];
    return later.length > 0 && [this.strategyChartStartingTyre, ...later.slice(0, kind === 'one' ? 1 : 2)].every(tyre => tyre === this.strategyChartStartingTyre);
  }
  strategyPlanStints(this: AppComponent, kind: 'one'|'two'): { tyre: lapPace.DryCompound; from: number; to: number; laps: number }[] {
    const stops = this.strategyPlanStops(kind);
    return this.strategyPlanTyres(kind).map((tyre, index) => {
      const from = index ? stops[index - 1] + 1 : 1;
      const to = stops[index] ?? this.strategyRaceLaps;
      return { tyre, from, to, laps: to - from + 1 };
    });
  }
  setStrategyStintTyre(this: AppComponent, kind: 'one'|'two', stint: number, tyre: lapPace.DryCompound): void {
    this.claimStrategyPlan();
    if (stint === 0) this.strategyChartStartingTyre = tyre;
    else { const later = [...this.strategyLaterTyres[kind]]; later[stint - 1] = tyre; this.strategyLaterTyres = { ...this.strategyLaterTyres, [kind]: later }; }
    this.save();
  }
  moveStrategyPit(this: AppComponent, kind: 'one'|'two', stop: number, laps: number): void {
    if (kind === 'one') this.strategyPitLapOne = this.strategyPitLapOne + laps;
    else if (stop === 0) this.strategyPitLapTwoA = this.strategyPitLapTwoA + laps;
    else this.strategyPitLapTwoB = this.strategyPitLapTwoB + laps;
    this.save();
  }
  /** Set the pit laps of a plan to the quickest laps for its tyres, using the same lap model as the chart. */
  setQuickestStrategyLaps(this: AppComponent, kind: 'one'|'two'): void {
    const laps = this.strategyRaceLaps;
    const tyres = this.strategyPlanTyres(kind);
    const stintCost = (tyre: lapPace.DryCompound) => {
      const costs = [0];
      for (let age = 1; age <= laps; age++) costs.push(costs[age - 1] + lapPace.compoundPace(tyre) - lapPace.compoundPace('Soft') + lapPace.tyreLapLoss(tyre, age, this.strategyWearFactor));
      return costs;
    };
    const cost = tyres.map(stintCost);
    if (kind === 'one') {
      let best = 2, bestLoss = Infinity;
      for (let stop = 2; stop <= laps - 2; stop++) { const loss = cost[0][stop] + cost[1][laps - stop]; if (loss < bestLoss) { best = stop; bestLoss = loss; } }
      this.strategyPitLapOne = best;
    } else {
      let bestA = 2, bestB = 4, bestLoss = Infinity;
      for (let first = 2; first <= laps - 4; first++) for (let second = first + 2; second <= laps - 1; second++) {
        if (Math.max(first, second - first, laps - second) > this.strategyMaxStint) continue;
        const loss = cost[0][first] + cost[1][second - first] + cost[2][laps - second];
        if (loss < bestLoss) { bestA = first; bestB = second; bestLoss = loss; }
      }
      this.strategyPitLapTwoA = bestA; this.strategyPitLapTwoB = bestB;
    }
    this.save();
  }
  /**
   * Time lost on a lap against a fresh Soft, using the race engine's compound pace and wear for this circuit,
   * the forecast temperature and the weekend wing level.
   */
  strategyLapLoss(this: AppComponent, kind: 'one'|'two', lap: number): number {
    const compound = this.strategyCompoundAt(kind, lap);
    return lapPace.compoundPace(compound) - lapPace.compoundPace('Soft') + lapPace.tyreLapLoss(compound, this.strategyTyreAge(kind, lap), this.strategyWearFactor);
  }
  strategyTotalLoss(this: AppComponent, kind: 'one'|'two'): number {
    // Each stop costs this circuit's pit-lane time plus the average extra time of a stop in the race engine.
    let loss = (this.nextCircuitProfile.pitLoss + 1.6) * (kind === 'one' ? 1 : 2);
    for (let lap = 1; lap <= this.strategyRaceLaps; lap++) loss += this.strategyLapLoss(kind, lap);
    return loss;
  }
  strategyPitLap(this: AppComponent, index: number): number { return [this.strategyPitLapOne, this.strategyPitLapTwoA, this.strategyPitLapTwoB][index] ?? 0; }
  strategyChartLapTick(this: AppComponent, fraction: number): number { return Math.max(1, Math.round(1 + (this.strategyRaceLaps - 1) * fraction)); }
  strategyPitX(this: AppComponent, index: number): number { return 62 + (628 * (this.strategyPitLap(index) - 1)) / Math.max(1, this.strategyRaceLaps - 1); }
  strategyChartY(this: AppComponent, kind: 'one'|'two', lap: number): number {
    const boundedLap = Math.max(1, Math.min(this.strategyRaceLaps, lap));
    const loss = Math.min(1.6, Math.max(0, this.strategyLapLoss(kind, boundedLap)));
    return 32 + (loss / 1.6) * 126;
  }
  strategyChartPoints(this: AppComponent, kind: 'one'|'two'): string {
    const total = this.strategyRaceLaps;
    const points: string[] = [];
    for (let i = 0; i <= 48; i++) {
      const lap = 1 + ((total - 1) * i / 48);
      const x = 62 + (628 * i / 48);
      points.push(`${x.toFixed(1)},${this.strategyChartY(kind, lap).toFixed(1)}`);
    }
    return points.join(' ');
  }
  debriefPositionDelta(this: AppComponent, race: Race): string {
    const deltas = (race.fantasyResults ?? []).map(result => { const grid = (race.fantasyQualifying ?? race.qualifying ?? []).find(q => q.name === result.name); return grid && result.position > 0 ? grid.position - result.position : 0; });
    const total = deltas.reduce((sum, value) => sum + value, 0);
    return total > 0 ? `+${total}` : `${total}`;
  }
  debriefPitStops(this: AppComponent, race: Race): number { return (race.fantasyResults ?? []).reduce((sum, result) => sum + (result.pitStops ?? 0), 0); }
  debriefStrategyInsights(this: AppComponent, race: Race): string[] {
    const results = race.fantasyResults ?? [];
    const insights: string[] = [];
    const improved = results.map(result => ({result, grid:(race.fantasyQualifying ?? race.qualifying ?? []).find(q => q.name === result.name)})).filter(item => item.grid && item.result.position > 0).sort((a,b) => (b.grid!.position-b.result.position)-(a.grid!.position-a.result.position));
    const best = improved[0];
    if (best && best.grid!.position > best.result.position) insights.push(`${best.result.name} gained ${best.grid!.position-best.result.position} place(s) from the grid to the finish; compare the race log for the key moves.`);
    const worst = [...improved].sort((a,b) => (a.grid!.position-a.result.position)-(b.grid!.position-b.result.position))[0];
    if (worst && worst.result.position > worst.grid!.position) insights.push(`${worst.result.name} finished ${worst.result.position-worst.grid!.position} place(s) behind the starting position.`);
    const stopTotal = this.debriefPitStops(race);
    const planned = results.reduce((sum, result) => sum + Number(/(\d+) stops?/.exec(result.strategy ?? '')?.[1] ?? result.pitStops ?? 0), 0);
    if (stopTotal > 0) insights.push(stopTotal > planned ? `${stopTotal} pit stops for your two cars, ${stopTotal - planned} more than planned: repairs, punctures or Safety Car calls changed the race.` : `${stopTotal} pit stop${stopTotal === 1 ? '' : 's'} for your two cars, as planned.`);
    const events = race.raceEvents ?? [];
    // Only strategy moments that involve your own cars belong in your debrief.
    const ownNames = results.map(result => result.name);
    const strategic = events.filter(event => /undercut|overcut|pit.wall|traffic after|clean air|pit.*weather|safety car.*pit/i.test(event) && ownNames.some(name => event.includes(name))).slice(0,2);
    for (const event of strategic) insights.push(event);
    if (!insights.length) insights.push('No clear strategy swing was recorded. Compare qualifying positions, finish positions and tyre strategy before the next round.');
    return [...new Set(insights)].slice(0,4);
  }
  openRaceDebrief(this: AppComponent): void { this.raceSummaryView = 'debrief'; this.save(); }
  backToRaceResults(this: AppComponent): void { this.raceSummaryView = 'results'; this.save(); }
  dismissRaceSummary(this: AppComponent): void { this.showRaceSummary = false; this.raceSummaryView = 'results'; this.selectedHistoryRace = null; this.activeTab = 'career'; if (this.seasonComplete) this.showSeasonSummary = true; this.save(); }
  dismissSeasonSummary(this: AppComponent): void { this.showSeasonSummary = false; this.activeTab = 'analysis'; this.save(); }
  openSeasonAwardsBeforeRollover(this: AppComponent): void { if (!this.seasonComplete || !this.careerStarted) return; this.activeTab = 'career'; this.showSeasonSummary = true; this.save(); }
  continueAfterSeasonAwards(this: AppComponent): void { if (!this.seasonComplete || !this.careerStarted) return; if(this.careerDismissed){this.showSeasonSummary=false;this.save();this.continueSeasonFromCareerHq();return;} this.beginCareerOffseason(); }
  seasonDriverStats(this: AppComponent, asset: FantasyAsset): {points:number; wins:number; bestFinish:number | string; headToHeadWins:number} {
    const name = asset.displayName ?? asset.name;
    const finishes = this.completedRaces.map(race => ({race, result:(race.fantasyResults ?? []).find(result => result.name === name || result.name === asset.name)})).filter((item): item is {race:Race; result:Result} => !!item.result);
    const positions = finishes.map(item => item.result.position).filter(position => position > 0);
    const wins = finishes.filter(item => item.result.position === 1).length;
    let headToHeadWins = 0;
    const other = this.fantasyDriverAssets.find(candidate => candidate !== asset);
    if (other) {
      const otherName = other.displayName ?? other.name;
      for (const {race, result} of finishes) {
        const rival = (race.fantasyResults ?? []).find(candidate => candidate.name === otherName || candidate.name === other.name);
        if (rival && result.position > 0 && rival.position > 0 && result.position < rival.position) headToHeadWins++;
      }
    }
    return {points:this.fantasyDriverPoints(name) || this.fantasyDriverPoints(asset.name), wins, bestFinish:positions.length ? Math.min(...positions) : '—', headToHeadWins};
  }
  raceStripeBackground(this: AppComponent, country: string): string {
    const palette: Record<string, [string, string, string]> = {
      'Australia': ['#00843d', '#ffffff', '#ffcd00'], 'China': ['#de2910', '#ffde00', '#de2910'],
      'Japan': ['#ffffff', '#bc002d', '#ffffff'], 'Bahrain': ['#ce1126', '#ffffff', '#ce1126'],
      'Saudi Arabia': ['#006c35', '#ffffff', '#006c35'], 'United States': ['#b22234', '#ffffff', '#3c3b6e'],
      'Canada': ['#d80621', '#ffffff', '#d80621'], 'Monaco': ['#ce1126', '#ffffff', '#ce1126'],
      'Spain': ['#aa151b', '#f1bf00', '#aa151b'], 'Austria': ['#ed2939', '#ffffff', '#ed2939'],
      'United Kingdom': ['#012169', '#ffffff', '#c8102e'], 'Belgium': ['#111111', '#fdda24', '#ef3340'],
      'Hungary': ['#ce2939', '#ffffff', '#477050'], 'Netherlands': ['#ae1c28', '#ffffff', '#21468b'],
      'Italy': ['#009246', '#ffffff', '#ce2b37'], 'Azerbaijan': ['#00b5e2', '#ef3340', '#3f9c35'],
      'Singapore': ['#ef3340', '#ffffff', '#ef3340'], 'Mexico': ['#006847', '#ffffff', '#ce1126'],
      'Brazil': ['#009739', '#ffdf00', '#002776'], 'Qatar': ['#8a1538', '#ffffff', '#8a1538'],
      'United Arab Emirates': ['#00732f', '#ffffff', '#ff0000'], 'Portugal': ['#006600', '#ffcc00', '#ff0000'],
      'Turkey': ['#e30a17', '#ffffff', '#e30a17']
    };
    const [a, b, c] = palette[country] ?? ['#f52c36', '#ffffff', '#f52c36'];
    return `linear-gradient(112deg, transparent 0 17%, ${a} 17% 30%, transparent 30% 36%, ${b} 36% 49%, transparent 49% 55%, ${c} 55% 68%, transparent 68% 100%)`;
  }
  qualifyingDelta(this: AppComponent, result: Result, results: Result[]): string {
    if (!results.length) return '—';
    const leaderSeconds = Math.min(...results.map(r => this.lapTimeSeconds(r.gap)));
    const delta = Math.max(0, this.lapTimeSeconds(result.gap) - leaderSeconds);
    return delta < 0.0005 ? '—' : `+${delta.toFixed(3)}s`;
  }
  /** One combined qualifying order: managed and fantasy results ranked together and renumbered from 1. */
  mergeQualifyingResults(this: AppComponent, ...groups: Result[][]): Result[] {
    return groups.flat()
      .sort((a, b) => a.position - b.position || Number(a.fantasy) - Number(b.fantasy) || a.name.localeCompare(b.name))
      .map((result, index) => ({ ...result, position: index + 1 }));
  }
  fantasyDriverPoints(this: AppComponent, driverName: string): number { return this.completedRaces.reduce((sum, race) => sum + (race.fantasyResults ?? []).filter(result => result.name === driverName).reduce((points, result) => points + result.points, 0), 0); }
  /** In a career a driver keeps earlier results after a move to or from your team. */
  driverResultsIn(this: AppComponent, race: Race, fantasy: boolean): Race['results'] { return this.careerStarted ? [...race.results, ...(race.fantasyResults ?? [])] : fantasy ? race.fantasyResults ?? [] : race.results; }
  driverWins(this: AppComponent, name: string, fantasy = false): number { return this.completedRaces.reduce((sum, race) => sum + this.driverResultsIn(race, fantasy).filter(result => result.name === name && result.status !== 'DNF' && result.position === 1).length, 0); }
  driverPodiums(this: AppComponent, name: string, fantasy = false): number { return this.completedRaces.reduce((sum, race) => sum + this.driverResultsIn(race, fantasy).filter(result => result.name === name && result.status !== 'DNF' && result.position > 0 && result.position <= 3).length, 0); }
  constructorWins(this: AppComponent, name: string, fantasy = false): number { return this.completedRaces.reduce((sum, race) => sum + (fantasy ? (race.fantasyResults ?? []) : race.results).filter(result => result.team === name && result.status !== 'DNF' && result.position === 1).length, 0); }
  constructorPodiums(this: AppComponent, name: string, fantasy = false): number { return this.completedRaces.reduce((sum, race) => sum + (fantasy ? (race.fantasyResults ?? []) : race.results).filter(result => result.team === name && result.status !== 'DNF' && result.position > 0 && result.position <= 3).length, 0); }
  roundPointsWidth(this: AppComponent, points: number): number { const max = Math.max(1, ...this.completedRaces.map(race => race.fantasyPoints)); return Math.max(0, Math.min(100, points / max * 100)); }
  driverRoundPoints(this: AppComponent, asset: FantasyAsset, race: Race): number {
    const names = [asset.displayName, asset.name].filter((name): name is string => !!name);
    return (race.fantasyResults ?? []).filter(result => names.includes(result.name)).reduce((sum, result) => sum + result.points, 0);
  }
  driverRoundPointsWidth(this: AppComponent, asset: FantasyAsset, race: Race): number {
    const max = Math.max(1, ...this.completedRaces.flatMap(item => this.fantasyDriverAssets.map(driver => this.driverRoundPoints(driver, item))));
    return Math.max(0, Math.min(100, this.driverRoundPoints(asset, race) / max * 100));
  }
  openRace(this: AppComponent, race: Race): void { this.selectedHistoryRace = race; this.activeTab = 'standings'; }
  openCalendarRace(this: AppComponent, index: number): void { if (index < this.completedRaces.length) this.openRace(this.completedRaces[index]); }
  teamColor(this: AppComponent, name: string): string { return this.constructors.find(t => t.name === name)?.color ?? '#ff3b30'; }
  isMyDriver(this: AppComponent, name: string): boolean { return this.fantasyRoster.some(asset => asset.type.startsWith('DRIVER') && (asset.name === name || asset.displayName === name)); }

  /** The number of stops in our plan. Where one stop is not allowed it is always two; your own choice returns at the next race. */
  get strategyChartFocus(): 'one' | 'two' { const self = this as unknown as AppComponent; return self.oneStopAllowed ? self.chosenStops : 'two'; }
  set strategyChartFocus(stops: 'one' | 'two') { const self = this as unknown as AppComponent; self.chosenStops = stops; }
  /**
   * The forecast as the team knows it today. The real chance of rain (trueWeekendForecast) decides each session;
   * the forecast for a later day is off by up to 9 points for every day still to come, so it firms up through the
   * weekend.
   */
  get weekendForecast(): ForecastDay[] {
    const self = this as unknown as AppComponent;
    const now = self.weekendDayNow();
    return self.trueWeekendForecast.map((day, index) => {
      const ahead = index - now;
      if (ahead <= 0) return day;
      const random = self.hashRandom(`forecast-${self.seasonYear}-${self.nextRound}-${index}-${now}`);
      const rainChance = Math.max(0, Math.min(95, Math.round(day.rainChance + (random() * 2 - 1) * ahead * 9)));
      const condition = rainChance >= 55 ? 'Rain showers' : rainChance >= 32 ? 'Partly cloudy' : rainChance >= 17 ? 'Cloudy' : 'Sunny';
      const icon = rainChance >= 55 ? '🌧️' : rainChance >= 32 ? '⛅' : rainChance >= 17 ? '☁️' : '☀️';
      return { ...day, rainChance, condition, icon, wind: forecastWind(day.wind ?? 0, random(), ahead) };
    });
  }
  /** The day of the race weekend the team is on: -1 before race week, 0 Friday, 1 Saturday, 2 Sunday. */
  weekendDayNow(this: AppComponent): number {
    if (this.liveRaceActive || this.pendingRace || (this.qualifyingRound === this.nextRound && this.qualifyingResults.length)) return 2;
    if (this.qualifyingStage > 0) return 1;
    if (this.calendarDaysUntilRaceWeekend > 0) return -1;
    const practice = this.fridayPractice;
    return practice.year === this.seasonYear && practice.round === this.nextRound && practice.session >= 2 ? 1 : 0;
  }
  get briefingWeatherTitle(): string {
    const self = this as unknown as AppComponent;
    const sunday = self.weekendForecast.find(day => day.day === 'Sunday');
    if (!sunday) return 'Forecast unavailable';
    return sunday.rainChance >= 55 ? 'Rain is a real possibility' : sunday.rainChance >= 32 ? 'Changeable conditions' : 'Mostly dry conditions';
  }
  get briefingWeatherAdvice(): string {
    const self = this as unknown as AppComponent;
    const sunday = self.weekendForecast.find(day => day.day === 'Sunday');
    if (!sunday) return 'Keep an eye on the forecast before choosing tyres.';
    return sunday.rainChance >= 55 ? `Rain chance ${sunday.rainChance}%. Be ready to switch to intermediates or wets if the track changes.` : sunday.rainChance >= 32 ? `Rain chance ${sunday.rainChance}%. A flexible tyre plan may pay off.` : `Rain chance ${sunday.rainChance}%. Prioritise tyre life and a clean stint unless conditions change.`;
  }
  get briefingStrategyTitle(): string { const self = this as unknown as AppComponent; return self.nextRound % 3 === 0 ? 'Protect tyre life' : self.nextRound % 3 === 1 ? 'Track position matters' : 'Watch the pit window'; }
  get briefingStrategyAdvice(): string { const self = this as unknown as AppComponent; return self.nextRound % 3 === 0 ? 'Avoid spending all your tyre performance early. A late-race attack needs grip left.' : self.nextRound % 3 === 1 ? 'A clean qualifying lap and a strong launch can save time that is hard to recover on track.' : 'If you catch traffic or see a neutralisation, compare the pit-loss estimate before committing.'; }
  get briefingRivalName(): string { const self = this as unknown as AppComponent; return self.seasonRivalTeam || self.rivalConstructor?.name || 'Championship field'; }
  get briefingRivalAdvice(): string {
    const self = this as unknown as AppComponent;
    const rival = self.seasonRivalTeam;
    if (!rival) return 'Complete a race to establish your first points benchmark.';
    const h2h = self.rivalHeadToHeadNow();
    const rivalPoints = self.constructorStandings.find(row => row.name === rival)?.points ?? 0;
    const gap = self.fantasyTotal - rivalPoints;
    const score = h2h.wins + h2h.losses ? `Head-to-head ${h2h.wins}–${h2h.losses}. ` : '';
    return `${score}${gap >= 0 ? `${gap} points ahead of ${rival}.` : `${-gap} points behind ${rival}.`}${h2h.streakOwner === 'rival' && h2h.streak >= 2 ? ` They have beaten you ${h2h.streak} races running.` : h2h.streakOwner === 'you' && h2h.streak >= 2 ? ` You have beaten them ${h2h.streak} races running.` : ''}`;
  }
  get championshipStandings(): {name:string;points:number;fantasy?:boolean}[] { const self = this as unknown as AppComponent; const constructors = self.careerStarted && self.selectedCareerConstructorName ? self.constructorStandings.filter(row => row.name !== self.selectedCareerConstructorName) : self.constructorStandings; return [...constructors, {name:self.teamName || 'My Team',points:self.fantasyTotal,fantasy:true}].sort((a,b)=>b.points-a.points || a.name.localeCompare(b.name)); }
  get finalFantasyStanding(): {position:number; points:number} | null { const self = this as unknown as AppComponent; const standing = self.championshipStandings.findIndex(item => item.fantasy); return standing < 0 ? null : {position:standing + 1, points:self.fantasyTotal}; }
  get strategyRaceLaps(): number { const self = this as unknown as AppComponent; return self.circuitRaceLaps(self.nextRace.name); }
  get strategyPitLapOne(): number {
    const self = this as unknown as AppComponent;
    // Unless the player sets a lap, stop on the quickest lap for this circuit, forecast and wing level.
    const startTyre = ['Soft','Medium','Hard'].includes(self.strategyChartStartingTyre) ? self.strategyChartStartingTyre as lapPace.DryCompound : undefined;
    const fallback = lapPace.bestOneStopLap(self.strategyRaceLaps, self.strategyWearFactor, startTyre);
    return self.clampStrategyLap(self.strategyCustomLap(self.customStrategyPitLapOne) || fallback, 2, Math.max(2, self.strategyRaceLaps - 2));
  }
  set strategyPitLapOne(value: number) { const self = this as unknown as AppComponent; self.claimStrategyPlan(); self.customStrategyPitLapOne = self.clampStrategyLap(Number(value) || 2, 2, Math.max(2, self.strategyRaceLaps - 2)); }
  get strategyPitLapTwoA(): number {
    const self = this as unknown as AppComponent;
    const fallback = Math.round(self.strategyRaceLaps * 0.29);
    return self.clampStrategyLap(self.strategyCustomLap(self.customStrategyPitLapTwoA) || fallback, Math.max(2, self.strategyRaceLaps - 2 * self.strategyMaxStint), Math.min(self.strategyMaxStint, Math.max(2, self.strategyRaceLaps - 4)));
  }
  /** The most laps one set of tyres may do in the next race; no limit at most circuits. */
  get strategyMaxStint(): number { const self = this as unknown as AppComponent; return self.nextCircuitProfile.maxStint ?? Number.POSITIVE_INFINITY; }
  set strategyPitLapTwoA(value: number) {
    const self = this as unknown as AppComponent;
    self.claimStrategyPlan();
    self.customStrategyPitLapTwoA = self.clampStrategyLap(Number(value) || 2, 2, Math.max(2, self.strategyRaceLaps - 4));
    if (self.customStrategyPitLapTwoB && self.customStrategyPitLapTwoB < self.customStrategyPitLapTwoA + 2) self.customStrategyPitLapTwoB = Math.min(self.strategyRaceLaps - 1, self.customStrategyPitLapTwoA + 2);
  }
  get strategyPitLapTwoB(): number {
    const self = this as unknown as AppComponent;
    const fallback = Math.round(self.strategyRaceLaps * 0.65);
    const min = Math.max(self.strategyRaceLaps - self.strategyMaxStint, Math.min(self.strategyRaceLaps - 1, self.strategyPitLapTwoA + 2));
    return self.clampStrategyLap(self.strategyCustomLap(self.customStrategyPitLapTwoB) || fallback, min, Math.max(min, Math.min(self.strategyPitLapTwoA + self.strategyMaxStint, self.strategyRaceLaps - 1)));
  }
  set strategyPitLapTwoB(value: number) {
    const self = this as unknown as AppComponent;
    self.claimStrategyPlan();
    const min = Math.min(self.strategyRaceLaps - 1, self.strategyPitLapTwoA + 2);
    self.customStrategyPitLapTwoB = self.clampStrategyLap(Number(value) || min, min, Math.max(min, self.strategyRaceLaps - 1));
  }
  /** Seconds between the one-stop and the two-stop plan. */
  get strategyPlanGap(): number { const self = this as unknown as AppComponent; return Math.abs(self.strategyOneStopTotal - self.strategyTwoStopTotal); }
  get strategyOneStopTitle(): string { const self = this as unknown as AppComponent; return `${self.strategyPlanTyres('one').join(' → ')} · pit lap ${self.strategyPitLapOne}`; }
  get strategyTwoStopTitle(): string { const self = this as unknown as AppComponent; return `${self.strategyPlanTyres('two').join(' → ')} · laps ${self.strategyPitLapTwoA} & ${self.strategyPitLapTwoB}`; }
  get strategyOneStopSummary(): string { const self = this as unknown as AppComponent; const [first, second] = self.strategyPlanTyres('one'); return `One pit stop on lap ${self.strategyPitLapOne}: ${first.toLowerCase()} tyres to the stop, then ${second.toLowerCase()} to the finish.`; }
  get strategyTwoStopSummary(): string { const self = this as unknown as AppComponent; return `Two stops on laps ${self.strategyPitLapTwoA} and ${self.strategyPitLapTwoB}: three shorter stints on younger tyres, for one extra trip through the pit lane.`; }
  /** How fast tyres age in the strategy planner: forecast temperature, circuit, the weekend wing level and the car's own parts. */
  /** Tyre wear the race plan works with. Without long runs on Friday it is the team's guess, a few per cent off. */
  get strategyWearFactor(): number { const self = this as unknown as AppComponent; return lapPace.trackTemperatureFactor(self.weekendForecast[2]?.temperature ?? 25) * self.nextCircuitProfile.tyreWear * circuitProfiles.WING_SETUPS[self.effectiveWingLevel].tyreWear * self.partsTyreWear(self.selectedCareerConstructorName) * self.tyreReadError(); }
  get strategyOneStopTotal(): number { const self = this as unknown as AppComponent; return self.strategyTotalLoss('one'); }
  get strategyTwoStopTotal(): number { const self = this as unknown as AppComponent; return self.strategyTotalLoss('two'); }
  get weekendDebrief(): {good:string[]; bad:string[]; tip:string} {
    const self = this as unknown as AppComponent;
    const race=self.lastRaceSummary; if(!race) return {good:[],bad:[],tip:'Review the strategy and look for a chance to improve next weekend.'};
    const all=[...(race.fantasyResults??[])]; const good:string[]=[]; const bad:string[]=[];
    for(const d of all){ const q=(race.qualifying??[]).find(x=>x.name===d.name); if(q && d.position<q.position) good.push(`${d.name} gained ${q.position-d.position} position${q.position-d.position===1?'':'s'} compared with qualifying.`); else if(q && d.position>q.position) bad.push(`${d.name} lost ${d.position-q.position} position${d.position-q.position===1?'':'s'} from the starting grid.`); if((d.pitStops??0)>=2) good.push(`${d.name} completed ${d.pitStops} pit stops; check the pace benefit against pit-lane time.`); }
    const events=race.raceEvents??[]; if(events.some(e=>/safety car|virtual safety car|VSC/i.test(e))) good.push('A Safety Car or VSC affected the strategy window; review the race-control log for the decision.');
    if(events.some(e=>/slow pit|pit stop.*lost|pit lane/i.test(e))) bad.push('A pit-stop or pit-lane event may have cost time; review the race-control log.');
    if(events.some(e=>/completes an aggressive overtake/i.test(e))) good.push('Race pace translated into at least one completed overtake; the race log records the move.'); if(events.some(e=>/locks up/i.test(e))) bad.push('A lock-up was recorded; the affected lap lost time in the simulation.'); if(!good.length) good.push(`Your team scored ${race.fantasyPoints} team points this weekend.`); if(!bad.length) bad.push('No clear strategy or execution mistake was recorded by the simulation.');
    // How the car and wing level suited the circuit comes first: it explains much of the weekend's pace.
    const setupEvent=events.find(e=>e.startsWith('SETUP: ')); const setupText=setupEvent?.replace(/^SETUP: /,'');
    if(setupText&&/does not suit/.test(setupText)) bad.unshift(setupText); else if(setupText&&/ suits /.test(setupText)) good.unshift(setupText);
    return {good:[...new Set(good)].slice(0,2),bad:[...new Set(bad)].slice(0,2),tip:bad.some(x=>/position/.test(x))?'Compare predicted pace and pit-stop timing before choosing next weekend’s strategy.':'Keep reviewing stint pace and Safety Car opportunities; avoid changing strategy without a clear time gain.'};
  }
  get seasonAwards(): {icon:string; title:string; winner:string; detail:string}[] {
    const self = this as unknown as AppComponent;
    if (!self.completedRaces.length) return [];
    const driverStats = self.fantasyDriverAssets.map(asset => ({asset, stats:self.seasonDriverStats(asset)}));
    const bestDriver = [...driverStats].sort((a,b) => b.stats.points-a.stats.points || b.stats.wins-a.stats.wins)[0];
    const mostWins = mostRaceWins(self.completedRaces);
    const bestWeekend = self.analysisBestRace;
    const allFantasyResults = self.completedRaces.flatMap(race => race.fantasyResults ?? []);
    const podiumCount = allFantasyResults.filter(result => result.position > 0 && result.position <= 3).length;
    const raceCount = self.completedRaces.length;
    return [
      constructorsAward(self.championshipStandings, self.teamName || 'My Team', raceCount, self.seasonRaceCount, self.seasonComplete),
      {icon:'🏎️', title:'Top team driver', winner:bestDriver ? (bestDriver.asset.displayName || bestDriver.asset.name) : 'Awaiting results', detail:bestDriver ? `${bestDriver.stats.points} points · ${bestDriver.stats.wins} win${bestDriver.stats.wins===1?'':'s'}` : 'Race results will decide this award'},
      {icon:'🥇', title:'Most race wins', winner:mostWins ? mostWins.names.join(' & ') : 'Awaiting results', detail:mostWins ? `${mostWins.wins} win${mostWins.wins===1?'':'s'}${mostWins.names.length>1?' each':''}${mostWins.teams.length ? ` · ${mostWins.teams.join(' & ')}` : ''}` : 'Race results will decide this award'},
      {icon:'📈', title:'Best team weekend', winner:bestWeekend ? bestWeekend.name : 'No race completed', detail:bestWeekend ? `${bestWeekend.fantasyPoints} team points · Round ${bestWeekend.round}` : 'Your strongest round will appear here'},
      {icon:'🌟', title:'Team podiums', winner:`${podiumCount} podium${podiumCount===1?'':'s'}`, detail:`Top-three finishes by your drivers across ${raceCount} rounds`}
    ];
  }
  get fantasyTotal(): number { const self = this as unknown as AppComponent; return self.completedRaces.reduce((sum, race) => sum + race.fantasyPoints, 0); }
  get bestFantasyFinish(): {position:number; driverName:string; raceName:string; round:number} | null {
    const self = this as unknown as AppComponent;
    const finishes = self.completedRaces.flatMap(race => (race.fantasyResults ?? []).map(result => ({position:result.position, driverName:result.name, raceName:race.name.replace(/ Grand Prix$/, ''), round:race.round}))).filter(result => result.position > 0);
    return finishes.sort((a,b) => a.position-b.position || a.round-b.round)[0] ?? null;
  }
  get analysisAveragePoints(): number { const self = this as unknown as AppComponent; return self.completedRaces.length ? self.fantasyTotal / self.completedRaces.length : 0; }
  get analysisPodiums(): number { const self = this as unknown as AppComponent; return self.completedRaces.reduce((sum, race) => sum + (race.fantasyResults ?? []).filter(result => result.position > 0 && result.position <= 3 && !/DNF|retired/i.test(result.status || '')).length, 0); }
  get analysisPodiumRate(): number { const self = this as unknown as AppComponent; const entries = self.completedRaces.reduce((sum, race) => sum + (race.fantasyResults ?? []).length, 0); return entries ? self.analysisPodiums / entries * 100 : 0; }
  get analysisTotalOvertakes(): number { const self = this as unknown as AppComponent; return self.completedRaces.reduce((sum, race) => sum + (race.overtakes ?? 0), 0); }
  get analysisBestRace(): Race | null { const self = this as unknown as AppComponent; return self.completedRaces.length ? self.completedRaces.reduce((best, race) => race.fantasyPoints > best.fantasyPoints ? race : best) : null; }
  get analysisWorstRace(): Race | null { const self = this as unknown as AppComponent; return self.completedRaces.length ? self.completedRaces.reduce((worst, race) => race.fantasyPoints < worst.fantasyPoints ? race : worst) : null; }
  get historicalRaceDisplayResults(): Result[] {
    const self = this as unknown as AppComponent;
    if (!self.selectedHistoryRace) return [];
    return [...self.selectedHistoryRace.results, ...(self.selectedHistoryRace.fantasyResults ?? [])].sort((a,b) => a.position-b.position);
  }
  get historicalQualifyingDisplayResults(): Result[] {
    const self = this as unknown as AppComponent;
    if (!self.selectedHistoryRace) return [];
    return self.mergeQualifyingResults(self.selectedHistoryRace.qualifying ?? [], self.selectedHistoryRace.fantasyQualifying ?? []);
  }
  get constructorStandings(): {name:string;points:number}[] {
    const self = this as unknown as AppComponent;
    const totals = self.constructors.map(team => ({name:team.name, points:self.completedRaces.reduce((sum,race) => sum + race.results.filter(r => r.team === team.name).reduce((p,r) => p + r.points,0),0)}));
    return totals.sort((a,b) => b.points-a.points || a.name.localeCompare(b.name));
  }
  get driverStandings(): {name:string;team:string;points:number;fantasy?:boolean;note?:string}[] {
    const self = this as unknown as AppComponent;
    // In a career a driver takes their points along: to another team, to yours, and while somebody else has the seat.
    const scores = seasonScores(self.completedRaces, self.careerStarted);
    const fantasyDrivers = self.fantasyDriverAssets.map(asset => ({name:asset.displayName ?? asset.name,team:self.teamName || 'My Fantasy Team',fantasy:true,points:(self.careerStarted ? scores.get(asset.displayName ?? asset.name)?.points : self.fantasyDriverPoints(asset.displayName ?? asset.name)) ?? 0}));
    // A drafted real-world driver is represented by their fantasy-seat entry in this table,
    // rather than appearing a second time under their original constructor. This keeps the
    // displayed championship at the real grid size while preserving independent fantasy scoring.
    const fantasyNames = new Set(self.fantasyDriverAssets.flatMap(asset => [asset.name, asset.displayName || asset.name]).map(name => name.trim().toLocaleLowerCase()));
    // Winter moves belong to the next season: a finished season keeps the team a driver last raced for.
    const teamInTable = (name: string, now: string): string => { const last = scores.get(name); return self.careerStarted && self.seasonComplete && last && !last.own ? last.team : now; };
    const realDrivers = self.constructors.flatMap(team => team.drivers.filter(driver => !fantasyNames.has(driver.name.trim().toLocaleLowerCase())).map(driver => ({name:driver.name,team:teamInTable(driver.name, team.name),fantasy:false,points:scores.get(driver.name)?.points ?? 0})));
    const listed = new Set([...realDrivers, ...fantasyDrivers].map(row => row.name.trim().toLocaleLowerCase()));
    const withoutSeat = self.careerStarted ? [...scores].filter(([name]) => !listed.has(name.trim().toLocaleLowerCase())).map(([name,score]) => ({name,team:score.own ? self.teamName || 'My Team' : score.team,fantasy:false,points:score.points,note:standingsNote(name, self.completedRaces)})) : [];
    return [...realDrivers, ...fantasyDrivers, ...withoutSeat].sort((a,b) => b.points-a.points || a.name.localeCompare(b.name) || Number(!!a.fantasy)-Number(!!b.fantasy));
  }
  /** The top of the final table, and always your own team with its real position. */
  get finalConstructorRows(): {position:number;name:string;points:number;fantasy?:boolean}[] { const self = this as unknown as AppComponent; return self.championshipStandings.map((row,index)=>({...row,position:index+1})).filter(row=>row.position<=5||row.fantasy); }
  get careerHqDriverLeaderboard(): {position:number;name:string;team:string;points:number;fantasy?:boolean;note?:string}[] {
    const self = this as unknown as AppComponent;
    const rows=self.driverStandings;
    const selected=[...rows.slice(0,6),...rows.filter(row=>row.fantasy)];
    const unique=Array.from(new Map(selected.map(row=>[`${row.name}|${row.team}`,row])).values());
    return unique.sort((a,b)=>b.points-a.points||a.name.localeCompare(b.name)).map(row=>({...row,position:rows.findIndex(item=>item.name===row.name&&item.team===row.team)+1}));
  }
  /** The managed team's row in the constructors' leaderboard. */
  get playerConstructorStanding() { const self = this as unknown as AppComponent; return self.careerHqConstructorLeaderboard.find(standing => standing.fantasy) ?? null; }
  get careerHqConstructorLeaderboard(): {position:number;name:string;points:number;fantasy?:boolean}[] {
    const self = this as unknown as AppComponent;
    const rows=self.championshipStandings;
    const selected=[...rows.slice(0,5),...rows.filter(row=>row.fantasy)];
    const unique=Array.from(new Map(selected.map(row=>[row.name,row])).values());
    return unique.sort((a,b)=>b.points-a.points||a.name.localeCompare(b.name)).map(row=>({...row,position:rows.findIndex(item=>item.name===row.name)+1}));
  }
}
