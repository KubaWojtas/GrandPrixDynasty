const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { newCareer, startNextRace, saveForReal, reopen, browserStore, loadPage, loadDomain } = require('./helpers/real-game.cjs');

// The home screen opens before the game has loaded, from a summary kept next to the save.
const app = path.join(__dirname, '..', 'src/app');
const read = file => fs.readFileSync(path.join(app, file), 'utf8');
const { readHomeSummary } = loadDomain('home-summary');
const { StartComponent } = loadPage('../start/start.component.ts');
const { HomeScreenComponent } = loadPage('home-screen.component.ts');
const store = { getItem: key => browserStore.get(key) ?? null, setItem: (key, value) => void browserStore.set(key, value) };
const KEY = 'gpd-home-summary-v1';
const plain = value => JSON.parse(JSON.stringify(value));

test('the summary of a save says what the opened game says', () => {
  const game = newCareer('Williams', 11, 2027);
  saveForReal(game);
  assert.deepEqual(plain(readHomeSummary(store)), plain(reopen(game).homeSummary()));
  startNextRace(game, true);
  saveForReal(game);
  const summary = readHomeSummary(store);
  assert.deepEqual(plain(summary), plain(reopen(game).homeSummary()));
  assert.deepEqual([summary.started, summary.teamName, summary.seasonYear, summary.cars.filter(car => car.own).length], [true, 'Williams', 2027, 2]);
  assert.match(summary.status, /^Round 2 of \d+\. .+\.$/);
  assert.match(summary.place, /^P\d+ in the constructors/);
});

test('a save without its own summary waits for the game instead of showing old lines', () => {
  const game = newCareer('Williams', 11, 2027);
  saveForReal(game);
  const summary = browserStore.get(KEY);
  for (const broken of [undefined, '{', 'null', '{"length":1,"summary":{}}', summary.replace(/"length":\d+/, '"length":5')]) {
    if (broken === undefined) browserStore.delete(KEY); else browserStore.set(KEY, broken);
    const shown = readHomeSummary(store);
    assert.deepEqual([shown.started, shown.seasonYear, shown.teamName, shown.status, shown.cars.length], [true, null, '', 'Loading your career…', 0], String(broken));
  }
});

test('a new player sees the field, also when the browser blocks storage', () => {
  browserStore.clear();
  for (const place of [store, { getItem() { throw new Error('blocked'); }, setItem() {} }]) {
    const shown = readHomeSummary(place);
    assert.deepEqual([shown.started, shown.cars.length, shown.cars.some(car => car.own)], [false, 22, false]);
  }
});

const start = game => {
  const screen = new StartComponent();
  screen.place = { createComponent: () => ({ instance: game }) };
  screen.readGame = async () => class {};
  screen.readPages = async () => [];
  return screen;
};

test('a press before the game is there happens once it is', async () => {
  const game = newCareer('Williams', 11);
  game.homeScreenOpen = true;
  const screen = start(game), home = new HomeScreenComponent();
  home.g = null; home.ask = { emit: action => screen.whenReady(action) };
  home.run('draft', home.openDraft);
  home.run('career', home.leave);
  assert.deepEqual([home.label('career', 'Continue career'), home.label('draft', 'Start a draft')], ['Loading…', 'Start a draft']);
  assert.equal(game.homeScreenOpen, true);
  await screen.load();
  assert.deepEqual([screen.game === game, game.homeScreenOpen, game.draftOpen, screen.failed], [true, false, false, ''], 'the last press counts');
  home.g = game; home.ngOnChanges();
  assert.equal(home.label('career', 'Continue career'), 'Continue career');
});

test('a part that does not load gives a message with a way out', async context => {
  context.mock.method(console, 'error', () => {});
  const game = newCareer('Williams', 11);
  const noGame = start(game); noGame.readGame = () => Promise.reject(new Error('offline'));
  await noGame.load();
  assert.deepEqual([noGame.game, noGame.failed], [null, 'The game']);
  const noPage = start(game); noPage.readPages = () => Promise.reject(new Error('offline'));
  await noPage.load();
  assert.deepEqual([noPage.game === game, noPage.failed], [true, 'A part of the game']);
  assert.match(read('start/start.component.html'), /role="alert" \*ngIf="failed">.*Check your connection and reload\..*\(click\)="reload\(\)"/);
});

test('every page behind @defer is fetched ahead', () => {
  const html = read('app.component.html'), list = read('start/load-pages.ts'), component = read('app.component.ts');
  const count = html.split('@defer').length - 1;
  assert.ok(count > 30);
  assert.equal(list.split('import(').length - 1, count);
  for (const [, file] of list.matchAll(/import\('\.\.\/([^']+)'\)/g)) {
    const selector = /selector: '\[?([\w-]+)\]?'/.exec(read(`${file}.ts`))[1];
    assert.match(html, new RegExp(`@defer \\(on immediate\\) \\{ <[^\\n]*${selector}\\b`), `${file} is behind @defer`);
    assert.ok(component.includes(`'./${file}'`));
  }
});

test('the start stays small: no game logic in the files it loads first', () => {
  const seen = new Set(), visit = file => {
    if (seen.has(file)) return;
    seen.add(file);
    for (const [, target] of fs.readFileSync(file, 'utf8').matchAll(/^import (?!type )[^;]*from '(\.[^']+)';/gm)) visit(path.resolve(path.dirname(file), `${target}.ts`));
  };
  visit(path.join(app, 'start/start.component.ts'));
  const files = [...seen].map(file => path.relative(app, file).replace(/\\/g, '/'));
  assert.ok(!files.some(file => file.startsWith('features/') || file === 'app.component.ts'), files.join(', '));
  assert.ok([...seen].reduce((sum, file) => sum + fs.statSync(file).size, 0) < 80_000);
});
