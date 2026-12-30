const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer } = require('./helpers/real-game.cjs');
const { driverNameAt } = loadTs('src/app/domain/driver-name-finder.ts');
const names = ['Lando Norris', 'Sergio Pérez', 'Ana Li', 'Ana Lind'];
const at = (text, part) => driverNameAt(text, text.indexOf(part) + 1, names)?.name ?? null;

test('a full name is found anywhere in a text, with or without accents', () => {
  const text = "Williams want Lando Norris; Sergio Perez's agent called.";
  assert.equal(at(text, 'Norris'), 'Lando Norris');
  assert.equal(at(text, 'Perez'), 'Sergio Pérez');
  assert.equal(at(text, 'want'), null);
  assert.deepEqual(driverNameAt('x Sergio Pérez', 5, names), { name: 'Sergio Pérez', start: 2, end: 14 });
});

test('part of a longer word or name is not a match, and the longest name wins', () => {
  assert.equal(at('Lando Norrison signs', 'Norris'), null);
  assert.equal(at('Ana Lind signs', 'Lind'), 'Ana Lind');
  assert.equal(at('Ana Li signs', 'Li'), 'Ana Li');
});

test('the second mention of a name is found too', () => {
  const text = 'Lando Norris beats Lando Norris';
  assert.equal(driverNameAt(text, text.length - 2, names).start, 19);
});

test('the game knows the grid, the market and the academy, but not the profile that is already open', () => {
  const game = newCareer('Haas', 1);
  const known = game.driverNamesInGame();
  for (const name of [...game.constructors.flatMap(team => team.drivers.map(driver => driver.name)), ...game.careerDriverMarket.map(driver => driver.name), ...game.academyRoster.map(driver => driver.name)]) assert.ok(known.includes(name), name);
  game.driverNameLinks.open('Lando Norris');
  assert.equal(game.driverProfileName, 'Lando Norris');
  assert.ok(!game.driverNamesInGame().includes('Lando Norris'));
});

test('the links cover the whole game screen', () => {
  assert.match(appTemplate(), /<div class="app-shell" \*ngIf="!homeScreenOpen && careerStarted && !managerMakerOpen" \[class\.weekend-mode\]="weekendMode\(\)" \[appDriverNameLinks\]="driverNameLinks">/);
});
