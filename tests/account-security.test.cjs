const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = (file) => file === 'src/app/app.component.ts' ? require('./helpers/component-source.cjs').readComponentSource(path.join(root, file)) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate() : fs.readFileSync(path.join(root, file), 'utf8');

test('Creates accounts with normalized email and a BCrypt password hash', () => {
  const service = read('backend/src/main/java/com/f1draft/account/AuthService.java');
  const entity = read('backend/src/main/java/com/f1draft/account/PlayerAccount.java');
  assert.match(service, /passwords\.encode\(password\)/);
  assert.match(service, /toLowerCase\(Locale\.ROOT\)/);
  assert.match(entity, /password_hash/);
});

test('Issues short-lived JWTs and validates their issuer', () => {
  assert.match(read('backend/src/main/java/com/f1draft/account/AuthService.java'), /expiresAt\(now\.plusSeconds\(ttlSeconds\)\)/);
  assert.match(read('backend/src/main/java/com/f1draft/security/SecurityConfiguration.java'), /createDefaultWithIssuer\(issuer\)/);
  assert.match(read('backend/src/main/java/com/f1draft/security/SecurityConfiguration.java'), /bytes\.length < 32/);
});

test('Protects career APIs and limits historical writes to admins', () => {
  const security = read('backend/src/main/java/com/f1draft/security/SecurityConfiguration.java');
  assert.match(security, /"\/api\/auth\/me", "\/api\/career-saves", "\/api\/career-saves\/\*\*"\)\.authenticated\(\)/);
  assert.match(security, /requestMatchers\("\/api\/historical\/\*\*"\)\.hasRole\("ADMIN"\)/);
  assert.match(security, /SessionCreationPolicy\.STATELESS/);
});

test('Requires an external database password and a JWT secret', () => {
  const properties = read('backend/src/main/resources/application.properties');
  assert.doesNotMatch(properties, /f1draft_dev_password/);
  assert.match(properties, /SPRING_DATASOURCE_PASSWORD:/);
  assert.match(properties, /JWT_SECRET/);
});

test('Links career-save ownership to a player account', () => {
  const migration = read('backend/src/main/resources/db/migration/V3__player_accounts_and_auth.sql');
  assert.match(migration, /CREATE TABLE player_account/);
  assert.match(migration, /UNIQUE INDEX[^;]+LOWER\(email\)/s);
  assert.match(migration, /FOREIGN KEY \(owner_player_id\) REFERENCES player_account\(id\) ON DELETE CASCADE/);
});
