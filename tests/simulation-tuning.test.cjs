const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = (require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8'));

test('Includes continuous dirty-air cost and suppresses it under neutralisation', () => {
  assert.match(source, /const dirtyAirPenalty = !neutralised && trafficAhead && gapAhead < 2\.5/);
  assert.match(source, /gapAhead < 1\.0 \? 0\.16 : gapAhead < 1\.5 \? 0\.10 : 0\.045/);
});

test('Tyre condition contributes directly to lap pace', () => {
  assert.match(source, /const tyreFadePenalty = tyreLife\.fadePenalty\(tyreConditionPercent\)/);
  const { fadePenalty } = require('./helpers/load-ts.cjs').loadTs('src/app/domain/tyre-life.ts');
  assert.ok(fadePenalty(78) === 0 && Math.abs(fadePenalty(28) - 0.7) < 1e-9);
  assert.match(source, /degradation \+ tyreFadePenalty \+ tyreWarmupPenalty/);
});

test('Distinguishes heavy-rain tyre mismatch from intermediate and wet conditions', () => {
  assert.match(source, /const heavyRain = \/heavy\/i\.test/);
  assert.match(source, /heavyRain \? 3\.0 : 1\.7/);
  assert.match(source, /tyre === 'Wet' && !heavyRain \? 0\.55/);
});
