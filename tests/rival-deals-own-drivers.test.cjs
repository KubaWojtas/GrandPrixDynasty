// What happens to your own drivers when a rival wants them: they really move, and the game does not contradict itself.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { newCareer } = require('./helpers/real-game.cjs');

const nameOf = asset => asset.displayName || asset.name;
/** His contract ends this season, a rival makes an offer and you do not match it. */
function losesTo(game, asset, rival) {
  game.leavesAtSeasonEnd(asset);
  delete game.contractState(asset).departureAcceptedYear;
  game.offerToMatch(asset, rival, 'test-offer');
  game.driverLeavesForRival(game.pendingTalkFor(nameOf(asset)));
}
function playToNextYear(game) {
  const year = game.seasonYear;
  game.simulateFullSeason();
  for (const driver of game.undecidedDriverContracts()) game.toggleDriverDeparture(driver);
  game.simulateFullSeason();
  assert.ok(game.seasonComplete, game.toast);
  game.beginCareerOffseason();
  for (let i = 0; i < 60 && game.seasonYear === year; i++) { if (game.pendingDepartmentDispute) game.resolveDepartmentDispute('balanced'); game.advanceCareerDays(60); }
  assert.equal(game.seasonYear, year + 1, game.toast);
}
const everybodyHasOneSeat = game => {
  const names = game.constructors.flatMap(team => team.drivers.map(driver => driver.name));
  assert.equal(names.length, game.constructors.length * 2);
  assert.equal(new Set(names).size, names.length);
};

test('a driver who signs with a rival races for that rival next season', () => {
  const game = newCareer('Williams', 14, 2027);
  game.careerBudget = 500_000_000;
  const asset = game.fantasyDriverAssets[0], name = nameOf(asset);
  losesTo(game, asset, 'Ferrari');
  playToNextYear(game);
  assert.ok(!game.fantasyDriverAssets.some(item => nameOf(item) === name));
  assert.ok(game.constructors.find(team => team.name === 'Ferrari').drivers.some(driver => driver.name === name));
  assert.equal(game.careerDriverMarket.find(driver => driver.name === name).currentTeam, 'Ferrari');
  assert.ok(!game.agentTalks.rivalDeals.some(deal => deal.driver === name));
  everybodyHasOneSeat(game);
});

test('he also joins the rival when you signed his successor from another team', () => {
  const game = newCareer('Williams', 15, 2027);
  game.careerBudget = 500_000_000;
  const asset = game.fantasyDriverAssets[0], name = nameOf(asset);
  losesTo(game, asset, 'Ferrari');
  const source = game.constructors.find(team => team.name === 'Haas'), target = game.careerDriverMarket.find(driver => driver.name === source.drivers[0].name);
  game.preContractAgreements = [{ id: 'successor', driverId: target.id, driverName: target.name, sourceTeam: 'Haas', seat: 0, effectiveYear: 2028, years: 2, annualSalary: 5_000_000, signingBonus: 0, bonusPaid: true, bonusPct: 0, role: 'equal', target: 'points', exitClause: 'none', status: 'pending', signedYear: 2027 }];
  playToNextYear(game);
  assert.equal(nameOf(game.fantasyDriverAssets[0]), target.name);
  assert.ok(game.constructors.find(team => team.name === 'Ferrari').drivers.some(driver => driver.name === name));
  everybodyHasOneSeat(game);
});

test('you cannot take back the departure of a driver who signed with a rival', () => {
  const game = newCareer('Williams', 14, 2027), [first, second] = game.fantasyDriverAssets;
  losesTo(game, first, 'Ferrari');
  game.toggleDriverDeparture(first);
  assert.ok(game.departureAccepted(first));
  assert.match(game.toast, /has agreed to join Ferrari next season/);
  // Without a deal you can still change your mind.
  game.toggleDriverDeparture(second); assert.ok(game.departureAccepted(second));
  game.toggleDriverDeparture(second); assert.ok(!game.departureAccepted(second));
  // An older save can hold the deal without the departure: then you can still let him go.
  delete game.contractState(first).departureAcceptedYear;
  game.toggleDriverDeparture(first); assert.ok(game.departureAccepted(first));
  const page = fs.readFileSync(path.join(__dirname, '../src/app/pages/contracts.component.html'), 'utf8');
  assert.match(page, /\*ngIf="!g\.driverReleased\(driver\) && !g\.leavesForRival\(driver\)"/);
});

test('a rival waits until the option in a contract is decided', () => {
  const game = newCareer('Williams', 14, 2027), asset = game.fantasyDriverAssets[0], name = nameOf(asset);
  game.racesLeftThisSeason = () => 3;
  for (const driver of game.fantasyDriverAssets) { game.leavesAtSeasonEnd(driver); delete game.contractState(driver).departureAcceptedYear; }
  game.contractState(game.fantasyDriverAssets[1]).departureAcceptedYear = 2027;
  const hash = game.hash; game.hash = function (text) { return text.includes('|round-') ? 0 : hash.call(this, text); };
  for (const option of ['team', 'driver', 'performance']) {
    game.contractState(asset).contractOption = option;
    game.checkRivalOffersForYourDrivers();
    assert.equal(game.pendingTalkFor(name), undefined, option);
  }
  game.contractState(asset).contractOption = 'none';
  game.checkRivalOffersForYourDrivers();
  assert.equal(game.pendingTalkFor(name)?.kind, 'match', 'after that the offer can come');
});

test('a stand-in for one race does not break the promise about a teammate', () => {
  for (const seat of [0, 1]) {
    const game = newCareer('Williams', 14, 2027), [driver, idol] = game.fantasyDriverAssets.map(nameOf);
    const own = game.fantasyDriverAssets[seat], promise = { driver, idol, startYear: 2027, untilYear: 2028 };
    game.agentTalks.promises = [promise];
    game.fantasyRoster = game.fantasyRoster.map(asset => asset === own ? { ...asset, name: 'Stand In', displayName: 'Stand In' } : asset);
    game.raceDaySubstitution = { seat, reserveName: 'Stand In', originalAsset: own };
    const loyalty = game.driverRelation(driver).loyalty;
    game.checkTeammatePromises();
    assert.deepEqual(game.agentTalks.promises, [promise]);
    assert.equal(game.driverRelation(driver).loyalty, loyalty);
  }
});
