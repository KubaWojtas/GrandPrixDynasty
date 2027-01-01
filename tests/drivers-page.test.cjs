// The Drivers page: one driver at a time beside the list, and nothing that belongs on the Transfers or Academy page.
const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { newCareer } = require('./helpers/real-game.cjs');
const html = appTemplate();
const css = fs.readFileSync(path.join(__dirname, '../src/styles.css'), 'utf8');
const names = game => game.fantasyDriverAssets.map(driver => game.driverName(driver));

test('a driver picked on Home opens their profile and stays picked for the Drivers page', () => {
  const game = newCareer('Williams', 5), [, second] = names(game), tab = [game.activeTab, game.careerHqTab];
  game.openDriverFromHome(second);
  assert.equal(game.driverProfileName, second);
  assert.deepEqual([game.activeTab, game.careerHqTab], tab);
  assert.equal(game.driverName(game.driversPageDriver()), second);
});

test('a driver who has left is never shown; the first seat is', () => {
  const game = newCareer('Williams', 5);
  game.selectedDriverRelationName = 'Someone Who Left';
  assert.equal(game.driversPageDriver(), game.fantasyDriverAssets[0]);
});

test('the list names what matters most: injury, then contract, then morale', () => {
  const game = newCareer('Williams', 5), driver = game.fantasyDriverAssets[0], name = game.driverName(driver);
  game.driverMorale[name] = 70;
  game.contractYearsRemaining = () => 3;
  assert.equal(game.driverListNote(driver), 'Morale 70, confident');
  game.contractYearsRemaining = () => 1;
  assert.equal(game.driverListNote(driver), 'Contract ends this season');
  game.driverHealthStatuses[name] = { driverName: name, condition: 'injury', severity: 'major', roundsRemaining: 2, lapPenalty: 0, startedYear: 2026, startedRound: 1, note: '' };
  assert.equal(game.driverListNote(driver), 'Injured, out 2 races');
});

test('History only shows reports about that driver', () => {
  const game = newCareer('Williams', 5), [first, second] = names(game);
  game.driverMoraleNews = [`${first} is frustrated`, `${second} is happy`];
  game.driverDevelopmentNews = [`${first} improved racecraft`];
  assert.deepEqual(game.driverReportsFor(first), [`${first} is frustrated`, `${first} improved racecraft`]);
});

test('Compare never puts a driver against themselves', () => {
  const game = newCareer('Williams', 5), [first, second] = names(game);
  game.setDriverComparisonName(1, first);
  assert.notEqual(game.driverCompareTarget(first), first);
  assert.equal(game.driverCompareTarget(second), first);
});

test('team orders explain who comes first', () => {
  const game = newCareer('Williams', 5), [first] = names(game);
  game.teamOrderPolicy = 'driver1-priority';
  assert.match(game.teamOrderNote(), new RegExp(`^${first} comes first`));
});

test('the market, academy and reserves live on the Transfers and Academy pages, once', () => {
  const start = html.indexOf('<section class="drivers"'), page = html.slice(start, html.indexOf('\n        </section>\n', start));
  assert.doesNotMatch(page, /driverMarketCandidates|academyProspects|reserveDrivers/);
  const market = html.slice(html.indexOf(`<ng-container *ngIf="!lowerLeague && activeTab === 'market'">`), html.indexOf(`<ng-container *ngIf="activeTab === 'race'">`));
  for (const part of ['youth-academy-panel', 'reserve-performance-panel', 'openMarketTalks(driver)', "scoutDriver(driver, 'quick')"]) assert.ok(market.includes(part), part);
  assert.equal(html.match(/\*ngFor="let (?:driver|candidate) of [^"]*driverMarketCandidates/g).length, 1);
});

test('text on the Drivers page is never tiny', () => {
  const drivers = css.slice(css.indexOf('/* Drivers */'), css.indexOf('/* Dock: readable labels'));
  assert.ok(drivers.length > 100);
  for (const [, size] of drivers.matchAll(/font(?:-size)?:[^;}]*?(\d+)px/g)) assert.ok(Number(size) >= 13, `${size}px`);
});
