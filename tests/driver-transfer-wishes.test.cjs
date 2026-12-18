const test = require('node:test');
const assert = require('node:assert/strict');
const { newCareer } = require('./helpers/real-game.cjs');
const market = require('./helpers/load-ts.cjs').loadTs('src/app/domain/driver-market.ts');

test('the better the driver, the closer the car has to be to the best', () => {
  const gaps = [98, 94, 90, 85, 80].map(market.acceptedCarGap);
  assert.deepEqual(gaps, [3, 7, 11, 16, 21]);
  assert.equal(market.transferRefusal({ driverRating: 98, carGap: 10, teammateRating: 80 }), 'car');
  assert.equal(market.transferRefusal({ driverRating: 82, carGap: 10, teammateRating: 98 }), null);
});

test('two stars do not share a team', () => {
  assert.equal(market.transferRefusal({ driverRating: 98, carGap: 0, teammateRating: 94 }), 'teammate');
  assert.equal(market.transferRefusal({ driverRating: 92, carGap: 0, teammateRating: 98 }), null);
});

test('money does not bring Verstappen to the slowest team, by signing or by talking', () => {
  const game = newCareer('Cadillac', 3);
  game.careerBudget = 500_000_000;
  const star = game.careerDriverMarket.find(driver => driver.name === 'Max Verstappen');
  const before = game.fantasyDriverAssets.map(driver => driver.displayName || driver.name);
  game.signMarketDriver(star, 0);
  game.startMarketNegotiation(star);
  assert.deepEqual(game.fantasyDriverAssets.map(driver => driver.displayName || driver.name), before);
  assert.equal(game.marketNegotiationStep, null);
  assert.match(game.toast, /wants a faster car/);
  assert.equal(game.careerBudget, 500_000_000);
});

test('a team that built a fast car can talk to the best driver', () => {
  const game = newCareer('Cadillac', 3);
  for (const area of ['engine', 'aero', 'chassis']) game.carDesigns.Cadillac = { ...game.carDesignOf('Cadillac'), [area]: 93 };
  assert.ok(game.carGapToBest('Cadillac') < 3);
  const star = game.careerDriverMarket.find(driver => driver.name === 'Max Verstappen');
  assert.equal(game.marketDriverRefusal(star, 0), '');
  game.startMarketNegotiation(star);
  assert.equal(game.marketNegotiationDriverId, star.id);
  assert.equal(game.activeTab, 'market', 'the screen with the talks opens');
});
