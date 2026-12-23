const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const ts = require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts'));
const html = appTemplate();
const models = fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8');
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('driver and race-engineer chemistry is persistent and seeded from hidden personality compatibility', () => {
  assert.match(models, /export type DriverStaffChemistry/);
  assert.match(ts, /driverStaffRelationship\(driverName:string,role:StaffRole\)/);
  assert.match(ts, /personalityCompatibility\(driver\.hiddenTrait\|\|'professional',staffProfile\.trait\)/);
  assert.match(ts, /driverStaffChemistry:this\.driverStaffChemistry/);
  assert.match(ts, /parsed\?\.driverStaffChemistry/);
});

test('race weekends gradually develop driver-engineer trust, friction and familiarity only once per event', () => {
  assert.match(ts, /processDriverStaffChemistry\(race:Race\)/);
  assert.match(ts, /relation\.lastProcessedKey===key/);
  assert.match(ts, /relation\.familiarity=Math\.min\(100,relation\.familiarity\+4\)/);
  assert.match(ts, /this\.processDriverStaffChemistry\(race\)/);
});

test('senior staff cooperation affects effective staff rating and is saved', () => {
  assert.match(models, /export type StaffTeamChemistry/);
  assert.match(ts, /staffPairRelationship\(roleA:StaffRole,roleB:StaffRole\)/);
  assert.match(ts, /staffTeamChemistry:this\.staffTeamChemistry/);
  assert.match(ts, /parsed\?\.staffTeamChemistry/);
  assert.match(ts, /\+synergy/);
});

test('staff management exposes concise driver-engineer and leadership chemistry cards', () => {
  assert.match(html, /Working relationships/);
  assert.match(html, /Working relationships/);
  assert.match(html, /staffPairChemistrySummary\(\)/);
  assert.match(css, /\.staff-chemistry-panel/);
});
