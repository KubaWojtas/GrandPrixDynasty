const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const ts = require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts'));
const models = fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8');
const html = appTemplate();

test('Defines ten hidden personality traits for drivers and staff', () => {
  for (const trait of ['model-citizen','fickle','professional','perfectionist','resilient','workaholic','pressure-sensitive','ambitious','team-player','independent']) {
    assert.ok(models.includes(`'${trait}'`) || ts.includes(`'${trait}'`), `missing ${trait}`);
  }
  assert.match(ts, /hiddenStaffProfile\(staffId:string\)/);
  assert.match(ts, /staffHiddenProfiles/);
});

test('Model Citizen and Fickle have distinct hidden potential-realisation risk ranges', () => {
  const character = require('./helpers/load-ts.cjs').loadTs('src/app/domain/driver-character.ts');
  const person = (professionalism, others) => ({ professionalism, ambition: 12, pressure: others, temperament: others, teamwork: others });
  assert.equal(character.leadingTrait(person(18, 16)), 'model-citizen');
  assert.equal(character.leadingTrait(person(6, 9)), 'fickle');
  assert.ok(character.wastedTalent(person(18, 16)) <= 10 && character.wastedTalent(person(6, 9)) >= 35);
  assert.match(ts, /effectiveRisk=.*potentialRealisationRisk/);
});

test('driver mentoring reduces potential-realisation risk and supports development', () => {
  assert.match(ts, /driverMentorBonus\(name:string\)/);
  assert.match(ts, /effectiveRisk=Math\.max\(0,\(hidden\.potentialRealisationRisk\?\?20\)-mentorBonus\)/);
});

test('facility condition deteriorates annually and maintenance restores condition', () => {
  assert.match(ts, /processFacilityWearAndMaintenance\(\)/);
  assert.match(ts, /facilityCondition\[key\]=Math\.max\(45/);
  assert.match(ts, /annual maintenance/);
  assert.match(ts, /facilityCondition\[key\]=Math\.min\(100/);
  assert.match(ts, /facilityCondition:this\.facilityCondition/);
  assert.match(html, /facilityConditionLabel\(facility\.key\)/);
});

test('hidden talent and facility state are persisted and migrated safely', () => {
  assert.match(ts, /driverCareerProfiles:this\.driverCareerProfiles/);
  assert.match(ts, /parsed\.driverCareerProfiles/);
  assert.match(ts, /parsed\.staffHiddenProfiles/);
  assert.match(ts, /parsed\.facilityCondition/);
});
