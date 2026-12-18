const test = require('node:test');
const assert = require('node:assert/strict');
const { newCareer, startNextRace } = require('./helpers/real-game.cjs');
const nameOf = asset => asset.displayName || asset.name;
const ruleOut = (game, seat) => {
  const driverName = nameOf(game.fantasyDriverAssets[seat]);
  game.driverHealthStatuses[driverName] = { driverName, condition: 'injury', severity: 'major', roundsRemaining: 3, lapPenalty: 0.42, startedYear: 2026, startedRound: 1, note: '' };
};

test('a team without money can still cover an injured driver and race', () => {
  const game = newCareer('Haas', 1);
  game.careerBudget = 300_000;
  ruleOut(game, 0);
  game.selectedReserveSubstitutionSeat = 0;
  game.driverUnavailableConfirmed = true;
  game.substituteReserveForRace();
  assert.ok(game.raceDaySubstitution);
  assert.ok(game.careerBudget >= 0);
  startNextRace(game, true);
  assert.equal(game.completedRaces.length, 1);
});

test('your second driver is never ruled out while the first one is', () => {
  const game = newCareer('Haas', 1);
  const [first, second] = game.fantasyDriverAssets.map(nameOf);
  let injuries = 0;
  for (let round = 1; round <= 4000; round++) {
    game.driverHealthStatuses = {};
    ruleOut(game, 0);
    game.processDriverHealthAfterRace({ round, name: 'Test', results: [], fantasyResults: [{ name: first }, { name: second }], raceEvents: [] });
    if (game.driverHealthStatuses[second]) injuries++;
    assert.equal(game.isDriverMedicallyUnavailable(second), false);
  }
  assert.ok(injuries > 20, `the second driver can still pick up smaller problems (${injuries})`);
});
