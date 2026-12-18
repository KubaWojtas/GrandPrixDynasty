const test = require('node:test');
const assert = require('node:assert/strict');
const design = require('./helpers/load-ts.cjs').loadTs('src/app/domain/car-design.ts');

const flat = { engine: 1, aero: 1, chassis: 1, reliability: 1 };
const near = (actual, expected, margin = 0.01) => assert.ok(Math.abs(actual - expected) < margin, `${actual} is not near ${expected}`);

test('areas and weights add up to the overall rating, and teams start with their own character', () => {
  near(Object.values(design.AREA_WEIGHT).reduce((sum, weight) => sum + weight, 0), 1);
  const ferrari = design.startingDesign('Ferrari', 93), williams = design.startingDesign('Williams', 93);
  near(design.carRating(ferrari, design.noLevels()), design.carRating(williams, design.noLevels()));
  assert.ok(williams.engine > ferrari.engine && williams.aero < ferrari.aero);
});

test('one upgrade level adds exactly its advertised points to the rating', () => {
  const car = design.startingDesign('Haas', 80);
  for (const area of design.CAR_AREAS) near(design.carRating(car, { ...design.noLevels(), [area]: 1 }) - design.carRating(car, design.noLevels()), design.LEVEL_POINTS[area]);
});

test('over the winter half the levels go, part of the work stays and an idle team falls back', () => {
  const car = design.startingDesign('McLaren', 94), developed = { engine: 4, aero: 5, chassis: 2, reliability: 3 };
  const worked = design.winterCar(car, developed), idle = design.winterCar(car, design.noLevels());
  assert.deepEqual(worked.levels, { engine: 2, aero: 2, chassis: 1, reliability: 1 });
  assert.ok(design.carRating(worked.design, worked.levels) < design.carRating(car, developed), 'nobody stays at the top without new work');
  assert.ok(design.carRating(idle.design, idle.levels) < design.carRating(car, design.noLevels()));
  assert.ok(design.carRating(worked.design, worked.levels) > design.carRating(idle.design, idle.levels));
});

test('a major rule change only hits its own area, hits strong areas hardest and a rebuild wins part back', () => {
  const strong = { engine: 98, aero: 80, chassis: 85, lost: 0 }, weak = { ...strong, engine: 76 };
  const hit = design.applyRuleChange(strong, { ...design.noLevels(), engine: 4, aero: 3 }, 'engine', 0.5);
  assert.ok(hit.design.engine < 98 && hit.design.aero === 80 && hit.design.chassis === 85);
  assert.deepEqual(hit.levels, { engine: 2, aero: 3, chassis: 0, reliability: 0 });
  assert.ok(hit.design.lost > design.applyRuleChange(weak, design.noLevels(), 'engine', 0.5).design.lost);
  const unlucky = design.rebuiltDesign(hit.design, 'engine', 0), lucky = design.rebuiltDesign(hit.design, 'engine', 1);
  assert.ok(hit.design.engine < unlucky.engine && unlucky.engine < lucky.engine && lucky.engine < 98);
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
    const plan = design.planDevelopment({ levels: design.noLevels(), budget: rich, appetite: flat, rebuildCost });
    let next = start; const levels = design.noLevels();
    for (const step of plan.steps) { if (step === 'rebuild') next = design.rebuiltDesign(next, 'engine', 0.5); else if (step !== 'package') levels[step]++; }
    return { plan, levels, rating: design.carRating(next, levels) };
  };
  const normal = play(car), changed = play(design.applyRuleChange(car, design.noLevels(), 'engine', 0.6).design, design.rebuildCost('Ferrari', 'engine'));
  assert.ok(normal.plan.cost <= design.COST_CAP && changed.plan.cost <= design.COST_CAP, 'money does not buy a way around the cap');
  assert.equal(changed.plan.steps[0], 'rebuild');
  const otherWork = play => play.plan.steps.filter(step => ['aero', 'chassis', 'package'].includes(step)).length;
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
    const hit = design.applyRuleChange(car, design.noLevels(), area, design.ruleChangeShare(0.5)).design;
    const won = design.carRating(design.rebuiltDesign(hit, area, 0.5), design.noLevels()) - design.carRating(hit, design.noLevels());
    const plan = design.planDevelopment({ levels: design.noLevels(), budget: design.REBUILD_COST, appetite: flat });
    const bought = plan.steps.reduce((sum, step) => sum + (design.LEVEL_POINTS[step] ?? 0), 0);
    assert.ok(won > bought, `${area}: ${won} against ${bought}`);
  }
});
