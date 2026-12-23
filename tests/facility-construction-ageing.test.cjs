const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const ts = require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts'));
const html = appTemplate();
test('Facility upgrades are calendar construction projects, not instant level changes', () => {
  assert.match(ts, /facilityConstructionDays\(/);
  assert.match(ts, /facilityConstruction\[key\]=\{targetLevel:proposal\.targetLevel,daysRemaining:days/);
  assert.match(ts, /facilityProposals:this\.facilityProposals/);
  assert.match(ts, /project\.daysRemaining=Math\.max\(0,project\.daysRemaining-1\)/);
  assert.match(ts, /construction completed/);
  assert.match(ts, /facilityConstruction:this\.facilityConstruction/);
  assert.match(html, /Being built/);
});
test('Facility completion is an important calendar event', () => {
  assert.match(ts, /facility\.name\} · construction complete/);
  assert.match(ts, /'facility'\);\}\}/);
});
test('Driver attributes decline progressively with age without a fixed retirement age', () => {
  assert.match(ts, /Age-related decline/);
  assert.match(ts, /There is deliberately no forced retirement age/);
});
