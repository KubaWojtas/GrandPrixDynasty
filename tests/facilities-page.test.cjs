// The Facilities page: seven buildings, what they give you, and the owner meeting.
const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { newCareer } = require('./helpers/real-game.cjs');
const html = appTemplate();
const css = fs.readFileSync(path.join(__dirname, '../src/styles.css'), 'utf8');
const start = html.indexOf('<section class="facilities" [hidden]');
const page = html.slice(start, html.indexOf('\n        </section>', start));

test('the Car dock opens Facilities', () => {
  const game = newCareer('Williams', 5);
  game.navigateDock('car', 'team');
  assert.equal(game.careerHqTab, 'team');
  assert.ok(start > 0);
});

test('every building has a card with its level, what it gives and its price', () => {
  const game = newCareer('Williams', 5);
  assert.equal(game.facilitiesView().flatMap(group => group.cards).length, 7);
  for (const value of ['card.levels', 'card.nowLabel', 'card.now', 'card.next', 'card.price', 'card.warning', 'drawings[card.key]'])
    assert.ok(page.includes(value), value);
});

test('the owner meeting still starts from the page', () => {
  assert.ok(page.includes('(click)="upgradeFacility(card.key)"'));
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
