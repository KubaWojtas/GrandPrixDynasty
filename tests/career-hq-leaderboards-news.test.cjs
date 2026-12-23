const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const html = appTemplate();
const ts = require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts'));
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Career HQ no longer exposes the three Overview, Team and Development tabs', () => {
  assert.doesNotMatch(html, /class="career-hq-tabs"/);
  assert.doesNotMatch(html, /career-focus-toolbar|career-focus-hint/);
});

test('Career HQ shows driver and constructor leaderboards with the player entries highlighted', () => {
  assert.match(html, /careerHqDriverLeaderboard/);
  assert.match(html, /homeTeamRows\(\)/);
  assert.match(ts, /get careerHqDriverLeaderboard/);
  assert.match(ts, /get careerHqConstructorLeaderboard/);
  assert.match(css, /hq-managed-row/);
});

test('Career HQ news combines R&D updates with explicitly labelled fictional paddock rumours', () => {
  assert.match(html, /Rumours are made up by the paddock press/);
  assert.match(ts, /JOURNALIST RUMOUR/);
  assert.match(ts, /MEDIA SPECULATION/);
  assert.match(ts, /get careerHqNewsFeed/);
  assert.match(ts, /does not change any contract or team roster/);
  assert.match(ts, /developmentReports/);
});
