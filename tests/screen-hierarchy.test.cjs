const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts'));
const html = fs.readFileSync(path.join(root, 'src/app/app.component.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Compact overview remains the baseline for the single-page Career HQ', () => {
  assert.match(app, /careerFocusMode = true/);
  assert.doesNotMatch(html, /career-focus-toolbar|career-focus-hint/);
  assert.doesNotMatch(html, /careerFocusMode = !careerFocusMode/);
  assert.match(css, /\.app-shell \.main\.career-focus-mode \.board-contract-panel\{display:none!important\}/);
});

test('Applies compact spacing and denser metrics to shared management screens', () => {
  assert.match(css, /Screen hierarchy, compact information density and above-the-fold priorities/);
  assert.match(css, /\.app-shell \.panel-head\{padding:13px 15px/);
  assert.match(css, /\.app-shell \.stat-card\{padding:12px 13px 10px;min-height:88px\}/);
  assert.match(css, /\.app-shell \.full-panel table th,\.app-shell \.full-panel table td\{padding:10px 13px\}/);
});

test('Retains responsive layouts for the HQ, finance metrics and constructor selection', () => {
  assert.match(css, /@media\(max-width:760px\)/);
  assert.match(css, /\.app-shell \.hq-finance-metrics\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)\}/);
  assert.match(css, /@media\(max-width:480px\)/);
  assert.match(css, /\.app-shell \.career-constructor-grid\{grid-template-columns:1fr\}/);
});
