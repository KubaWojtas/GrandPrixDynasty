const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadTs } = require('./helpers/load-ts.cjs');

const root = path.resolve(__dirname, '..');
const save = loadTs('src/app/domain/save-load.ts');
const component = require('./helpers/component-source.cjs').readComponentSource(path.join(root, 'src/app/app.component.ts'));
const html = appTemplate();

/** In-memory localStorage. `quota` caps the total characters stored, like a browser's per-site limit. */
function memoryStorage(initial = {}, { blockRemove = false, quota = Infinity, failWrites = false } = {}) {
  const data = new Map(Object.entries(initial));
  const used = () => [...data].reduce((sum, [key, value]) => sum + key.length + value.length, 0);
  return {
    data,
    getItem: key => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => {
      const size = used() - (data.has(key) ? key.length + data.get(key).length : 0) + key.length + String(value).length;
      if (failWrites || size > quota) { const error = new Error('QuotaExceededError'); error.name = 'QuotaExceededError'; throw error; }
      data.set(key, String(value));
    },
    removeItem: key => { if (!blockRemove) data.delete(key); },
  };
}
const career = name => JSON.stringify({ careerStarted: true, completedRaces: [], teamName: name });

test('making room for a new career clears the save and every backup', () => {
  const storage = memoryStorage({
    [save.SAVE_KEY]: career('current'),
    [save.SAVE_BACKUP_KEY]: career('backup'),
    [save.SAVE_PREVIOUS_BACKUP_KEY]: career('older'),
    [save.SAVE_CORRUPT_KEY]: '{broken',
    'unrelated-key': 'kept',
  });
  save.clearCareer(storage);
  assert.deepEqual([...storage.data], [['unrelated-key', 'kept']]);
  assert.deepEqual(save.recoverSave(storage), { value: null }, 'the old career does not come back from a backup');
});

test('a browser that refuses to clear the save reports an error', () => {
  const storage = memoryStorage({ [save.SAVE_KEY]: career('current') }, { blockRemove: true });
  assert.throws(() => save.clearCareer(storage), /did not allow/i);
});

test('the settings dialog starts a new career next to this one', () => {
  assert.match(html, /<b>NEW CAREER<\/b><p>[^<]*stays under Your careers/);
  assert.match(html, /\(click\)="startNewCareer\(\)" \[disabled\]="changingCareer">START NEW CAREER<\/button>/);
  assert.match(component, /save\(\): void \{ if \(this\.careerResetInProgress\) return;/);
});
