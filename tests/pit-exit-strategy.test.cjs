const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = (require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts') + '\n' + fs.readFileSync('src/app/app.models.ts', 'utf8') + '\n' + appTemplate());
test('Estimates pit-exit position from current race gaps', () => {
  assert.match(source, /Estimate pit-exit position from current gaps/);
  assert.match(source, /const projectedPlace = 1 \+ running\.filter/);
  assert.match(source, /currentPositionForPit\(entry, running, previousOrder\)/);
});
test('Models rejoin traffic costs and records race events', () => {
  assert.match(source, /const trafficCars = pitWall\.carsNear\(running\.filter/);
  assert.match(source, /const rejoinTrafficLoss = pitWall\.rejoinTrafficLoss\(trafficCars, underNeutralisation\)/);
  const pitWall = require('./helpers/load-ts.cjs').loadTs('src/app/domain/pit-wall.ts');
  assert.equal(pitWall.rejoinTrafficLoss(10, false), 2.4, 'traffic loss is capped at 2.4 s');
  assert.equal(pitWall.rejoinTrafficLoss(2, false), 1.3);
  assert.equal(pitWall.rejoinTrafficLoss(5, true), 0, 'no traffic penalty under a neutralisation');
  assert.match(source, /PIT EXIT: .*rejoins in traffic/);
  assert.match(source, /PIT EXIT: .*projected to lose track position/);
});
test('Preserves adaptive AI pit wall and pit-stop accounting', () => {
  assert.match(source, /if \(entry\.pitLaps\.includes\(lap\)\)/);
  assert.match(source, /entry\.pitStops\+\+/);
  assert.match(source, /AI pit wall re-evaluates the planned stop using live race conditions/);
});
