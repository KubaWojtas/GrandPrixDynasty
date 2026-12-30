const test = require('node:test');
const assert = require('node:assert/strict');
const { newCareer, startNextRace } = require('./helpers/real-game.cjs');

/** A career with one chassis package fitted, whose tyre wear is set by the test. Everything else stays equal. */
function careerWithWear(wear) {
  const game = newCareer('Williams', 7, 2027);
  const pack = game.developmentPackages.find(item => item.id === 'tyre-friendly');
  pack.tyreWearMultiplier = wear;
  game.careerPackages.chassis = pack.id;
  return game;
}

function liveRace(wear) {
  const game = careerWithWear(wear);
  startNextRace(game, false);
  for (let lap = 0; lap < 40 && game.liveRaceLap < 6; lap++) { game.pendingRaceDecision = null; game.nextRaceLap(); }
  game.pendingRaceDecision = null;
  return game;
}

test('a car package that saves tyres keeps your tyres in better condition in the live race', () => {
  const kind = liveRace(0.8), hard = liveRace(1.25);
  const cars = game => game.liveRaceLapSnapshot.entries;
  for (const car of cars(kind).filter(entry => entry.fantasy)) {
    const other = cars(hard).find(entry => entry.name === car.name);
    assert.equal(car.tyreAge, other.tyreAge);
    assert.ok(car.tyreConditionPercent > other.tyreConditionPercent, `${car.tyreConditionPercent} against ${other.tyreConditionPercent}`);
  }
});

test('your car package does not change the wear of a rival', () => {
  const kind = liveRace(0.8), hard = liveRace(1.25);
  const race = kind.pendingRace, rival = kind.liveRaceLapSnapshot.entries.find(entry => !entry.fantasy);
  assert.equal(kind.raceTyreWear(race, rival), hard.raceTyreWear(race, rival));
  const own = kind.liveRaceLapSnapshot.entries.find(entry => entry.fantasy);
  assert.ok(kind.raceTyreWear(race, own) < hard.raceTyreWear(race, own));
});

test('a simulated race counts the tyre wear of your car package', () => {
  // The live race starts from the simulated one, so its first laps hold the simulated times.
  const time = wear => {
    const game = careerWithWear(wear);
    startNextRace(game, false);
    return game.pendingRace.liveSnapshots[7].entries.filter(entry => entry.fantasy).reduce((sum, entry) => sum + entry.elapsedSeconds, 0);
  };
  const kind = time(0.8), hard = time(1.25);
  assert.ok(kind < hard, `${kind} against ${hard}`);
});

test('the race plan counts the tyre wear of your car package', () => {
  const ratio = careerWithWear(1.2).strategyWearFactor / careerWithWear(1).strategyWearFactor;
  assert.ok(Math.abs(ratio - 1.2) < 1e-9, String(ratio));
});
