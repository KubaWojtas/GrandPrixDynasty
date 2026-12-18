const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer } = require('./helpers/real-game.cjs');
const { marketMatchingSeats } = loadTs('src/app/domain/market-seats.ts');
const entry = (name, currentTeam, racesRemaining = 10) => ({ name, currentTeam, racesRemaining });

test('a driver has one market entry, and it names the team they race for', () => {
  const market = marketMatchingSeats([entry('A', 'Red', 5), entry('A', 'Blue', 8), entry('B', 'Free Agent', 0)], new Map([['A', 'Blue'], ['B', 'Red']]), new Set());
  assert.deepEqual(market, [entry('A', 'Blue', 8), entry('B', 'Red', 0)]);
});

test('a driver without a seat is a free agent, unless they are injured and coming back', () => {
  const market = marketMatchingSeats([entry('A', 'Red'), entry('B', 'Red'), entry('C', 'Retired')], new Map(), new Set(['B']));
  assert.deepEqual(market.map(driver => driver.currentTeam), ['Free Agent', 'Red', 'Retired']);
});

test('swapping a driver with a rival leaves nobody looking free while they race', () => {
  const game = newCareer('Williams', 3);
  game.careerBudget = 500_000_000;
  const outgoing = game.fantasyDriverAssets[0].displayName || game.fantasyDriverAssets[0].name;
  // A leftover entry of your own driver, as older transfers could leave behind.
  game.careerDriverMarket.push({ id: 'left-behind', name: outgoing, rating: 85, potential: 88, currentTeam: 'Free Agent', annualSalary: 5_000_000, signingBonus: 1, racesRemaining: 0 });
  const target = game.careerDriverMarket.find(driver => driver.currentTeam === 'Ferrari');
  game.marketDriverRefusal = () => ''; // this test is about the swap, not about who wants to come
  game.signMarketDriver(target, 0);
  assert.ok(game.constructors.find(team => team.name === 'Ferrari').drivers.some(driver => driver.name === outgoing));
  assert.deepEqual(game.careerDriverMarket.filter(driver => driver.name === outgoing).map(driver => driver.currentTeam), ['Ferrari']);
  const seats = game.raceSeats();
  assert.equal(seats.size, 22);
  assert.ok(game.eligibleEmergencyFreeAgents.every(driver => !seats.has(driver.name)));
});
