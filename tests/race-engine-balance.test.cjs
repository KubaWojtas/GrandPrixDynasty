const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadTs } = require('./helpers/load-ts.cjs');

const lapPace = loadTs('src/app/domain/lap-pace.ts');
const ts = require('./helpers/component-source.cjs').readComponentSource(path.join(__dirname, '../src/app/app.component.ts'));
const sim = ts.slice(ts.indexOf('  simulateRace(fastForward = false): void {'), ts.indexOf('  toggleStrategyPlanner(): void {'));

const lapParts = { baseLap: 90, paceAdvantage: 0, fuelEffect: 0, compoundPace: 0, tyreDegradation: 0, wetGripPenalty: 0, gridTraffic: 0,
  launchEffect: 0, trafficPenalty: 0, consistencyNoise: 0, smallMistake: 0, lockupPenalty: 0, safetyCarPace: 0, passGain: 0 };

test('laps behind the Safety Car and under a VSC are slower than racing laps', () => {
  const green = lapPace.composeLapTime(lapParts);
  const safetyCar = lapPace.composeLapTime({ ...lapParts, safetyCarPace: lapPace.neutralisationPace(90, true, 'SAFETY CAR') });
  const vsc = lapPace.composeLapTime({ ...lapParts, safetyCarPace: lapPace.neutralisationPace(90, true, 'VIRTUAL SAFETY CAR') });
  assert.ok(safetyCar > vsc && vsc > green, `expected SC ${safetyCar} > VSC ${vsc} > green ${green}`);
  assert.equal(lapPace.neutralisationPace(90, false, 'SAFETY CAR'), 0);
});

test('the field closes up behind the Safety Car without changing the order', () => {
  const cars = [{ n: 'C', t: 130 }, { n: 'A', t: 100 }, { n: 'B', t: 112 }, { n: 'D', t: 130.3 }];
  lapPace.closeUpBehindSafetyCar(cars, car => car.t, (car, value) => { car.t = value; });
  const order = [...cars].sort((a, b) => a.t - b.t);
  assert.deepEqual(order.map(car => car.n), ['A', 'B', 'C', 'D']);
  assert.deepEqual(order.map(car => +car.t.toFixed(1)), [100, 100.8, 101.6, 102.4]);
  assert.match(sim, /if \(isNeutralised && neutralisationType === 'SAFETY CAR'\) \{\n\s*lapPace\.closeUpBehindSafetyCar/);
  assert.match(ts, /if \(neutralised && !virtualSafetyCar\) \{\n\s*lapPace\.closeUpBehindSafetyCar/);
});

test('each dry compound is quickest for its own stint length', () => {
  assert.equal(lapPace.bestCompoundForStint(12), 'Soft');
  assert.equal(lapPace.bestCompoundForStint(26), 'Medium');
  assert.equal(lapPace.bestCompoundForStint(38), 'Hard');
  // Softs wear fastest and Hards slowest.
  assert.ok(lapPace.compoundWear(20, 'Soft') > lapPace.compoundWear(20, 'Medium'));
  assert.ok(lapPace.compoundWear(20, 'Medium') > lapPace.compoundWear(20, 'Hard'));
  // Worn tyres also lose grip, in the planner as in the race, so high-wear circuits are two-stop races.
  assert.ok(lapPace.tyreLapLoss('Medium', 30) > lapPace.compoundWear(30, 'Medium'));
  assert.equal(lapPace.compareStopCounts(66, 22, 1.86).quicker, 2, 'Barcelona on a warm day');
  assert.equal(lapPace.compareStopCounts(53, 24, 0.99).quicker, 1, 'Monza');
  // A long stint on Softs is no longer free speed.
  assert.ok(lapPace.stintCost('Soft', 30) > lapPace.stintCost('Medium', 30) + 5);
  assert.match(sim, /tyreDegradation\(\{tyreAge:entry\.tyreAge,tyreIsWet,trackTemperatureFactor,tyreWearFactor,tyre:entry\.tyre\}\)/);
  assert.match(ts, /const degradation = lapPace\.compoundWear\(tyreAge \* paceWearFactor \* tyreWearFactor \* circuitWear, tyre\)/);
});

test('dry races use at least two compounds, and a chosen start tyre is kept', () => {
  assert.deepEqual(lapPace.planDryCompounds([28, 29]), ['Medium', 'Hard']);
  assert.deepEqual(lapPace.planDryCompounds([14, 15, 16]), ['Soft', 'Soft', 'Medium']);
  assert.deepEqual(lapPace.planDryCompounds([28, 29], 'Soft'), ['Soft', 'Hard']);
  assert.deepEqual(lapPace.planDryCompounds([57]), ['Hard']);
  assert.match(sim, /: lapPace\.planDryCompounds\(stints, entry\.fantasy \? entry\.tyre as lapPace\.DryCompound : undefined, entryWear\(entry\)\);/);
  assert.match(sim, /this\.withTwoDryCompounds\(\[entry\.tyre as lapPace\.DryCompound, \.\.\.planTyres\.slice\(0, stints\.length - 1\)\], stints\[stints\.length - 1\]\)/);
});

test('each career, and each season in it, has its own race-weekend luck', () => {
  assert.match(ts, /get raceSeasonSeedSuffix\(\): string \{ return `\$\{careerSeedSuffix\(this\.careerSaveId\)\}\$\{this\.seasonYear > 2026 \? `-\$\{this\.seasonYear\}` : ''\}`; \}/);
  for (const seed of ['race-engine-stage3-', 'stage70-pitwall-', 'qualifying-session-', '-realistic', '-fantasy-realistic', '-f1draft']) {
    assert.match(ts, new RegExp(`${seed.replace(/[-]/g, '\\-')}[^\`]*\\$\\{this\\.raceSeasonSeedSuffix\\}\``), seed);
  }
});

test('player and rival cars get the same qualifying spread', () => {
  assert.match(ts, /\(fantasyRandom\(\)-\.5\)\*\(QUALIFYING_LAP_SPREAD \+ qualifyingWeatherNoise\)/);
  assert.match(ts, /\(random\(\)-\.5\)\*\(QUALIFYING_LAP_SPREAD \+ qualifyingWeatherNoise\)/);
  assert.match(ts, /const QUALIFYING_LAP_SPREAD = 0\.3;/);
});
