const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = (require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts') + '\n' + fs.readFileSync('src/app/app.models.ts', 'utf8') + '\n' + appTemplate());

test('Re-evaluates AI stops from live weather, neutralisation and tyre age', () => {
  assert.match(source, /AI pit wall re-evaluates the planned stop using live race conditions/);
  assert.match(source, /const wetTyresMismatch = pitWall\.wetTyresMismatch\(\{rainActive,heavyRain,tyre:entry\.tyre\}\)/);
  assert.match(source, /const neutralisationWindow = pitWall\.neutralisationWindow\(\{isNeutralised,lap,laps\}\)/);
  assert.match(source, /const tyreUrgency = pitWall\.tyreUrgency\(entry\.tyreAge, entry\.tyre\)/);
  const pitWall = require('./helpers/load-ts.cjs').loadTs('src/app/domain/pit-wall.ts');
  assert.equal(pitWall.tyreUrgency(11, 'Hard'), true);
  assert.equal(pitWall.tyreUrgency(10, 'Hard'), false);
  assert.equal(pitWall.tyreUrgency(8, 'Soft'), true);
  assert.equal(pitWall.wetTyresMismatch({ rainActive: true, heavyRain: true, tyre: 'Intermediate' }), true);
  assert.equal(pitWall.wetTyresMismatch({ rainActive: false, heavyRain: false, tyre: 'Wet' }), true);
  assert.equal(pitWall.neutralisationWindow({ isNeutralised: true, lap: 3, laps: 57 }), false);
  assert.equal(pitWall.neutralisationWindow({ isNeutralised: true, lap: 20, laps: 57 }), true);
});

test('Keeps player fantasy pit decisions unchanged and AI choices deterministic', () => {
  assert.match(source, /if \(!entry\.fantasy && entry\.status === 'Finished' && entry\.pitLaps\.length\)/);
  assert.match(source, /this\.hashRandom\(`stage70-pitwall-\$\{round\}-\$\{isNeutralised \? neutralisationLap : lap\}-\$\{entry\.driver\.name\}\$\{this\.raceSeasonSeedSuffix\}`\)/);
});

test('Records adaptive pit-wall calls in the race event log', () => {
  const pitWall = require('./helpers/load-ts.cjs').loadTs('src/app/domain/pit-wall.ts');
  assert.match(source, /pitWall\.pitWallEvent\(pitDecision\.kind, entry\.driver\.name, neutralisationType\)/);
  assert.match(pitWall.pitWallEvent('conditions', 'A', ''), /PIT WALL: .*reacts to changing conditions/);
  assert.match(pitWall.pitWallEvent('neutralisation', 'A', 'SAFETY CAR'), /brings the stop forward under SAFETY CAR/);
  assert.match(pitWall.pitWallEvent('extend', 'A', ''), /extends the stint one lap to avoid rejoining in traffic/);
});
