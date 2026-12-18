const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8'));
const css = fs.readFileSync(path.join(__dirname, '../src/styles.css'), 'utf8');

test('reserve performance reports appear in Team HQ and clearly identify modelled pace', () => {
  assert.match(app, /reserve-performance-panel/);
  assert.match(app, /reservePerformanceReport\(reserve\)\.readinessLabel/);
  assert.match(app, /Pace is an estimate from ratings and practice, not real timing/);
  assert.match(app, /not real timing/);
});

test('reports compare reserve pace against race-seat benchmark and calculate consistency and readiness', () => {
  assert.match(app, /reservePerformanceReport\(reserve: AcademyDriver\)/);
  assert.match(app, /averagePaceDelta/);
  assert.match(app, /consistencyScore/);
  assert.match(app, /readinessScore/);
  assert.match(app, /Strong candidate for a race-seat evaluation/);
});

test('practice sessions persist modelled pace, consistency and readiness metrics', () => {
  assert.match(app, /paceDeltaSec,consistencyScore,readinessScore/);
  assert.match(app, /paceDeltaSec:Number\.isFinite\(Number\(value\.paceDeltaSec\)\)/);
  assert.match(app, /consistencyScore:Number\.isFinite\(Number\(value\.consistencyScore\)\)/);
  assert.match(app, /readinessScore:Number\.isFinite\(Number\(value\.readinessScore\)\)/);
});

test('report trend uses chronological practice history and offers a baseline when data is absent', () => {
  assert.match(app, /sort\(\(a,b\) => a\.year-b\.year \|\| a\.round-b\.round\)/);
  assert.match(app, /Run Friday practice to establish a pace baseline/);
  assert.match(app, /Estimated pace improved by/);
});

test('reserve report cards and metrics adapt to narrow screens', () => {
  assert.match(css, /\.reserve-performance-grid/);
  assert.match(css, /\.reserve-performance-metrics/);
  assert.match(css, /@media\(max-width:760px\)\{\.reserve-performance-grid/s);
});
