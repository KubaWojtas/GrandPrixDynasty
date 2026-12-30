// Team profiles: overview, drivers and staff, money and sponsors, and history and you.
const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer, startNextRace } = require('./helpers/real-game.cjs');
const history = loadTs('src/app/domain/team-history.ts');
const html = appTemplate();
const popup = fs.readFileSync(path.join(__dirname, '../src/app/profiles/team-profile.component.html'), 'utf8');

test('the real record counts up to the end of 2026, and a 2026 career plays that season itself', () => {
  const late = history.realTeamRecord('Mercedes', 2027), early = history.realTeamRecord('Mercedes', 2026);
  assert.deepEqual([late.constructorsTitles, late.wins, late.lastTitle], [9, 144, 2026]);
  assert.deepEqual([early.constructorsTitles, early.wins, early.lastTitle], [8, 131, 2021]);
  assert.deepEqual([history.realTeamRecord('Ferrari', 2027).constructorsTitles, history.realTeamRecord('Ferrari', 2026).wins], [16, 248]);
  assert.equal(history.realTeamRecord('Cadillac', 2027).wins, 0);
  assert.equal(history.realTeamRecord('Minardi', 2027), null);
});

test('a rival team shows its plan, drivers, money and what it means to you', () => {
  const game = newCareer('Williams', 5, 2027);
  game.openTeamProfile('Ferrari');
  const view = game.teamProfileView();
  assert.equal(view.own, false);
  assert.deepEqual(view.drivers.map(driver => driver.name), ['Charles Leclerc', 'Lewis Hamilton']);
  assert.ok(view.overview.some(fact => fact.label === 'Base' && fact.value === 'Maranello, Italy'));
  assert.ok(view.plan.some(fact => fact.label === 'Philosophy'));
  assert.ok(view.money.some(fact => fact.label === 'Development budget'));
  assert.deepEqual(view.totals, { constructorsTitles: 16, driversTitles: 15, wins: 250 });
  assert.ok(!view.money.some(fact => fact.value === 'About €0 a year'), 'no sponsor income line without sponsors');
  assert.ok(view.you.some(line => /^Their car is (as fast as yours|\d\.\d\d s a lap (faster|slower) than yours)\.$/.test(line)));
  assert.match(view.standing, /^The 2027 season has not started yet$/);
  assert.equal(view.position, null);
});

test('your own team shows your staff, money and sponsors, and the season adds to the history', () => {
  const game = newCareer('Williams', 5, 2027);
  game.openTeamProfile('Williams');
  let view = game.teamProfileView();
  assert.equal(view.own, true);
  assert.deepEqual(view.staff.map(person => person.staffId).sort(), Object.values(game.staffRoster).map(person => person.id).sort());
  assert.ok(view.money.some(fact => fact.label === 'Money in the bank'));
  assert.deepEqual(view.plan, []);
  assert.equal(view.you[0], 'You run this team.');
  startNextRace(game, true);
  view = game.teamProfileView();
  assert.equal(view.seasons.length, 1);
  assert.equal(view.seasons[0].running, true);
  assert.match(view.standing, /^P\d+ · \d+ points?$/);
  assert.equal(view.standing.startsWith(`P${view.position} · ${view.points} point`), true);
});

test('one popup at a time, and only teams on the grid open', () => {
  const game = newCareer('Williams', 5, 2027);
  game.openDriverProfile('Charles Leclerc');
  game.openTeamProfile('Ferrari');
  assert.deepEqual([game.driverProfileName, game.teamProfileName], ['', 'Ferrari']);
  game.openDriverProfile('Charles Leclerc');
  assert.deepEqual([game.driverProfileName, game.teamProfileName], ['Charles Leclerc', '']);
  game.openTeamProfile('Free Agent');
  assert.equal(game.teamProfileName, '');
  game.openTeamProfile('Ferrari'); game.closeTeamProfile();
  assert.equal(game.teamProfileView(), null);
});

test('the popup has two tabs, and team names in the standings and profiles open it', () => {
  for (const tab of ['overview', 'history']) assert.ok(popup.includes(`*ngIf="g.teamProfileTab === '${tab}'"`), tab);
  assert.match(html, /<gpd-team-profile \[g\]="this"><\/gpd-team-profile>/);
  assert.ok((html.match(/openTeamProfile\(row\.fantasy \? selectedCareerConstructorName : row\.name\)/g) || []).length >= 3, 'standings tables');
  assert.match(html, /openTeamProfile\(rival\.name\)/);
  assert.match(html, /openTeamProfile\(profile\.team\)/);
  assert.match(popup, /g\.openDriverProfile\(driver\.name\)/);
  assert.match(popup, /g\.openStaffProfile\(person\.staffId!\)/);
});

test('team names anywhere on the screen open the team profile, like driver names', () => {
  const finder = loadTs('src/app/domain/driver-name-finder.ts');
  const game = newCareer('Williams', 5, 2027);
  const names = game.driverNameLinks.names();
  assert.ok(names.includes('Ferrari') && names.includes('Red Bull Racing') && names.includes('Charles Leclerc'));
  const text = 'Charles Leclerc (Ferrari) beat the Red Bull Racing car.';
  assert.equal(finder.driverNameAt(text, text.indexOf('Ferrari') + 2, names).name, 'Ferrari');
  assert.equal(finder.driverNameAt(text, text.indexOf('Bull'), names).name, 'Red Bull Racing');
  game.driverNameLinks.open('Ferrari');
  assert.deepEqual([game.teamProfileName, game.driverProfileName], ['Ferrari', '']);
  assert.ok(!game.driverNameLinks.names().includes('Ferrari'), 'the open team does not link to itself');
  game.driverNameLinks.open('Charles Leclerc');
  assert.deepEqual([game.teamProfileName, game.driverProfileName], ['', 'Charles Leclerc']);
});
