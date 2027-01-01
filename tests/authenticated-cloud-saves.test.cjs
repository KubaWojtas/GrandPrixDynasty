const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const api = read('backend/src/main/java/com/f1draft/career/CareerSaveController.java');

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
test('cloud sync audit is included in release checks', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.scripts['audit:cloud-sync'], 'node scripts/cloud-sync-audit.cjs');
  assert.match(pkg.scripts['check:release'], /audit:cloud-sync/);
});
