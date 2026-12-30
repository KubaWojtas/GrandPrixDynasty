const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = (require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());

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

test('Both race engines take the loss of the wrong tyres from the same weather model', () => {
  assert.equal(source.match(/raceWeather\.wetGripLoss\(/g).length, 2);
});
