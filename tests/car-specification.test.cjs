const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts');
const html = appTemplate();
const css = fs.readFileSync('src/styles.css','utf8');

test('Exposes a live car specification instead of only lap-time gain', () => {
  const hero = fs.readFileSync('src/app/pit-wall/pit-wall-panels.component.html','utf8');
  assert.match(hero, /class="car-drawing"/);
  assert.match(hero, /\*ngFor="let area of g\.carAreaLosses\(\)/);
  assert.match(css, /\.car-drawing\{/);
});

test('Car profile values are connected to the parts on the car', () => {
  assert.match(ts, /carDesign\.areaStrength\(this\.carDesignOf\(teamName\), this\.carWorkOf\(teamName\), area/);
  assert.match(ts, /this\.partsTyreWear\(this\.selectedCareerConstructorName\)/);
  assert.match(ts, /this\.effectiveReliability/);
});
