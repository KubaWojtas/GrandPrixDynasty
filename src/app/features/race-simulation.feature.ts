import { trafficHelp } from '../domain/staff-roles';
import { careerSeedSuffix } from '../domain/career-seed';
import type { ForecastDay } from '../app.models';
import { applyTimePenalties, classifyRace } from '../domain/classification';
import * as circuitProfiles from '../domain/circuit-profiles';
import * as circuits from '../domain/circuits';
import { mistakeFactor } from '../domain/driver-mindset';
import * as lapPace from '../domain/lap-pace';
import * as pitWall from '../domain/pit-wall';
import * as raceRules from '../domain/race-rules';
import * as raceEnvironment from '../domain/race-environment';
import * as raceWeather from '../domain/race-weather';
import * as raceWind from '../domain/race-wind';
import * as raceRisk from '../domain/race-risk';
import type {
  Driver,
  Result,
  RaceLapSnapshot,
  Race,
} from '../app.models';
import * as managerRules from '../domain/manager';
import type { AppComponent } from '../app.component';

/**
 * Full race simulation.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
/** Wear per lap in a simulated race: the same average as the live race model (about 14% engine, 13% gearbox per Grand Prix). */
const SIMULATED_ENGINE_WEAR_PER_LAP = 0.24;
const SIMULATED_GEARBOX_WEAR_PER_LAP = 0.22;

export class RaceSimulationFeature {
  // The old UI label 'YOUR FANTASY ENTRIES' is rebranded to 'YOUR TEAM CARS' in career mode.
  simulateRace(this: AppComponent, fastForward = false): void {
    if (this.liveRaceActive || this.pendingRace || this.seasonComplete || !this.draftComplete || this.qualifyingRound !== this.nextRound) return;
    if (this.fantasyDriverAssets.some(asset => this.powerUnitState(asset).engineBroken)) { this.toast = 'A failed engine must be replaced before the next race weekend.'; setTimeout(() => this.toast = '', 3500); return; }
    this.teamOrderDecisionMade = false;
    // The plan's modes drive the laps worked out below, so they are set before the first lap, not after.
    const sprint = this.sprintPending(), sprintSeed = this.sprintSeed();
    this.racePaceMode = sprint ? 'balanced' : this.plannedPaceMode; this.raceBattleMode = sprint ? 'balanced' : this.plannedBattleMode; this.racePaceByDriver = {}; this.raceBattleByDriver = {};
    const round = this.nextRound;
    const race = this.nextRace;
    // Stable seed: same race, roster and grid produce the same race weekend outcome.
    const random = this.hashRandom(`${sprintSeed}race-engine-stage3-${round}-${race.name}${this.raceSeasonSeedSuffix}`);
    const laps = sprint ? this.sprintLaps() : this.circuitRaceLaps(race.name);
    const circuit = this.circuitProfileForRace(race);
    const tyreLimit = circuit.maxStint ?? Number.POSITIVE_INFINITY;
    const hotRace = !this.lowerLeague && raceRules.heatHazard(this.trueWeekendForecast[sprint ? 1 : 2]?.temperature ?? 25);
    const baseLap = this.circuitLapSeconds(race.name) + (hotRace ? raceRules.HEAT_HAZARD_LAP_COST : 0);
    type Compound = 'Soft'|'Medium'|'Hard'|'Intermediate'|'Wet';
    type RaceEntry = {
      driver: Driver; teamName: string; fantasy: boolean; driverRating: number;
      constructorRating: number; reliability: number; paceRating: number;
      gridPosition: number; powerUnitKey?: string; elapsed: number; bestLap: number; completedLaps: number;
      status: string; lapTimes: number[]; tyre: Compound; tyreAge: number;
      pitStops: number; plannedStops: number; pitLaps: number[]; strategy: string; compoundPlan: lapPace.DryCompound[];
      passCount: number; wing: circuitProfiles.WingLevel; straightLineEdge: number; tyreWearSetup: number; wetSetup: number; incident?: string; penaltySeconds?: number; lockups?: number;
    };
    const entries: RaceEntry[] = [];
    // Every entry starts the race with the same blank state; only the identity, rating and grid slot differ.
    const startingEntry = (setup: Pick<RaceEntry, 'driver'|'teamName'|'fantasy'|'driverRating'|'constructorRating'|'reliability'|'paceRating'|'gridPosition'|'powerUnitKey'>): RaceEntry => ({
      ...setup, elapsed:0, bestLap:Number.POSITIVE_INFINITY, completedLaps:0, status:'Finished', lapTimes:[], tyre:'Medium', tyreAge:0,
      pitStops:0, plannedStops:0, pitLaps:[], strategy:'', compoundPlan:[], passCount:0, wing:'medium', straightLineEdge:0, tyreWearSetup:1, wetSetup:1, penaltySeconds:0, lockups:0});
    // Keep qualifying classification untouched. Component penalties apply only now, after qualifying.
    const grid = this.startingOrder().map(result => ({...result}));
    this.appliedGridPenaltyEvents = [];
    for (const asset of this.fantasyDriverAssets) {
      const name = asset.displayName || asset.name; const state = this.powerUnitState(asset); const penalty = sprint ? 0 : state.gridPenaltyNextRace;
      if (penalty <= 0) continue;
      const index = grid.findIndex(result => result.fantasy && result.name === name); if (index < 0) continue;
      const [driver] = grid.splice(index, 1); const newIndex = Math.min(grid.length, index + penalty); grid.splice(newIndex, 0, driver);
      this.appliedGridPenaltyEvents.push(`GRID PENALTY: ${name} drops ${Math.min(penalty, grid.length - index)} places after component replacement (${penalty} grid-place penalty).`);
      state.gridPenaltyNextRace = 0;
    }
    for (const [name, ai] of Object.entries(this.aiPowerUnits)) {
      const penalty = sprint ? 0 : ai.gridPenaltyNextRace;
      if (penalty <= 0) continue;
      const index = grid.findIndex(result => !result.fantasy && result.name === name); if (index < 0) continue;
      const [driver] = grid.splice(index, 1); grid.splice(Math.min(grid.length, index + penalty), 0, driver);
      this.appliedGridPenaltyEvents.push(`GRID PENALTY: ${name} drops ${Math.min(penalty, grid.length - index)} places after component replacement (${penalty} grid-place penalty).`);
      ai.gridPenaltyNextRace = 0;
    }
    // How each car suits this circuit with its wing level. One rating point is worth 0.035 s a lap (see
    // lapPace.paceAdvantage), so the track-fit seconds are folded into pace rating: lap times, overtaking and
    // traffic all see the same advantage, and the live race reads it from the lap snapshots.
    // Friday practice adds what each car learned: a lap time gain and a better wet setup.
    const carSetup = (teamName: string, fantasy: boolean, driverName: string) => {
      const wing = this.wingLevelFor(teamName, fantasy);
      const car = this.teamCarCharacter(teamName);
      const setup = circuitProfiles.WING_SETUPS[wing];
      const friday = fantasy ? this.practiceGainFor(driverName, 'race') : this.rivalPracticeGain(teamName, 'race');
      const wetFriday = fantasy ? this.practiceWetSetupFor(driverName) : this.rivalPracticeWetSetup(teamName);
      return { fit: circuitProfiles.trackFitSeconds(car, circuit, wing) + this.partsTrackFit(teamName, circuit) - lapPace.setupGain(this.teamFeedback(teamName)) - friday, fields: { wing, straightLineEdge: car.powerEdge + setup.power, tyreWearSetup: setup.tyreWear * this.partsTyreWear(teamName), wetSetup: setup.wetPenalty * wetFriday } };
    };
    const gridPos = (name: string, fantasy: boolean, fallback: number) => { const index = grid.findIndex(q => q.name === name && q.fantasy === fantasy); return index >= 0 ? index + 1 : fallback; };
    for (const team of this.constructors) for (const driver of team.drivers) {
      if (this.careerStarted && team.name === this.selectedCareerConstructorName) continue;
      const rivalTeamRating = this.rivalRating(team.name, team.rating);
      const reliability = this.rivalReliability(team.name, team.reliability);
      const setup = carSetup(team.name, false, driver.name);
      const paceRating = lapPace.paceRating(driver.rating, rivalTeamRating, reliability) - (this.rivalLapTimeAdjustment(driver.name) + setup.fit) / 0.035;
      entries.push(Object.assign(startingEntry({driver, teamName:team.name, fantasy:false, driverRating:driver.rating,
        constructorRating:rivalTeamRating, reliability, paceRating,
        gridPosition:gridPos(driver.name, false, 22), powerUnitKey:undefined}), setup.fields));
    }
    for (const asset of this.fantasyDriverAssets) {
      const historicalTeam = this.historicalConstructorSeasons.find(t => t.name === asset.constructorName && t.season === asset.season);
      const baseTeam = this.constructors.find(t => t.name === asset.constructorName)
        ?? this.constructors.find(t => t.drivers.some(d => d.name === asset.name)) ?? this.constructors[0];
      const isManagedTeam = this.careerStarted && (asset.constructorName === this.selectedCareerConstructorName);
      const baseRating = isManagedTeam ? (this.selectedCareerConstructor?.rating ?? baseTeam.rating) : (historicalTeam?.rating ?? baseTeam.rating);
      const teamRating = isManagedTeam ? this.managedTeamRating(baseRating) : Math.min(99, baseRating);
      const baseReliability = isManagedTeam ? (this.selectedCareerConstructor?.reliability ?? baseTeam.reliability) : (historicalTeam?.reliability ?? baseTeam.reliability);
      const reliability = isManagedTeam ? this.managedTeamReliability(baseReliability) : Math.min(99, baseReliability);
      const driver: Driver = {name:asset.displayName ?? asset.name, rating:asset.rating, team:asset.constructorName ?? baseTeam.name};
      const setup = carSetup(this.playerEntryTeamName(driver.name), true, driver.name);
      const paceRating = lapPace.paceRating(driver.rating, teamRating, reliability) - (this.driverLapTimeAdjustment(driver.name) + setup.fit) / 0.035;
      entries.push(Object.assign(startingEntry({driver, teamName:this.teamName || 'My Fantasy Team', fantasy:true, driverRating:driver.rating,
        constructorRating:teamRating, reliability, paceRating,
        gridPosition:gridPos(driver.name, true, 24), powerUnitKey:this.powerUnitKey(asset)}), setup.fields));
    }

    const raceEvents: string[] = [];
    // The real chance of rain on Sunday decides the race; the forecast shown before was only an estimate.
    const forecastUsed = this.trueWeekendForecast.map(day => ({...day}));
    // Everything that asks for the weather of race day finds Saturday's when the race is the sprint.
    if (sprint) forecastUsed[2] = {...forecastUsed[1]};
    const sundayForecast = forecastUsed[2] ?? {day:'Sunday',icon:'☀️',condition:'Sunny',temperature:25,rainChance:0};
    // Sunday's forecast sets the chance of rain. Actual weather remains uncertain, but
    // the displayed forecast is now a real input into the seeded race simulation.
    const firstRain=raceEnvironment.rollWeather(random,laps,sundayForecast.rainChance);
    const {startsWet}=firstRain;
    // Their own seeded streams, so the way the rain develops does not change any other roll in the race.
    const weatherSeed = `${sprintSeed}${round}-${race.name}${this.raceSeasonSeedSuffix}`;
    const sky = raceWeather.raceSky(this.hashRandom(`sky-${weatherSeed}`), laps, firstRain);
    const wetness = raceWeather.trackWetness(sky);
    const rainRace = sky.includes('1') || sky.includes('2') || sky.includes('3');
    const weatherCalls = raceWeather.weatherCalls(this.hashRandom(`sky-calls-${weatherSeed}`), sky, sundayForecast.rainChance, managerRules.edge(this.managerStat('raceCalls')));
    const weatherLines = new Map(raceWeather.weatherEvents(sky).map(event => [event.lap, event.text]));
    raceEvents.push(raceEnvironment.weatherOpeningEvent(startsWet,raceWeather.skyOn(sky, 1) === 3,sundayForecast.rainChance));
    const wind = sundayForecast.wind ?? 0;
    if (wind) raceEvents.push(`WIND: ${wind === 2 ? 'strong wind all race; mistakes are likelier, most of all with a low wing.' : 'a breeze all race; steady drivers cope best.'}`);
    raceEvents.push(`TRACK: ${circuit.shortName}. ${circuit.character}`);
    if (circuit.maxStint) raceEvents.push(`RULES: one set of dry tyres may do at most ${circuit.maxStint} laps in this race.`);
    if (hotRace) raceEvents.push('RULES: a heat hazard is declared. Every car carries a cooling system for the driver.');
    if (this.fantasyDriverAssets.length) raceEvents.push(this.playerTrackFitEvent());

    // One possible neutralisation per race. These events affect lap pace, overtaking and pit costs.
    let {type:neutralisationType,lap:neutralisationLap,duration:neutralisationDuration}=raceEnvironment.rollNeutralisation(random,laps,circuit.safetyCar);
    let neutralisationCause = 'for debris on track';
    const passingFactor = raceEnvironment.passingFactor(race.name);
    const pitBaseLoss = raceEnvironment.pitBaseLoss(race.name);

    // Tyres age faster on hard-wearing circuits, on hot days, with a low wing (more sliding) and with parts that are hard on them.
    const raceTemperatureWear = lapPace.trackTemperatureFactor(sundayForecast.temperature) * circuit.tyreWear;
    const entryWear = (entry: RaceEntry) => raceTemperatureWear * entry.tyreWearSetup;
    // Rival strategists compare a one-stop with a two-stop for this circuit, temperature and wing level.
    // When the two are within 3 s, either is a fair call and the seeded race decides.
    const aiStopCount = (entry: RaceEntry): number => {
      const { oneStop, twoStop } = lapPace.compareStopCounts(laps, pitBaseLoss + 1.6, entryWear(entry));
      const roll = random();
      return Math.abs(twoStop - oneStop) < 3 ? (roll < 0.5 ? 2 : 1) : twoStop < oneStop ? 2 : 1;
    };
    // Plan dry strategies; rain can force an extra stop and a compound change.
    for (const entry of entries) {
      if (sprint) {
        // A sprint is short enough for one set of tyres; only rain brings a car in.
        entry.tyre = startsWet ? raceWeather.tyreForStop(sky, 1, laps) as Compound : entry.fantasy ? this.sprintTyreFor(entry.driver.name) : lapPace.bestCompoundForStint(laps, [], entryWear(entry));
        entry.compoundPlan = [entry.tyre as lapPace.DryCompound]; entry.strategy = entry.tyre[0];
        continue;
      }
      const selectedStrategy = entry.fantasy ? (this.fantasyStrategyChoices[entry.driver.name] ?? 'balanced') : 'balanced';
      entry.plannedStops = selectedStrategy === 'aggressive' ? 2 : selectedStrategy === 'conservative' ? 1 : (entry.fantasy ? (this.strategyChartFocus === 'two' ? 2 : 1) : aiStopCount(entry));
      if (!startsWet) entry.plannedStops = Math.max(entry.plannedStops, raceRules.minimumStops(laps, circuit.maxStint));
      const chosenStartTyre = entry.fantasy ? (this.fantasyStartingTyres[entry.driver.name] ?? this.strategyChartStartingTyre) as Compound : (selectedStrategy === 'aggressive' ? 'Soft' : selectedStrategy === 'conservative' ? 'Hard' : 'Medium');
      entry.tyre = startsWet ? raceWeather.tyreForStop(sky, 1, laps) as Compound : chosenStartTyre;
      entry.pitLaps = entry.plannedStops === 1
        // Your cars stop on the best lap for their own starting tyre, unless you set a lap yourself.
        ? [Math.max(8, Math.min(laps - 5, entry.fantasy ? (this.strategyCustomLap(this.customStrategyPitLapOne) || lapPace.bestOneStopLap(laps, this.strategyWearFactor, ['Soft','Medium','Hard'].includes(chosenStartTyre) ? chosenStartTyre as lapPace.DryCompound : undefined)) : lapPace.bestOneStopLap(laps, this.strategyWearFactor, ['Soft','Medium','Hard'].includes(chosenStartTyre) ? chosenStartTyre as lapPace.DryCompound : undefined) + Math.round((random() - 0.5) * 6)))]
        // Your cars stop on the laps of your two-stop plan.
        : entry.fantasy ? [Math.max(7, this.strategyPitLapTwoA), Math.max(14, this.strategyPitLapTwoB)]
        : [Math.max(7, Math.round(laps * (0.29 + random() * 0.08))), Math.max(14, Math.round(laps * (0.63 + random() * 0.08)))];
      // Rival teams use different pit windows rather than copying a fixed schedule.
      // Faster cars starting behind the pack lean toward an undercut; cars starting in clean air
      // can extend the stint for an overcut. The seeded race RNG keeps this repeatable.
      if (!entry.fantasy && entry.pitLaps.length) {
        const firstWindow = entry.pitLaps[0];
        const cleanAir = entry.gridPosition <= Math.max(3, Math.round(entries.length * 0.22));
        const undercutOpportunity = entry.gridPosition > Math.max(4, Math.round(entries.length * 0.45)) && entry.paceRating >= 84;
        let windowShift = undercutOpportunity ? -2 : cleanAir ? 1 : 0;
        // A small team-specific variance prevents rivals from all making the same call.
        windowShift += Math.floor(random() * 3) - 1;
        const adjustedFirst = Math.max(7, Math.min(laps - 5, firstWindow + windowShift));
        entry.pitLaps[0] = adjustedFirst;
        if (entry.pitLaps.length > 1) entry.pitLaps[1] = Math.max(adjustedFirst + 6, entry.pitLaps[1] + Math.floor(random() * 3) - 1);
        if (undercutOpportunity && adjustedFirst < firstWindow) {
          raceEvents.push(`${entry.driver.name} targets an early undercut window from grid position ${entry.gridPosition}.`);
        } else if (cleanAir && adjustedFirst > firstWindow) {
          raceEvents.push(`${entry.driver.name} extends the opening stint to attempt an overcut in clean air.`);
        }
      }
      if (!startsWet) entry.pitLaps = raceRules.stopsWithinLimit(entry.pitLaps, laps, tyreLimit);
      entry.pitLaps = entry.pitLaps.filter((pitLap, index, all) => pitLap < laps - 2 && (index === 0 || pitLap > all[index - 1] + 5));
      entry.plannedStops = entry.pitLaps.length;
      // Fit each dry stint with the compound that suits its length. The player's chosen start tyre is kept;
      // rival teams choose theirs from the length of the opening stint.
      if (!startsWet) {
        const stops = [0, ...entry.pitLaps, laps];
        const stints = stops.slice(1).map((stop, index) => stop - stops[index]);
        // Your cars use the tyres of your plan after each stop; a plan on one compound changes its last tyre, as the rules ask.
        const planTyres = entry.fantasy ? this.strategyPlanTyres(stints.length === 3 ? 'two' : 'one').slice(1) : [];
        entry.compoundPlan = entry.fantasy && stints.length > 1 && stints.length <= 3
          ? this.withTwoDryCompounds([entry.tyre as lapPace.DryCompound, ...planTyres.slice(0, stints.length - 1)], stints[stints.length - 1])
          : lapPace.planDryCompounds(stints, entry.fantasy ? entry.tyre as lapPace.DryCompound : undefined, entryWear(entry));
        entry.tyre = entry.compoundPlan[0];
      }
      entry.strategy = startsWet ? entry.tyre[0] : entry.compoundPlan.map(tyre => tyre[0]).join(' → ');
    }

    // Contact and damage come from the real fights in the live race, so the plan holds none.
    const minds = this.driverMindsFor(entries.map(entry => entry.driver.name));
    let overtakes = 0;
    const liveSnapshots: RaceLapSnapshot[] = [];
    for (let lap = 1; lap <= laps; lap++) {
      const running = entries.filter(entry => entry.status === 'Finished').sort((a,b) => a.elapsed-b.elapsed);
      const previousOrder = new Map(running.map((entry,index) => [entry, index + 1]));
      const elapsedAtLapStart = new Map(running.map(entry => [entry, entry.elapsed]));
      const pitsAtLapStart = new Map(running.map(entry => [entry, entry.pitStops]));
      // A pass only counts as an overtake if the attacker is really ahead at the end of the lap and neither car pitted.
      const passAttempts: { attacker: typeof running[number]; defender: typeof running[number] }[] = [];
      const isNeutralised = neutralisationLap > 0 && lap >= neutralisationLap && lap < neutralisationLap + neutralisationDuration;
      if (neutralisationLap === lap) raceEvents.push(`${neutralisationType} deployed on lap ${lap} ${neutralisationCause}.`);
      if (neutralisationLap > 0 && lap === neutralisationLap + neutralisationDuration) raceEvents.push(`Track clear on lap ${lap}; racing resumes.`);
      if (weatherLines.has(lap)) raceEvents.push(weatherLines.get(lap)!);
      const wet = wetness[lap - 1], trackWet = wet > raceWeather.SLICKS_WORK;
      for (const entry of running) {
        let pitLoss = 0;
        const attributeName=entry.driver.name;
        const racePaceSkill=this.driverAttributeValue(attributeName,'racePace',entry.driverRating);
        const consistencySkill=this.driverAttributeValue(attributeName,'consistency',entry.driverRating);
        const racecraftSkill=this.driverAttributeValue(attributeName,'racecraft',entry.driverRating);
        const tyreManagementSkill=this.driverAttributeValue(attributeName,'tyreManagement',entry.driverRating)+this.traitEdge(attributeName,'tyreManagement');
        const wetWeatherSkill=this.driverAttributeValue(attributeName,'wetWeather',entry.driverRating)+this.traitEdge(attributeName,'wetWeather');
        const startsSkill=this.driverAttributeValue(attributeName,'starts',entry.driverRating)+this.traitEdge(attributeName,'starts');
        const composureSkill=this.driverAttributeValue(attributeName,'composure',entry.driverRating);
        // AI pit wall re-evaluates the planned stop using live race conditions.
        // Keep player-controlled fantasy stops untouched; rival decisions are deterministic
        // for a given race seed and only move a planned stop by a small, explainable amount.
        // Only the car's next planned stop is re-planned: pitLaps[0] stays in the past once the first stop is made,
        // and re-planning it let a "tyre limit" call add a stop every 11 laps (AI cars averaged 3.7 stops to the
        // player's 1.2). After the last planned stop, only a weather change can bring a car in again.
        const nextStopIndex = entry.pitStops;
        // Every team, yours and the rivals, needs one to three laps to judge a change of weather. Some gamble sooner than others.
        const weatherStop = rainRace ? this.weatherStopFor(entry, { sky, lap, laps, isNeutralised, pitLoss: pitWall.expectedPitLoss(pitBaseLoss, isNeutralised, neutralisationType), seed: weatherSeed }) : null;
        if (weatherStop) entry.pitLaps = pitWall.stopsAfterWeather(entry.pitLaps.slice(0, entry.pitStops), lap, laps);
        const hasPlannedStop = nextStopIndex < entry.pitLaps.length;
        if (!entry.fantasy && entry.status === 'Finished' && entry.pitLaps.length) {
          const scheduledStop = hasPlannedStop ? entry.pitLaps[nextStopIndex] : Number.POSITIVE_INFINITY;
          const neutralisationWindow = pitWall.neutralisationWindow({isNeutralised,lap,laps});
          const tyreUrgency = pitWall.tyreUrgency(entry.tyreAge, entry.tyre);
          // Teams answer a Safety Car once, when it comes out. A new roll every lap spread the stops over five laps,
          // and whoever stopped first jumped the whole field.
          const decisionRoll = this.hashRandom(`stage70-pitwall-${round}-${isNeutralised ? neutralisationLap : lap}-${entry.driver.name}${this.raceSeasonSeedSuffix}`)();
          // Compare a one-lap undercut against the cost of stopping now.
          // Estimate the fresh-tyre gain over the next three laps, then discount it for
          // pit loss and likely rejoin traffic. The seeded decision keeps races repeatable.
          const currentIndex = running.indexOf(entry);
          const carAhead = currentIndex > 0 ? running[currentIndex - 1] : undefined;
          const gapToAhead = carAhead ? Math.max(0, entry.elapsed - carAhead.elapsed) : Number.POSITIVE_INFINITY;
          const lapsRemaining = laps - lap;
          const expectedPitLoss = pitWall.expectedPitLoss(pitBaseLoss, isNeutralised, neutralisationType);
          const undercutValue = pitWall.undercutValue({
            freshTyreGain: pitWall.freshTyreGain(lapsRemaining, entry.tyreAge),
            gapToAhead,
            trafficRisk: pitWall.trafficRisk(pitWall.carsNear(running.filter(other => other !== entry).map(other => other.elapsed), entry.elapsed + expectedPitLoss)),
            isNeutralised
          });
          const rivalResponseLikely = !!carAhead && carAhead.pitLaps?.some(stopLap => Math.abs(stopLap - lap) <= 1);
          const pitDecision = pitWall.decide({lap,laps,scheduledStop,tyreAge:entry.tyreAge,tyre:entry.tyre,neutralisationType,isNeutralised,rainActive:trackWet,wetTyresMismatch:!!weatherStop,neutralisationWindow,tyreUrgency,undercutValue,rivalResponseLikely,decisionRoll,lapsSinceDeployed:isNeutralised ? lap - neutralisationLap : 0});
          if (pitDecision && (hasPlannedStop || pitDecision.kind === 'conditions' || pitDecision.kind === 'neutralisation')) {
            entry.pitLaps[nextStopIndex] = pitDecision.stopLap;
            raceEvents.push(pitWall.pitWallEvent(pitDecision.kind, entry.driver.name, neutralisationType));
          }
        }
        // A set of dry tyres at its lap limit has to come off, whatever the plan or the pit wall says.
        const lastStop = Math.max(0, ...entry.pitLaps.filter(stop => stop < lap));
        if (lap < laps && !['Intermediate','Wet'].includes(entry.tyre) && lap - lastStop >= tyreLimit && !entry.pitLaps.includes(lap)) {
          entry.pitLaps = [...entry.pitLaps.slice(0, entry.pitStops), lap, ...entry.pitLaps.slice(entry.pitStops + 1)];
        }
        if (entry.pitLaps.includes(lap)) {
          const underNeutralisation = isNeutralised;
          const rawPitLoss = pitWall.rawPitLoss({pitBaseLoss,randomDraw:random(),isNeutralised:underNeutralisation,neutralisationType,crewFactor:(entry.fantasy ? this.ownPitFactor() : 1)}) + (entry.fantasy ? this.eveningStopSeconds() : 0);
          // Estimate pit-exit position from current gaps; traffic has a real time cost.
          const projectedElapsed = entry.elapsed + rawPitLoss;
          const projectedPlace = 1 + running.filter(other => other !== entry && other.elapsed < projectedElapsed).length;
          const oldPlace = this.currentPositionForPit(entry, running, previousOrder);
          const trafficCars = pitWall.carsNear(running.filter(other => other !== entry).map(other => other.elapsed), projectedElapsed);
          const rejoinTrafficLoss = pitWall.rejoinTrafficLoss(trafficCars, underNeutralisation) * (entry.fantasy && this.careerStarted ? trafficHelp(this.staffEffectiveRating('headOfStrategy')) : 1);
          pitLoss = rawPitLoss + rejoinTrafficLoss;
          if (rejoinTrafficLoss >= 0.65) raceEvents.push(`PIT EXIT: ${entry.driver.name} rejoins in traffic; estimated ${rejoinTrafficLoss.toFixed(1)}s lost in dirty air.`);
          else if (projectedPlace < oldPlace) raceEvents.push(`PIT EXIT: ${entry.driver.name} is projected to gain track position with a clean-air stop.`);
          else if (projectedPlace > oldPlace + 1) raceEvents.push(`PIT EXIT: ${entry.driver.name} is projected to lose track position after the stop.`);
          entry.pitStops++;
          raceEvents.push(`${entry.driver.name} pits on lap ${lap} for fresh tyres (${entry.tyre}).`);
          const tyreCall = rainRace ? raceWeather.tyreForStop(sky, lap, laps) : 'slicks';
          if (tyreCall !== 'slicks') {
            // The rain tyre takes its place in the plan, so the rule about two dry compounds no longer counts.
            entry.tyre = tyreCall; entry.compoundPlan[entry.pitStops] = tyreCall as lapPace.DryCompound; entry.strategy += ` → ${tyreCall[0]}`;
          } else {
            // The stop can come earlier than planned (Safety Car) or not be planned at all, so the tyre is
            // chosen for the laps it really has to last.
            const plannedTyre = entry.compoundPlan[entry.pitStops];
            const nextStop = Math.min(laps, ...entry.pitLaps.filter(stop => stop > lap));
            // Your cars keep the planned tyre when they stop on a planned lap.
            const keepPlan = entry.fantasy && !!plannedTyre && entry.pitLaps.includes(lap) && (nextStop < laps || entry.compoundPlan.slice(0, entry.pitStops).some(tyre => tyre !== plannedTyre));
            entry.tyre = keepPlan ? plannedTyre : lapPace.compoundForNextStint(entry.compoundPlan.slice(0, entry.pitStops), nextStop - lap, nextStop === laps, entryWear(entry));
            entry.compoundPlan[entry.pitStops] = entry.tyre;
            if (!plannedTyre) entry.strategy += ` → ${entry.tyre[0]}`;
            else if (plannedTyre !== entry.tyre) entry.strategy = entry.strategy.split(' → ').map((tyre, index) => index === entry.pitStops ? entry.tyre[0] : tyre).join(' → ');
          }
          entry.tyreAge = 0;
        }
        const currentPosition = previousOrder.get(entry) ?? entry.gridPosition;
        const ahead = running[currentPosition - 2];
        const gapToAhead = ahead ? Math.max(0, (elapsedAtLapStart.get(entry) ?? entry.elapsed) - (elapsedAtLapStart.get(ahead) ?? ahead.elapsed)) : Number.POSITIVE_INFINITY;
        const tyreIsWet = entry.tyre === 'Intermediate' || entry.tyre === 'Wet';
        const wetGripPenalty = raceWeather.wetGripLoss(entry.tyre, wet, wetWeatherSkill, entry.wetSetup) + lapPace.wetPace(trackWet, wetWeatherSkill);
        const compoundPace = lapPace.compoundPace(entry.tyre);
        // Temperature, circuit and wing level together set how fast this car's tyres age.
        const trackTemperatureFactor = entryWear(entry);
        const tyreWearFactor=lapPace.tyreWearFactor(tyreManagementSkill);
        // Wear plus the grip that fades on a worn tyre, as in the live race.
        const tyreDegradation = lapPace.tyreDegradation({tyreAge:entry.tyreAge,tyreIsWet,trackTemperatureFactor,tyreWearFactor,tyre:entry.tyre}) + lapPace.fadePenalty(lapPace.tyreCondition(entry.tyre, entry.tyreAge, trackTemperatureFactor * tyreWearFactor) - raceWeather.dryTrackWear(entry.tyre, wetness, lap, entry.tyreAge));
        const paceAdvantage = lapPace.paceAdvantage({paceRating:entry.paceRating,racePaceSkill,driverRating:entry.driverRating,managedCarLapTimeGain:(entry.fantasy && this.careerStarted ? this.managedCarLapTimeGain : 0)});
        const fuelEffect = lapPace.fuelEffect(lap, laps);
        const gridTraffic = lapPace.gridTraffic(lap, entry.gridPosition);
        const launchEffect=lapPace.launchEffect(lap, startsSkill);
        // Its own seeded stream, so the start does not change any other roll in the race.
        const getaway = lap === 1 ? lapPace.getaway(entry.gridPosition, startsWet, this.hashRandom(`${sprintSeed}getaway-${round}-${race.name}${this.raceSeasonSeedSuffix}-${entry.driver.name}`)) : 0;
        const stuckInTraffic = ahead && gapToAhead < 1.25 && entry.paceRating <= ahead.paceRating + 3;
        const trafficPenalty = stuckInTraffic ? 0.10 + random() * 0.18 : 0;
        // A pace advantage plus a passing opportunity can move a car ahead; passing is less likely at tight circuits.
        const paceDelta = entry.paceRating - (ahead?.paceRating ?? entry.paceRating);
        const tyreConditionDelta = (ahead ? ahead.tyreAge - entry.tyreAge : 0);
        // Model a DRS-like advantage on suitable circuits when a car is close enough to attack.
        // This is a strategic abstraction, not circuit-sector-level DRS telemetry.
        const drsEligible = !!ahead && gapToAhead <= 1.0 && !isNeutralised && circuit.overtaking >= 0.6;
        // A car with more top speed (engine plus low wing) gains extra in the slipstream on power circuits.
        const drsBonus = drsEligible && ahead ? 0.10 + Math.max(0, entry.straightLineEdge - ahead.straightLineEdge) * circuit.power / 100 * 0.05 : 0;
        const battleModeFactor = this.battleModeFor(entry.driver.name) === 'attack' && entry.fantasy ? 1.22 : this.battleModeFor(entry.driver.name) === 'defend' && entry.fantasy ? 0.78 : 1;
        const tyreAdvantage = raceRisk.tyreAdvantage(tyreConditionDelta);
        const passChanceBase = raceRisk.passChanceBase({hasCarAhead:!!ahead,gapToAhead,paceDelta,drsBonus,tyreAdvantage,passingFactor,battleModeFactor});
        const racecraftFactor=raceRisk.racecraftFactor(racecraftSkill);
        const defenderSkill=ahead?this.driverAttributeValue(ahead.driver.name,'defending',ahead.driverRating)+this.traitEdge(ahead.driver.name,'defending'):70;
        const defendingFactor=raceRisk.defendingFactor(defenderSkill);
        const passChance=passChanceBase*racecraftFactor;
        // Driver behaviour is an input to race outcomes: stronger/aggressive drivers attack more,
        // while low-rated drivers are more likely to lock up or exceed track limits under pressure.
        const aggression = raceRisk.aggression(entry.driverRating);
        const adjustedPassChance = raceRisk.adjustedPassChance(passChance, aggression);
        const attemptModeFactor = this.battleModeFor(entry.driver.name) === 'attack' && entry.fantasy ? 1.22 : this.battleModeFor(entry.driver.name) === 'defend' && entry.fantasy ? 0.72 : 1;
        const attemptedPass = !isNeutralised && !!ahead && gapToAhead < 1.65 && random() < Math.min(0.68, (0.22 * aggression + Math.max(0, paceDelta) * 0.025) * attemptModeFactor);
        const successfulPass = attemptedPass && random() < Math.min(0.82, adjustedPassChance * defendingFactor + 0.12);
        const passGain = successfulPass ? (0.12 + random() * 0.28) * passingFactor : 0;
        if (successfulPass) passAttempts.push({ attacker: entry, defender: ahead });
        // A failed attack is not news: the race wire tells long fights. The roll stays, so the rest of the race is the same.
        else if (attemptedPass && ahead) random();
        const consistencyNoise = (random() - 0.5) * (0.10 + (100-consistencySkill) * 0.006) + lapPace.consistencyCost(consistencySkill);
        const windMistakes = raceWind.windMistakes(wind, consistencySkill, entry.wing ?? 'medium');
        const smallMistakeChance = raceRisk.smallMistakeChance(composureSkill, consistencySkill) * windMistakes;
        const smallMistake = random() < smallMistakeChance ? 0.25 + random() * 0.9 : 0;
        const lockupChance = raceRisk.lockupChance({composureSkill,stuckInTraffic:!!stuckInTraffic,tyreDegradation}) * windMistakes;
        const lockup = !isNeutralised && random() < lockupChance;
        const lockupPenalty = lockup ? 0.65 + random() * 1.15 : 0;
        if (lockup) { entry.lockups = (entry.lockups ?? 0) + 1; raceEvents.push(`${entry.driver.name} locks up on lap ${lap} and loses time.`); }
        const trackLimitChance = !isNeutralised && lap > 2 && random() < raceRisk.trackLimitChance(composureSkill) ? 1 : 0;
        const safetyCarPace = lapPace.neutralisationPace(baseLap, isNeutralised, neutralisationType);
        const lapTime = lapPace.composeLapTime({baseLap,paceAdvantage,fuelEffect,compoundPace,tyreDegradation,wetGripPenalty,gridTraffic,launchEffect:launchEffect+getaway,trafficPenalty,consistencyNoise,windPenalty:raceWind.windLoss(wind, consistencySkill, entry.wing ?? 'medium'),smallMistake,lockupPenalty,safetyCarPace,passGain});
        if (trackLimitChance && (entry.penaltySeconds ?? 0) === 0) {
          entry.penaltySeconds = 5;
          raceEvents.push(`PENALTY: ${entry.driver.name} receives a 5-second time penalty for repeated track limits on lap ${lap}.`);
        }
        entry.elapsed += lapTime + pitLoss;
        entry.completedLaps = lap;
        entry.lapTimes.push(lapTime);
        entry.bestLap = Math.min(entry.bestLap, lapTime);
        entry.tyreAge++;

        // Reliability and driver error can cause retirements; risk is intentionally low for strong/reliable cars.
        const failureChance = raceRisk.failureChance(entry.reliability) * raceRisk.SUDDEN_FAILURES;
        const incidentChance = raceRisk.incidentChance(composureSkill) * mistakeFactor(minds[entry.driver.name]) * raceWeather.wetMistakes(entry.tyre, wet) * windMistakes;
        if (lap < laps && random() < failureChance) { entry.status = 'DNF'; entry.incident = 'Mechanical failure'; raceEvents.push(`${entry.driver.name} retires on lap ${lap} with a ${raceRisk.mechanicalFailureCause(this.hash(`${entry.driver.name}-${lap}-${laps}-${race.name}`))} failure.`); }
        else if (lap < laps && random() < incidentChance) { entry.status = 'DNF'; entry.incident = 'Driver incident'; raceEvents.push(`${entry.driver.name} retires on lap ${lap} after a driver incident.`); }
      }
      // Race control decides about every car that stopped on track this lap. A race has at most one neutralisation, and none in the last laps.
      for (const stopped of running) {
        if (stopped.status !== 'DNF') continue;
        const response = raceEnvironment.neutralisationForRetirement(stopped.incident === 'Driver incident' ? 'crash' : 'breakdown', circuit.safetyCar, random());
        if (!response || lap > laps - 5 || (neutralisationLap > 0 && neutralisationLap <= lap + 1)) continue;
        neutralisationType = response; neutralisationLap = lap + 1; neutralisationDuration = raceEnvironment.neutralisationDuration(response);
        neutralisationCause = `after ${stopped.driver.name} ${stopped.incident === 'Driver incident' ? 'crashes' : 'stops on track'}`;
      }
      // Behind the Safety Car the field closes up, so a big lead can be lost; under a VSC gaps are kept.
      if (isNeutralised && neutralisationType === 'SAFETY CAR') {
        lapPace.closeUpBehindSafetyCar(entries.filter(entry => entry.status === 'Finished'), entry => entry.elapsed, (entry, value) => { entry.elapsed = value; });
      }
      const lapOrder = [...entries].sort((a,b) => {
        if ((a.status === 'DNF') !== (b.status === 'DNF')) return a.status === 'DNF' ? 1 : -1;
        if (a.completedLaps !== b.completedLaps) return b.completedLaps-a.completedLaps;
        return a.elapsed-b.elapsed;
      });
      for (const { attacker, defender } of passAttempts) {
        const genuine = attacker.status !== 'DNF' && defender.status !== 'DNF' && attacker.pitStops === pitsAtLapStart.get(attacker) && defender.pitStops === pitsAtLapStart.get(defender) && lapOrder.indexOf(attacker) < lapOrder.indexOf(defender);
        if (genuine) { attacker.passCount++; overtakes++; raceEvents.push(`${attacker.driver.name} completes an aggressive overtake on ${defender.driver.name} on lap ${lap}.`); }
      }
      // Team-order prompts are generated during live recalculation from actual gaps,
      // rather than from position numbers in the pre-generated race envelope.
      const lapLeader = lapOrder.find(entry => entry.status !== 'DNF');
      liveSnapshots.push({lap, entries:lapOrder.map((entry,index) => ({
        name:entry.driver.name, team:entry.teamName, position:index+1, startingGridPosition:entry.gridPosition, powerUnitKey:entry.powerUnitKey,
        gap:entry.status === 'DNF' ? 'DNF' : index === 0 ? 'LEADER' : entry.completedLaps < (lapLeader?.completedLaps ?? lap) ? `-${(lap-(entry.completedLaps)).toString()} lap${lap-entry.completedLaps===1?'':'s'}` : `+${Math.max(0,entry.elapsed-(lapLeader?.elapsed ?? 0)).toFixed(3)}s`,
        tyre:entry.tyre, tyreAge:entry.tyreAge, pitStops:entry.pitStops, status:entry.status, fantasy:entry.fantasy,
        elapsedSeconds:entry.elapsed, lapSeconds:entry.status === 'DNF' ? undefined : Math.max(0, entry.elapsed - (liveSnapshots[lap - 2]?.entries.find(previous => previous.name === entry.driver.name)?.elapsedSeconds ?? 0)), lapDeltaSeconds: (() => { const previous = liveSnapshots[lap - 2]?.entries.find(previous => previous.name === entry.driver.name); const priorLap = previous?.lapSeconds; const currentLap = entry.status === 'DNF' ? undefined : Math.max(0, entry.elapsed - (previous?.elapsedSeconds ?? 0)); return priorLap != null && currentLap != null ? currentLap - priorLap : undefined; })(), paceRating:entry.paceRating, driverRating:entry.driverRating, reliability:entry.reliability, baseLapSeconds:baseLap, fuelPercent:Math.max(0, 100 * (1 - lap / laps)), engineWearPercent:Math.min(100, lap * SIMULATED_ENGINE_WEAR_PER_LAP), gearboxWearPercent:Math.min(100, lap * SIMULATED_GEARBOX_WEAR_PER_LAP)
      })), events:[...raceEvents]});
    }
    if (overtakes) raceEvents.push(`${overtakes} on-track overtakes across the field.`);
    const dnfs = entries.filter(e => e.status === 'DNF');
    // Time penalties are applied after the chequered flag, so they can change the final order.
    applyTimePenalties(entries);
    if (liveSnapshots.length) liveSnapshots[liveSnapshots.length - 1].events = [...raceEvents];
    const allResults: Result[] = classifyRace(entries, laps, seconds => this.formatRaceTime(seconds));
    // Keep the final timing tower aligned with post-race time penalties and classification.
    if (liveSnapshots.length) {
      const finalSnapshot = liveSnapshots[liveSnapshots.length - 1];
      const finalResultByKey = new Map(allResults.map(result => [`${result.fantasy ? 'F' : 'R'}:${result.name}`, result]));
      finalSnapshot.entries.sort((a,b) => (finalResultByKey.get(`${a.fantasy ? 'F' : 'R'}:${a.name}`)?.position ?? 999) - (finalResultByKey.get(`${b.fantasy ? 'F' : 'R'}:${b.name}`)?.position ?? 999));
      finalSnapshot.entries.forEach((entry,index) => { const official=finalResultByKey.get(`${entry.fantasy ? 'F' : 'R'}:${entry.name}`); entry.position = official?.position ?? index + 1; entry.gap = official?.status === 'DNF' || !official ? 'DNF' : official.position === 1 ? 'LEADER' : official.gap; });
    }
    const results = allResults.filter(result => !result.fantasy);
    const fantasyResults = allResults.filter(result => result.fantasy);
    const fantasyPoints = fantasyResults.reduce((sum,result) => sum + result.points, 0);
    const winner = allResults.find(result => result.status === 'Finished');
    const completed: Race = {round,name:`${race.name} ${sprint ? 'Sprint' : 'Grand Prix'}`,...(sprint ? {sprintRace:true} : {}),country:race.country,results,fantasyResults,
      simulationVersion: 22, simulationSeed: `${sprintSeed}f1draft-${round}-${race.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}${this.raceSeasonSeedSuffix}`, processedLaps: [],
      winner:winner ? `${winner.name}${winner.fantasy ? ' (Your Team)' : ''}` : '—',fantasyPoints,
      qualifying:[...this.qualifyingResults],fantasyQualifying:[...this.fantasyQualifyingResults],
      q1:[...this.q1Results],q2:[...this.q2Results],q3:[...this.q3Results],weather:raceWeather.weatherSummary(sky),sky,weatherCalls,forecastUsed,raceEvents:[...raceEvents, ...this.appliedGridPenaltyEvents],overtakes,totalLaps:laps,driverMinds:minds,liveSnapshots};
    this.carryPowerUnitWearIntoRace(completed);
    // The live race works out its own passes from the positions on screen; drop the pre-calculated ones so nothing is counted or narrated twice.
    const preCalculatedPass = /completes an aggressive overtake|on-track overtakes across the field/i;
    completed.overtakes = 0;
    completed.raceEvents = (completed.raceEvents ?? []).filter(event => !preCalculatedPass.test(event));
    for (const snap of completed.liveSnapshots ?? []) snap.events = snap.events.filter(event => !preCalculatedPass.test(event));
    this.pendingRace = completed; this.liveRaceLap = 0; this.liveRaceActive = true; this.pwPitPaused = false; this.teamRadioMessages = []; this.pendingRaceDecision = null; this.handledRaceDecisionKeys = []; this.teamOrderDecisionMade = false; this.strategyPromptMade = false; this.strategyPlannerOpen = false;
    if (sprint) this.applySprintApproaches();
    if (fastForward) {
      // A simulated race is the same race, played in one go with your engineer making the calls.
      this.playRestOfRace();
      this.applyFinalSnapshotClassification(completed); this.pendingRace = null; this.liveRaceActive = false;
      if (sprint) { this.finishSprint(completed); return; }
      this.commitRace(completed);
      this.restoreRaceDaySubstitution();
      return;
    }
    this.activeTab = 'race'; this.liveRaceView = 'race'; this.save();
    this.toast = `${this.lowerLeague ? completed.name.replace('Grand Prix', sprint ? 'sprint race' : 'feature race') : completed.name} · on the grid · ${laps} laps`;
    setTimeout(() => this.toast = '', 3600);
    this.racePlaybackSpeed = this.savedPlaybackSpeed();
    this.autoRace();
  }

  /** Does this team stop now for other tyres because of the weather? Behind a Safety Car it decides at once, because the stop is cheap. */
  weatherStopFor(this: AppComponent, car: { tyre: string; fantasy: boolean; driver: { name: string; team?: string } }, i: { sky: string; lap: number; laps: number; isNeutralised: boolean; pitLoss: number; seed: string }): raceWeather.TyreCall | null {
    const roll = this.hashRandom(`weather-stop-${i.seed}-${car.driver.name}-${raceWeather.skyOn(i.sky, i.lap)}`);
    const calls = car.fantasy ? this.managerStat('raceCalls') : this.managerStatOf(car.driver.team ?? '', 'raceCalls');
    const reaction = Math.max(0, 1 + Math.floor(roll() * 3) - managerRules.weatherReaction(calls)), nerve = car.fantasy ? 1 : 0.75 + roll() * 0.5;
    return raceWeather.tyreChangeAfter(i.isNeutralised ? 0 : reaction, { sky: i.sky, lap: i.lap, laps: i.laps, tyre: car.tyre, pitLoss: i.pitLoss, nerve });
  }

  /**
   * Added to race-weekend random seeds (weather, qualifying, race) so each season has its own weather and race luck.
   * Empty in 2026, the first career season, so races already run there keep their seeds.
   */
  get raceSeasonSeedSuffix(): string { const self = this as unknown as AppComponent; return `${careerSeedSuffix(self.careerSaveId)}${self.seasonYear > 2026 ? `-${self.seasonYear}` : ''}`; }
  /** The real weather of the weekend: the chance of rain each day. */
  get trueWeekendForecast(): ForecastDay[] {
    const self = this as unknown as AppComponent;
    // A repeatable in-game forecast for this round. The calendar has no exact race dates,
    // so this intentionally avoids presenting the values as a live real-world forecast.
    const base = self.raceTemperatures[Math.max(0, Math.min(self.nextRound - 1, self.raceTemperatures.length - 1))] ?? 24;
    const random = self.hashRandom(`weather-${self.nextRound}-${self.nextRace.name}-f1draft${self.raceSeasonSeedSuffix}`);
    // Its own seeded stream, so the wind does not change the rain or the temperature.
    const gusts = self.hashRandom(`wind-${self.nextRound}-${self.nextRace.name}${self.raceSeasonSeedSuffix}`);
    const dayNames = ['Friday', 'Saturday', 'Sunday'];
    return dayNames.map((day, index) => {
      const rainChance = Math.round(random() * 75);
      const temperature = base + Math.round((random() - 0.5) * 6) - (rainChance >= 55 ? 2 : 0);
      const condition = rainChance >= 55 ? 'Rain showers' : rainChance >= 32 ? 'Partly cloudy' : rainChance >= 17 ? 'Cloudy' : 'Sunny';
      const icon = rainChance >= 55 ? '🌧️' : rainChance >= 32 ? '⛅' : rainChance >= 17 ? '☁️' : '☀️';
      return {day, icon, condition, temperature, rainChance, wind: raceWind.rollWind(gusts())};
    });
  }
}
