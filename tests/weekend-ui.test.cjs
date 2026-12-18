const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'src/app/app.component.html'), 'utf8'));
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Hides the technical playback value from the race UI', () => {
  assert.doesNotMatch(app, /<div><span>PLAYBACK<\/span><b>\{\{ autoRaceHandleActive/);
  assert.match(app, /YOUR FANTASY ENTRIES/);
});

test('Strategy recommendation follows the lower estimated race-time penalty', () => {
  assert.match(app, /strategyTwoStopTotal < strategyOneStopTotal \? 'Two stops look quicker' : 'One stop looks quicker'/);
  assert.match(app, /One stop\{\{ strategyOneStopTotal <= strategyTwoStopTotal \? ' · quickest' : '' \}\}/);
  assert.match(app, /Two stops\{\{ strategyTwoStopTotal < strategyOneStopTotal \? ' · quickest' : '' \}\}/);
});

test('Qualifying shows session progression, front three and fantasy starting positions', () => {
  assert.match(app, /class="race-steps"/);
  assert.match(app, /qualifyingDisplayResults\.slice\(0, 3\)/);
  assert.match(app, /qualifyingFantasyDisplayResults/);
});

test('Race debrief includes a championship check-in and a standings shortcut', () => {
  assert.match(app, /<small>Championship<\/small>/);
  assert.match(app, /View standings/);
  assert.match(app, /class="ui-tabs race-sum-tabs"/);
});

test('Responsive styling exists for all three redesigned areas', () => {
  assert.match(css, /\.strategy-decision-banner/);
  assert.match(css, /\.grid-podium-strip/);
  assert.match(css, /\.debrief-championship-strip/);
});
