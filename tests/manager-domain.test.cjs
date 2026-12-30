const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');

const m = loadTs('src/app/domain/manager.ts');
const total = stats => Object.values(stats).reduce((sum, value) => sum + value, 0);

test('a style spreads exactly the points you start with, and no stat passes ten', () => {
  for (const { key } of m.MANAGER_STYLES) for (const { points } of m.START_POINTS) {
    const stats = m.spreadPoints(key, points);
    assert.equal(total(stats), points, `${key} ${points}`);
    assert.ok(Object.values(stats).every(value => Number.isInteger(value) && value >= 0 && value <= 10), `${key} ${points}`);
  }
  assert.deepEqual(m.spreadPoints('talent', 20), { negotiating: 1, sponsors: 1, engineering: 1, setup: 1, raceCalls: 1, coaching: 4, youth: 5, scouting: 3, people: 2, board: 1 });
  assert.ok(Object.values(m.spreadPoints('allrounder', 50)).every(value => value === 5));
});

test('an average stat changes nothing, a better one helps and a worse one hurts', () => {
  assert.deepEqual([m.driverAsk(5), m.sponsorPay(5), m.partFailure(5), m.practiceLearning(5), m.driverGrowth(5), m.moraleDrop(5), m.boardAnger(5), m.scoutingQuality(5), m.youthStepChance(5)], [1, 1, 1, 1, 1, 1, 1, 0, 0]);
  for (const effect of [m.driverAsk, m.partFailure, m.moraleDrop, m.boardAnger]) assert.ok(effect(10) < 1 && effect(0) > 1);
  for (const effect of [m.sponsorPay, m.practiceLearning, m.driverGrowth]) assert.ok(effect(10) > 1 && effect(0) < 1);
  assert.ok(m.scoutingQuality(10) > 0 && m.scoutingQuality(0) < 0);
});

test('morale falls less under a people person, and rises stay the same', () => {
  assert.equal(m.softenedMorale(60, 55, 5), 55);
  assert.equal(m.softenedMorale(60, 55, 10), 57);
  assert.equal(m.softenedMorale(60, 55, 0), 53);
  assert.equal(m.softenedMorale(60, 64, 0), 64);
  assert.equal(m.softenedMorale(1, 0, 0), 0);
  assert.equal(m.softenedMorale(3, 0, 0), 0, 'never below zero');
});

test('every stat has a sentence for each level', () => {
  for (const { key } of m.MANAGER_STATS) {
    const texts = [1, 3, 5, 7, 9].map(value => m.effectText(key, value));
    assert.equal(new Set(texts).size, 5, key);
    assert.equal(m.effectText(key, 0), texts[0]);
    assert.equal(m.effectText(key, 10), texts[4]);
  }
});

test('a season pays two points, and more for results', () => {
  const rules = i => m.seasonPoints({ finished: true, position: 11, target: 10, raceWins: 0, titles: 0, ...i }).filter(rule => rule.met).map(rule => rule.key);
  assert.deepEqual(rules({}), ['finish']);
  assert.deepEqual(rules({ position: 10 }), ['finish', 'target']);
  assert.deepEqual(rules({ position: 8 }), ['finish', 'target', 'beat']);
  assert.deepEqual(rules({ position: 1, target: 1, raceWins: 9, titles: 2 }), ['finish', 'target', 'race', 'title']);
  assert.deepEqual(rules({ position: null }), ['finish'], 'no place yet');
  assert.deepEqual(m.seasonPoints({ finished: true, position: 1, target: 10, raceWins: 1, titles: 1 }).map(rule => rule.points), [2, 2, 2, 1, 3]);
});

test('the principals of the other teams get stats that fit their rating', () => {
  const best = m.principalStats('Toto Wolff', 94), other = m.principalStats('Graeme Lowdon', 80);
  assert.ok(total(best) > total(other));
  assert.ok(total(best) <= 75 && total(other) >= 10);
  assert.deepEqual(best, m.principalStats('Toto Wolff', 94), 'the same every time');
  assert.notDeepEqual(m.principalStats('Somebody New', 85), m.principalStats('Somebody Else', 85));
  assert.ok(m.MANAGER_STYLES.some(style => style.key === m.principalStyle('Somebody New')));
});

test('a saved manager is read back safely', () => {
  assert.equal(m.restoredManager(null), null);
  assert.equal(m.restoredManager({ stats: {} }), null, 'no name, no manager');
  const saved = { name: 'Sam de Vries', nationality: 'Dutch', style: 'talent', stats: m.spreadPoints('talent', 20), points: 3, spent: { youth: 2 }, seasons: [{ year: 2027, earned: 6, rules: ['finish'] }] };
  assert.deepEqual(m.restoredManager(JSON.parse(JSON.stringify(saved))), saved);
  const broken = m.restoredManager({ name: 'x'.repeat(200), style: 'wizard', stats: { youth: 99, people: 'a' }, points: -4 });
  assert.equal(broken.name.length, 40);
  assert.deepEqual([broken.style, broken.stats.youth, broken.stats.people, broken.points, broken.seasons], ['allrounder', 10, 5, 0, []]);
});
