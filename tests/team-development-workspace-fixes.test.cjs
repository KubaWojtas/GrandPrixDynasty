const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts'));
const html = appTemplate();

test('team contracts remain on the team destination and use a valid career destination key', () => {
  assert.match(ts, /careerHqTab: [^;]*'staff' \| 'contracts' = 'overview'/);
  assert.match(ts, /section === 'team' && tab === 'contracts' \? 'team'/);
  assert.match(ts, /if \(tab === 'contracts'\) this\.careerHqTab = 'contracts';/);
  assert.match(html, /activeTab === 'team' && isContractsDestination\(\)/);
});

test('contracts destination survives local career restore', () => {
  assert.match(ts, /if\(\(this\.activeTab as string\)==='contracts'\)\{this\.activeTab='team';this\.activeDockSection='team';this\.careerHqTab='contracts';\}/);
  assert.match(ts, /if\(this\.activeTab==='team'\)\{this\.activeDockSection='team';if\(this\.careerHqTab!=='contracts'\)this\.careerHqTab='teamOverview';\}/);
});

test('car upgrades panel is mounted only on the car development destination or HQ development view', () => {
  assert.match(html, /career-management-panel" \*ngIf="careerHqTab === 'development' && \(activeTab === 'career' \|\| \(activeDockSection === 'car' && activeTab === 'development'\)\)"/);
});

test('car specification draws the car from above in team colours', () => {
  const hero = require('node:fs').readFileSync('src/app/pit-wall/pit-wall-panels.component.html', 'utf8');
  assert.match(hero, /class="car-drawing"[^>]*\[style\.--car\]="g\.carColor\(\)"/);
  for (const part of ['car-tyre', 'car-wing', 'car-halo', 'car-cockpit', 'car-paint']) assert.match(hero, new RegExp('class="' + part + '"'));
});
