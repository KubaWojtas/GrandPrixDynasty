const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const source = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'src/app/app.component.html'), 'utf8'));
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
  assert.match(styles, /\.scout-evidence-history/);
});
