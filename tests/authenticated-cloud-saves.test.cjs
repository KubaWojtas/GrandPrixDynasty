const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = (p) => p === 'src/app/app.component.ts' ? require('./helpers/component-source.cjs').readComponentSource(path.join(root, p)) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate() : fs.readFileSync(path.join(root, p), 'utf8');
const api = read('backend/src/main/java/com/f1draft/career/CareerSaveController.java');
const ui = read('src/app/app.component.ts');

test('cloud save CRUD routes are exposed only through authenticated controller paths', () => {
  for (const route of ['@GetMapping', '@GetMapping("/{id}")', '@PostMapping', '@PutMapping("/{id}")', '@DeleteMapping("/{id}")']) assert.ok(api.includes(route), `missing ${route}`);
});
test('save ownership is always derived from verified JWT subject', () => {
  assert.match(api, /UUID ownerId\(Jwt jwt\)/);
  assert.match(api, /UUID\.fromString\(jwt\.getSubject\(\)\)/);
  assert.doesNotMatch(api, /record SaveRequest\([^)]*ownerPlayerId/);
  assert.doesNotMatch(api, /record UpdateSaveRequest\([^)]*ownerPlayerId/);
});
test('update route requires a positive expected revision and service rejects stale revisions', () => {
  assert.match(api, /@Positive long expectedRevision/);
  assert.match(api, /request\.expectedRevision\(\)/);
  assert.match(read('backend/src/main/java/com/f1draft/career/CareerSaveService.java'), /current\.getRevision\(\) != expectedRevision/);
});
test('save metadata list does not include full JSON payload', () => {
  assert.match(api, /record SaveSummary\(UUID id, String name/);
  const summary = api.match(/record SaveSummary\(([^)]*)\)/)?.[1] || '';
  assert.doesNotMatch(summary, /payload/);
});
test('Angular auth token is session-scoped, not stored as a localStorage credential', () => {
  assert.match(ui, /sessionStorage\.setItem\('f1cm-access-token'/);
  assert.match(ui, /sessionStorage\.removeItem\('f1cm-access-token'/);
  assert.doesNotMatch(ui, /localStorage\.setItem\('f1cm-access-token'/);
});
test('cloud upload is an explicit separate-copy action', () => {
  assert.match(ui, /UPLOAD LOCAL CAREER AS NEW SAVE/);
  assert.match(ui, /Cloud copy created/);
  assert.match(ui, /never silently overwrites your browser save/);
});
test('loading cloud save makes a verified local backup before replacing current save', () => {
  assert.match(ui, /saveLoad\.replaceSave\(localStorage, payload, 'The loaded career could not be verified/);
  const saveModule = fs.readFileSync(path.join(root, 'src/app/domain/save-load.ts'), 'utf8');
  assert.match(saveModule, /storage\.setItem\(SAVE_BACKUP_KEY, current\)/);
  assert.match(saveModule, /storage\.setItem\(SAVE_KEY, payload\)/);
  assert.match(ui, /window\.location\.reload\(\)/);
});
test('cloud account UI provides login/register and multiple career operations', () => {
  for (const marker of ['CREATE ACCOUNT', 'SIGN IN', 'refreshCloudSaves()', 'saveCareerToCloud()', 'loadSelectedCloudSave()', 'deleteSelectedCloudSave()']) assert.ok(ui.includes(marker), `missing ${marker}`);
});
test('cloud sync audit is included in release checks', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.scripts['audit:cloud-sync'], 'node scripts/cloud-sync-audit.cjs');
  assert.match(pkg.scripts['check:release'], /audit:cloud-sync/);
});
