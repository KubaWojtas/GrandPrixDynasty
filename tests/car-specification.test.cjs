const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts');
const html = appTemplate();
const css = fs.readFileSync('src/styles.css','utf8');

test('Exposes a live car specification instead of only lap-time gain', () => {
  assert.match(ts, /get carPerformanceStats\(\)/);
  for (const stat of ['Aerodynamics','Chassis & grip','Power unit','Tyre management','Reliability']) assert.ok(ts.includes(stat));
  assert.match(html, /What the car is good at/);
  assert.match(html, /class="car-drawing"/);
  assert.match(html, /\*ngFor="let stat of carPerformanceStats"/);
  assert.match(css, /\.car-drawing\{/);
});

test('Car profile values are connected to upgrades and installed R&D packages', () => {
  assert.match(ts, /carDesign\.areaStrength\(this\.carDesignOf\(this\.selectedCareerConstructorName\),this\.careerUpgrades,key/);
  assert.match(ts, /this\.developmentPackageWearMultiplier/);
  assert.match(ts, /this\.developmentPackageReliabilityBonus/);
  assert.match(ts, /this\.effectiveReliability/);
});
