const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadTs } = require('./helpers/load-ts.cjs');

const profiles = loadTs('src/app/domain/circuit-profiles.ts');
const circuits = loadTs('src/app/domain/circuits.ts');
const environment = loadTs('src/app/domain/race-environment.ts');
const lapPace = loadTs('src/app/domain/lap-pace.ts');
const ts = require('./helpers/component-source.cjs').readComponentSource(path.join(__dirname, '../src/app/app.component.ts'));
const html = appTemplate();
const component = require('./helpers/component-source.cjs').readComponentSource('src/app/app.component.ts');
const seasons = loadTs('src/app/domain/start-seasons.ts');
const calendars = seasons.START_SEASON_YEARS.map(year => seasons.startSeason(year).races.map(race => ({ name: `${race.title}`, circuit: race.venue })));

test('every calendar race has its own circuit profile', () => {
  for (const calendar of calendars) {
    assert.ok(calendar.length >= 20, 'calendar found');
    for (const race of calendar) {
      const profile = profiles.circuitProfile(race.name, race.circuit);
      assert.notEqual(profile.key, 'default', `${race.name} uses the default profile`);
    }
    assert.equal(new Set(calendar.map(race => profiles.circuitProfile(race.name, race.circuit).key)).size, calendar.length, 'no two races share a profile');
  }
});

test('adjective race names find their circuits, and "Spanish" is not Spa', () => {
  // These used to fall through to the 57-lap, 88-second default.
  assert.equal(circuits.circuitRaceLaps('Belgian Grand Prix'), 44);
  assert.equal(circuits.circuitLapSeconds('Italian Grand Prix'), 81);
  assert.equal(circuits.circuitRaceLaps('Hungarian Grand Prix'), 70);
  assert.equal(circuits.circuitRaceLaps('Canadian Grand Prix'), 70);
  assert.equal(profiles.circuitProfile('Spanish Grand Prix').key, 'barcelona');
  assert.equal(profiles.circuitProfile('Austrian Grand Prix').key, 'austria');
  assert.equal(profiles.circuitProfile('Some Historic Grand Prix').key, 'default');
});

test('circuits differ in what they reward', () => {
  const monza = profiles.circuitProfile('Italian Grand Prix'), monaco = profiles.circuitProfile('Monaco Grand Prix');
  assert.ok(monza.power > 90 && monza.downforce < 20);
  assert.ok(monaco.downforce > 90 && monaco.power < 20);
  assert.ok(environment.passingFactor('Monaco Grand Prix') < environment.passingFactor('Italian Grand Prix'));
  assert.ok(profiles.circuitProfile('Bahrain Grand Prix').tyreWear > profiles.circuitProfile('Las Vegas Grand Prix').tyreWear);
  assert.deepEqual(profiles.circuitTraits(monza).slice(0, 1), ['Power circuit']);
  assert.ok(profiles.circuitTraits(monaco).includes('Hard to overtake'));
});

test('street circuits bring out the Safety Car more often', () => {
  const seededRolls = factor => { let safetyCars = 0; for (let i = 0; i < 1000; i++) { let n = 0; const draws = [i / 1000, 0.5]; const random = () => draws[n++]; if (environment.rollNeutralisation(random, 57, factor).type === 'SAFETY CAR') safetyCars++; } return safetyCars; };
  assert.equal(seededRolls(1), 80);
  assert.ok(seededRolls(1.8) > seededRolls(1) && seededRolls(1) > seededRolls(0.8));
});

test('a power car gains at Monza and a downforce car gains at Monaco', () => {
  const monza = profiles.circuitProfile('Italian Grand Prix'), monaco = profiles.circuitProfile('Monaco Grand Prix');
  const powerCar = { powerEdge: 0.8, downforceEdge: -0.5 }, downforceCar = { powerEdge: -0.5, downforceEdge: 0.8 };
  assert.ok(profiles.trackFitSeconds(powerCar, monza) < profiles.trackFitSeconds(downforceCar, monza));
  assert.ok(profiles.trackFitSeconds(downforceCar, monaco) < profiles.trackFitSeconds(powerCar, monaco));
  // Fit is a reshuffle worth tenths of a second, not seconds.
  for (const car of [powerCar, downforceCar]) for (const circuit of [monza, monaco]) assert.ok(Math.abs(profiles.trackFitSeconds(car, circuit)) <= 0.4);
});

test('car character comes from the engine supplier and chassis philosophy, and aero upgrades add downforce', () => {
  assert.equal(profiles.carCharacter('Williams').engineSupplier, 'Mercedes');
  assert.ok(profiles.carCharacter('Mercedes').powerEdge > profiles.carCharacter('Audi').powerEdge);
  assert.ok(profiles.carCharacter('McLaren').downforceEdge > profiles.carCharacter('Williams').downforceEdge);
  assert.ok(profiles.carCharacter('Cadillac', 3).downforceEdge > profiles.carCharacter('Cadillac', 0).downforceEdge);
  assert.deepEqual(profiles.carCharacter('Unknown Team'), { engineSupplier: '', powerEdge: 0, downforceEdge: 0 });
});

test('the engineer picks low wing for power circuits, high for downforce circuits and high in the rain', () => {
  const neutral = { powerEdge: 0, downforceEdge: 0 };
  assert.equal(profiles.recommendedWingLevel(neutral, profiles.circuitProfile('Las Vegas Grand Prix')), 'low');
  assert.equal(profiles.recommendedWingLevel(neutral, profiles.circuitProfile('Monaco Grand Prix')), 'high');
  assert.equal(profiles.recommendedWingLevel(neutral, profiles.circuitProfile('Australian Grand Prix')), 'medium');
  assert.equal(profiles.recommendedWingLevel(neutral, profiles.circuitProfile('Australian Grand Prix'), 80), 'high');
  // Low wing wears tyres faster; high wing is gentler.
  assert.ok(profiles.WING_SETUPS.low.tyreWear > 1 && profiles.WING_SETUPS.high.tyreWear < 1);
});

test('hard-wearing circuits age tyres faster, so a two-stop can win there and never at Monaco', () => {
  const stops = name => { const p = profiles.circuitProfile(name); return lapPace.compareStopCounts(p.laps, p.pitLoss + 1.6, p.tyreWear).quicker; };
  assert.equal(stops('Barcelona-Catalunya Grand Prix'), 2);
  assert.equal(stops('Monaco Grand Prix'), 1);
  assert.equal(stops('Las Vegas Grand Prix'), 1);
  assert.ok(lapPace.compoundWear(20 * 1.8, 'Medium') > lapPace.compoundWear(20, 'Medium'));
});

test('the race engine and qualifying use track fit, circuit wear, Safety Car risk and wing level', () => {
  assert.match(ts, /const paceRating = lapPace\.paceRating\(driver\.rating, rivalTeamRating, reliability\) - \(this\.rivalLapTimeAdjustment\(driver\.name\) \+ setup\.fit\) \/ 0\.035;/);
  assert.match(ts, /- \(this\.driverLapTimeAdjustment\(driver\.name\) \+ setup\.fit\) \/ 0\.035;/);
  assert.match(ts, /raceEnvironment\.rollNeutralisation\(random,laps,circuit\.safetyCar\)/);
  assert.match(ts, /const raceTemperatureWear = lapPace\.trackTemperatureFactor\(sundayForecast\.temperature\) \* circuit\.tyreWear;/);
  assert.match(ts, /const wetGripPenalty = raceWeather\.wetGripLoss\(entry\.tyre, wet, wetWeatherSkill, entry\.wetSetup\) \+ /);
  assert.match(ts, /lapPace\.compareStopCounts\(laps, pitBaseLoss \+ 1\.6, entryWear\(entry\)\)/);
  assert.doesNotMatch(ts, /random\(\) < 0\.27 \? 2 : 1/);
  // Friday practice gains come on top of the setup gain (GPD-38).
  assert.match(ts, /- \(this\.trackFitFor\(team\.name, false\) - lapPace\.setupGain\(this\.teamFeedback\(team\.name\)\) - this\.rivalPracticeGain\(team\.name, 'qualifying'\)\) \/ \.035;/);
  assert.match(ts, /- \(this\.trackFitFor\(this\.playerEntryTeamName\(driverName\), true\) - lapPace\.setupGain\(this\.teamFeedback\(this\.playerEntryTeamName\(driverName\)\)\) - this\.practiceGainFor\(driverName, 'qualifying'\)\) \/ \.035;/);
  assert.match(ts, /const circuitWear = liveCircuit\.tyreWear \* liveWing\.tyreWear \* heatWear \* hurt\.tyreWear \* this\.partsTyreWear\(entry\.fantasy \? this\.playerEntryTeamName\(entry\.name\) : entry\.team\);/);
});

test('the player chooses a wing level before qualifying; it is saved and resets after each race', () => {
  assert.match(ts, /wingLevelChoice: WingLevelChoice = 'auto';/);
  assert.match(ts, /get wingLevelLocked\(\): boolean \{ return this\.liveRaceActive \|\| this\.qualifyingStage > 0 \|\| this\.qualifyingRound === this\.nextRound; \}/);
  assert.match(ts, /if \(this\.wingLevelLocked\) \{\n\s*this\.toast = 'Parc fermé/);
  assert.match(ts, /this\.wingLevelChoice = 'auto';\n\s*this\.completedRaces = \[\.\.\.this\.completedRaces, archivedRace\];/);
  assert.match(ts, /this\.wingLevelChoice = restoreSaved\.wingLevelChoice\(parsed\);/);
  const restore = loadTs('src/app/domain/save-restore.ts');
  const restoreSaved = restore.restoreSaved ?? restore.default ?? Object.values(restore).find(value => value && typeof value.wingLevelChoice === 'function');
  assert.equal(restoreSaved.wingLevelChoice({ wingLevelChoice: 'low' }), 'low');
  assert.equal(restoreSaved.wingLevelChoice({ wingLevelChoice: 'rocket' }), 'auto');
});

test('the race weekend screen shows the circuit profile, car fit and wing-level buttons', () => {
  assert.match(html, /class="ui-card race-circuit" \*ngIf="!weekendMode\(\) && draftComplete && !seasonComplete"/);
  assert.match(html, /\*ngFor="let meter of nextCircuitMeters"/);
  assert.match(html, /\{\{ playerCarFitSummary \}\}/);
  assert.match(html, /\*ngFor="let option of wingLevelOptions"[^>]*\[disabled\]="wingLevelLocked" \(click\)="setWingLevel\(option\.key\)"/);
  assert.match(ts, /const setupEvent=events\.find\(e=>e\.startsWith\('SETUP: '\)\)/);
});

test('the planner stops a one-stop on the quickest lap for the start tyre unless the player sets one', () => {
  const monza = profiles.circuitProfile('Italian Grand Prix');
  const onMediums = lapPace.bestOneStopLap(monza.laps, monza.tyreWear, 'Medium');
  const onSofts = lapPace.bestOneStopLap(monza.laps, monza.tyreWear, 'Soft');
  assert.ok(onSofts < onMediums, 'Softs come in earlier than Mediums');
  assert.ok(onMediums >= 8 && onMediums <= monza.laps - 5);
  assert.match(ts, /const fallback = lapPace\.bestOneStopLap\(this\.strategyRaceLaps, this\.strategyWearFactor, startTyre\);/);
});
