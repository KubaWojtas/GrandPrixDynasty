const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = (require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts') + '\n' + fs.readFileSync('src/app/app.models.ts', 'utf8') + '\n' + fs.readFileSync('src/app/app.component.html', 'utf8'));
const styles = fs.readFileSync('src/styles.css', 'utf8');

test('Separates the podium/head-to-head results from the race debrief', () => {
  assert.match(source, /raceSummaryView: 'results' \| 'debrief'/);
  assert.match(source, /\*ngIf="raceSummaryView === 'results'; else raceDebriefPage"/);
  assert.match(source, /Read the report in your inbox/);
  assert.match(source, /Back to the podium/);
  assert.match(source, /Your driver head-to-head/);
});

test('Delivers race results to the Inbox and closes the podium for simulated races', () => {
  assert.match(source, /this\.raceSummaryView = 'results'/);
  assert.match(source, /this\.showRaceSummary = false/);
  assert.match(source, /this\.activeTab = 'inbox'/);
  assert.doesNotMatch(source, /this\.mailFilter = 'race'/);
  assert.match(source, /raceSummaryView:this\.raceSummaryView/);
  assert.match(source, /parsed\.raceSummaryView === 'debrief' \? 'debrief' : 'results'/);
});

test('Keeps the results modal within the viewport and responsive', () => {
  assert.match(styles, /\.race-summary-modal\{max-height:calc\(100vh - 44px\);overflow-y:auto/);
  assert.match(styles, /\.summary-h2h-race-grid\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(styles, /@media\(max-width:560px\)\{\.summary-h2h-race-grid\{grid-template-columns:1fr\}/);
});

test('Strategy pace chart keeps lap markers after the Chart redesign', () => {
  assert.match(source, /How the tyres slow down/);
  assert.match(source, /strategyChartLapTick\(0\.25\)/);
  assert.match(source, /strategyChartLapTick\(0\.5\)/);
  assert.match(source, /strategyChartLapTick\(0\.75\)/);
});
