const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { loadTs } = require('./helpers/load-ts.cjs');

const { retirementOf } = loadTs('src/app/domain/retirement.ts');
const html = appTemplate();

test('reads the cause and lap of every kind of retirement from the race log', () => {
  assert.deepEqual(retirementOf('Alex Albon', ['Alex Albon retires on lap 23 with a gearbox failure.']).cause, 'Gearbox failure');
  assert.equal(retirementOf('Alex Albon', ['Alex Albon retires on lap 23 with a power unit failure.']).lap, 23);
  assert.equal(retirementOf('Carlos Sainz', ['Carlos Sainz retires on lap 4 after a driver incident.']).cause, 'Crash');
  const suspension = retirementOf('Carlos Sainz', ['Carlos Sainz retires on lap 9 with broken suspension after contact with Lance Stroll.']);
  assert.equal(suspension.cause, 'Broken suspension');
  assert.match(suspension.explanation, /after contact with Lance Stroll\.$/);
});

test('a retirement later in the race is not shown before that lap', () => {
  assert.equal(retirementOf('Alex Albon', ['Alex Albon retires on lap 23 with a gearbox failure.'], 20), null);
  assert.equal(retirementOf('Alex Albon', ['Carlos Sainz retires on lap 3 after a driver incident.']), null);
});

test('the live race explains why your driver is out', () => {
  assert.match(html, /<div class="money-note warn race-retired" \*ngFor="let out of liveOwnRetirements"><b>\{\{ out\.name \}\} is out of the race<\/b>/);
  assert.match(html, /Out on lap \{\{ liveRetirement\(entry\.name\)\?\.lap \?\? liveRaceLap \}\} · \{\{ liveRetirement\(entry\.name\)\?\.cause \?\? 'Retired' \}\}/);
});
