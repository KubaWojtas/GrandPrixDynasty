const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = appTemplate();
const css = fs.readFileSync('src/styles.css', 'utf8');

test('the live race header keeps the same rows from lap to lap', () => {
  assert.doesNotMatch(html, /\*ngIf="liveRaceLap <= 2"/, 'no row that only exists in the first laps');
  assert.doesNotMatch(html, /<div class="ui-row sponsors-action" \*ngIf="liveRaceLap/, 'the pit wall row is always there');
  assert.match(html, /<div class="ui-row sponsors-action race-pitwall-row" \*ngIf="!liveRaceOver"><ng-container \*ngIf="liveRaceLap <= 3 && liveEngineerRecommendation as recommendation; else pitWallBrief">/);
});

test('changing pit wall text and race status cannot change the header height', () => {
  assert.match(css, /\.race-pitwall-row>div>small:last-child\{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;min-height:2\.9em\}/);
  assert.match(css, /\.race-status\{min-height:2\.9em\}/);
});
