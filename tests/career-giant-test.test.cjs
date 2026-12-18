const test = require('node:test');
const assert = require('node:assert/strict');
const { playCareer } = require('../scripts/career-giant-test.cjs');

test('the giant test plays real seasons, finds no broken states and always repeats the same career', () => {
  const realRandom = Math.random;
  try {
    const career = playCareer(4, 2);
    assert.equal(career.ended, '');
    assert.deepEqual(career.problems, {});
    assert.deepEqual(career.seasons.map(season => season.year), [2026, 2027]);
    assert.ok(career.seasons.every(season => season.totals.races >= 20 && season.table.length === 11));
    assert.deepEqual(playCareer(4, 2), career);
  } finally { Math.random = realRandom; }
});
