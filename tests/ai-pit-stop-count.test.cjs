const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadTs } = require('./helpers/load-ts.cjs');

const ts = require('./helpers/component-source.cjs').readComponentSource(path.join(__dirname, '../src/app/app.component.ts'));
const pitWall = loadTs('src/app/domain/pit-wall.ts');
const sim = ts.slice(ts.indexOf('  simulateRace(fastForward = false): void {'), ts.indexOf('  toggleStrategyPlanner(): void {'));

test('the AI pit wall re-plans only the next stop that has not been made yet', () => {
  // Re-planning pitLaps[0] after the first stop let a tyre-limit call add a stop every 11 laps:
  // AI cars averaged 3.7 stops (up to 9) to the player's 1.2, so even the slowest player car won races.
  assert.match(sim, /const nextStopIndex = entry\.pitStops;/);
  assert.match(sim, /const scheduledStop = hasPlannedStop \? entry\.pitLaps\[nextStopIndex\] : Number\.POSITIVE_INFINITY;/);
  assert.match(sim, /entry\.pitLaps\[nextStopIndex\] = pitDecision\.stopLap;/);
  assert.doesNotMatch(sim, /entry\.pitLaps\[0\] = pitDecision\.stopLap/);
});

test('after the last planned stop only a weather change or a cheap Safety Car stop can bring an AI car in', () => {
  assert.match(sim, /if \(pitDecision && \(hasPlannedStop \|\| pitDecision\.kind === 'conditions' \|\| pitDecision\.kind === 'neutralisation'\)\)/);
  const base = { laps: 57, neutralisationType: 'SAFETY CAR', isNeutralised: false, rainActive: false, wetTyresMismatch: false,
    neutralisationWindow: false, undercutValue: 0, rivalResponseLikely: false, decisionRoll: 0.5 };
  // With no planned stop left (scheduledStop = Infinity), worn tyres no longer trigger a "tyre limit" stop.
  assert.equal(pitWall.decide({ ...base, lap: 40, scheduledStop: Number.POSITIVE_INFINITY, tyreAge: 15, tyreUrgency: true }), null);
  // The same worn tyres at a passed planned stop still do, which is the case the next-stop index now limits.
  assert.equal(pitWall.decide({ ...base, lap: 40, scheduledStop: 28, tyreAge: 15, tyreUrgency: true })?.kind, 'tyre-limit');
  // Rain on slick tyres still brings a car in.
  assert.equal(pitWall.decide({ ...base, lap: 40, scheduledStop: Number.POSITIVE_INFINITY, tyreAge: 3, tyreUrgency: false, rainActive: true, wetTyresMismatch: true })?.kind, 'conditions');
});
