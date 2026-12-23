const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Exposes live starting compound and pit-window controls', () => {
  assert.match(app, /\*ngFor="let stint of strategyPlanStints\(strategyChartFocus\); let i = index; let last = last"/);
  assert.match(app, /\(click\)="setStrategyStintTyre\(strategyChartFocus, i, tyre\)"/);
  assert.match(app, /\(click\)="moveStrategyPit\(strategyChartFocus, i, -1\)"/);
  assert.match(app, /\(click\)="moveStrategyPit\(strategyChartFocus, i, 1\)"/);
});

test('Graph and estimated time losses use the same live tyre-age model', () => {
  assert.match(app, /strategyLapLoss\(kind: 'one'\|'two', lap: number\)/);
  assert.match(app, /return this\.strategyTotalLoss\('one'\)/);
  assert.match(app, /return this\.strategyTotalLoss\('two'\)/);
  assert.match(app, /strategyChartY\(kind: 'one'\|'two', lap: number\)/);
  assert.match(app, /strategyPitLapTwoB/);
});

test('Allows focusing either strategy without hiding the alternative entirely', () => {
  assert.match(app, /\(click\)="strategyChartFocus = 'one'; save\(\)"/);
  assert.match(app, /\(click\)="strategyChartFocus = 'two'; save\(\)"/);
  assert.match(app, /chart-line-muted/);
});

test('Saves and restores live strategy preview settings', () => {
  assert.match(app, /strategyChartStartingTyre:this\.strategyChartStartingTyre/);
  assert.match(app, /customStrategyPitLapOne:this\.customStrategyPitLapOne/);
  assert.match(app, /customStrategyPitLapTwoA:this\.customStrategyPitLapTwoA/);
  assert.match(app, /customStrategyPitLapTwoB:this\.customStrategyPitLapTwoB/);
  assert.match(app, /this\.strategyChartFocus = parsed\.strategyChartFocus === 'two' \? 'two' : 'one'/);
});
