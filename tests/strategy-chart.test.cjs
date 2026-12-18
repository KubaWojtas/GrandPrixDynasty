const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'src/app/app.component.html'), 'utf8'));
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Explains the strategy chart as relative tyre-age loss, not exact lap times', () => {
  assert.match(app, /How the tyres slow down/);
  assert.match(app, /Higher means slower/);
  assert.match(app, /Only tyre age is shown here/);
  assert.match(app, /strategyChartY\('one', strategyPitLapOne\)/);
});

test('Chart labels its scale and shows all planned pit markers', () => {
  assert.match(app, /0\.0s/);
  assert.match(app, /0\.5s/);
  assert.match(app, /1\.0s/);
  assert.match(app, /1\.5s/);
  assert.match(app, /strategyPitX\(0\)/);
  assert.match(app, /strategyPitX\(1\)/);
  assert.match(app, /strategyPitX\(2\)/);
  assert.match(app, /class="race-legend"/);
});

test('Chart styling remains responsive and distinguishes strategy lines', () => {
  assert.match(css, /\.strategy-pace-chart-v2/);
  assert.match(css, /\.strategy-pit-dot-one/);
  assert.match(css, /\.strategy-pit-dot-two/);
  assert.match(css, /@media\(max-width:650px\).*strategy-chart-heading/s);
});
