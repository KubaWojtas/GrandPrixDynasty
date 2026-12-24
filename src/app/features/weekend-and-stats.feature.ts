import * as lapPace from '../domain/lap-pace';
import type {
  Result,
  Race,
  FantasyAsset,
  CareerSeasonRecord,
} from '../app.models';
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
  updateTeamName(this: AppComponent, value: string): void { this.teamName = String(value ?? '').slice(0, 32); this.save(); }
  openStrategyScreen(this: AppComponent): void { this.strategyScreenOpen = true; this.save(); }
  clampStrategyLap(this: AppComponent, value: number, min: number, max: number): number { return Math.max(min, Math.min(max, Math.round(value))); }
  strategySlope(this: AppComponent, compound: string): number { return compound === 'Soft' ? 0.055 : compound === 'Medium' ? 0.042 : 0.032; }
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
  countryFlagUrl(this: AppComponent, country: string): string {
    const codes: Record<string, string> = {
      'Australia':'au','China':'cn','Japan':'jp','Bahrain':'bh','Saudi Arabia':'sa',
      'United States':'us','Canada':'ca','Monaco':'mc','Spain':'es','Austria':'at',
      'United Kingdom':'gb','Belgium':'be','Hungary':'hu','Netherlands':'nl','Italy':'it',
      'Azerbaijan':'az','Singapore':'sg','Mexico':'mx','Brazil':'br','Qatar':'qa',
      'United Arab Emirates':'ae','Portugal':'pt','France':'fr','Germany':'de','Turkey':'tr',
      'Russia':'ru','South Korea':'kr','Malaysia':'my','India':'in','South Africa':'za'
    };
    const code = codes[country] ?? 'un';
    return `https://flagcdn.com/w640/${code}.png`;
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
  openRaceResults(this: AppComponent): void { const race = this.lastRaceSummary ?? this.latestRace; this.showRaceSummary = false; this.raceSummaryView = 'results'; if (race) this.openRace(race); this.save(); }
  openRace(this: AppComponent, race: Race): void { this.selectedHistoryRace = race; this.activeTab = 'standings'; }
  openCalendarRace(this: AppComponent, index: number): void { if (index < this.completedRaces.length) this.openRace(this.completedRaces[index]); }
  dataCentreTeamPoints(this: AppComponent, name:string):number { return this.constructorStandings.find(row=>row.name===name)?.points||0; }
  dataCentreTeamWins(this: AppComponent, name:string):number { return this.completedRaces.reduce((sum,race)=>sum+race.results.filter(result=>result.team===name&&result.position===1).length,0); }
  dataCentreTeamPodiums(this: AppComponent, name:string):number { return this.completedRaces.reduce((sum,race)=>sum+race.results.filter(result=>result.team===name&&result.position>0&&result.position<=3).length,0); }
  dataCentreHistoricalSeasons(this: AppComponent): CareerSeasonRecord[] { return [...this.careerSeasonHistory].sort((a,b)=>b.year-a.year); }
  dataCentreSeasonPoints(this: AppComponent, season:CareerSeasonRecord):number { return season.teamPoints||0; }
  teamColor(this: AppComponent, name: string): string { return this.constructors.find(t => t.name === name)?.color ?? '#ff3b30'; }
  isMyDriver(this: AppComponent, name: string): boolean { return this.fantasyRoster.some(asset => asset.type.startsWith('DRIVER') && (asset.name === name || asset.displayName === name)); }
}
