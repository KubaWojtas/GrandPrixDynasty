const test = require('node:test');
const assert = require('node:assert/strict');
const { newCareer } = require('./helpers/real-game.cjs');

test('an open sponsor question after the last race does not lock the winter', () => {
  const game = newCareer('Haas', 1);
  for (const offer of [...game.sponsorOffers]) if (game.canSignSponsor(offer)) game.sponsorContracts.push({ ...offer, satisfaction: 10 });
  assert.ok(game.sponsorContracts.length > 0);
  game.driverRivalry = 90;
  game.completedRaces = Array.from({ length: game.seasonRaceCount }, (_, index) => ({ round: index + 1, name: 'Test', results: [], fantasyResults: [], raceEvents: [] }));
  assert.ok(game.seasonComplete);
  game.continueAfterSeasonAwards();
  assert.ok(game.offseasonActive);
  for (let days = 0; game.offseasonActive && days < 40; days++) {
    if (game.pendingDepartmentDispute) game.resolveDepartmentDispute('balanced');
    game.advanceCareerDays(1);
  }
  assert.equal(game.seasonYear, 2027);
});
