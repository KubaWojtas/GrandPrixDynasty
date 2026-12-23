const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = (p) => p === 'src/app/app.component.ts' ? require('./helpers/component-source.cjs').readComponentSource(path.join(root, p)) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate() : fs.readFileSync(path.join(root, p), 'utf8');

test('Adds a versioned JSONB career-save migration with owner-scoped indexes', () => {
  const sql = read('backend/src/main/resources/db/migration/V2__career_cloud_save_storage.sql');
  assert.match(sql, /CREATE TABLE career_save/i);
  assert.match(sql, /owner_player_id UUID NOT NULL/i);
  assert.match(sql, /payload JSONB NOT NULL/i);
  assert.match(sql, /jsonb_typeof\(payload\) = 'object'/i);
  assert.match(sql, /uq_career_save_owner_name/i);
  assert.match(sql, /idx_career_save_owner_updated/i);
});

test('Repository queries scope every read to the owning player', () => {
  const repository = read('backend/src/main/java/com/f1draft/career/CareerSaveRepository.java');
  assert.match(repository, /findAllByOwnerPlayerIdOrderByUpdatedAtDesc/);
  assert.match(repository, /findByIdAndOwnerPlayerId/);
  assert.match(repository, /existsByOwnerPlayerIdAndSaveNameIgnoreCase/);
  assert.doesNotMatch(repository, /findById\(/);
});

test('Service validates owner, payload size, JSON shape and supported save versions', () => {
  const service = read('backend/src/main/java/com/f1draft/career/CareerSaveService.java');
  assert.match(service, /requireOwner\(authenticatedOwnerId\)/);
  assert.match(service, /MAX_PAYLOAD_CHARACTERS = 10_000_000/);
  assert.match(service, /root\.isObject\(\)/);
  assert.match(service, /Unsupported save format version/);
  assert.match(service, /expectedRevision/);
  assert.match(service, /HttpStatus\.CONFLICT/);
});

test('deliberately defers HTTP exposure until authentication is implemented', () => {
  const service = read('backend/src/main/java/com/f1draft/career/CareerSaveService.java');
  assert.match(service, /HTTP endpoints are intentionally deferred until authentication is in place/);
});
