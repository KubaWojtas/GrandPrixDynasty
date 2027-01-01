const test = require('node:test');
const assert = require('node:assert/strict');
const { newCareer, freshGame, startNextRace, saveForReal, reopen } = require('./helpers/real-game.cjs');
const { loadTs } = require('./helpers/load-ts.cjs');
const { homeGrid } = loadTs('src/app/domain/home-grid.ts');

const session = new Map();
globalThis.sessionStorage = { getItem: key => session.get(key) ?? null, setItem: (key, value) => session.set(key, value), removeItem: key => session.delete(key) };
const { memoryShelf } = require('./helpers/memory-shelf.cjs');
const save = game => Object.getPrototypeOf(game).save.call(game);
const pick = (game, name) => game.startCareer(game.constructors.find(team => team.name === name));

test('the game opens on the home screen, and starting a career leaves it', () => {
  const game = freshGame();
  assert.deepEqual([game.homeScreenOpen, game.careerStarted], [true, false]);
  game.leaveHomeScreen();
  assert.equal(game.homeScreenOpen, false);
  game.backToHomeScreen();
  assert.equal(game.homeScreenOpen, true);
  pick(game, 'Haas');
  assert.deepEqual([game.homeScreenOpen, game.careerStarted], [false, true]);
});

test('the stored career survives team selection until a new team is picked', async () => {
  const shelf = memoryShelf(), opened = game => Object.assign(reopen(game), { careerShelf: shelf });
  const old = newCareer('Williams', 11, 2027);
  saveForReal(old);
  await opened(old).startNewCareer();

  const picking = opened(old);
  assert.deepEqual([picking.replacingCareer, picking.careerStarted, picking.homeScreenOpen], [true, false, false]);
  picking.chooseStartSeason(2026);
  save(picking);
  assert.equal(JSON.parse(picking.currentSaveText()).teamName, 'Williams', 'a backup is still the old career');

  const back = opened(old);
  assert.deepEqual([back.teamName, back.careerStarted, back.homeScreenOpen], ['Williams', true, true], 'going back or refreshing opens the old career');

  await back.startNewCareer();
  const fresh = opened(old);
  pick(fresh, 'Haas');
  save(fresh);
  assert.equal(fresh.replacingCareer, false);
  assert.equal(reopen(old).teamName, 'Haas');
  assert.deepEqual((await shelf.list()).map(career => career.summary.teamName), ['Williams']);
});

test('Space and shortcuts do nothing to the career behind the home screen', () => {
  const game = newCareer('Williams', 11);
  saveForReal(game);
  const opened = reopen(game), date = opened.careerCalendarDateIso;
  const press = (key, extra = {}) => opened.handleCommandPaletteShortcut({ key, target: null, preventDefault() {}, ...extra });
  press(' ');
  press('k', { ctrlKey: true });
  assert.deepEqual([opened.careerCalendarDateIso, opened.commandPaletteOpen], [date, false]);
});

test('the grid follows the championship and marks the two cars of the player', () => {
  const game = newCareer('Williams', 11, 2027);
  const before = homeGrid(game.constructors, game.driverStandings, false);
  assert.deepEqual([before.length, before[0].name, before.filter(car => car.own).length], [22, 'Max Verstappen', 2]);
  startNextRace(game, true);
  if (game.pendingRace) game.finishRace();
  assert.equal(game.completedRaces.length, 1);
  const after = homeGrid(game.constructors, game.driverStandings, true);
  assert.deepEqual(after.map(car => car.name), game.driverStandings.map(row => row.name));
  assert.ok(after.filter(car => car.own).every(car => car.color === '#64c4ff'));
});

test('a driver without a seat has no car, and a new player sees the whole field', () => {
  const teams = [{ name: 'A', color: '#111111', drivers: [{ name: 'One', rating: 80 }, { name: 'Two', rating: 90 }] }];
  assert.deepEqual(homeGrid(teams, [{ name: 'Gone', team: 'A', note: '' }, { name: 'One', team: 'A' }], true).map(car => [car.name, car.place]), [['One', 1]]);
  assert.deepEqual(homeGrid(teams, null, false).map(car => car.name), ['Two', 'One']);
});
