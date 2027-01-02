import { SPRINT_MEDIUM_SECONDS } from '../domain/sprint-weekends';
import { windLoss } from '../domain/race-wind';
import { enginePenaltyFor, gearboxPenaltyFor, engineReplacementCost, gearboxReplacementCost } from '../domain/power-unit-allocation';

/** Lap-to-lap spread in qualifying (seconds, total range). The field from first to last car is about 0.6 s apart,
 * so a larger spread made the grid mostly luck. */
const QUALIFYING_LAP_SPREAD = 0.3;
import * as circuits from '../domain/circuits';
import type {
  Driver,
  Result,
  QualifyingCandidate,
  FantasyAsset,
  HistoricalDriverVersion,
  HistoricalConstructorSeason,
  HistoricalPrincipalVersion,
  HistoricalEngineVersion,
} from '../app.models';
import type { AppComponent } from '../app.component';
import * as lapPace from '../domain/lap-pace';

/**
 * Qualifying, season simulation, lap times and the fantasy draft.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
/** Chance a car still in qualifying loses its engine in one session, when the player runs the sessions one by one. */
export const QUALIFYING_FAILURE_CHANCE = 0.02;

export class QualifyingAndDraftFeature {

  circuitRaceLaps(this: AppComponent, name: string): number { return this.circuitProfileForRace({ name }).laps; }
  simulateFullSeason(this: AppComponent): void {
    if (!this.draftComplete || this.seasonComplete) return;
    const racesToSimulate = this.seasonRaceCount - this.completedRaces.length;
    const racesBefore = this.completedRaces.length;
    // Qualifying and the race refuse to run while something needs the player (an injured driver, a required
    // briefing). Every step must make progress, otherwise the simulation stops there instead of looping forever.
    let blocker = '';
    while (!this.seasonComplete && !blocker) {
      // The engineer manages your parts with the same rule the AI teams use.
      for (const asset of this.fantasyDriverAssets) { if (this.engineChangeAdvised(asset)) this.replaceEngineForSeasonSimulation(asset); if (this.gearboxChangeAdvised(asset)) this.replaceGearboxForSeasonSimulation(asset); }
      // Live through the calendar up to race day, as advancing day by day would.
      const raceDay = this.calendarDateIsoForRound(this.nextRound);
      if (raceDay) this.simulateCalendarDaysTo(raceDay);
      this.playSprintOut();
      // Saturday can cost an engine as well.
      for (const asset of this.fantasyDriverAssets) if (this.powerUnitState(asset).engineBroken) this.replaceEngineForSeasonSimulation(asset);
      while (this.qualifyingRound !== this.nextRound) {
        const before = `${this.qualifyingRound}|${this.qualifyingStage}`;
        this.toast = '';
        this.runQualifying();
        if (`${this.qualifyingRound}|${this.qualifyingStage}` === before) { blocker = this.toast || 'Qualifying could not be run.'; break; }
      }
      if (blocker) break;
      const completedBefore = this.completedRaces.length;
      this.toast = '';
      this.simulateRace(true);
      if (this.completedRaces.length === completedBefore) blocker = this.toast || 'The race could not be simulated.';
    }
    const simulated = this.completedRaces.length - racesBefore;
    // Earlier calendar messages ("Race day: …") no longer apply once the simulation has moved the calendar on.
    this.calendarAdvanceNotice = '';
    if (blocker) {
      // runQualifying/simulateRace already opened the tab where the player can resolve the blocker.
      this.showRaceSummary = false;
      this.showSeasonSummary = false;
      this.save();
      this.toast = `Simulation paused before Round ${this.nextRound} · ${simulated} race${simulated === 1 ? '' : 's'} simulated · ${blocker}`;
      setTimeout(() => this.toast = '', 8000);
      return;
    }
    // The season is over: the calendar ends on the day after the final Grand Prix.
    const finalRaceDay = this.calendarDateIsoForRound(this.seasonRaceCount);
    if (finalRaceDay) { const dayAfter = new Date(`${finalRaceDay}T12:00:00Z`); dayAfter.setUTCDate(dayAfter.getUTCDate() + 1); this.simulateCalendarDaysTo(dayAfter.toISOString().slice(0, 10)); }
    this.showRaceSummary = false;
    this.showSeasonSummary = false;
    if (this.latestRace) this.openRace(this.latestRace);
    this.save();
    this.toast = `Season complete · ${racesToSimulate} race${racesToSimulate === 1 ? '' : 's'} simulated`;
    setTimeout(() => this.toast = '', 5000);
  }
  replaceEngineForSeasonSimulation(this: AppComponent, asset: FantasyAsset): void {
    const state = this.powerUnitState(asset); const penalty = enginePenaltyFor(state.engineReplacements); const cost = engineReplacementCost(state.engineReplacements); state.engineWearPercent = 0; state.engineBroken = false; state.engineReplacements += 1; state.gridPenaltyNextRace += penalty;
    this.recordFinance(`${state.driverName} engine replacement`, cost, 'expense');
  }
  replaceGearboxForSeasonSimulation(this: AppComponent, asset: FantasyAsset): void {
    const state = this.powerUnitState(asset); const penalty = gearboxPenaltyFor(state.gearboxReplacements || 0); const cost = gearboxReplacementCost(state.gearboxReplacements || 0); state.gearboxWearPercent = 0; state.gearboxReplacements = (state.gearboxReplacements || 0) + 1; state.gridPenaltyNextRace += penalty;
    this.recordFinance(`${state.driverName} gearbox replacement`, cost, 'expense');
  }
  formatRaceTime(this: AppComponent, seconds: number): string { return circuits.formatRaceTime(seconds); }

  /** Run the next qualifying session only (Q1, Q2 or Q3), so the player sees who goes through. */
  runQualifyingSession(this: AppComponent): void {
    if (!this.qualifyingReady()) return;
    const stage = this.qualifyingStage || 1, seed = this.lowerLeague ? '' : this.sprintSeed(), q = seed ? 'SQ' : 'Q', session = seed ? 'sprint qualifying' : 'qualifying';
    this.runQualifying();
    this.showLap(this.lowerLeague ? 'Qualifying' : `${q}${stage}`, this.qualifyingRound === this.nextRound ? '' : `${q}${stage + 1}`);
    // A car still in qualifying can lose its engine on its last run: the next session waits for a new one.
    let failed = '';
    if (this.qualifyingRound !== this.nextRound) {
      for (const row of this.currentQualifyingSessionResults.filter(item => item.fantasy && !item.status.startsWith('Eliminated'))) {
        const asset = this.fantasyDriverAssets.find(item => (item.displayName || item.name) === row.name);
        if (asset && this.hashRandom(`${seed}quali-engine-${this.seasonYear}-${this.nextRound}-q${stage}-${row.name}`)() < QUALIFYING_FAILURE_CHANCE) { this.powerUnitState(asset).engineBroken = true; failed = row.name; }
      }
      if (failed) this.save();
    }
    const rain = stage === 1 && this.sessionWet(seed ? 'sq' : 'q') ? `Rain in ${session}: a wet track mixes the order. ` : '';
    this.toast = rain + (failed ? `${q}${stage} done, but ${failed}'s engine failed on the last run. Fit a new one before ${q}${stage + 1}.`
      : this.qualifyingRound === this.nextRound ? `${this.nextRace.name} ${session} complete · starting grid is ready` : `${q}${stage} done · see who goes through`);
    setTimeout(() => this.toast = '', 3000);
  }
  runFullQualifying(this: AppComponent): void {
    if (this.qualifyingStage && this.failedEngineCars().length) { this.qualifyingReady(); return; }
    if (!this.qualifyingReady()) return;
    // Run what is left of Q1, Q2 and Q3 in sequence; one action sets the grid.
    let safety = 0;
    while (this.qualifyingRound !== this.nextRound && safety++ < 3) this.runQualifying();
    this.toast = `${this.nextRace.name} qualifying complete · starting grid is ready`;
    setTimeout(() => this.toast = '', 3000);
  }
  /** Everything that has to be in order before a qualifying session runs. Shows the player what is missing. */
  qualifyingReady(this: AppComponent): boolean {
    if (!this.draftComplete || this.seasonComplete || this.qualifyingRound === this.nextRound) return false;
    // Qualifying is in race week. Until then the same button lives through the days in between.
    if (this.careerStarted && !this.qualifyingStage && this.calendarDaysUntilRaceWeekend > 0) { this.navigateDock('season', 'calendar'); this.advanceToNextCalendarEvent(); this.toast = this.calendarAdvanceNotice; setTimeout(() => this.toast = '', 4200); return false; }
    const broken = this.fantasyDriverAssets.find(asset => this.powerUnitState(asset).engineBroken);
    if (broken) { const penalty = enginePenaltyFor(this.powerUnitState(broken).engineReplacements); this.toast = `Replace the failed engine of ${broken.displayName || broken.name} before qualifying. ${penalty ? `The replacement carries a ${penalty}-place grid penalty.` : 'It is within the season allocation, so there is no grid penalty.'}`; setTimeout(() => this.toast = '', 4200); return false; }
    if (this.blockedByDriverContracts()) return false;
    // Practice comes first in a career: the player runs it, or lets the engineer run it.
    if (this.careerStarted && this.gameMode === 'realistic' && !this.qualifyingStage && this.canRunFridayPractice()) { this.navigateDock('season', 'race'); this.toast = `Practice comes first: run ${this.nextPracticeSession().short}, or let the engineer simulate the rest of practice.`; setTimeout(() => this.toast = '', 4200); return false; }
    return true;
  }

  runQualifying(this: AppComponent): void {
    const medicallyUnavailable=this.fantasyDriverAssets.map(asset=>asset.displayName||asset.name).find(name=>this.isDriverMedicallyUnavailable(name));
    if(medicallyUnavailable){this.activeTab='race';this.toast=`${medicallyUnavailable} is medically unavailable. Activate an eligible reserve or sign an emergency replacement before qualifying.`;setTimeout(()=>this.toast='',4500);return;}
    if (!this.draftComplete || this.seasonComplete || this.qualifyingRound === this.nextRound) return;
    if (this.blockedByDriverContracts()) return;
    const race = this.nextRace;
    // A lower league has one session on Friday for everybody, which sets both grids.
    const oneSession = this.lowerLeague, sprint = !oneSession && this.sprintPending(), friday = sprint || oneSession, seed = oneSession ? '' : this.sprintSeed(), q = sprint ? 'SQ' : 'Q';
    if (this.qualifyingStage === 0) {
      this.settleEvening();
      // Friday comes first: a Friday nobody ran is run now, with the plan or the engineer's choice.
      this.ensureFridayPractice();
      const random = this.hashRandom(`${seed}qualifying-${this.nextRound}-${race.name}-realistic${this.raceSeasonSeedSuffix}`);
      const lapBase = this.circuitLapSeconds(race.name);
      // Qualifying is wet or dry, rolled from Saturday's real chance of rain. A wet session is slower for
      // everyone, more for a car without a wet setup, and mixes the order up.
      const qualifyingWet = this.sessionWet(friday ? 'sq' : 'q');
      const qualifyingWeatherPenalty = qualifyingWet ? 3.2 : 0;
      const qualifyingWeatherNoise = qualifyingWet ? 0.45 : 0.08;
      const wind = this.trueWeekendForecast[friday ? 0 : 1]?.wind ?? 0;
      const windPenalty = (name: string, rating: number, team: string, fantasy: boolean) => windLoss(wind, this.driverAttributeValue(name, 'consistency', rating), this.wingLevelFor(team, fantasy));
      const candidates: QualifyingCandidate[] = [];
      for (const team of this.constructors) for (const driver of team.drivers) {
        if (this.careerStarted && team.name === this.selectedCareerConstructorName) continue;
        const rivalTeamRating = this.rivalRating(team.name, team.rating);
        const reliability = this.rivalReliability(team.name, team.reliability);
        const qualifyingSkill=this.driverAttributeValue(driver.name,'qualifying',driver.rating);
        const wetSkill=this.driverAttributeValue(driver.name,'wetWeather',driver.rating);
        // Track fit (car character plus wing level) in rating points: 0.035 s a lap per point.
        const pace = lapPace.paceRating(driver.rating, rivalTeamRating, reliability) + (qualifyingSkill-driver.rating)*.65 - (this.trackFitFor(team.name, false) - lapPace.setupGain(this.teamFeedback(team.name)) - this.rivalPracticeGain(team.name, 'qualifying')) / .035;
        const driverWeatherPenalty=qualifyingWeatherPenalty*this.rivalPracticeWetSetup(team.name)*Math.max(0.78,Math.min(1.18,1-(wetSkill-70)*.004))+lapPace.wetPace(qualifyingWet,wetSkill);
        candidates.push({name:driver.name,team:team.name,rating:driver.rating,teamRating:rivalTeamRating,reliability,fantasy:false,pace,lapSeconds:lapBase + (100-pace)*.035 + this.rivalLapTimeAdjustment(driver.name) + driverWeatherPenalty + windPenalty(driver.name, driver.rating, team.name, false) + (random()-.5)*(QUALIFYING_LAP_SPREAD + qualifyingWeatherNoise)});
      }
      const fantasyRandom = this.hashRandom(`${seed}qualifying-${this.nextRound}-${race.name}-fantasy-realistic${this.raceSeasonSeedSuffix}`);
      for (const asset of this.fantasyDriverAssets) {
        const historicalTeam = this.historicalConstructorSeasons.find(t=>t.name===asset.constructorName && t.season===asset.season);
        const currentTeam = this.constructors.find(t=>t.name===asset.constructorName) ?? this.constructors.find(t=>t.drivers.some(d=>d.name===asset.name)) ?? this.constructors[0];
        const isManagedTeam = this.careerStarted && asset.constructorName === this.selectedCareerConstructorName;
        const baseTeamRating = isManagedTeam ? (this.selectedCareerConstructor?.rating ?? currentTeam.rating) : (historicalTeam?.rating ?? currentTeam.rating);
        const teamRating = isManagedTeam ? this.managedTeamRating(baseTeamRating) : Math.min(99, baseTeamRating);
        const baseReliability = isManagedTeam ? (this.selectedCareerConstructor?.reliability ?? currentTeam.reliability) : (historicalTeam?.reliability ?? currentTeam.reliability);
        const reliability = isManagedTeam ? this.managedTeamReliability(baseReliability) : Math.min(99, baseReliability);
        const driverName=asset.displayName ?? asset.name;
        const qualifyingSkill=this.driverAttributeValue(driverName,'qualifying',asset.rating);
        const wetSkill=this.driverAttributeValue(driverName,'wetWeather',asset.rating);
        const pace = lapPace.paceRating(asset.rating, teamRating, reliability) + (qualifyingSkill-asset.rating)*.65 - (this.trackFitFor(this.playerEntryTeamName(driverName), true) - lapPace.setupGain(this.teamFeedback(this.playerEntryTeamName(driverName))) - this.practiceGainFor(driverName, 'qualifying')) / .035;
        const adjustedPace=pace-this.driverLapTimeAdjustment(driverName)*5;
        const driverWeatherPenalty=qualifyingWeatherPenalty*this.practiceWetSetupFor(driverName)*Math.max(0.78,Math.min(1.18,1-(wetSkill-70)*.004))+lapPace.wetPace(qualifyingWet,wetSkill);
        candidates.push({name:driverName,team:this.careerStarted ? this.selectedCareerConstructorName : 'Your Team',rating:asset.rating,teamRating,reliability,fantasy:true,pace:adjustedPace,lapSeconds:lapBase+(100-pace)*.035-(isManagedTeam ? this.managedCarLapTimeGain : 0)+this.driverLapTimeAdjustment(driverName)+this.eveningQualifyingSeconds()+driverWeatherPenalty+windPenalty(driverName, asset.rating, this.playerEntryTeamName(driverName), true)+(fantasyRandom()-.5)*(QUALIFYING_LAP_SPREAD + qualifyingWeatherNoise)});
      }
      this.qualifyingPool = candidates;
      this.q1Results = []; this.q2Results = []; this.q3Results = [];
      this.qualifyingStage = oneSession ? 3 : 1;
    }
    const stage = this.qualifyingStage;
    const eligible = this.qualifyingPool.filter(c => !c.eliminated);
    const random = this.hashRandom(`${seed}qualifying-session-${this.nextRound}-${race.name}-q${stage}${this.raceSeasonSeedSuffix}`);
    // Two fast laps per session, and the better one counts. Every session starts afresh. Sprint sessions are shorter: one fast lap, on
    // medium tyres until the last one.
    const bestRun = () => sprint ? random() : Math.min(random(),random());
    const tyreSeconds = sprint && stage < 3 ? SPRINT_MEDIUM_SECONDS : 0;
    const timed = eligible.map(c => ({...c, sessionLap:c.lapSeconds + tyreSeconds + (bestRun()-.5)*(stage===3 ? .24 : .48)})).sort((a,b)=>a.sessionLap-b.sessionLap);
    // Ten cars reach Q3; the others drop out in equal numbers: six and six with 22 cars, seven and seven with 24.
    const over = Math.max(0, timed.length - 10);
    const eliminateCount = stage === 1 ? Math.ceil(over / 2) : stage === 2 ? over : 0;
    const eliminatedNames = new Set(timed.slice(timed.length-eliminateCount).map(c=>`${c.name}|${c.fantasy}`));
    const sessionResults: Result[] = timed.map((c,i)=>({name:c.name,team:c.team,position:i+1,points:0,status:eliminatedNames.has(`${c.name}|${c.fantasy}`) ? `Eliminated ${q}${stage}` : stage===3 ? `${q}3` : 'Advanced',gap:this.formatLapTime(c.sessionLap),fantasy:c.fantasy}));
    for (const c of this.qualifyingPool) {
      const result = sessionResults.find(r=>r.name===c.name && r.fantasy===c.fantasy);
      if (result) {
        if (eliminatedNames.has(`${c.name}|${c.fantasy}`)) c.eliminated = true;
      }
    }
    this.qualifyingSessionResults = sessionResults;
    if (stage === 1) this.q1Results = sessionResults;
    if (stage === 2) this.q2Results = sessionResults;
    if (stage === 3) this.q3Results = sessionResults;
    if (stage < 3) {
      this.qualifyingStage = stage + 1;
      this.save(); this.toast = `${q}${stage} complete · ${eliminateCount} entries eliminated`; setTimeout(()=>this.toast='',3000); return;
    }
    // Final grid: Q3 order first, then Q2 eliminations, then Q1 eliminations.
    const finalOrder = [
      ...this.q3Results.slice().sort((a,b)=>this.lapTimeSeconds(a.gap)-this.lapTimeSeconds(b.gap)),
      ...this.q2Results.filter(r=>r.status.startsWith('Eliminated')).sort((a,b)=>this.lapTimeSeconds(a.gap)-this.lapTimeSeconds(b.gap)),
      ...this.q1Results.filter(r=>r.status.startsWith('Eliminated')).sort((a,b)=>this.lapTimeSeconds(a.gap)-this.lapTimeSeconds(b.gap))
    ];
    // Store the actual qualifying classification. Penalties apply when the race grid is built.
    this.qualifyingResults = finalOrder.filter(r=>!r.fantasy).map(r=>({...r,position:finalOrder.indexOf(r)+1,status:'Qualified'}));
    this.fantasyQualifyingResults = finalOrder.filter(r=>r.fantasy).map(r=>({...r,position:finalOrder.indexOf(r)+1,status:'Qualified'}));
    this.qualifyingRound = this.nextRound; this.qualifyingStage = 3; this.save();
    this.toast = `${this.lowerLeague ? race.name.replace(' Grand Prix', '') : race.name} ${sprint ? 'sprint qualifying' : 'qualifying'} complete · pole: ${finalOrder[0]?.name ?? '—'}`; setTimeout(()=>this.toast='',3500);
  }
  circuitLapSeconds(this: AppComponent, name: string): number { return circuits.circuitLapSeconds(name) * (this.lowerLeague ? this.leagueRules.lapFactor : 1); }
  formatLapTime(this: AppComponent, seconds: number): string { return circuits.formatLapTime(seconds); }
  lapTimeSeconds(this: AppComponent, value: string): number { return circuits.lapTimeSeconds(value); }
  hashRandom(this: AppComponent, text: string): () => number {
    let state = this.hash(text);
    return () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 4294967296; };
  }
  randomItem<T>(this: AppComponent, items: T[]): T | null { return items.length ? items[Math.floor(Math.random() * items.length)] : null; }
  generateRandomDriverOffer(this: AppComponent): void {
    this.startDraftSpin();
    const pickedKeys = new Set(this.fantasyRoster.filter(a=>a.type.startsWith('DRIVER')).map(a=>`${a.name}|${a.season}|${a.constructorName}`));
    const offers = this.historicalConstructorSeasons.filter(team => {
      const drivers = this.historicalDriverVersions.filter(driver => driver.season === team.season && driver.constructorName === team.name);
      return drivers.filter(driver => !pickedKeys.has(`${driver.name}|${driver.season}|${driver.constructorName}`)).length >= 2;
    });
    this.currentDriverOffer = this.randomItem(offers) ?? null;
    this.driverOfferRerollsLeft = 1;
    if (this.currentDriverOffer) {
      this.selectedHistoricalSeason = this.currentDriverOffer.season;
      this.selectedHistoricalConstructorName = this.currentDriverOffer.name;
    }
  }
  rerollDriverOffer(this: AppComponent): void {
    if (this.driverOfferRerollsLeft <= 0 || this.draftStep >= 2 || this.completedRaces.length > 0) return;
    this.driverOfferRerollsLeft--;
    this.startDraftSpin();
    const previous = this.currentDriverOffer ? `${this.currentDriverOffer.name}|${this.currentDriverOffer.season}` : '';
    const pickedKeys = new Set(this.fantasyRoster.filter(a=>a.type.startsWith('DRIVER')).map(a=>`${a.name}|${a.season}|${a.constructorName}`));
    const offers = this.historicalConstructorSeasons.filter(team => `${team.name}|${team.season}` !== previous && this.historicalDriverVersions.filter(driver => driver.season === team.season && driver.constructorName === team.name && !pickedKeys.has(`${driver.name}|${driver.season}|${driver.constructorName}`)).length >= 2);
    this.currentDriverOffer = this.randomItem(offers) ?? this.currentDriverOffer;
    if (this.currentDriverOffer) { this.selectedHistoricalSeason = this.currentDriverOffer.season; this.selectedHistoricalConstructorName = this.currentDriverOffer.name; }
    this.save();
  }
  /** Picks up to three distinct historical versions, preferring a different season for each. */
  pickDiverseVersions<T extends {name:string;season:number;constructorName:string}>(this: AppComponent, versions: T[]): T[] {
    const remaining = versions.filter((item, index, all) => all.findIndex(other => other.name === item.name && other.season === item.season && other.constructorName === item.constructorName) === index);
    const chosen: T[] = [];
    while (chosen.length < 3 && remaining.length) { const seasonsUsed = new Set(chosen.map(v => v.season)); const diverse = remaining.filter(v => !seasonsUsed.has(v.season)); const item = this.randomItem(diverse.length ? diverse : remaining); if (!item) break; chosen.push(item); remaining.splice(remaining.indexOf(item), 1); }
    return chosen;
  }
  generatePrincipalOptions(this: AppComponent): void { this.startDraftSpin(); this.principalDraftOptions = this.pickDiverseVersions(this.historicalPrincipalVersions); }
  generateEngineOptions(this: AppComponent): void { this.startDraftSpin(); this.engineDraftOptions = this.pickDiverseVersions(this.historicalEngineVersions); }
  offerAnotherTeam(this: AppComponent): void { this.generateRandomDriverOffer(); }
  addHistoricalDriverVersion(this: AppComponent): void {
    const name = this.newDriverName.trim(); const constructorName = this.newDriverConstructor.trim();
    if (!name || !constructorName || this.newDriverRating < 1 || this.newDriverRating > 100) return;
    const version: HistoricalDriverVersion = {id:`driver-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,name,season:Number(this.newDriverSeason),rating:Number(this.newDriverRating),constructorName,label:this.newDriverLabel.trim()};
    this.historicalDriverVersions = [...this.historicalDriverVersions, version].sort((a,b)=>b.season-a.season || a.name.localeCompare(b.name));
    this.http.post<HistoricalDriverVersion>(`${this.historicalApi}/drivers`, {name:version.name,season:version.season,rating:version.rating,constructorName:version.constructorName,label:version.label}).subscribe({next: saved => { this.historicalDriverVersions = this.historicalDriverVersions.map(v=>v.id===version.id?saved:v); this.save(); }, error: () => { /* Saved locally when the backend is offline. */ }});
    this.save(); this.toast = `${name} ${version.season} version saved`; setTimeout(()=>this.toast='',3000);
  }
  addHistoricalConstructorSeason(this: AppComponent): void {
    const name = this.newConstructorName.trim(); if (!name || this.newConstructorRating < 1 || this.newConstructorRating > 100) return;
    const version: HistoricalConstructorSeason = {id:`constructor-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,name,season:Number(this.newConstructorSeason),rating:Number(this.newConstructorRating),reliability:Number(this.newConstructorReliability),color:this.newConstructorColor,engineSupplier:this.newEngineSupplier.trim(),teamPrincipal:this.newTeamPrincipal.trim()};
    this.historicalConstructorSeasons = [...this.historicalConstructorSeasons,version].sort((a,b)=>b.season-a.season || a.name.localeCompare(b.name));
    this.http.post<HistoricalConstructorSeason>(`${this.historicalApi}/constructors`, {name:version.name,season:version.season,rating:version.rating,reliability:version.reliability,color:version.color,engineSupplier:version.engineSupplier,teamPrincipal:version.teamPrincipal}).subscribe({next: saved => { this.historicalConstructorSeasons = this.historicalConstructorSeasons.map(v=>v.id===version.id?saved:v); this.save(); }, error: () => { /* Saved locally when the backend is offline. */ }});
    this.save(); this.toast = `${name} ${version.season} constructor season saved`; setTimeout(()=>this.toast='',3000);
  }
  addHistoricalPrincipalVersion(this: AppComponent): void {
    const name=this.newPrincipalName.trim(); if(!name || this.newPrincipalRating<1 || this.newPrincipalRating>100) return;
    const version: HistoricalPrincipalVersion={id:`principal-${Date.now()}`,name,season:Number(this.newPrincipalSeason),rating:Number(this.newPrincipalRating),constructorName:this.newPrincipalConstructor.trim()};
    this.historicalPrincipalVersions=[...this.historicalPrincipalVersions,version];
    this.http.post<HistoricalPrincipalVersion>(`${this.historicalApi}/principals`,{name:version.name,season:version.season,rating:version.rating,constructorName:version.constructorName}).subscribe({next:saved=>{this.historicalPrincipalVersions=this.historicalPrincipalVersions.map(v=>v.id===version.id?saved:v);this.save();},error:()=>{}}); this.save();
  }
  addHistoricalEngineVersion(this: AppComponent): void {
    const name=this.newHistoricalEngineName.trim(); if(!name || this.newHistoricalEngineRating<1 || this.newHistoricalEngineRating>100) return;
    const version: HistoricalEngineVersion={id:`engine-${Date.now()}`,name,season:Number(this.newHistoricalEngineSeason),rating:Number(this.newHistoricalEngineRating),constructorName:this.newHistoricalEngineConstructor.trim()};
    this.historicalEngineVersions=[...this.historicalEngineVersions,version];
    this.http.post<HistoricalEngineVersion>(`${this.historicalApi}/engines`,{name:version.name,season:version.season,rating:version.rating,constructorName:version.constructorName}).subscribe({next:saved=>{this.historicalEngineVersions=this.historicalEngineVersions.map(v=>v.id===version.id?saved:v);this.save();},error:()=>{}}); this.save();
  }
  deleteHistoricalPrincipalVersion(this: AppComponent, id:string|number):void { this.historicalPrincipalVersions=this.historicalPrincipalVersions.filter(v=>v.id!==id); if(typeof id==='number') this.http.delete(`${this.historicalApi}/principals/${id}`).subscribe({error:()=>{}}); this.save(); }
  deleteHistoricalEngineVersion(this: AppComponent, id:string|number):void { this.historicalEngineVersions=this.historicalEngineVersions.filter(v=>v.id!==id); if(typeof id==='number') this.http.delete(`${this.historicalApi}/engines/${id}`).subscribe({error:()=>{}}); this.save(); }
  deleteHistoricalDriverVersion(this: AppComponent, id: string | number): void { this.historicalDriverVersions = this.historicalDriverVersions.filter(v=>v.id!==id); if (typeof id === 'number') this.http.delete(`${this.historicalApi}/drivers/${id}`).subscribe({error:()=>{}}); this.save(); }
  deleteHistoricalConstructorSeason(this: AppComponent, id: string | number): void { this.historicalConstructorSeasons = this.historicalConstructorSeasons.filter(v=>v.id!==id); if (typeof id === 'number') this.http.delete(`${this.historicalApi}/constructors/${id}`).subscribe({error:()=>{}}); this.save(); }
  draftHistoricalDriver(this: AppComponent, version: HistoricalDriverVersion): void {
    if (this.draftStep >= 2 || this.completedRaces.length > 0 || this.fantasyRoster.some(a=>a.type.startsWith('DRIVER') && a.name===version.name && a.season===version.season && a.rating===version.rating)) return;
    this.fantasyRoster = [...this.fantasyRoster, {type:`DRIVER 0${this.draftStep+1}`,name:version.name,displayName:`${version.name} (${version.season})`,detail:`${version.constructorName} · ${version.season} version · Rating ${version.rating}`,rating:version.rating,season:version.season,constructorName:version.constructorName}];
    this.draftStep++; this.draftMessage = `${version.name} (${version.season}, rating ${version.rating}) drafted.`; if (this.draftStep < 2) this.generateRandomDriverOffer(); else { this.currentDriverOffer = null; this.generatePrincipalOptions(); } this.save();
  }
  pickHistoricalPrincipal(this: AppComponent, principal: HistoricalPrincipalVersion): void {
    this.fantasyRoster = [...this.fantasyRoster, {type:'TEAM PRINCIPAL',name:principal.name,displayName:`${principal.name} (${principal.season})`,detail:`${principal.constructorName} · ${principal.season} team principal · Rating ${principal.rating}`,rating:principal.rating,season:principal.season,constructorName:principal.constructorName}];
    this.draftStep=3; this.draftMessage=`${principal.name} (${principal.season}) selected.`; this.generateEngineOptions(); this.save();
  }
  pickHistoricalEngine(this: AppComponent, engine: HistoricalEngineVersion): void {
    this.fantasyRoster = [...this.fantasyRoster, {type:'ENGINE SUPPLIER',name:engine.name,displayName:`${engine.name} (${engine.season})`,detail:`${engine.constructorName} · ${engine.season} engine · Rating ${engine.rating}`,rating:engine.rating,season:engine.season,constructorName:engine.constructorName}];
    this.draftStep=4; this.draftMessage=`${engine.name} (${engine.season}) selected. Draft complete!`; this.save();
  }
  pickDriver(this: AppComponent, driver: Driver): void {
    if (this.draftStep > 1 || this.fantasyRoster.some(a=>a.name===driver.name)) return;
    this.fantasyRoster = [...this.fantasyRoster, {type:`DRIVER 0${this.draftStep+1}`,name:driver.name,detail:`${driver.team} · Driver`,rating:driver.rating}];
    this.draftStep++; this.draftMessage = `${driver.name} selected.`; this.offerAnotherTeam(); this.save();
  }
  pickPrincipal(this: AppComponent, p: {name:string;rating:number;team:string}): void { this.fantasyRoster=[...this.fantasyRoster,{type:'TEAM PRINCIPAL',name:p.name,detail:`${p.team} · Team Principal`,rating:p.rating}]; this.draftStep=3; this.draftMessage=`${p.name} selected.`; this.save(); }
  pickEngine(this: AppComponent, e: {name:string;rating:number;team:string}): void { this.fantasyRoster=[...this.fantasyRoster,{type:'ENGINE SUPPLIER',name:e.name,detail:`${e.team} · Engine supplier`,rating:e.rating}]; this.draftStep=4; this.draftMessage=`${e.name} selected. Draft complete!`; this.save(); }
  removePick(this: AppComponent, index: number): void { if (this.completedRaces.length) { this.draftMessage='Your roster cannot be changed after the season has started. Start a new draft after the season ends.'; return; } this.fantasyRoster=this.fantasyRoster.slice(0,index); this.draftStep=index; this.qualifyingResults=[]; this.fantasyQualifyingResults=[]; this.qualifyingRound=0; this.qualifyingStage=0; this.qualifyingPool=[]; this.qualifyingSessionResults=[]; this.q1Results=[]; this.q2Results=[]; this.q3Results=[]; this.draftMessage=`Pick ${index+1} and any later picks cleared. Continue drafting from this slot.`; if (index < 2) this.generateRandomDriverOffer(); else if (index === 2) this.generatePrincipalOptions(); else this.generateEngineOptions(); this.save(); }

  /** Whether a session is wet: rolled once per session from the real chance of rain that day. */
  sessionWet(this: AppComponent, session: 'fp1' | 'fp2' | 'fp3' | 'sq' | 'q'): boolean {
    const day = session === 'fp1' || session === 'fp2' || session === 'sq' ? 0 : 1;
    const chance = this.trueWeekendForecast[day]?.rainChance ?? 0;
    return this.hashRandom(`session-weather-${this.seasonYear}-${this.nextRound}-${session}`)() < chance / 100;
  }
  get currentQualifyingSessionResults(): Result[] { const self = this as unknown as AppComponent; return [...self.qualifyingSessionResults].sort((a,b)=>a.position-b.position); }
  get qualifyingFantasyDisplayResults(): Result[] { const self = this as unknown as AppComponent; return self.qualifyingDisplayResults.filter(result => result.fantasy); }
  get qualifyingDisplayResults(): Result[] {
    const self = this as unknown as AppComponent;
    return self.mergeQualifyingResults(self.qualifyingResults, self.fantasyQualifyingResults);
  }
}
