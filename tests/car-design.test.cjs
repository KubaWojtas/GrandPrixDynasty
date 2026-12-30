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

test('a major rule change only hits its own area, hits strong areas hardest and a rebuild wins part back', () => {
  const strong = { engine: 98, aero: 80, chassis: 85, lost: 0 }, weak = { ...strong, engine: 76 };
  const hit = design.applyRuleChange(strong, 'engine', 0.5);
  assert.ok(hit.engine < 98 && hit.aero === 80 && hit.chassis === 85);
  assert.ok(hit.lost > design.applyRuleChange(weak, 'engine', 0.5).lost);
  const unlucky = design.rebuiltDesign(hit, 'engine', 0), lucky = design.rebuiltDesign(hit, 'engine', 1);
  assert.ok(hit.engine < unlucky.engine && unlucky.engine < lucky.engine && lucky.engine < 98);
});

test('teams with the same engine supplier share an engine change, and only the maker pays in full', () => {
  assert.equal(design.ruleChangeGroup('Haas', 'engine'), design.ruleChangeGroup('Ferrari', 'engine'));
  assert.notEqual(design.ruleChangeGroup('Haas', 'aero'), design.ruleChangeGroup('Ferrari', 'aero'));
  assert.ok(design.rebuildCost('Haas', 'engine') < design.rebuildCost('Ferrari', 'engine'));
  assert.equal(design.rebuildCost('Haas', 'aero'), design.rebuildCost('Ferrari', 'aero'));
});

test('an engine rebuild under the cost cap leaves less for the rest of the car, so the team drops', () => {
  const car = { engine: 98, aero: 84, chassis: 88, lost: 0 }, rich = 100_000_000;
  const play = (start, rebuildCost) => {
    const plan = parts.planParts({ budget: rich, costCap: design.COST_CAP, appetite: flat, overweight: 4, risk: () => 'normal', rebuildCost });
    let next = start; const fitted = [];
    for (const step of plan.steps) { if (step === 'rebuild') next = design.rebuiltDesign(next, 'engine', 0.5); else fitted.push({ part: step.part, ...parts.partPromise(step, fitted, parts.kgLeft(4, fitted)) }); }
    return { plan, rating: design.carRating(next, parts.workOf(fitted)) };
  };
  const normal = play(car), changed = play(design.applyRuleChange(car, 'engine', 0.6), design.rebuildCost('Ferrari', 'engine'));
  assert.ok(normal.plan.cost <= design.COST_CAP && changed.plan.cost <= design.COST_CAP, 'money does not buy a way around the cap');
  assert.equal(changed.plan.steps[0], 'rebuild');
  const otherWork = play => play.plan.steps.filter(step => step !== 'rebuild').length;
  assert.ok(otherWork(changed) < otherWork(normal), 'the rebuild takes money away from the rest of the car');
  assert.ok(normal.rating - changed.rating > 2, `${normal.rating} → ${changed.rating}`);
});

test('a plan reaches the car in steps and is complete after four fifths of the season', () => {
  const delivered = [0, 6, 12, 18, 20, 24].map(races => design.stepsDelivered(9, races, 24));
  assert.deepEqual(delivered, [1, 4, 6, 9, 9, 9]);
});

test('major changes come every two to four years', () => {
  assert.deepEqual([0, 0.4, 0.99, 1].map(design.yearsToNextMajorChange), [2, 3, 4, 4]);
});

test('the owners leave a working budget and take most of the rest', () => {
  assert.equal(design.ownersProfitShare(design.OWNER_CASH_LIMIT), 0);
  const share = design.ownersProfitShare(design.OWNER_CASH_LIMIT + 100_000_000);
  assert.ok(share >= 60_000_000 && share < 100_000_000);
});

test('on average a rebuild is the best way to spend its price', () => {
  for (const area of design.CAR_AREAS) {
    const car = { engine: 88, aero: 88, chassis: 88, lost: 0 };
    const hit = design.applyRuleChange(car, area, design.ruleChangeShare(0.5));
    const won = design.carRating(design.rebuiltDesign(hit, area, 0.5)) - design.carRating(hit);
    const plan = parts.planParts({ budget: design.REBUILD_COST, costCap: design.COST_CAP, appetite: flat, overweight: 4, risk: () => 'normal' });
    const fitted = plan.steps.map(step => ({ part: step.part, ...parts.partPromise(step, [], 4) }));
    const bought = design.carRating(car, parts.workOf(fitted)) - design.carRating(car);
    assert.ok(won > bought, `${area}: ${won} against ${bought}`);
  }
});
