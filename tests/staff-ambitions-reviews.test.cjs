const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Models persistent staff ambitions and annual reviews', () => {
  assert.match(app, /type StaffAmbition = \{ role:StaffRole; satisfaction:number; supportedYear:number; lastReviewYear:number; reviews:number; \}/);
  assert.match(app, /staffAmbitions: Partial<Record<StaffRole, StaffAmbition>>/);
  assert.match(app, /resolveStaffAmbition\(role: StaffRole, choice: 'support'\|'decline'\)/);
  assert.match(app, /reviewStaffPerformance\(role: StaffRole\)/);
});

test('Supporting ambitions has role-specific finance and gameplay effects', () => {
  assert.match(app, /Staff ambition · \$\{this\.staffRoleLabel\(role\)\}/);
  assert.match(app, /project\.qualityEstimate=Math\.min\(1\.1,project\.qualityEstimate\+0\.025\)/);
  assert.match(app, /this\.driverMorale\[name\]=Math\.min\(100,\(this\.driverMorale\[name\]\?\?60\)\+2\)/);
  assert.match(app, /this\.sponsorReputation=Math\.min\(100,this\.sponsorReputation\+4\)/);
  assert.match(app, /ambition\.satisfaction=Math\.max\(0,ambition\.satisfaction-14\)/);
});

test('Ambitions persist, are restored safely, and reset for new staff', () => {
  assert.match(app, /staffAmbitions:this\.staffAmbitions/);
  assert.match(app, /parsed\?\.staffAmbitions/);
  assert.match(app, /this\.staffAmbitions\[candidate\.role\] = \{role:candidate\.role,satisfaction:60/);
  assert.match(app, /this\.staffAmbitions = \{\}/);
});

test('Staff ambitions have responsive styling', () => {
  assert.match(css, /Staff ambitions and performance reviews/);
  assert.match(css, /\.staff-ambition-grid/);
});
