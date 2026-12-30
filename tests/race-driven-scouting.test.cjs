const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const source = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());
const styles = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Updates scouting reports after a race is committed', () => {
  assert.match(source, /updateScoutingFromRace\(race:Race\):void/);
  assert.match(source, /this\.updateScoutingFromRace\(completed\)/);
  assert.match(source, /lastObservedRaceKey===raceKey/);
});

test('Race evidence covers qualifying, race pace, consistency, wet weather and tyre use', () => {
  assert.match(source, /qualifying:quali\?/);
  assert.match(source, /racePace:\{score:/);
  assert.match(source, /consistency:\{score:/);
  assert.match(source, /if\(wet\)evidence\.wetWeather=/);
  assert.match(source, /tyreManagement:\{score:/);
});

test('Repeated observations refine attribute ranges without revealing exact hidden ratings', () => {
  assert.match(source, /const updatedEstimate=Math\.max\(range\.low,Math\.min\(range\.high/);
  assert.match(source, /const newRadius=Math\.max\(1,Math\.ceil\(\(range\.high-range\.low\)\/2\)-shrink\)/);
  assert.match(source, /exact attributes and potential remain hidden/);
  assert.match(source, /observationCount:\s*Math\.max/);
  assert.match(source, /evidenceHistory:Array\.isArray\(r\.evidenceHistory\)/);
});

test('Scouting evidence is visible in reports and documented', () => {
  assert.match(source, /seen in \{\{ report\.observationCount \|\| 0 \}\} race/);
  assert.match(source, /report\.evidenceHistory\?\.slice\(0,3\)/);
});

test('only a wet race tells the scouts something about a driver in the rain', () => {
  const { newCareer } = require('./helpers/real-game.cjs');
  const observe = weather => {
    const game = newCareer('Williams', 21), name = 'Lando Norris';
    game.driverScoutReports = { x: { driverId: 'x', driverName: name, report: '', attributeRanges: { wetWeather: { low: 60, high: 90, estimate: 75 } }, observationCount: 0 } };
    game.updateScoutingFromRace({ round: 1, name: 'Bahrain Grand Prix', weather, results: [{ name, position: 3, status: 'Finished' }], qualifying: [{ name, position: 5 }],
      raceEvents: ['Dry at the start with a 40% forecast rain chance; teams are watching the sky.'] });
    return game.driverScoutReports.x.observationCount;
  };
  assert.equal(observe('Dry'), 0, 'a chance of rain in the race log is not a wet race');
  for (const weather of ['Wet start', 'Changeable · drizzle on lap 21']) assert.equal(observe(weather), 1, weather);
});
