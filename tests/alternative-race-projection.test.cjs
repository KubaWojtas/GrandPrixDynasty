const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = (require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts') + '\n' + fs.readFileSync('src/app/app.models.ts', 'utf8') + '\n' + appTemplate());

test('strategy comparison projects remaining laps rather than comparing only static option estimates', () => {
  assert.match(source, /projectRemainingRaceSeconds\(/);
  assert.match(source, /for \(let offset = 1; offset <= laps; offset\+\+\)/);
  assert.match(source, /const baselineSeconds = this\.projectRemainingRaceSeconds\('stay'\)/);
  assert.match(source, /const projections = options\.map\(option => \(\{ option, seconds: this\.projectRemainingRaceSeconds\(option\.key\) \}\)\)/);
});

test('alternative projection accounts for pit loss, tyre degradation, weather and traffic', () => {
  assert.match(source, /const pitLoss = neutralised \? 15 : 22/);
  assert.match(source, /const wearRate = wet \? 3\.8 : 2\.8/);
  assert.match(source, /estimatedTrafficPenalty\(offset, key/);
  assert.match(source, /estimatedTrafficPenalty\(/);
});

test('projection is disclosed as a same-snapshot estimate, not a full race replay', () => {
  assert.match(source, /simplified rival pit-response model/);
  assert.match(source, /It is not a full race replay/);
});
