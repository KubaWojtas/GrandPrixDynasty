// The Facilities page: three buildings, what they give you, and the owner meeting.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { newCareer } = require('./helpers/real-game.cjs');
const html = fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '../src/styles.css'), 'utf8');
const start = html.indexOf('<section class="facilities" [hidden]');
const page = html.slice(start, html.indexOf('\n        </section>', start));

test('the Car dock opens Facilities', () => {
  const game = newCareer('Williams', 5);
  game.navigateDock('car', 'team');
  assert.equal(game.careerHqTab, 'team');
  assert.ok(start > 0);
});

test('every building has a row with its level, condition and effect', () => {
  const game = newCareer('Williams', 5);
  assert.equal(game.facilityCards.length, 3);
  for (const card of game.facilityCards) assert.match(game.facilityConditionLabel(card.key), /% condition$/);
  for (const value of ['facilityConditionLabel(facility.key)', 'facilityEffect(facility.key)', 'facilityCost(facility.key)', 'facilityTalkProblem(facility.key) as problem'])
    assert.ok(page.includes(value), value);
});

test('the owner meeting still starts from the page', () => {
  assert.ok(page.includes('(click)="upgradeFacility(facility.key)"'));
});

test('the page hides properly and uses the shared look', () => {
  assert.match(css, /\.facilities\[hidden\]\{display:none\}/);
  assert.doesNotMatch(html, /class="panel facilities-panel"/);
  assert.doesNotMatch(page, /class="(?:primary|secondary)-btn/);
  const dock = css.indexOf('/* Dock: readable labels');
  const styles = css.slice(css.lastIndexOf('/* Facilities */', dock), dock);
  assert.ok(styles.length > 20);
  for (const [, size] of styles.matchAll(/font:[^;}]*?(?<!\d)(\d+)px/g)) assert.ok(Number(size) >= 13, size);
});
