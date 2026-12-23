const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = (require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts') + '\n' + fs.readFileSync('src/app/app.models.ts', 'utf8') + '\n' + appTemplate());
const styles = fs.readFileSync('src/styles.css', 'utf8');

test('strategy planner exposes a counterfactual comparison against staying out', () => {
  assert.match(source, /get strategyImpactComparison\(/);
  assert.match(source, /const stay = options\.find\(option => option\.key === 'stay'\)/);
  assert.match(source, /const baselineSeconds = this\.projectRemainingRaceSeconds\('stay'\)/);
  assert.match(source, /const projections = options\.map/);
});

test('counterfactual comparison discloses estimate limitations', () => {
  assert.match(source, /Estimate, not result/);
  assert.match(source, /not a full race replay and cannot guarantee finishing positions/i);
});

test('comparison layout has a responsive small-screen layout', () => {
  assert.match(styles, /\.strategy-counterfactual-grid/);
  assert.match(styles, /@media\(max-width:760px\)\{\.strategy-counterfactual-grid\{grid-template-columns:1fr\}/);
});
