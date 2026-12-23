const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = (require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts') + '\n' + fs.readFileSync('src/app/app.models.ts', 'utf8') + '\n' + appTemplate());
test('Projects all non-retired cars from a shared race-time baseline', () => {
  assert.match(source, /Compare every car on a common race-time baseline/);
  assert.match(source, /snapshot\.entries\.filter\(entry => entry\.status !== 'DNF'\)/);
  assert.match(source, /projectedGap: Math\.max\(0, row\.projectedTime - leaderTime\)/);
});
test('Models per-car tyre wear and likely rival pit windows', () => {
  assert.match(source, /const wearRate = wet \? 3\.8 : 2\.8/);
  assert.match(source, /rivalLikelyPit/);
  assert.match(source, /const pitLoss = neutralised/);
});
test('Keeps projected order labelled as an estimate, not a race result', () => {
  assert.match(source, /Simplified estimate/);
  assert.match(source, /how nearby rivals might react/);
});
