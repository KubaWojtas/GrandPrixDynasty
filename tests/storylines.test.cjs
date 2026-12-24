const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const engine = loadTs('src/app/domain/storylines.ts');
const plain = value => JSON.parse(JSON.stringify(value));

const running = (person, extra = {}) => ({ id: `s-${person}`, kind: 'no-renewal', person, cause: 'car', year: 2027, waitingFor: 'you', answers: [], thread: [], mailId: '', replyIso: '', amount: 0, ...extra });
const past = (person, year, kind = 'no-renewal') => ({ kind, person, cause: 'car', year, answers: ['ask'], ending: 'open' });
const wish = (person, kind = 'no-renewal') => ({ kind, person, year: 2027 });

test('at most two stories run at once, and one per person', () => {
  const state = engine.emptyStorylines();
  assert.ok(engine.canStart(state, wish('A')));
  state.running = [running('A', { kind: 'other' })];
  assert.ok(engine.canStart(state, wish('B')));
  assert.ok(!engine.canStart(state, wish('A')), 'he is already in a story');
  state.running.push(running('C', { kind: 'third' }));
  assert.ok(!engine.canStart(state, wish('B')), 'two is the limit');
});

test('a new story starts at most every three races', () => {
  const state = { ...engine.emptyStorylines(), races: 10, lastStart: 8 };
  assert.ok(!engine.canStart(state, wish('A')));
  assert.ok(engine.canStart({ ...state, races: 11 }, wish('A')));
});

test('a story never returns for the same person and rests three seasons for others', () => {
  const state = { ...engine.emptyStorylines(), past: [past('A', 2020), past('B', 2024)] };
  assert.ok(!engine.canStart(state, wish('A')), 'never again for him');
  assert.ok(!engine.canStart(state, wish('C')), '2025, 2026 and 2027 are the rest');
  assert.ok(engine.canStart(state, { ...wish('C'), year: 2028 }));
  assert.ok(engine.canStart(state, wish('C', 'another-story')));
});

test('the text with the fewest uses comes first', () => {
  const uses = {};
  const seen = Array.from({ length: 6 }, (_, turn) => engine.pickText(uses, 'opening', 3, turn * 7));
  assert.deepEqual([...seen.slice(0, 3)].sort(), [0, 1, 2]);
  assert.deepEqual([...seen.slice(3)].sort(), [0, 1, 2]);
  assert.deepEqual(plain(uses), { 'opening#0': 2, 'opening#1': 2, 'opening#2': 2 });
});

test('an old or damaged save gives an empty memory, a good one comes back whole', () => {
  const empty = plain(engine.emptyStorylines());
  for (const bad of [undefined, null, 4, [], { running: 'x', past: [{}], uses: { a: 'b' }, promises: [null], races: -3, lastStart: 'no' }]) assert.deepEqual(plain(engine.restoreStorylines(bad)), empty);
  const state = { ...engine.emptyStorylines(), running: [running('A', { thread: [{ from: 'them', text: 'Hi' }] })], past: Array.from({ length: 90 }, (_, i) => past(`P${i}`, 2027 + i)), races: 40, lastStart: 38, uses: { 'x#0': 2 }, promises: [{ person: 'A', type: 'upgrade', text: 'a part', year: 2027, dueRace: 48, amount: 0, status: 'open' }] };
  assert.deepEqual(plain(engine.restoreStorylines(plain(state))), plain(state), 'finished stories are never trimmed');
});
