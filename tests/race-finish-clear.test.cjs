const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = appTemplate();
const dock = fs.readFileSync('src/app/features/dock.feature.ts', 'utf8');
const ts = require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts');

test('at the chequered flag one clear button replaces the playback controls', () => {
  assert.match(html, /<div class="money-note race-finish live-race-finish" \*ngIf="liveRaceOver; else raceControls">/);
  assert.match(html, /\(click\)="finishRace\(\)">See the results<\/button>/);
  assert.match(html, /<ng-template #raceControls><div class="race-controls">/);
  assert.doesNotMatch(html, />Confirm results</, 'no second finish button at the bottom of the page');
  assert.match(ts, /get liveRaceOver\(\): boolean \{\n    if \(!this\.liveRaceActive \|\| !this\.pendingRace\) return false;/);
});

test('the dock points to the results and the mid-race shortcut says what it does', () => {
  assert.match(dock, /if \(this\.liveRaceOver\) return \{ key: 'race-results', label: 'See the results'/);
  assert.match(dock, /case 'race-results': this\.finishRace\(\); break;/);
  assert.match(html, />Simulate to the flag<\/button>/);
  assert.doesNotMatch(html, />Finish the race</);
});
