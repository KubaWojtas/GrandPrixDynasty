const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { newCareer, startNextRace } = require('./helpers/real-game.cjs');

/** A live race a few laps in, with the pit pop-up open for the first of your cars. */
function openPitPopup() {
  const game = newCareer('Williams', 7, 2027);
  startNextRace(game, false);
  for (let lap = 0; lap < 40 && game.liveRaceLap < 8; lap++) { game.pendingRaceDecision = null; game.nextRaceLap(); }
  game.pendingRaceDecision = null;
  const car = game.strategyPlannerDrivers[0];
  game.pwOpenPit(car.name);
  return { game, car };
}

test('the pit options stay the same objects while nothing changes, so a button survives a press', () => {
  const { game } = openPitPopup();
  const before = game.strategyPlannerOptions, after = game.strategyPlannerOptions;
  assert.ok(before.length >= 4);
  before.forEach((option, i) => assert.equal(after[i], option));
});

test('pressing the mouse does not refresh the page', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'src', 'app', 'app.component.ts'), 'utf8');
  assert.doesNotMatch(source, /@HostListener\('window:pointerdown'/);
  assert.match(source, /runOutsideAngular\(\(\) => window\.addEventListener\('pointerdown'/);
});

for (const key of ['stay', 'pit', 'undercut', 'overcut']) test(`choosing "${key}" in the pit pop-up closes it`, () => {
  const { game, car } = openPitPopup();
  const stops = car.pitStops;
  game.applyStrategyPlan(game.strategyPlannerOptions.find(option => option.key === key));
  assert.equal(game.strategyPlannerOpen, false);
  const now = game.liveRaceLapSnapshot.entries.find(entry => entry.name === car.name);
  if (key === 'pit' || key === 'undercut') assert.equal(now.tyreAge, 0); else assert.equal(now.pitStops, stops);
});
