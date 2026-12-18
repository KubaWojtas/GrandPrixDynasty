const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = (require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts')) + '\n' + require('./helpers/component-source.cjs').readSaveLoad() + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8'));

test('Versions new saves and verifies storage writes', () => {
  assert.match(source, /JSON\.stringify\(\{schemaVersion:4, careerSettledRaceKeys:/);
  assert.match(source, /saveFormatVersion:5/);
  assert.match(source, /persistSavePayload\(payload: string\)/);
  assert.match(source, /Save verification failed/);
  assert.match(source, /f1-draft-race-v2-backup/);
});

test('Validates save shape and attempts backup recovery', () => {
  assert.match(source, /export function isValidCareerSaveText\(raw: string\)/);
  assert.match(source, /hasRecognisedShape/);
  assert.match(source, /The current save is invalid and no valid backup was found/);
  assert.match(source, /f1-draft-race-v2-corrupt/);
});

test('Provides JSON export and guarded import controls', () => {
  assert.match(source, /exportCareerSave\(\): void/);
  assert.match(source, /async importCareerSave\(event: Event\)/);
  assert.match(source, /file\.size > 25 \* 1024 \* 1024/);
  assert.match(source, /format:'f1-career-manager-save'/);
  assert.match(source, /EXPORT SAVE/);
  assert.match(source, /IMPORT SAVE/);
});
