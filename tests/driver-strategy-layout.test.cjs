const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'src/app/app.component.html'), 'utf8'));
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Places per-driver strategy choices before the strategy comparison and graph', () => {
  const section = app.indexOf('class="race-drivers strategy-driver-settings"');
  const compare = app.indexOf('class="race-plans"', section);
  const chart = app.indexOf('class="race-chart"');
  assert.ok(section >= 0 && compare > section && chart > compare);
  assert.match(app, /Each driver's plan/);
  assert.match(app, /startingTyreChoice\(asset\)/);
  assert.match(app, /strategyChoice\(asset\)/);
});

test('Makes driver controls more prominent and responsive', () => {
  assert.match(css, /\.strategy-driver-settings\{[^}]*padding:16px/s);
  assert.match(css, /\.strategy-driver-settings \.strategy-choice-buttons button\{[^}]*min-height:40px/s);
  assert.match(css, /@media\(max-width:760px\)\{\.strategy-driver-settings/);
});

test('Retains the live strategy simulator', () => {
  assert.match(app, /Try other pit laps/);
  assert.match(app, /strategyChartPoints\('one'\)/);
  assert.match(app, /strategyChartPoints\('two'\)/);
});
