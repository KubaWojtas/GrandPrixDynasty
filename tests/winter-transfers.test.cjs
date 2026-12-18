const test = require('node:test');
const assert = require('node:assert/strict');
const { newCareer } = require('./helpers/real-game.cjs');

const finishSeason = game => { game.completedRaces = Array.from({ length: game.seasonRaceCount }, (_, index) => ({ round: index + 1, name: 'Test', results: [], fantasyResults: [], raceEvents: [] })); };
const agree = (game, driver, years) => {
  game.startMarketNegotiation(driver);
  assert.equal(game.marketNegotiationDriverId, driver.id, game.toast);
  game.marketNegotiationYears = years;
  for (let round = 0; round < 6 && game.marketNegotiationStep !== 'ready'; round++) {
    if (game.marketNegotiationStep === 'counter') game.acceptMarketCounteroffer();
    else { game.marketNegotiationOfferAnnual = Math.round(game.marketAgentAsk(driver) * 1.3); game.submitMarketNegotiationOffer(); }
  }
  game.marketNegotiationYears = years;
  assert.ok(game.marketNegotiationCanComplete(driver), game.marketNegotiationMessage);
  game.completeMarketNegotiation();
};
const playWinter = game => {
  for (let days = 0; game.offseasonActive && days < 40; days++) {
    if (game.pendingDepartmentDispute) game.resolveDepartmentDispute('balanced');
    game.advanceCareerDays(1);
  }
};

test('a free agent signed in the winter races for you in the new season, for the whole contract', () => {
  const game = newCareer('Haas', 1);
  finishSeason(game);
  game.continueAfterSeasonAwards();
  assert.ok(game.offseasonActive);
  const seat = game.suggestedDriverSuccessionSeat(), driver = game.careerDriverMarket.find(item => item.currentTeam === 'Free Agent' && !game.marketDriverRefusal(item, seat));
  const contracted = game.careerDriverMarket.find(item => item.currentTeam !== 'Free Agent' && item.currentTeam !== 'Haas');
  assert.ok(game.canOpenMarketTalks(driver) && !game.canOpenMarketTalks(contracted));
  agree(game, driver, 1);
  const names = () => game.fantasyDriverAssets.map(asset => asset.displayName || asset.name);
  assert.ok(!names().includes(driver.name), 'the old season keeps its line-up');
  playWinter(game);
  assert.equal(game.seasonYear, 2027);
  assert.ok(names().includes(driver.name), JSON.stringify(game.preContractAgreements));
  assert.equal(new Set(names()).size, 2);
  assert.equal(game.driverContracts[driver.name].racesRemaining, game.seasonRaceCount);
  assert.equal(game.careerDriverMarket.filter(item => item.name === driver.name).length, 0);
});

test('scouts can be hired in the winter, and the calendar message follows the days', () => {
  const game = newCareer('Haas', 1);
  finishSeason(game);
  game.continueAfterSeasonAwards();
  const scout = game.scoutCandidates[0];
  assert.ok(game.canHireScout(scout));
  game.hireScout(scout);
  assert.equal(game.careerScouts.length, 1);
  const started = game.calendarAdvanceNotice;
  game.advanceCareerDays(1);
  assert.notEqual(game.calendarAdvanceNotice, started);
});

test('the final tables show real positions, your own team and drivers included', () => {
  const game = newCareer('Williams', 1);
  const all = [...game.constructors.filter(team => team.name !== 'Williams').flatMap(team => team.drivers.map(driver => ({ name: driver.name, team: team.name, points: 10, position: 1, status: 'Finished' })))];
  game.completedRaces = [{ round: 1, name: 'Test', results: all, fantasyResults: game.fantasyDriverAssets.map(asset => ({ name: asset.displayName || asset.name, team: 'Williams', points: 0, position: 22, status: 'Finished' })), fantasyPoints: 0, raceEvents: [] }];
  assert.deepEqual(game.careerHqDriverLeaderboard.filter(row => row.fantasy).map(row => row.position), [21, 22]);
  assert.deepEqual(game.finalConstructorRows.map(row => row.position), [1, 2, 3, 4, 5, 11]);
});

test('after a pre-contract with another team the two drivers swap seats and nobody is listed twice', () => {
  const game = newCareer('Haas', 1), seat = game.suggestedDriverSuccessionSeat(), outgoing = game.fantasyDriverAssets[seat].displayName || game.fantasyDriverAssets[seat].name;
  const driver = game.careerDriverMarket.find(item => game.isPreContractTarget(item) && item.currentTeam !== 'Haas' && !game.marketDriverRefusal(item, seat)), team = driver.currentTeam;
  game.preContractAgreements = [{ id: 'test', driverId: driver.id, driverName: driver.name, sourceTeam: team, seat, annualSalary: 1000000, years: 2, role: 'equal', bonusPct: 0, target: 'points', exitClause: 'none', signingBonus: 1000, agreedYear: 2026, effectiveYear: 2027, status: 'pending' }];
  game.seasonYear = 2027;
  game.applyPreContractAgreements();
  assert.equal(game.preContractAgreements[0].status, 'completed');
  assert.equal(game.driverContracts[driver.name].racesRemaining, 2 * game.seasonRaceCount);
  assert.deepEqual(game.careerDriverMarket.filter(item => item.name === outgoing).map(item => item.currentTeam), [team]);
  assert.ok(game.constructors.find(item => item.name === team).drivers.some(item => item.name === outgoing));
});

test('the table of a finished season keeps the teams drivers raced for, whatever happens in the winter', () => {
  const game = newCareer('Williams', 1), [from, to] = game.constructors.filter(team => team.name !== 'Williams'), mover = from.drivers[0];
  const race = round => ({ round, name: 'Test', results: [{ name: mover.name, team: from.name, points: 25, position: 1, status: 'Finished' }], fantasyResults: [], fantasyPoints: 0, raceEvents: [] });
  game.completedRaces = [race(1)];
  const swap = () => { const other = to.drivers[0]; to.drivers = [{ ...mover, team: to.name }, to.drivers[1]]; from.drivers = [{ ...other, team: from.name }, from.drivers[1]]; };
  swap();
  const row = () => game.driverStandings.find(item => item.name === mover.name);
  assert.deepEqual([row().team, row().points], [to.name, 25]);
  game.completedRaces = Array.from({ length: game.seasonRaceCount }, (_, index) => race(index + 1));
  assert.equal(row().team, from.name);
});
