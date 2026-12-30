const test = require('node:test');
const assert = require('node:assert/strict');
const parts = require('./helpers/load-ts.cjs').loadTs('src/app/domain/part-development.ts');

const part = (id, progress = 0, stages = [2, 3, 1]) => ({ id, progress, stages });

test('a part goes through analysis, manufacturing and testing in that order', () => {
  const stages = [0, 1, 2, 3, 4, 5].map(progress => parts.stageOf(part('a', progress)).stage);
  assert.deepEqual(stages, ['analysis', 'analysis', 'manufacturing', 'manufacturing', 'manufacturing', 'testing']);
});

test('analysis runs side by side, but the factory and the test rig take one part at a time', () => {
  assert.deepEqual([...parts.partsAtWork([part('a'), part('b'), part('c', 1)])], ['a', 'b', 'c']);
  assert.deepEqual([...parts.partsAtWork([part('a', 2), part('b', 3), part('c', 2)])], ['b'], 'the part already in the factory goes first');
  assert.deepEqual([...parts.partsAtWork([part('a', 5), part('b', 5), part('c', 2)])].sort(), ['a', 'c']);
});

test('the expected week counts the waiting time', () => {
  assert.deepEqual(parts.weeksUntilFitted([part('a')]), { a: 6 });
  assert.deepEqual(parts.weeksUntilFitted([part('a'), part('b'), part('c')]), { a: 6, b: 9, c: 12 });
});

test('bigger parts need longer analysis, and savings never skip it', () => {
  assert.deepEqual([5, 7, 8].map(weeks => parts.partWeeks(parts.partStages({ weeks, weeksSaved: 0 }))), [5, 7, 8]);
  assert.deepEqual(parts.partStages({ weeks: 8, weeksSaved: 0 }), [4, 3, 1]);
  assert.deepEqual(parts.partStages({ weeks: 5, weeksSaved: 3 }), [1, 3, 1]);
});

test('better tools, staff and extra tests lower the chance of a failed test', () => {
  const chance = change => parts.testFailureChance({ ownBuilding: 0, simulator: 0, director: 60, feedback: 84, extraTests: false, failedTests: 0, ...change });
  for (const change of [{ ownBuilding: 3 }, { simulator: 3 }, { director: 90 }, { extraTests: true }]) assert.ok(chance(change) < chance({}), JSON.stringify(change));
  assert.ok(chance({ ownBuilding: 3, simulator: 3, director: 99 }) > 0, 'there is always some risk');
  assert.equal(chance({ failedTests: 2 }), 0, 'no part fails for ever');
});

test('after a failed test the part is back in the factory', () => {
  const stages = [3, 3, 1];
  assert.deepEqual(parts.stageOf(part('a', parts.progressAfterFailedTest(stages), stages)), { stage: 'manufacturing', done: 1, weeks: 3 });
});
