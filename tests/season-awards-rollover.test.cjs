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
  assert.match(html, /\*ngFor="let award of end\.awards"/);
  assert.match(html, /Drivers' championship/);
  assert.match(html, /'Teams' : 'Constructors' \}\}' championship/);
  assert.match(html, /Start the 28-day off-season/);
  assert.match(ts, /openSeasonAwardsBeforeRollover\(\): void/);
  assert.match(ts, /continueAfterSeasonAwards\(\): void/);
  assert.match(css, /\.season-end-awards\{/);
});
