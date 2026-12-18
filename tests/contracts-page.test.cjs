// The Contracts page: leaving drivers on top, drivers and staff in rows, and every action the old desk had.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { newCareer } = require('./helpers/real-game.cjs');
const html = fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '../src/styles.css'), 'utf8');
const start = html.indexOf('<section class="contracts team-contracts-panel"');
const page = html.slice(start, html.indexOf('\n        </section>', start));

test('the dock opens the Contracts page', () => {
  const game = newCareer('Williams', 5);
  game.navigateDock('team', 'contracts');
  assert.equal(game.activeTab, 'team');
  assert.ok(game.isContractsDestination());
  assert.ok(start > 0);
});

test('statuses read as plain sentences', () => {
  const game = newCareer('Williams', 5);
  const status = game.driverContractStatus(game.fantasyDriverAssets[0]);
  assert.ok(['EXPIRED / ROLLING', 'RENEWAL WINDOW', 'SECURED'].includes(status));
  assert.equal(game.sentence(status.toLowerCase()), status[0] + status.slice(1).toLowerCase());
  assert.match(page, /sentence\(driverContractStatus\(driver\) \| lowercase\)/);
  assert.match(page, /sentence\(staffContractStatus\(staff\) \| lowercase\)/);
});

test('drivers who are leaving come first, with talks and the leave choice', () => {
  assert.ok(page.indexOf('driversLeavingAfterSeason()') < page.indexOf('aria-label="Driver contracts"'));
  for (const call of ['toggleDriverDeparture(driver)', 'beginDriverContractNegotiation(driver, true)', 'renewStaffContract(staff)', "navigateDock('team','staff')"])
    assert.ok(page.includes(call), call);
});

test('an empty staff role is shown instead of left out', () => {
  assert.match(page, /<ng-template #noStaffContract>/);
});

test('the old desk is gone and the page uses the shared look', () => {
  assert.doesNotMatch(html, /class="panel team-contracts-panel"/);
  assert.doesNotMatch(page, /class="(?:primary|secondary)-btn/);
  const dock = css.indexOf('/* Dock: readable labels');
  const styles = css.slice(css.lastIndexOf('/* Contracts */', dock), dock);
  assert.ok(styles.length > 20);
  for (const [, size] of styles.matchAll(/font:[^;}]*?(?<!\d)(\d+)px/g)) assert.ok(Number(size) >= 13, size);
});
