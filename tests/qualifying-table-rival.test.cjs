const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = appTemplate();
const css = fs.readFileSync('src/styles.css', 'utf8');

test('the qualifying classification has one position column with a penalty note only where needed', () => {
  assert.doesNotMatch(html, /<th>Quali<\/th><th>Grid<\/th>/);
  assert.match(html, /<th>Pos<\/th><th>Driver<\/th><th>Team<\/th><th>Time<\/th><th>Gap<\/th>/);
  assert.match(html, /<small class="money-warn" \*ngIf="raceGridPositionForResult\(q\) > q\.position"> starts P/);
});

test('the season rival is marked in both qualifying tables', () => {
  const marks = html.match(/\[class\.rival-row\]="q\.team === seasonRivalTeam && !q\.fantasy"/g) ?? [];
  assert.equal(marks.length, 2);
  assert.equal((html.match(/<small class="season-tag rival-tag" \*ngIf="q\.team === seasonRivalTeam && !q\.fantasy">rival<\/small>/g) ?? []).length, 2);
  assert.match(css, /\.ui-table tr\.rival-row\{box-shadow:inset 3px 0 0 #60a5fa;/);
});
