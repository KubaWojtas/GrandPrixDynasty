const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = (require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts') + '\n' + fs.readFileSync('src/app/app.models.ts', 'utf8') + '\n' + appTemplate());
test('Compares fresh-tyre gain against pit loss and rejoin traffic', () => {
  assert.match(source, /Compare a one-lap undercut against the cost of stopping now/);
  assert.match(source, /freshTyreGain: pitWall\.freshTyreGain\(lapsRemaining, entry\.tyreAge\)/);
  assert.match(source, /const expectedPitLoss = pitWall\.expectedPitLoss\(pitBaseLoss, isNeutralised, neutralisationType\)/);
  assert.match(source, /trafficRisk: pitWall\.trafficRisk\(pitWall\.carsNear\(/);
  assert.match(source, /const undercutValue = pitWall\.undercutValue\(\{/);
  const pitWall = require('./helpers/load-ts.cjs').loadTs('src/app/domain/pit-wall.ts');
  assert.ok(pitWall.freshTyreGain(3, 10) > pitWall.freshTyreGain(3, 2), 'older tyres gain more from a stop');
  assert.ok(pitWall.expectedPitLoss(23, true, 'SAFETY CAR') < pitWall.expectedPitLoss(23, false, ''), 'stopping is cheaper under a Safety Car');
});
test('Considers rival pit response and records strategic undercuts', () => {
  assert.match(source, /const rivalResponseLikely =/);
  const pitWall = require('./helpers/load-ts.cjs').loadTs('src/app/domain/pit-wall.ts');
  assert.match(pitWall.pitWallEvent('undercut', 'A', ''), /STRATEGY: .*attempts an undercut/);
  const base = { lap: 19, laps: 57, scheduledStop: 20, tyreAge: 12, neutralisationType: '', isNeutralised: false, rainActive: false, wetTyresMismatch: false, neutralisationWindow: false, tyreUrgency: true, rivalResponseLikely: false, decisionRoll: 0.1 };
  assert.equal(pitWall.decide({ ...base, undercutValue: 1.0 }), null, 'an undercut needs a value strictly above 1.0');
  assert.equal(pitWall.decide({ ...base, undercutValue: 1.01 }).kind, 'undercut');
  assert.equal(pitWall.decide({ ...base, undercutValue: 2, rivalResponseLikely: true }), null, 'no undercut if the rival is likely to respond');
});
