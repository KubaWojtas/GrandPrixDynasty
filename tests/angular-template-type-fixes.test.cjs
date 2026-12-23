const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const ts = require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts'));
const html = appTemplate();

test('Career HQ tab type includes legacy driver and staff panel states', () => {
  assert.match(ts, /careerHqTab: 'overview' \| 'teamOverview' \| 'team' \| 'development' \| 'seasonFinance' \| 'finances' \| 'cashFlow' \| 'commitments' \| 'sponsors' \| 'transactions' \| 'reports' \| 'regulations' \| 'drivers' \| 'staff' \| 'contracts' = 'overview'/);
});

test('Driver personality evolution exposes the last event year used by the template', () => {
  assert.match(ts, /driverPersonalityEvolution\(name:string\):\{[^}]*lastEventYear:number/);
  assert.match(ts, /lastEventYear:this\.seasonYear/);
  assert.match(html, /driverPersonalityEvolution\(name\) as change/);
});

test('Math is explicitly exposed to the Angular template', () => {
  assert.match(ts, /readonly Math = Math;/);
  assert.match(html, /Math\.ceil\(driver\.racesRemaining/);
});
