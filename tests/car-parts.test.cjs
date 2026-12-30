const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const parts = loadTs('src/app/domain/car-parts.ts');
const { CAR_POINT_SECONDS } = loadTs('src/app/domain/lap-pace.ts');

const near = (actual, expected, margin = 0.0005) => assert.ok(Math.abs(actual - expected) < margin, `${actual} is not near ${expected}`);
const choice = (part, risk = 'normal', forReliability = false) => ({ part, risk, forReliability });
const fitted = (part, seconds, extra = {}) => ({ part, seconds, reliability: 0, kg: 0, ...extra });

test('a full set of the ten parts gives 0.65 s and does not fit under the cost cap', () => {
  assert.equal(parts.CAR_PARTS.length, 10);
  near(parts.CAR_PARTS.reduce((sum, part) => sum + part.seconds, 0), 0.65);
  assert.equal(parts.CAR_PARTS.reduce((sum, part) => sum + part.cost, 0), 41_700_000);
});

test('each further part of the same kind in a season gives 15% less, at the same price', () => {
  near(parts.partPromise(choice('floor'), [], 0).seconds, 0.12);
  near(parts.partPromise(choice('floor'), [fitted('floor', 0.12)], 0).seconds, 0.102);
  near(parts.partPromise(choice('floor'), [fitted('floor', 0.12), fitted('floor', 0.1), fitted('brakes', 0.03)], 0).seconds, 0.0867);
});

test('a safe part gives less, a bold one gives and costs more', () => {
  near(parts.partPromise(choice('floor', 'safe'), [], 0).seconds, 0.09);
  near(parts.partPromise(choice('floor', 'bold'), [], 0).seconds, 0.168);
  assert.deepEqual(['safe', 'normal', 'bold'].map(risk => parts.partPrice(choice('floor', risk))), [7_400_000, 7_400_000, 9_250_000]);
});

test('weight saving stops at the minimum weight', () => {
  assert.deepEqual(parts.partPromise(choice('weight'), [], 8), { seconds: 0.06, reliability: 0, kg: 2 });
  near(parts.partPromise(choice('weight'), [], 1).seconds, 0.03);
  assert.equal(parts.partPromise(choice('weight'), [], 0).seconds, 0);
  assert.equal(parts.kgLeft(5, [fitted('weight', 0.06, { kg: 2 }), fitted('weight', 0.05, { kg: 2 })]), 1);
  for (let roll = 0; roll < 1; roll += 0.05) { const kg = parts.startingOverweight(roll); assert.ok(Number.isInteger(kg) && kg >= 0 && kg <= 8); }
});

test('four parts can be made for reliability instead of lap time', () => {
  assert.deepEqual(parts.CAR_PARTS.filter(part => part.canBeReliable).map(part => part.key), ['sidepods', 'combustion', 'battery', 'gearbox']);
  assert.deepEqual(parts.partPromise(choice('gearbox', 'normal', true), [], 0), { seconds: 0, reliability: 3, kg: 0 });
  assert.equal(parts.partCategory(choice('gearbox', 'normal', true)), 'reliability');
  assert.equal(parts.partCategory(choice('gearbox')), 'engine');
  assert.equal(parts.partCategory(choice('floor', 'normal', true)), 'aero', 'a floor is always for lap time');
});

test('the circuit decides how much of a corner or straight part you get', () => {
  near(parts.trackFactor('corners', { downforce: 100, power: 20 }), 1.32);
  near(parts.trackFactor('corners', { downforce: 5, power: 100 }), 0.56);
  near(parts.trackFactor('straights', { downforce: 5, power: 85 }), 1.2);
  assert.equal(parts.trackFactor('everywhere', { downforce: 5, power: 100 }), 1);
  // The rating holds the average gain, so only the difference is added at a circuit. A minus is faster.
  near(parts.partsTrackSeconds([fitted('floor', 0.1), fitted('brakes', 0.03)], { downforce: 100, power: 20 }), -0.032);
});

test('fitted parts become points per area, reliability points and less tyre wear', () => {
  const work = parts.workOf([fitted('floor', 0.07), fitted('frontWing', 0.07), fitted('suspension', 0.035), fitted('battery', 0, { reliability: 3 })]);
  near(work.aero, 0.14 / CAR_POINT_SECONDS); near(work.chassis, 0.035 / CAR_POINT_SECONDS);
  assert.equal(work.engine, 0); assert.equal(work.reliability, 3);
  near(parts.partsTyreWear([fitted('suspension', 0.06), fitted('suspension', 0.05)]), 0.9409);
});

test('a rival spends its money on the parts it likes, inside the cost cap', () => {
  const flat = { engine: 1, aero: 1, chassis: 1, reliability: 1 };
  const plan = parts.planParts({ budget: 100_000_000, costCap: 40_000_000, appetite: flat, overweight: 4, risk: () => 'normal' });
  assert.ok(plan.cost <= 40_000_000 && plan.cost > 36_000_000, String(plan.cost));
  assert.ok(new Set(plan.steps.map(step => step.part)).size >= 7, 'a varied season');
  assert.ok(plan.steps.filter(step => step.part === 'weight').length <= 2, 'four kilos are two steps');
  const keen = parts.planParts({ budget: 12_000_000, costCap: 40_000_000, appetite: { ...flat, engine: 3 }, overweight: 0, risk: () => 'normal' });
  assert.ok(keen.steps.every(step => parts.partCategory(step) === 'engine'));
  assert.deepEqual(parts.planParts({ budget: 0, costCap: 40_000_000, appetite: flat, overweight: 0, risk: () => 'normal' }), { steps: [], cost: 0 });
  const few = parts.planParts({ budget: 40_000_000, costCap: 40_000_000, appetite: flat, overweight: 0, risk: () => 'normal', monthlyRuns: 40 });
  assert.ok(few.steps.some(step => step.part === 'frontWing') && few.steps.every(step => step.part !== 'floor'), 'a floor needs more runs than there are in a month');
});

test('levels and packages of an older save become points and money back', () => {
  const old = loadTs('src/app/domain/old-car-development.ts');
  const saved = { careerUpgrades: { engine: 1, aero: 2, chassis: 0, reliability: 2 }, careerPackages: { aero: 'high-downforce' }, careerPackageQuality: { aero: 1 },
    developmentProjects: [{ packageId: 'level-aero', category: 'aero', tested: true }, { packageId: 'combustion', category: 'engine' }, { packageId: 'nonsense', category: 'aero' }] };
  const work = old.oldCarWork(saved);
  near(work.engine, 0.9); near(work.aero, 2.2 + 0.075 * 21); assert.equal(work.chassis, 0); assert.equal(work.reliability, 4);
  assert.equal(old.oldPartsRefund(saved), 5_500_000 + 350_000 + 5_600_000);
  assert.equal(old.oldPartsRefund({}), 0);
  const rival = old.oldRivalWork({ engine: 1, aero: 0, chassis: 1, reliability: 1 }, 1.2);
  near(rival.engine, 1.3); near(rival.aero, 0.4); near(rival.chassis, 1.2); assert.equal(rival.reliability, 2);
  assert.deepEqual(old.oldRivalPlan(['rebuild', 'aero', 'aero', 'reliability', 'x']).map(step => step.part ?? step), ['frontWing', 'sidepods', 'gearbox']);
});
