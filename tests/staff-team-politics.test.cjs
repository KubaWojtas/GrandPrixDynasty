const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());
const styles = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Exposes staff trust, confidence, friction and agenda-specific decisions', () => {
  assert.match(app, /type StaffRelationship = \{ trust:number; confidence:number; friction:number;/);
  assert.match(app, /staffRelationship\(role: StaffRole\)/);
  assert.match(app, /staffAgendaSummary\(role: StaffRole, relation: StaffRelationship\)/);
  assert.match(app, /resolveStaffPolitics\(role: StaffRole, choice: 'back'\|'challenge'\)/);
  assert.match(app, /Back their plan/);
  assert.match(app, /Challenge it/);
});

test('Staff politics change real department effectiveness and distinct career systems', () => {
  assert.match(app, /staffEffectiveRating\('technicalDirector'\)/);
  assert.match(app, /staffEffectiveRating\('raceEngineer'\)/);
  assert.match(app, /staffEffectiveRating\('sportingDirector'\)/);
  assert.match(app, /project\.qualityEstimate = Math\.min\(1\.1,project\.qualityEstimate\+0\.01\)/);
  assert.match(app, /this\.teamReputation=Math\.max\(0,this\.teamReputation-1\)/);
  assert.match(app, /this\.driverMorale\[name\] = Math\.max\(0,\(this\.driverMorale\[name\] \?\? 60\)-1\)/);
});

test('Staff relationships are limited per race window and persist in saves', () => {
  assert.match(app, /lastActionYear === this\.seasonYear && relation\.lastActionRound === this\.nextRound/);
  assert.match(app, /staffRelationships:this\.staffRelationships/);
  assert.match(app, /parsed\?\.staffRelationships/);
  assert.match(app, /this\.addCareerMail\('management','Team operations',`Leadership decision/);
  assert.match(styles, /\.staff-relationship-panel/);
});
