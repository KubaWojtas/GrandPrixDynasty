const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'src/app/app.component.html'), 'utf8'));
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Live race has focused Race, Pit Wall and Telemetry views', () => {
  assert.match(app, /liveRaceView === 'race'/);
  assert.match(app, /liveRaceView === 'pitwall'/);
  assert.match(app, /liveRaceView === 'telemetry'/);
  assert.match(app, /class=\"ui-tabs race-views\"/);
});

test('Race view keeps the compact race-critical timing tower', () => {
  assert.match(app, /class=\"ui-table compact-timing-table\"/);
  assert.match(app, /<th>Pos<\/th><th>Grid<\/th><th>Driver<\/th><th>Team<\/th><th>Gap<\/th><th>Last lap<\/th><th>Tyre<\/th><th>Pits<\/th>/);
});

test('Telemetry is shown on its own tab with detailed car condition', () => {
  assert.match(app, /class=\"live-telemetry-page\" \*ngIf=\"liveRaceView === 'telemetry'\"/);
  assert.match(app, /Tyre life<\/th><th class="num">Fuel<\/th><th class="num">Engine<\/th><th class="num">Gearbox<\/th><th>Damage<\/th>/);
});

test('Pit wall includes radio and race control', () => {
  assert.match(app, /class=\"race-radio\" aria-label=\"Race engineer team radio\"/);
  assert.match(app, /class=\"race-control live-event-panel\" \*ngIf=\"liveRaceView === 'pitwall'\"/);
  assert.match(css, /\.live-race-view-nav/);
});
