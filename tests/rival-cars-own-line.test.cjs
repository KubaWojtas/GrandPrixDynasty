const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = appTemplate();
const css = fs.readFileSync('src/styles.css', 'utf8');
const ts = require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts');

test('every rival car bar shows a line for your own car and the gap to it', () => {
  assert.match(html, /<i class="car-rival-you" \[style\.left\.%\]="rivalBarPercent\(effectiveConstructorRating\)" title="Your car"><\/i>/);
  assert.match(html, /\[style\.width\.%\]="rivalBarPercent\(rival\.rating\)"/);
  assert.match(html, /\{\{ rivalGapLabel\(rival\.rating\) \}\}/);
  assert.match(html, /Engine \{\{ carAreaStrength\(rival\.name, 'engine'\) \}\} \(you \{\{ carAreaStrength\(selectedCareerConstructorName, 'engine'\) \}\}\)/);
  assert.match(css, /\.car-rival-you\{position:absolute;/);
});

test('the bars zoom in on the range of the grid', () => {
  assert.match(ts, /return \{ min: Math\.floor\(Math\.min\(\.\.\.ratings\) - 2\), max: Math\.ceil\(Math\.max\(\.\.\.ratings\) \+ 0\.5\) \};/);
  assert.match(ts, /gap > 0 \? `\$\{gap\.toFixed\(1\)\} ahead of you` : `\$\{Math\.abs\(gap\)\.toFixed\(1\)\} behind you`/);
});
