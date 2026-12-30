const test = require('node:test');
const assert = require('node:assert/strict');
const design = require('./helpers/load-ts.cjs').loadTs('src/app/domain/car-design.ts');

const parts = require('./helpers/load-ts.cjs').loadTs('src/app/domain/car-parts.ts');
const work = extra => ({ ...parts.noWork(), ...extra });
const flat = { engine: 1, aero: 1, chassis: 1, reliability: 1 };
const near = (actual, expected, margin = 0.01) => assert.ok(Math.abs(actual - expected) < margin, `${actual} is not near ${expected}`);

test('areas and weights add up to the overall rating, and teams start with their own character', () => {
  near(Object.values(design.AREA_WEIGHT).reduce((sum, weight) => sum + weight, 0), 1);
  const ferrari = design.startingDesign('Ferrari', 93), williams = design.startingDesign('Williams', 93);
  near(design.carRating(ferrari), design.carRating(williams));
  assert.ok(williams.engine > ferrari.engine && williams.aero < ferrari.aero);
});

test('points of work are car-rating points, whatever the area', () => {
  const car = design.startingDesign('Haas', 80);
  for (const area of design.CAR_AREAS) near(design.carRating(car, work({ [area]: 1 })) - design.carRating(car), 1);
});

test('over the winter part of the work stays in the new car and an idle team falls back', () => {
  const car = design.startingDesign('McLaren', 94), developed = work({ engine: 1.5, aero: 3, chassis: 1, reliability: 6 });
  const worked = design.winterDesign(car, developed), idle = design.winterDesign(car, parts.noWork());
  assert.ok(design.carRating(worked) < design.carRating(car, developed), 'nobody stays at the top without new work');
  assert.ok(design.carRating(idle) < design.carRating(car));
  assert.ok(design.carRating(worked) > design.carRating(idle));
  assert.equal(worked.reliability, 3, 'half of the reliability work');
});

test('a major rule change only hits its own area, hits strong areas hardest and an old unfinished rebuild gives half back', () => {
  const strong = { engine: 98, aero: 80, chassis: 85, lost: 0 }, weak = { ...strong, engine: 76 };
  const hit = design.applyRuleChange(strong, 'engine', 0.5);
  assert.ok(hit.engine < 98 && hit.aero === 80 && hit.chassis === 85);
  assert.ok(hit.lost > design.applyRuleChange(weak, 'engine', 0.5).lost);
  const half = design.halfRebuilt(hit, 'engine');
  assert.equal(half.engine, hit.engine + hit.lost / 2); assert.equal(half.lost, 0);
});

test('teams with the same engine supplier share an engine change', () => {
  assert.equal(design.ruleChangeGroup('Haas', 'engine'), design.ruleChangeGroup('Ferrari', 'engine'));
  assert.notEqual(design.ruleChangeGroup('Haas', 'aero'), design.ruleChangeGroup('Ferrari', 'aero'));
});

test('a plan reaches the car in steps and is complete after four fifths of the season', () => {
  const delivered = [0, 6, 12, 18, 20, 24].map(races => design.stepsDelivered(9, races, 24));
  assert.deepEqual(delivered, [1, 4, 6, 9, 9, 9]);
  assert.ok(design.stepsDelivered(9, 12, 24, 1.3) < 6, 'a team with few engineers on this car is later');
});

test('major changes come every two to four years', () => {
  assert.deepEqual([0, 0.4, 0.99, 1].map(design.yearsToNextMajorChange), [2, 3, 4, 4]);
});

test('the owners leave a working budget and take most of the rest', () => {
  assert.equal(design.ownersProfitShare(design.OWNER_CASH_LIMIT), 0);
  const share = design.ownersProfitShare(design.OWNER_CASH_LIMIT + 100_000_000);
  assert.ok(share >= 60_000_000 && share < 100_000_000);
});
