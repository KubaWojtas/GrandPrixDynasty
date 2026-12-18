const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadTs } = require('./helpers/load-ts.cjs');

const root = path.resolve(__dirname, '..');
const moduleText = fs.readFileSync(path.join(root, 'src/app/domain/save-restore.ts'), 'utf8');
const component = require('./helpers/component-source.cjs').readComponentSource(path.join(root, 'src/app/app.component.ts'));
const { restoreSaved } = loadTs('src/app/domain/save-restore.ts');
const names = Object.keys(restoreSaved);

/** Saves with every field set to the same odd value, to prove no restore function crashes on a damaged save. */
const hostile = {
  empty: () => ({}),
  nulls: () => Object.fromEntries(names.map(name => [name, null])),
  text: () => Object.fromEntries(names.map(name => [name, 'x'])),
  hugeNegative: () => Object.fromEntries(names.map(name => [name, -1e9])),
  notANumber: () => Object.fromEntries(names.map(name => [name, NaN])),
  mixedArray: () => Object.fromEntries(names.map(name => [name, [null, 1, 'a', {}]])),
  nestedObject: () => Object.fromEntries(names.map(name => [name, { a: { b: null } }])),
};

test('the module holds the per-field restore functions and nothing else', () => {
  assert.ok(names.length >= 290, `expected the restore functions, found ${names.length}`);
  assert.equal(new Set(names).size, names.length);
  for (const name of names) assert.equal(typeof restoreSaved[name], 'function', name);
  assert.doesNotMatch(moduleText, /\bthis\b/, 'restore functions must only read the parsed save');
  assert.doesNotMatch(moduleText, /localStorage|window\.|document\./);
});

test('no restore function throws on empty or damaged saves', () => {
  for (const [label, make] of Object.entries(hostile)) {
    const parsed = make();
    for (const name of names) assert.doesNotThrow(() => restoreSaved[name](parsed), `${name} on ${label} save`);
  }
});

test('restore functions are deterministic and do not change the save they read', () => {
  const parsed = hostile.mixedArray();
  const snapshot = JSON.stringify(parsed);
  for (const name of names) assert.deepEqual(restoreSaved[name](parsed), restoreSaved[name](parsed), name);
  assert.equal(JSON.stringify(parsed), snapshot);
});

test('restore functions fall back to safe defaults and keep valid values', () => {
  assert.equal(restoreSaved.managerBoardPersonality({ managerBoardPersonality: 'chaotic' }), 'patient');
  assert.equal(restoreSaved.managerBoardPersonality({ managerBoardPersonality: 'demanding' }), 'demanding');
  assert.equal(restoreSaved.investorMandate({ investorMandate: 'nonsense' }), 'rebuild');
  assert.equal(restoreSaved.ownershipSaleStatus({}), 'none');
  assert.equal(restoreSaved.academySequence({ academySequence: -5 }), 0);
  assert.equal(restoreSaved.academySequence({ academySequence: 12 }), 12);
  assert.equal(restoreSaved.selectedReservePracticeSeat({ selectedReservePracticeSeat: 7 }), 0);
  assert.equal(restoreSaved.selectedReservePracticeSeat({ selectedReservePracticeSeat: 1 }), 1);
  assert.deepEqual(restoreSaved.academyNews({ academyNews: 'not a list' }), []);
});

test('load() calls every restore function exactly once, through the module', () => {
  for (const name of names) {
    const calls = component.match(new RegExp(`this\\.${name} = restoreSaved\\.${name}\\(parsed\\);`, 'g')) ?? [];
    assert.equal(calls.length, 1, `${name} should be restored once in load()`);
  }
  assert.equal((component.match(/restoreSaved\./g) ?? []).length, names.length);
});
