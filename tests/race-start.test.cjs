const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer, startNextRace } = require('./helpers/real-game.cjs');
const pace = loadTs('src/app/domain/lap-pace.ts');

// A small seeded generator, so these checks always see the same numbers.
const seeded = seed => () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const average = values => values.reduce((sum, value) => sum + value, 0) / values.length;
const spread = values => Math.sqrt(average(values.map(value => (value - average(values)) ** 2)));
const getaways = (grid, wet) => { const random = seeded(5); return Array.from({ length: 4000 }, () => pace.getaway(grid, wet, random)); };

test('every grid place costs time on lap 1, so the back row cannot lead straight away', () => {
  assert.equal(pace.gridTraffic(1, 1), 0);
  assert.ok(pace.gridTraffic(1, 20) > 8);
  assert.ok(pace.gridTraffic(2, 20) < 1);
  assert.equal(pace.gridTraffic(3, 20), 0);
});

test('getaways are fair on average, messier in the pack and messier in the wet', () => {
  assert.ok(Math.abs(average(getaways(1, false))) < 0.03);
  assert.ok(spread(getaways(15, false)) > spread(getaways(1, false)) * 1.8);
  assert.ok(spread(getaways(1, true)) > spread(getaways(1, false)) * 1.4);
});

test('the grid still counts after the first lap of real races', () => {
  let cars = 0, moved = 0, races = 0, poleLeads = 0, biggest = 0;
  for (let seed = 1; seed <= 25; seed++) {
    const game = newCareer('Williams', seed);
    startNextRace(game, false);
    game.stopAutoRace();
    game.nextRaceLap();
    races++;
    for (const car of game.pendingRace.liveSnapshots[0].entries) {
      if (car.status === 'DNF') continue;
      const change = Math.abs(car.startingGridPosition - car.position);
      cars++; moved += change;
      // A car that stalls on the grid may drop to the very back.
      if (!game.pendingRace.liveSnapshots[0].events.some(event => event.startsWith(`START: ${car.name} stalls`))) biggest = Math.max(biggest, change);
      if (car.startingGridPosition === 1 && car.position === 1) poleLeads++;
    }
  }
  assert.ok(moved / cars > 0.8 && moved / cars < 2.5, `places moved per car ${(moved / cars).toFixed(2)}`);
  assert.ok(poleLeads / races > 0.45, `pole still leads in ${poleLeads} of ${races}`);
  assert.ok(biggest <= 13, `biggest jump ${biggest}`);
});
