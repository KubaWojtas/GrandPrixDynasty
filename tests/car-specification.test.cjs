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
  const hero = fs.readFileSync('src/app/pit-wall/pit-wall-panels.component.html','utf8');
  assert.match(hero, /class="car-drawing"/);
  assert.match(hero, /\*ngFor="let area of g\.carAreaLosses\(\)/);
  assert.match(css, /\.car-drawing\{/);
});

test('Car profile values are connected to upgrades and installed R&D packages', () => {
  assert.match(ts, /carDesign\.areaStrength\(this\.carDesignOf\(this\.selectedCareerConstructorName\),this\.careerUpgrades,key/);
  assert.match(ts, /this\.developmentPackageWearMultiplier/);
  assert.match(ts, /this\.developmentPackageReliabilityBonus/);
  assert.match(ts, /this\.effectiveReliability/);
});
