const test = require('node:test');
const assert = require('node:assert/strict');
const { newCareer, startNextRace } = require('./helpers/real-game.cjs');

/** A career with as many new suspensions as the test asks for, which only change the tyre wear. */
function careerWithParts(count) {
  const game = newCareer('Williams', 7, 2027);
  game.carParts.Williams = Array.from({ length: count }, () => ({ part: 'suspension', seconds: 0, reliability: 0, kg: 0 }));
  return game;
}

function liveRace(count) {
  const game = careerWithParts(count);
  startNextRace(game, false);
  for (let lap = 0; lap < 40 && game.liveRaceLap < 6; lap++) { game.pendingRaceDecision = null; game.nextRaceLap(); }
  game.pendingRaceDecision = null;
  return game;
}

test('a suspension that saves tyres keeps your tyres in better condition in the live race', () => {
  const kind = liveRace(6), hard = liveRace(0);
  const cars = game => game.liveRaceLapSnapshot.entries;
  for (const car of cars(kind).filter(entry => entry.fantasy)) {
    const other = cars(hard).find(entry => entry.name === car.name);
    assert.equal(car.tyreAge, other.tyreAge);
    assert.ok(car.tyreConditionPercent > other.tyreConditionPercent, `${car.tyreConditionPercent} against ${other.tyreConditionPercent}`);
  }
});

test('your suspension does not change the wear of a rival, his own does', () => {
  const kind = liveRace(6), hard = liveRace(0);
  const race = kind.pendingRace, rival = kind.liveRaceLapSnapshot.entries.find(entry => !entry.fantasy);
  assert.equal(kind.raceTyreWear(race, rival), hard.raceTyreWear(race, rival));
  kind.carParts[rival.team] = [];
  const before = kind.raceTyreWear(race, rival);
  kind.carParts[rival.team] = [{ part: 'suspension', seconds: 0, reliability: 0, kg: 0 }];
  assert.ok(kind.raceTyreWear(race, rival) < before);
  const own = kind.liveRaceLapSnapshot.entries.find(entry => entry.fantasy);
  assert.ok(kind.raceTyreWear(race, own) < hard.raceTyreWear(race, own));
});

test('a simulated race counts the tyre wear of your suspension', () => {
  // The live race starts from the simulated one, so its first laps hold the simulated times.
  const time = count => {
    const game = careerWithParts(count);
    startNextRace(game, false);
    return game.pendingRace.liveSnapshots[7].entries.filter(entry => entry.fantasy).reduce((sum, entry) => sum + entry.elapsedSeconds, 0);
  };
  const kind = time(6), hard = time(0);
  assert.ok(kind < hard, `${kind} against ${hard}`);
});

test('the race plan counts the tyre wear of your suspension', () => {
  const ratio = careerWithParts(2).strategyWearFactor / careerWithParts(0).strategyWearFactor;
  assert.ok(Math.abs(ratio - 0.9409) < 1e-9, String(ratio));
});
