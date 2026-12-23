const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = appTemplate();
const live = fs.readFileSync('src/app/features/live-race.feature.ts', 'utf8');
const home = fs.readFileSync('src/app/features/home.feature.ts', 'utf8');

test('engine and gearbox show their health, not their wear', () => {
  assert.doesNotMatch(html, /\{\{ (powerUnitState\(\w+\)|\(entry)\.(engine|gearbox)WearPercent[^}]*\| number/, 'no raw wear number is printed');
  assert.doesNotMatch(html, /\[style\.width\.%\]="powerUnitState\(\w+\)\.(engine|gearbox)WearPercent"/, 'bars fill with health');
  assert.match(html, /\{\{ 100 - powerUnitState\(asset\)\.gearboxWearPercent \| number:'1\.0-0' \}\}% health<\/b>/);
  assert.match(html, /<th class="num">Engine health<\/th><th class="num">Gearbox health<\/th>/);
});

test('race radio and home messages talk about health too', () => {
  assert.match(live, /Gearbox health is down to \$\{\(100 - \(car\.gearboxWearPercent \?\? 0\)\)\.toFixed\(0\)\}%\./);
  assert.match(home, /is worn \(\$\{health\}% health\)/);
});
