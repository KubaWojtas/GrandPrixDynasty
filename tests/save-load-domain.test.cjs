const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadTs } = require('./helpers/load-ts.cjs');

const root = path.resolve(__dirname, '..');
const save = loadTs('src/app/domain/save-load.ts');
const component = require('./helpers/component-source.cjs').readComponentSource(path.join(root, 'src/app/app.component.ts'));
const goldenFields = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/save-field-order.json'), 'utf8'));

/** In-memory stand-in for localStorage; `dropWrites` simulates a full or blocked store. */
function memoryStorage(initial = {}, { dropWrites = false } = {}) {
  const data = new Map(Object.entries(initial));
  return { data, getItem: key => (data.has(key) ? data.get(key) : null), setItem: (key, value) => { if (!dropWrites) data.set(key, String(value)); } };
}
const validSave = extra => JSON.stringify({ careerStarted: true, completedRaces: [], ...extra });

test('the saved field list and order match the original save() output', () => {
  assert.deepEqual([...save.SAVED_FIELDS], goldenFields);
  assert.equal(new Set(save.SAVED_FIELDS).size, save.SAVED_FIELDS.length);
});

test('every saved field exists on the component', () => {
  // A member starts a line or follows a `;` (several fields can share a line).
  const declared = name => new RegExp(`(?:^|;)\\s+(?:(?:private|public|protected|readonly|static)\\s+)*${name}\\s*[:=!?(]|^\\s+(?:get|set)\\s+${name}\\s*\\(`, 'm').test(component);
  const sources = field => (field === 'rivalStaffOfferYears' ? 'rivalStaffContractYears' : field);
  const missing = save.SAVED_FIELDS.filter(field => field !== 'constructorLineups' && !declared(sources(field)));
  assert.deepEqual(missing, []);
});

test('buildSavePayload copies every field, keeps the field order and wraps it in the version numbers', () => {
  const source = { constructors: [{ name: 'Alpha', drivers: [{ name: 'A', rating: 80 }] }] };
  for (const field of save.SAVED_FIELDS) if (field !== 'constructorLineups') source[field === 'rivalStaffOfferYears' ? 'rivalStaffContractYears' : field] = `value of ${field}`;
  const parsed = JSON.parse(save.buildSavePayload(source));
  assert.deepEqual(Object.keys(parsed), ['schemaVersion', ...goldenFields, 'saveFormatVersion']);
  assert.equal(parsed.schemaVersion, 4);
  assert.equal(parsed.saveFormatVersion, 5);
  assert.equal(parsed.rivalStaffOfferYears, 'value of rivalStaffOfferYears');
  assert.equal(parsed.careerBudget, 'value of careerBudget');
  assert.deepEqual(parsed.constructorLineups, [{ name: 'Alpha', drivers: [{ name: 'A', rating: 80 }] }]);
});

test('a built save passes validation and is rejected when it comes from a newer version', () => {
  const payload = save.buildSavePayload({ constructors: [], careerStarted: true, completedRaces: [] });
  assert.equal(save.isValidCareerSaveText(payload), true);
  assert.equal(save.isValidCareerSaveText(validSave({ schemaVersion: 5 })), false);
  assert.equal(save.isValidCareerSaveText(validSave({ saveFormatVersion: 6 })), false);
});

test('validation rejects unreadable or malformed saves', () => {
  for (const bad of ['', 'not json', 'null', '42', '{}', JSON.stringify({ unrelated: 1 }), JSON.stringify({ careerStarted: 'yes' }), JSON.stringify({ completedRaces: {} }), JSON.stringify({ fantasyRoster: 'x' })]) assert.equal(save.isValidCareerSaveText(bad), false, bad);
  assert.equal(save.isValidCareerSaveText(JSON.stringify(new Array(1000).fill(0))), true);
  assert.equal(save.isValidCareerSaveText(JSON.stringify(new Array(1001).fill(0))), false);
});

test('writeSave keeps the last two valid saves as backups and verifies the write', () => {
  const storage = memoryStorage();
  save.writeSave(storage, validSave({ n: 1 }));
  assert.equal(storage.data.has(save.SAVE_BACKUP_KEY), false);
  save.writeSave(storage, validSave({ n: 2 }));
  assert.equal(storage.getItem(save.SAVE_BACKUP_KEY), validSave({ n: 1 }));
  assert.equal(storage.getItem(save.SAVE_PREVIOUS_BACKUP_KEY), validSave({ n: 1 }));
  save.writeSave(storage, validSave({ n: 3 }));
  assert.equal(storage.getItem(save.SAVE_KEY), validSave({ n: 3 }));
  assert.equal(storage.getItem(save.SAVE_BACKUP_KEY), validSave({ n: 2 }));
  assert.equal(storage.getItem(save.SAVE_PREVIOUS_BACKUP_KEY), validSave({ n: 1 }));
});

test('writeSave refuses invalid payloads and does not back up an invalid current save', () => {
  const storage = memoryStorage({ [save.SAVE_KEY]: 'garbage' });
  assert.throws(() => save.writeSave(storage, 'garbage'), /failed validation/);
  assert.equal(storage.getItem(save.SAVE_KEY), 'garbage');
  save.writeSave(storage, validSave());
  assert.equal(storage.data.has(save.SAVE_BACKUP_KEY), false);
});

test('writeSave and replaceSave report a write that cannot be read back', () => {
  assert.throws(() => save.writeSave(memoryStorage({}, { dropWrites: true }), validSave()), /Save verification failed/);
  assert.throws(() => save.replaceSave(memoryStorage({}, { dropWrites: true }), validSave(), 'cannot verify'), /cannot verify/);
});

test('replaceSave backs up the current valid save before replacing it', () => {
  const storage = memoryStorage({ [save.SAVE_KEY]: validSave({ n: 1 }) });
  save.replaceSave(storage, validSave({ n: 2 }), 'x');
  assert.equal(storage.getItem(save.SAVE_BACKUP_KEY), validSave({ n: 1 }));
  assert.equal(storage.getItem(save.SAVE_KEY), validSave({ n: 2 }));
  const broken = memoryStorage({ [save.SAVE_KEY]: 'garbage' });
  save.replaceSave(broken, validSave(), 'x');
  assert.equal(broken.data.has(save.SAVE_BACKUP_KEY), false);
});

test('recoverSave returns a valid or missing save untouched', () => {
  assert.deepEqual({ ...save.recoverSave(memoryStorage()) }, { value: null });
  assert.deepEqual({ ...save.recoverSave(memoryStorage({ [save.SAVE_KEY]: validSave() })) }, { value: validSave() });
});

test('recoverSave restores the backup of an invalid save and keeps the bad one', () => {
  const storage = memoryStorage({ [save.SAVE_KEY]: 'garbage', [save.SAVE_BACKUP_KEY]: validSave({ n: 7 }) });
  assert.deepEqual({ ...save.recoverSave(storage) }, { value: validSave({ n: 7 }), status: 'Recovered from backup' });
  assert.equal(storage.getItem(save.SAVE_KEY), validSave({ n: 7 }));
  assert.equal(storage.getItem(save.SAVE_CORRUPT_KEY), 'garbage');
});

test('recoverSave reports when an invalid save has no valid backup and changes nothing', () => {
  for (const backup of [undefined, 'also garbage']) {
    const storage = memoryStorage({ [save.SAVE_KEY]: 'garbage', ...(backup ? { [save.SAVE_BACKUP_KEY]: backup } : {}) });
    assert.deepEqual({ ...save.recoverSave(storage) }, { value: null, status: 'Save needs recovery' });
    assert.equal(storage.getItem(save.SAVE_KEY), 'garbage');
    assert.equal(storage.data.has(save.SAVE_CORRUPT_KEY), false);
  }
});

test('the component delegates saving, validation, backups and recovery to the domain module', () => {
  assert.match(component, /saveLoad\.buildSavePayload\(this\)/);
  assert.match(component, /saveLoad\.writeSave\(localStorage, payload\)/);
  assert.match(component, /saveLoad\.recoverSave\(localStorage\)/);
  assert.equal((component.match(/saveLoad\.replaceSave\(localStorage/g) ?? []).length, 2);
  assert.doesNotMatch(component, /localStorage\.setItem\('f1-draft-race-v2(?:-backup)?'/);
  assert.doesNotMatch(component, /localStorage\.getItem\('f1-draft-race-v2'\)/);
  assert.doesNotMatch(component, /private isValidCareerSaveText/);
});
