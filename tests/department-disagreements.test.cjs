const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const ts = require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts'));
const html = appTemplate();
const models = fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8');

test('Models department disputes with positions, resolution and saved outcome', () => {
  assert.match(models, /export type DepartmentDispute/);
  assert.match(ts, /departmentDisputes: DepartmentDispute\[\]/);
  assert.match(ts, /departmentDisputes:this\.departmentDisputes/);
  assert.match(ts, /parsed\?\.departmentDisputes/);
});

test('Senior department disagreements can emerge during weekly calendar processing', () => {
  assert.match(ts, /this\.maybeGenerateDepartmentDispute\(date\)/);
  assert.match(ts, /maybeGenerateDepartmentDispute/);
  assert.match(ts, /technicalDirector, engineer=this\.staffRoster\.raceEngineer, sporting=this\.staffRoster\.sportingDirector/);
  assert.match(ts, /this\.careerCalendarNews\.unshift\(\{date:iso,title:'Senior management disagreement'/);
});

test('Unresolved management disagreements pause calendar advancement until the player decides', () => {
  assert.match(ts, /!this\.pendingDepartmentDispute && this\.careerStarted/);
  assert.match(ts, /if\(this\.pendingDepartmentDispute\)\{this\.calendarAdvanceNotice=/);
});

test('Player can back aerodynamics, reliability, or broker a compromise with distinct consequences', () => {
  assert.match(ts, /resolveDepartmentDispute\(choice:'aero'\|'reliability'\|'balanced'\)/);
  assert.match(ts, /Management decision · accelerated aerodynamics/);
  assert.match(ts, /Management decision · reliability programme/);
  assert.match(ts, /this\.developmentPriority='balanced'/);
  assert.match(ts, /pair\.cooperation=Math\.min\(100,pair\.cooperation\+5\)/);
});

test('Department decisions are presented in Team staff management, not as inbox mail', () => {
  assert.match(html, /Needs your decision/);
  assert.match(html, /Back aerodynamics, €900k/);
  assert.match(html, /Back reliability, €750k/);
  assert.match(html, /Find a compromise/);
  assert.match(html, /resolveDepartmentDispute\('balanced'\)/);
});
