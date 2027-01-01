const test = require('node:test');
const assert = require('node:assert/strict');
const { newCareer, startNextRace, saveForReal, reopen, browserStore, loadPage, loadDomain } = require('./helpers/real-game.cjs');
const { memoryShelf } = require('./helpers/memory-shelf.cjs');

const session = new Map();
globalThis.sessionStorage = { getItem: key => session.get(key) ?? null, setItem: (key, value) => session.set(key, value), removeItem: key => session.delete(key) };
const careers = loadDomain('careers'), { readHomeSummary } = loadDomain('home-summary');
const { HomeScreenComponent } = loadPage('home-screen.component.ts'), { CareerListComponent } = loadPage('career-list.component.ts');
const store = { getItem: key => browserStore.get(key) ?? null, setItem: (key, value) => void browserStore.set(key, value) };
const SAVE = 'f1-draft-race-v2', stored = () => JSON.parse(browserStore.get(SAVE)).teamName, current = () => careers.readCurrent(store);
const save = game => Object.getPrototypeOf(game).save.call(game);
const pick = (game, name) => game.startCareer(game.constructors.find(team => team.name === name));

/** Williams on the shelf, Haas being played. */
async function two() {
  session.clear();
  const shelf = memoryShelf(), first = newCareer('Williams', 11, 2027), open = () => Object.assign(reopen(first), { careerShelf: shelf });
  saveForReal(first);
  const williams = current().id;
  await open().startNewCareer();
  pick(open(), 'Haas');
  return { shelf, open, williams, haas: current().id };
}

test('a new career stands next to the old one, and you can go back and forth', async () => {
  const { shelf, open, williams, haas } = await two();
  assert.notEqual(williams, haas);
  assert.equal(stored(), 'Haas');
  const game = open(), before = browserStore.get(SAVE);
  await game.openCareer(williams);
  assert.deepEqual([stored(), current().id], ['Williams', williams]);
  assert.ok(!browserStore.has(`${SAVE}-backup`), 'no backup of Haas is left to recover Williams from');
  assert.equal(readHomeSummary(store).teamName, 'Williams', 'the home screen knows it before the game has loaded');
  assert.equal(await shelf.read(haas), before);
  await open().openCareer(haas);
  assert.equal(browserStore.get(SAVE), before, 'Haas is exactly as you left it');
  assert.deepEqual((await careers.otherCareers(shelf, haas)).map(career => career.id), [williams]);
});

test('a career that cannot be put away is never overwritten', async () => {
  for (const broken of ['put', 'read', 'all']) {
    const { shelf, open, williams, haas } = await two(), game = open(), before = browserStore.get(SAVE);
    shelf.broken = broken;
    await game.openCareer(williams);
    await game.startNewCareer();
    await game.addCareer(before);
    assert.deepEqual([browserStore.get(SAVE) === before, current().id, session.size], [true, haas, 0], broken);
    assert.match(game.toast, /nothing was changed/);
    game.careerBudget = 1; save(game);
    assert.equal(JSON.parse(browserStore.get(SAVE)).careerBudget, 1, 'the career goes on and is saved again');
  }
  const { shelf, open, williams, haas } = await two(), put = shelf.put;
  shelf.put = (info, text) => put(info, text.slice(1));
  await open().openCareer(williams);
  assert.equal(current().id, haas, 'a copy that reads back differently does not count');
});

test('a career that does not fit leaves the open one in its place', async () => {
  const { open, haas } = await two(), game = open(), before = browserStore.get(SAVE);
  await game.addCareer(JSON.stringify({ careerStarted: true, completedRaces: [], pad: 'x'.repeat(6_000_000) }));
  assert.deepEqual([browserStore.get(SAVE) === before, current().id], [true, haas]);
});

test('an older tab stops saving once another career is open', async () => {
  const { open, williams } = await two(), oldTab = open();
  await open().openCareer(williams);
  const before = browserStore.get(SAVE);
  oldTab.careerBudget = 5; save(oldTab);
  assert.deepEqual([browserStore.get(SAVE) === before, oldTab.careerElsewhere], [true, true]);
  await oldTab.openCareer(williams);
  assert.equal(browserStore.get(SAVE), before);
});

test('a career played on in another tab is not lost when a team is picked', async () => {
  const { open, haas } = await two();
  await open().startNewCareer();
  const picking = open(), other = open();
  assert.equal(picking.replacingCareer, true);
  await new Promise(done => setTimeout(done, 5));
  other.leaveHomeScreen(); other.careerBudget = 7; save(other);
  pick(picking, 'Ferrari');
  assert.deepEqual([stored(), current().id, picking.careerStarted], ['Haas', haas, false]);
  assert.match(picking.toast, /another tab/);
});

test('an import is added, and gets its own place even for a career you have', async () => {
  const { shelf, open, haas } = await two(), game = open(), text = browserStore.get(SAVE);
  const file = { size: 10, text: async () => JSON.stringify({ format: 'f1-career-manager-save', save: JSON.parse(text) }) };
  await game.importCareerSave({ target: { files: [file], value: 'x' } });
  assert.notEqual(current().id, haas);
  assert.equal((await careers.otherCareers(shelf, current().id)).length, 2);
  const again = open();
  await again.importCareerSave({ target: { files: [{ size: 2, text: async () => '{}' }], value: 'x' } });
  assert.match(again.toast, /not a supported/);
});

test('renaming and deleting, also of the career you play', async () => {
  const { shelf, open, williams, haas } = await two(), game = open();
  await game.renameCareer(williams, '  The long way up  ');
  await game.renameCareer(haas, 'x'.repeat(60));
  assert.equal((await shelf.list())[0].name, 'The long way up');
  assert.equal(current().name.length, careers.CAREER_NAME_LENGTH);
  game.careerBudget = 3; save(game);
  assert.equal(current().name.length, careers.CAREER_NAME_LENGTH, 'a save keeps the name');

  await game.deleteCareer(haas);
  assert.deepEqual([stored(), current().id, current().name], ['Williams', williams, 'The long way up'], 'the other career takes its place');
  assert.deepEqual(await careers.otherCareers(shelf, williams), []);
  shelf.broken = 'all';
  await open().deleteCareer(williams);
  assert.deepEqual([browserStore.has(SAVE), current()], [false, null], 'the last career can go without a shelf');
});

test('a damaged career gives its place up, and its older copy comes back on the list', async () => {
  const { shelf, open, williams, haas } = await two();
  await open().openCareer(williams);
  const copy = await shelf.read(williams);
  browserStore.set(SAVE, '{damaged');
  const game = open();
  assert.deepEqual([game.careerStarted, current()], [false, null]);
  assert.deepEqual((await careers.otherCareers(shelf, '')).map(career => career.id).sort(), [williams, haas].sort());
  pick(game, 'Ferrari');
  assert.ok(![williams, haas].includes(current().id));
  await open().openCareer(haas);
  assert.equal(await shelf.read(williams), copy);
});

test('deleting a career on the shelf leaves the one you play alone', async () => {
  const { shelf, open, williams, haas } = await two();
  await open().deleteCareer(williams);
  assert.deepEqual([await shelf.list(), current().id, stored()], [[], haas, 'Haas']);
});

test('a career from before there could be several gets its place on the first save', async () => {
  const game = newCareer('Williams', 11);
  saveForReal(game);
  browserStore.delete(careers.CURRENT_CAREER_KEY);
  reopen(game);
  const { id, playedAt } = current();
  assert.ok(id && playedAt);
  await new Promise(done => setTimeout(done, 5));
  const opened = reopen(game);
  assert.deepEqual([current().id, current().playedAt], [id, playedAt], 'only opening the game is not playing');
  opened.leaveHomeScreen(); opened.careerBudget = 1; save(opened);
  assert.ok(current().playedAt > playedAt);
});

test('one careless save on the start screen is not a career', () => {
  assert.equal(careers.holdsCareer(null), false);
  assert.equal(careers.holdsCareer('{'), false);
  assert.equal(careers.holdsCareer(JSON.stringify({ careerStarted: false, completedRaces: [] })), false);
  assert.equal(careers.holdsCareer(JSON.stringify({ careerStarted: false, freeAgent: {}, completedRaces: [] })), true);
});

test('the cards: the career you play first, with its name, team, season and day', async () => {
  const { shelf, open, williams, haas } = await two(), home = new HomeScreenComponent(), list = new CareerListComponent();
  await shelf.note(williams, { name: 'Blue years' });
  home.shelf = shelf; home.g = null; list.home = home;
  home.summary = readHomeSummary(store); home.current = current();
  await home.refresh();
  assert.deepEqual(list.cards.map(card => [card.id, card.title, card.line, card.current, card.color]), [[haas, 'Haas', '2027 season', true, open().constructors.find(team => team.name === 'Haas').color], [williams, 'Blue years', 'Williams, 2027 season', false, '#64c4ff']]);
  assert.equal(list.cards, list.cards);
  let asked; home.ask = { emit: action => { asked = action; } };
  list.open(list.cards[1]);
  assert.equal(home.label(`open ${williams}`, 'Continue'), 'Loading…');
  await asked(open());
  assert.equal(stored(), 'Williams');
});

test('when you last played, in calendar days', () => {
  const now = new Date(2027, 0, 1, 9);
  assert.deepEqual([new Date(2027, 0, 1, 1), new Date(2026, 11, 31, 23), new Date(2026, 11, 20, 12), new Date(2027, 0, 3)].map(day => careers.playedLabel(day.toISOString(), now)), ['Played today', 'Played yesterday', 'Played 20 Dec 2026', 'Played today']);
  assert.equal(careers.playedLabel(''), '');
});
