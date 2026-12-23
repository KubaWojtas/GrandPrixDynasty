const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const html = appTemplate();
const ts = require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts');
const css = fs.readFileSync('src/styles.css','utf8');
test('Next season opens the season awards ceremony first', () => {
  assert.match(html, /Season awards & next year/);
  assert.match(html, /openSeasonAwardsBeforeRollover\(\)/);
  assert.match(html, /seasonComplete && showSeasonSummary/);
  assert.match(html, /\*ngFor="let award of seasonAwards"/);
  assert.match(html, /Drivers' championship/);
  assert.match(html, /Constructors' championship/);
  assert.match(html, /START 28-DAY OFF-SEASON →|BEGIN .*SEASON →/);
  assert.match(ts, /openSeasonAwardsBeforeRollover\(\): void/);
  assert.match(ts, /continueAfterSeasonAwards\(\): void/);
  assert.match(css, /Season awards and year-end ceremony/);
});
