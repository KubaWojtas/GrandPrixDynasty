const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer } = require('./helpers/real-game.cjs');
const history = loadTs('src/app/domain/driver-history.ts');

test('real seasons stop where the career starts', () => {
  const hamilton = history.realDriverSeasons('Lewis Hamilton', 2026);
  assert.deepEqual([hamilton[0].year, hamilton.at(-1).year, hamilton.length], [2007, 2025, 19]);
  assert.deepEqual(history.historyTotals(hamilton), { titles: 7, wins: 105, points: 5018.5 });
  assert.equal(history.realDriverSeasons('Kimi Antonelli', 2026).length, 1);
  assert.equal(history.realDriverSeasons('Kimi Antonelli', 2027).at(-1).position, 1);
});

test('names match with and without accents, and invented drivers have no real past', () => {
  assert.deepEqual(history.realDriverSeasons('Sergio Perez', 2026), history.realDriverSeasons('Sergio Pérez', 2026));
  assert.deepEqual(history.realDriverSeasons('Invented Name', 2026), []);
});

test('every driver on the starting grid has a past, except the 2026 rookie', () => {
  const game = newCareer('Haas', 1);
  const without = game.constructors.flatMap(team => team.drivers).filter(driver => !history.realDriverSeasons(driver.name, 2026).length);
  assert.deepEqual(without.map(driver => driver.name), ['Arvid Lindblad']);
});

test('seasons played in the game replace the real ones from the first played year', () => {
  const archive = [{ year: 2026, driverStandings: [{ name: 'Lando Norris', team: 'McLaren', points: 300 }, { name: 'Kimi Antonelli', team: 'Mercedes', points: 200 }, { name: 'Bench', team: 'Audi', points: 0 }],
    raceResults: [{ winner: 'Kimi Antonelli', driverResults: [{ name: 'Lando Norris' }, { name: 'Kimi Antonelli' }] }] }];
  const rows = history.driverHistory('Kimi Antonelli', archive, 2027);
  assert.deepEqual(rows.map(row => [row.year, row.position, row.points, row.wins]), [[2025, 7, 150, 0], [2026, 2, 200, 1]]);
  assert.deepEqual(history.driverHistory('Bench', archive, 2027), []);
});

test('a running season counts for wins but is not a title yet', () => {
  assert.deepEqual(history.historyTotals([{ year: 2026, team: 'A', position: 1, points: 25, wins: 1, running: true }]), { titles: 0, wins: 1, points: 25 });
});

test('the profile shows the history newest first', () => {
  const game = newCareer('Haas', 1);
  game.openDriverProfile('Max Verstappen');
  const view = game.driverProfileView();
  assert.equal(view.history[0].year, 2025);
  assert.equal(view.totals.titles, 4);
});
