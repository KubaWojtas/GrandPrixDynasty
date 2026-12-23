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

test('starting over clears the save and every backup, and keeps the old career aside', () => {
  const storage = memoryStorage({
    [save.SAVE_KEY]: career('current'),
    [save.SAVE_BACKUP_KEY]: career('backup'),
    [save.SAVE_PREVIOUS_BACKUP_KEY]: career('older'),
    [save.SAVE_CORRUPT_KEY]: '{broken',
    'unrelated-key': 'kept',
  });
  assert.equal(save.clearCareerForNewStart(storage), true);
  for (const key of [save.SAVE_KEY, save.SAVE_BACKUP_KEY, save.SAVE_PREVIOUS_BACKUP_KEY, save.SAVE_CORRUPT_KEY]) assert.equal(storage.getItem(key), null, key);
  assert.equal(storage.getItem(save.SAVE_BEFORE_RESET_KEY), career('current'));
  assert.equal(storage.getItem('unrelated-key'), 'kept');
});

test('after starting over, loading finds no career instead of recovering the old one', () => {
  const storage = memoryStorage({ [save.SAVE_KEY]: career('current'), [save.SAVE_BACKUP_KEY]: career('backup') });
  save.clearCareerForNewStart(storage);
  assert.deepEqual(save.recoverSave(storage), { value: null });
});

test('an unreadable current save keeps the newest valid backup as the old career', () => {
  const storage = memoryStorage({ [save.SAVE_KEY]: '{not json', [save.SAVE_BACKUP_KEY]: career('backup') });
  assert.equal(save.clearCareerForNewStart(storage), true);
  assert.equal(storage.getItem(save.SAVE_BEFORE_RESET_KEY), career('backup'));
});

test('starting over with no career keeps nothing and still succeeds', () => {
  const storage = memoryStorage();
  assert.equal(save.clearCareerForNewStart(storage), false);
  assert.equal(storage.getItem(save.SAVE_BEFORE_RESET_KEY), null);
});

test('a long career that fills the browser storage can still be replaced, and its copy is kept', () => {
  // Save plus two backups nearly fill the quota: there is no room for a fourth copy until the backups go.
  const big = JSON.stringify({ careerStarted: true, completedRaces: [], filler: 'x'.repeat(100_000) });
  const quota = 3 * (big.length + 40) + 1_000;
  const storage = memoryStorage({ [save.SAVE_KEY]: big, [save.SAVE_BACKUP_KEY]: big, [save.SAVE_PREVIOUS_BACKUP_KEY]: big }, { quota });
  assert.throws(() => storage.setItem('probe', big), /Quota/, 'the fixture really is full');
  assert.equal(save.clearCareerForNewStart(storage), true);
  assert.equal(storage.getItem(save.SAVE_KEY), null);
  assert.equal(storage.getItem(save.SAVE_BEFORE_RESET_KEY), big);
});

test('when the copy cannot be stored at all, starting over still succeeds without it', () => {
  const storage = memoryStorage({ [save.SAVE_KEY]: career('current'), [save.SAVE_BACKUP_KEY]: career('backup') }, { failWrites: true });
  assert.equal(save.clearCareerForNewStart(storage), false);
  for (const key of [save.SAVE_KEY, save.SAVE_BACKUP_KEY, save.SAVE_BEFORE_RESET_KEY]) assert.equal(storage.getItem(key), null, key);
});

test('a copy left by an earlier start-over is replaced, not kept alongside', () => {
  const storage = memoryStorage({ [save.SAVE_KEY]: career('second'), [save.SAVE_BEFORE_RESET_KEY]: career('first') });
  save.clearCareerForNewStart(storage);
  assert.equal(storage.getItem(save.SAVE_BEFORE_RESET_KEY), career('second'));
});

test('a browser that refuses to clear the save reports an error', () => {
  const storage = memoryStorage({ [save.SAVE_KEY]: career('current') }, { blockRemove: true });
  assert.throws(() => save.clearCareerForNewStart(storage), /could not|did not allow/i);
});

test('the settings dialog offers a confirmed start-over that reloads without autosaving the old career', () => {
  assert.match(html, /<b>START OVER<\/b>/);
  assert.match(html, /class="danger-btn" \(click\)="startNewCareer\(\)">START NEW CAREER<\/button>/);
  const body = component.slice(component.indexOf('  startNewCareer(): void {'), component.indexOf('  persistSavePayload('));
  assert.match(body, /if \(!window\.confirm\(/);
  assert.ok(body.indexOf('window.confirm') < body.indexOf('clearCareerForNewStart'), 'asks before clearing anything');
  assert.match(body, /this\.stopAutoRace\(\);/);
  assert.ok(body.indexOf('this.careerResetInProgress = true') < body.indexOf('window.location.reload()'));
  assert.match(component, /save\(\): void \{ if \(this\.careerResetInProgress\) return;/);
});
