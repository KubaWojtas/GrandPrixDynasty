// Team overview: a hub with your standing and one card per Team page.
const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { newCareer } = require('./helpers/real-game.cjs');
const html = appTemplate();
const css = fs.readFileSync(path.join(__dirname, '../src/styles.css'), 'utf8');
const start = html.indexOf('<section class="team-hub team-destination-overview"');
const page = html.slice(start, html.indexOf('\n        </section>', start));

test('the Team dock button opens the overview', () => {
  const game = newCareer('Williams', 5);
  game.navigateDock('team', 'team');
  assert.equal(game.careerHqTab, 'teamOverview');
  assert.ok(start > 0);
});

test('the cards open the drivers, the staff, the academy and the contracts', () => {
  for (const tab of ['drivers', 'staff', 'academy', 'contracts']) assert.ok(page.includes(`(click)="navigateDock('team','${tab}')"`), tab);
});

test('cards say what needs attention, using live game data', () => {
  const game = newCareer('Williams', 5);
  for (const driver of game.fantasyDriverAssets) assert.equal(typeof game.driverListNote(driver), 'string');
  assert.equal(typeof game.expiringTeamContractCount, 'number');
  for (const value of ['driverListNote(driver)', 'staffFilledSlots', 'pendingDepartmentDispute', 'pendingRivalAcademyOffers.length', 'expiringTeamContractCount', 'boardConfidence'])
    assert.ok(page.includes(value), value);
});

test('the old overview is gone, cards are real buttons without headings inside, and text stays readable', () => {
  assert.doesNotMatch(html, /class="panel team-destination-overview"/);
  assert.doesNotMatch(page, /class="(?:primary|secondary)-btn/);
  for (const tile of page.match(/<button type="button" class="ui-card team-tile"[\s\S]*?<\/button>/g)) assert.doesNotMatch(tile, /<h\d|<div/);
  const dock = css.indexOf('/* Dock: readable labels');
  const styles = css.slice(css.lastIndexOf('/* Team overview */', dock), dock);
  assert.ok(styles.length > 20);
  for (const [, size] of styles.matchAll(/font:[^;}]*?(?<!\d)(\d+)px/g)) assert.ok(Number(size) >= 13, size);
});
