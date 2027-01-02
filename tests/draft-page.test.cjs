// The draft page: opened from the home screen, five picks, a season and its result. The real component runs in Node.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { newCareer, saveForReal, loadPage, browserStore } = require('./helpers/real-game.cjs');

const read = file => fs.readFileSync(path.join(__dirname, '..', 'src', 'app', file), 'utf8');
const KEY = 'gpd-draft-season-v1';
const { DraftSeasonComponent } = loadPage('draft-season.component.ts');
const { HomeScreenComponent } = loadPage('home-screen.component.ts');

async function openDraft(g = { draftOpen: true }) {
  const page = new DraftSeasonComponent();
  page.g = g;
  await page.load();
  return page;
}
const pickAll = page => { while (page.role) page.confirm(); };

test('the home screen offers a draft with and without a career, and names the best score', () => {
  const html = read('pages/home-screen.component.html');
  const outside = html.replace(/<ng-container \*ngIf="summary\.started; else newPlayer">[\s\S]*?<\/ng-container>/, '').replace(/<ng-template #newPlayer>[\s\S]*?<\/ng-template>/, '');
  assert.match(outside, /\(click\)="run\('draft', openDraft\)">\{\{ label\('draft', 'Start a draft'\) \}\}<\/button>/);
  assert.match(outside, /Your best so far: \{\{ draftBest \}\} points\./);
  const game = newCareer('Williams', 11);
  browserStore.set(KEY, JSON.stringify({ best: 531 }));
  const home = new HomeScreenComponent();
  home.g = game;
  home.ngOnChanges();
  assert.equal(home.draftBest, 531);
});

test('the draft takes the place of the home screen, and the career stays closed behind it', () => {
  const app = read('app.component.html');
  assert.match(read('start/start.component.html'), /game\.homeScreenOpen && !game\.draftOpen[^>]*gpdHomeScreen/);
  assert.match(app, /\*ngIf="draftOpen"[^>]*gpdDraftSeason/);
  assert.equal(newCareer('Williams', 11).draftOpen, false);
});

test('cards that do not load give a message and a second try', async () => {
  browserStore.clear();
  const page = new DraftSeasonComponent();
  const cards = page.readCards;
  page.readCards = () => Promise.reject(new Error('offline'));
  await page.load();
  assert.deepEqual([page.loadFailed, page.state], [true, null]);
  page.readCards = cards;
  await page.load();
  assert.equal(page.loadFailed, false);
  assert.equal(page.state.options.length, 3);
  const html = read('pages/draft-season.component.html');
  assert.match(html, /The draft could not load\. Check your connection and try again\./);
  assert.match(html, /\(click\)="load\(\)">Try again</);
});

test('a player picks the marked card, and may ask for three others once', async () => {
  browserStore.clear();
  const page = await openDraft();
  assert.equal(page.chosen, page.state.options[0]);
  const first = page.state.options;
  page.reroll();
  assert.ok(page.state.options.every(card => !first.includes(card)));
  assert.equal(page.chosen, page.state.options[0]);
  page.choose(page.state.options[2]);
  const card = page.chosen;
  page.confirm();
  assert.equal(page.state.picks.driver1, card);
  assert.equal(page.role, 'driver2');
});

test('a reload keeps the draft, and starting over gives five new picks', async () => {
  browserStore.clear();
  const page = await openDraft();
  page.confirm();
  page.confirm();
  const again = await openDraft();
  assert.deepEqual(again.state, page.state);
  again.startOver();
  assert.equal(again.role, 'driver1');
  assert.deepEqual(again.state.picks, {});
});

test('the team always has a name', async () => {
  browserStore.clear();
  const page = await openDraft();
  pickAll(page);
  assert.equal(page.teamName, 'Draft Racing');
  page.rename('   ');
  assert.equal(page.teamName, 'Draft Racing');
  page.rename(' Night Shift ');
  assert.equal(page.teamName, 'Night Shift');
  assert.match(read('pages/draft-season.component.html'), /maxlength="24"/);
});

test('every light says in words how its pick stands', async () => {
  browserStore.clear();
  const page = await openDraft();
  page.confirm();
  assert.deepEqual(page.lights().map(light => light.status), ['Picked', 'Picking now', 'Not picked yet', 'Not picked yet', 'Not picked yet']);
});

test('closing the draft goes back to the home screen', async () => {
  browserStore.clear();
  const g = { draftOpen: true };
  (await openDraft(g)).close();
  assert.equal(g.draftOpen, false);
});

test('lights out runs a season only when all five picks are made, and keeps the best score', async () => {
  browserStore.clear();
  browserStore.set(KEY, JSON.stringify({ best: 5000 }));
  const page = await openDraft();
  for (let pick = 0; pick < 4; pick++) page.confirm();
  page.run();
  assert.deepEqual([page.result, page.state.seasons], [null, 0]);
  page.confirm();
  assert.equal(page.result, null, 'the season waits for the player');
  page.run();
  assert.equal(page.result.rounds.length, 24);
  assert.deepEqual([page.state.seasons, page.state.best], [1, 5000]);
  page.state = { ...page.state, best: null };
  page.run();
  const { points } = page.result;
  assert.equal(page.state.best, points);
  assert.equal(JSON.parse(browserStore.get(KEY)).best, points);
});

test('a reload shows the same season again', async () => {
  browserStore.clear();
  const page = await openDraft();
  pickAll(page);
  page.rename('Night Shift');
  page.run();
  const again = await openDraft();
  assert.deepEqual(again.result, page.result);
  assert.equal(again.state.seasons, 1);
  assert.equal(again.result.constructors.find(row => row.own).name, 'Night Shift');
});

test('the same team can run a new season, and a new draft starts with five empty lights', async () => {
  browserStore.clear();
  const page = await openDraft();
  pickAll(page);
  page.run();
  const { result, state: { picks, best } } = page;
  page.run();
  assert.deepEqual(page.state.picks, picks);
  assert.notDeepEqual(page.result, result);
  assert.equal(page.state.best, Math.max(best, page.result.points));
  const kept = page.state.best;
  page.startOver();
  assert.deepEqual([page.result, page.state.best, page.lights().filter(light => light.card).length], [null, kept, 0]);
  const html = read('pages/draft-season.component.html');
  assert.match(html, /\(click\)="group \? close\(\) : startOver\(\)"[^>]*><span><small>Next step<\/small><b>\{\{ group \? 'Back to the group' : 'Draft again' \}\}</);
  assert.match(html, /\(click\)="again\(\)">Same team, new season</);
});

test('a small screen shows the five teams around your own until all are asked for', async () => {
  browserStore.clear();
  const page = await openDraft();
  const near = place => { return Array.from({ length: 12 }, (_, index) => index).filter(index => !page.farAway(index, place, 12)).map(index => index + 1); };
  assert.deepEqual(near(1), [1, 2, 3, 4, 5]);
  assert.deepEqual(near(6), [4, 5, 6, 7, 8]);
  assert.deepEqual(near(12), [8, 9, 10, 11, 12]);
  page.allTeams = true;
  assert.equal(near(6).length, 12);
});

test('a whole draft leaves the career save exactly as it was', async () => {
  const game = newCareer('Williams', 11);
  saveForReal(game);
  const before = [...browserStore].filter(([key]) => key !== KEY);
  assert.ok(before.length > 0);
  const page = await openDraft(game);
  pickAll(page);
  page.run();
  page.close();
  assert.ok(browserStore.has(KEY));
  assert.deepEqual([...browserStore].filter(([key]) => key !== KEY), before);
});

test('opening the draft again before the first pick gives the same three cards', async () => {
  browserStore.clear();
  const page = await openDraft();
  assert.deepEqual((await openDraft()).state, page.state);
});

test('a season can be played one race at a time, and the best score waits for the last race', async () => {
  browserStore.clear();
  const page = await openDraft();
  page.raceByRace();
  assert.equal(page.race, null, 'not before all five picks');
  pickAll(page);
  page.raceByRace();
  assert.deepEqual([page.race.round, page.state.seasons, page.state.best], [1, 1, null]);
  page.nextRace();
  assert.equal(page.race.round, 2);
  const again = await openDraft();
  assert.deepEqual(again.race, page.race, 'a reload returns to the same race');
  for (let race = 2; race < 24; race++) page.nextRace();
  assert.deepEqual([page.race.round, page.state.best], [24, null]);
  page.nextRace();
  assert.deepEqual([page.race, page.result.rounds.length, page.state.best], [null, 24, page.result.points]);
  page.again();
  assert.deepEqual([page.race.round, page.state.seasons], [1, 2], 'the next season is played the same way');
});

test('the rest of the season can be skipped, and gives the season that was being played', async () => {
  browserStore.clear();
  const page = await openDraft();
  pickAll(page);
  page.raceByRace();
  const { result } = page;
  page.finishSeason();
  assert.deepEqual([page.race, page.state.seasons, page.state.best], [null, 1, result.points]);
  assert.deepEqual(page.result, result);
});

test('a season that ran in one go is followed by another in one go', async () => {
  browserStore.clear();
  const page = await openDraft();
  pickAll(page);
  page.run();
  page.again();
  assert.deepEqual([page.race, page.state.seasons], [null, 2]);
});

test('the race and result screens look like the career: its header, the track, and the next step in one bar', () => {
  const html = read('pages/draft-season.component.html');
  assert.match(html, /<gpd-track-map [^>]*\[circuit\]="race\.circuit"[^>]*\[lying\]="true"/);
  assert.equal(html.match(/class="page-hero-kicker"/g).length, 2);
  const bars = html.match(/<button type="button" class="draft-next"[\s\S]*?<\/button>/g);
  assert.equal(bars.length, 2);
  assert.match(bars[0], /\(click\)="nextRace\(\)"/);
  assert.match(bars[1], /\(click\)="group \? close\(\) : startOver\(\)"[\s\S]*Draft again/);
});

test('the next step names the race that comes next, and the season result after the last race', async () => {
  browserStore.clear();
  const page = await openDraft();
  pickAll(page);
  page.raceByRace();
  assert.deepEqual(page.nextStep(page.race), { label: 'Next race', hint: `${page.result.rounds[1].race}, round 2` });
  for (let race = 1; race < 24; race++) page.nextRace();
  assert.deepEqual(page.nextStep(page.race), { label: 'See the season result', hint: 'All 24 races are done' });
});

test('a tall track can be drawn lying down, and a wide one stays as it is', () => {
  const { TrackMapComponent } = require('./helpers/real-game.cjs').loadPage('../pit-wall/track-map.component.ts');
  const size = (circuit, lying) => { const map = new TrackMapComponent(); Object.assign(map, { circuit, lying }); map.buildTrack(); return [map.width, map.height]; };
  const [w, h] = size('Algarve, Portimão'.replace('ã', 'a'), false);
  assert.ok(h > w);
  assert.deepEqual(size('Algarve, Portimao', true), [h, w]);
  assert.deepEqual(size('Hermanos Rodriguez', true), size('Hermanos Rodriguez', false));
});

test('a list shows the top ten, and your own drivers below it with their real place', async () => {
  const page = await openDraft();
  const rows = Array.from({ length: 24 }, (_, index) => ({ place: index + 1, own: index === 4 || index === 13 }));
  assert.deepEqual(page.topTen(rows).map(row => row.place), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 14]);
});

test('a round that was raced opens and closes, one at a time, and the next race closes it', async () => {
  browserStore.clear();
  const page = await openDraft();
  pickAll(page);
  page.raceByRace();
  page.nextRace();
  page.toggleRound(1);
  assert.equal(page.openRound.round, 1);
  page.toggleRound(2);
  assert.equal(page.openRound.round, 2);
  page.toggleRound(2);
  assert.equal(page.openRound, null);
  page.toggleRound(1);
  page.nextRace();
  assert.equal(page.openRound, null);
  const html = read('pages/draft-season.component.html');
  assert.match(html, /<button type="button" \*ngIf="round\.round <= upTo"[^>]*\(click\)="toggleRound\(round\.round\)"/, 'a race still to come has no button');
});

test("the season result names the drivers' champion", async () => {
  browserStore.clear();
  const page = await openDraft();
  pickAll(page);
  page.run();
  assert.equal(page.finalDrivers(page.result), page.result.rounds[23].drivers);
  assert.match(read('pages/draft-season.component.html'), /<small>Drivers’ champion<\/small><b>\{\{ finalDrivers\(season\)\[0\]\.name \}\}<\/b>/);
});

test('the draft is as wide as the career, in the middle of a wide screen', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'src', 'styles.css'), 'utf8');
  const width = css.match(/\.app-shell>\.main\{padding:22px 28px 28px;max-width:(\d+px)\}/)[1];
  assert.match(css, new RegExp(`\\n\\.draft\\{max-width:${width};margin:0 auto;`));
});

test('the reserve can change until the season runs, and then drives in it', async () => {
  browserStore.clear();
  const page = await openDraft();
  page.bench('driver1'); assert.equal(page.state.picks.reserve, undefined, 'not while you pick');
  pickAll(page);
  const { driver1, reserve } = page.state.picks;
  page.bench('driver1');
  page.run();
  assert.deepEqual([page.result.drivers[0].name, page.result.drivers[2].name], [reserve.name, driver1.name]);
});
