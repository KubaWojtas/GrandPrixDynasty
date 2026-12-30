// The estimate for the next race counts every cost that a race weekend always books.
const test = require('node:test');
const assert = require('node:assert/strict');
const { newCareer } = require('./helpers/real-game.cjs');

test('the estimated costs of a race are the costs that are booked', () => {
  for (const team of ['Haas', 'Williams', 'Ferrari']) {
    const game = newCareer(team, 5, 2027), estimate = game.projectedNextRaceKnownCosts;
    const before = game.careerTotalExpenses;
    game.settleRaceFinances({ name: 'Bahrain Grand Prix', round: 1, fantasyResults: [] });
    // Salaries are paid in a step of their own.
    assert.equal(game.careerTotalExpenses - before + game.projectedNextRacePayroll, estimate, team);
    for (const { label } of game.careerTransactions) assert.doesNotMatch(label, /Grand Prix Grand Prix/);
  }
});
