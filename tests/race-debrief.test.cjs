const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = (require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts') + '\n' + fs.readFileSync('src/app/app.models.ts', 'utf8') + '\n' + appTemplate());
const styles = fs.readFileSync('src/styles.css', 'utf8');
test('Adds a race debrief performance dashboard', () => {
  assert.match(source, /class="drivers-facts race-live-facts debrief-metric-grid"/);
  assert.match(source, /debriefPositionDelta\(raceSummary\)/);
  assert.match(source, /debriefPitStops\(raceSummary\)/);
  assert.match(source, /raceSummary\.fantasyPoints/);
});
test('Explains strategic insights without inventing counterfactual time gains', () => {
  assert.match(source, /debriefStrategyInsights\(race: Race\)/);
  assert.doesNotMatch(source, /counterfactual seconds/, 'no developer notes in the player-facing debrief');
  assert.match(source, /more than planned: repairs, punctures or Safety Car calls changed the race/);
  assert.match(source, /ownNames\.some\(name => event\.includes\(name\)\)/);
  assert.match(source, /undercut\|overcut\|pit.wall\|traffic after/);
});
test('Debrief metrics are responsive', () => {
  assert.match(styles, /\.debrief-metric-grid/);
  assert.match(styles, /@media\(max-width:650px\)\{\.debrief-metric-grid/);
});
