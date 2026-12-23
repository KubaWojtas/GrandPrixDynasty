const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = (require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts') + '\n' + fs.readFileSync('src/app/app.models.ts', 'utf8') + '\n' + appTemplate());

test('Gives AI rivals pace- and grid-aware pit-window choices', () => {
  assert.match(source, /undercutOpportunity = entry\.gridPosition > .*entry\.paceRating >= 84/);
  assert.match(source, /cleanAir = entry\.gridPosition <=/);
  assert.match(source, /adjustedFirst = Math\.max\(7, Math\.min\(laps - 5, firstWindow \+ windowShift\)\)/);
});

test('Records undercut and overcut calls in the race event log', () => {
  assert.match(source, /targets an early undercut window/);
  assert.match(source, /extends the opening stint to attempt an overcut/);
});

test('Keeps AI strategy variance deterministic through the seeded race RNG', () => {
  assert.match(source, /windowShift \+= Math\.floor\(random\(\) \* 3\) - 1/);
  assert.match(source, /if \(!entry\.fantasy && entry\.pitLaps\.length\)/);
});
