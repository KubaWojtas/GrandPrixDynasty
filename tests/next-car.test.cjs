const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const next = loadTs('src/app/domain/next-car.ts');
const design = loadTs('src/app/domain/car-design.ts');
const parts = loadTs('src/app/domain/car-parts.ts');

const near = (actual, expected, margin = 0.0005) => assert.ok(Math.abs(actual - expected) < margin, `${actual} is not near ${expected}`);
/** Raw work of a number of months with the same choice. */
const months = (count, split, place) => count * 30 * next.dayOfNextCarWork(split, place, 30);

test('the champion gets 70% of the normal tunnel time and tenth place or lower 115%', () => {
  assert.deepEqual([1, 2, 7, 8, 10, 11].map(next.tunnelPercent), [70, 75, 100, 105, 115, 115]);
  assert.deepEqual([1, 7, 8, 10].map(next.tunnelRuns), [112, 160, 168, 184]);
});

test('runs for this year are what the slider leaves', () => {
  assert.equal(next.runsThisYear({ engineers: 60, tunnel: 60 }, 8), 101);
  assert.equal(next.runsThisYear({ engineers: 60, tunnel: 0 }, 8), 0);
  assert.equal(next.runsThisYear({ engineers: 60, tunnel: 100 }, 1), 112);
});

test('fewer engineers make the analysis slower, within limits', () => {
  assert.deepEqual([60, 100, 30, 10].map(percent => next.analysisWeeks(4, percent)), [4, 3, 8, 8]);
  assert.equal(next.analysisWeeks(1, 100), 1, 'never less than a week');
});

test('work on next year\'s car grows with both sliders and with the tunnel time of the team', () => {
  assert.equal(next.dayOfNextCarWork({ engineers: 100, tunnel: 100 }, 5, 30), 0);
  const both = months(1, { engineers: 0, tunnel: 0 }, 7), engineers = months(1, { engineers: 0, tunnel: 100 }, 7);
  near(engineers, both / 2);
  assert.ok(months(1, { engineers: 60, tunnel: 60 }, 10) > months(1, { engineers: 60, tunnel: 60 }, 1));
});

test('30% all season finds about a quarter of a second, and the last tenths are the hardest', () => {
  const some = next.nextCarSeconds(months(10, { engineers: 70, tunnel: 70 }, 7)), all = next.nextCarSeconds(months(10, { engineers: 0, tunnel: 0 }, 7));
  assert.ok(some > 0.22 && some < 0.3, String(some));
  assert.ok(all > some && all < some * 2.2, `${all} against ${some}`);
});

test('the work reaches the new car, half as much again in the area that gets new rules', () => {
  const raw = months(10, { engineers: 60, tunnel: 60 }, 7);
  const plain = next.nextCarWork(raw), change = next.nextCarWork(raw, ['aero']);
  near(change.aero, plain.aero * 1.5); near(change.engine, plain.engine); assert.equal(plain.reliability, 0);
  near((plain.engine + plain.aero + plain.chassis) * 0.07, next.nextCarSeconds(raw));
  const car = design.startingDesign('Haas', 80);
  assert.ok(design.carRating(design.winterDesign(car, parts.noWork(), plain)) > design.carRating(design.winterDesign(car, parts.noWork())) + 1);
});
