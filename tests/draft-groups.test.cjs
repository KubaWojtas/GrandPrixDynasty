// Draft with friends: picking in turn from the same open cards, and one season with all teams in it.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadDomain, loadPage, browserStore } = require('./helpers/real-game.cjs');

const { allPicked, bestLeft, cleanName, draftTable, fieldText, FRIEND_COLORS, groupCards, groupProblem, groupRows, groupSeason, lobbyTitle, newCode, pickTitle, readCode, resultTitle, seatOfPick, seatsOf, showCode, tableOrder } = loadDomain('draft-groups');
const { DRAFT_CATALOGUE } = loadDomain('draft-catalogue');
const { DRAFT_TEAM_COLOR, placeWord, realTeams } = loadDomain('draft-season');
const { startSeason } = loadDomain('start-seasons');
const { DraftGroupState } = loadPage('../account/draft-group-state.ts');
const { DraftSeasonComponent } = loadPage('draft-season.component.ts');
const { DraftFriendsComponent } = loadPage('draft-friends.component.ts');
const { isOutdated } = loadDomain('page-version');
const { DRAFT_VERSION } = loadDomain('draft-memory');
const KEY = 'gpd-draft-season-v1';

const NAMES = ['Sam', 'Lise', 'Noor', 'Daan', 'Eva', 'Tom', 'Ada', 'Bo'];
const ids = count => NAMES.slice(0, count).map(name => name.toLowerCase());
const group = (count, draft = null, past = [], me = 'sam') => ({ code: 'K7RB4XQ2', name: 'Friday', order: ids(count), players: Object.fromEntries(ids(count).map((id, index) => [id, { name: NAMES[index] }])), past, draft, at: 0, me });
/** A draft in which so many cards are picked, always the best one left. */
function drafted(count, picks = count * 5, seed = 'one') {
  const draft = { seed, seats: ids(count), picks: [], version: DRAFT_VERSION };
  while (draft.picks.length < picks) draft.picks.push(bestLeft(draftTable(DRAFT_CATALOGUE, draft)));
  return draft;
}

test('a code is easy to pass on, however it is typed', () => {
  for (let count = 0; count < 200; count++) { const code = newCode(); assert.match(code, /^[A-HJKMNP-Z2-9]{8}$/); assert.equal(readCode(showCode(code)), code); }
  assert.equal(readCode(' k7rb 4xq2 '), 'K7RB4XQ2');
  for (const wrong of ['', 'K7RB', 'K7RB-4XQ0', 'K7RB-4XQ22']) assert.equal(readCode(wrong), '');
  assert.equal(cleanName(`  Sam   de  ${'x'.repeat(40)}`).length, 24);
});

test('the order turns around each round', () => {
  assert.deepEqual(Array.from({ length: 7 }, (_, pick) => seatOfPick(3, pick)), [0, 1, 2, 2, 1, 0, 0]);
});

test('a round has four cards more than players, a picked card is gone, and so is its driver', () => {
  for (const count of [2, 5, 8]) for (const seed of ['a', 'b', 'c']) {
    const names = new Set();
    for (let picks = 0; picks < count * 5; picks += count) {
      const { cards, round } = draftTable(DRAFT_CATALOGUE, drafted(count, picks, seed));
      assert.deepEqual([cards.length, new Set(cards.map(({ card }) => card.name)).size, round], [count + 4, count + 4, picks / count]);
      assert.ok(cards.every(({ card }, index) => !index || card.rating <= cards[index - 1].card.rating), 'from best to worst');
      if (round < 3) assert.ok(cards.every(({ card }) => !names.has(card.name)), 'a picked driver does not come back');
      draftTable(DRAFT_CATALOGUE, drafted(count, picks + count, seed)).teams.forEach(team => Object.values(team).forEach(card => names.add(card.name)));
    }
    const done = draftTable(DRAFT_CATALOGUE, drafted(count, count * 5, seed));
    assert.ok(done.done && done.teams.every(team => Object.keys(team).length === 5));
  }
  const { cards, seat, last } = draftTable(DRAFT_CATALOGUE, { seed: 'one', seats: ids(3), picks: [2, 0] });
  assert.deepEqual([cards[2].seat, cards[0].seat, cards[1].seat, seat, last.seat], [0, 1, null, 2, 1]);
});

test('the cards of a round lie in a random order, the same for everyone', () => {
  const tops = new Set();
  for (let count = 0; count < 40; count++) for (const picks of [0, 2]) {
    const draft = drafted(2, picks, `seed ${count}`), table = draftTable(DRAFT_CATALOGUE, draft), order = tableOrder(draft, table);
    assert.deepEqual([...order].sort((a, b) => a - b), [0, 1, 2, 3, 4, 5]);
    const later = { ...draft, picks: [...draft.picks, 4] };
    assert.deepEqual(tableOrder(later, draftTable(DRAFT_CATALOGUE, later)), order, 'a pick moves no card');
    tops.add(order[0]);
  }
  assert.equal(tops.size, 6, 'any card can lie first');
});

test('up to four drafted teams join the real ones, and from the fifth on each replaces the weakest', () => {
  const real = startSeason(2027).teams.map(team => team.name);
  assert.deepEqual(realTeams(4).map(team => team.name), real);
  assert.deepEqual(real.filter(name => !realTeams(8).some(team => team.name === name)).sort(), ['Aston Martin', 'Audi', 'Cadillac', 'Haas']);
  for (const [count, teams] of [[2, 13], [4, 15], [5, 15], [8, 15]]) {
    const draft = drafted(count), season = groupSeason(DRAFT_CATALOGUE, group(count, draft), draft);
    assert.equal(season.constructors.length, teams);
    assert.ok(season.rounds.every(round => round.cars.length === teams * 2 && round.standings.length === teams));
    assert.equal(season.constructors.reduce((sum, row) => sum + row.points, 0), 24 * 101, 'every point is given once');
  }
  assert.equal(fieldText(6), 'Your teams race nine real teams on the 2027 grid.');
  assert.deepEqual([12, 21, 22, 33, 38].map(placeWord), ['twelfth', '21st', '22nd', '33rd', '38th']);
});

test('everyone sees the same season, each with their own team in gold', () => {
  const draft = drafted(4), cars = me => groupSeason(DRAFT_CATALOGUE, group(4, draft, [], me), draft);
  const plain = season => season.rounds.map(round => round.cars.map(({ name, place, grid, points, team }) => [name, place, grid, points, team]));
  const sam = cars('sam'), noor = cars('noor'), guest = cars('someone');
  assert.deepEqual(plain(sam), plain(noor));
  assert.deepEqual(plain(sam), plain(guest));
  assert.deepEqual([sam, noor, guest].map(season => season.constructors.filter(row => row.own).map(row => [row.name, row.color])), [[['Sam', DRAFT_TEAM_COLOR]], [['Noor', DRAFT_TEAM_COLOR]], []]);
  assert.equal(noor.points, noor.drafted[2].points);
  const colors = startSeason(2027).teams.map(team => team.color);
  assert.ok(FRIEND_COLORS.length === 8 && ![...FRIEND_COLORS, DRAFT_TEAM_COLOR].some(color => colors.includes(color)));
});

test('the words say whose turn it is and what comes next', () => {
  const words = (picks, me = 'sam') => pickTitle(seatsOf(group(3, null, [], me), ids(3)), draftTable(DRAFT_CATALOGUE, drafted(3, picks)));
  assert.deepEqual([words(0).title, words(0).note], ['Your pick', 'Round 1 of 5: your first driver.']);
  assert.equal(words(1).title, 'Lise is picking');
  assert.match(words(1).note, /^Round 1 of 5: first drivers\. You picked .+ 20\d\d\.$/);
  assert.equal(words(1).after, 'After Noor, round 2 starts: the second drivers. Noor then picks first, and you are third.');
  assert.equal(words(0, 'lise').after, 'You are next.');
  assert.equal(words(0, 'noor').after, 'Your turn comes after Lise.');
  assert.equal(words(13).after, 'After Noor, the season can start.');
  assert.match(words(0, 'late').after, /next one/);
  assert.equal(lobbyTitle(group(4)).title, 'Four players have joined');
});

test('the result ranks the friends, and counts the drafts they won', () => {
  const draft = drafted(4), now = group(4, draft), season = groupSeason(DRAFT_CATALOGUE, now, draft), rows = groupRows(DRAFT_CATALOGUE, now, draft, season);
  assert.deepEqual(rows.map(row => row.place), rows.map(row => row.place).sort((a, b) => a - b));
  assert.deepEqual(rows.map(row => [row.name, row.points]).sort(), season.drafted.map(row => [row.name, row.points]).sort());
  const best = rows[0], { title, note } = resultTitle(DRAFT_CATALOGUE, now, rows, [draft]);
  assert.equal(title, `${best.own ? 'You win' : `${best.name} wins`} the ${best.place === 1 ? 'title' : 'draft'}`);
  assert.match(note, /^You finish [\w]+.*\. (You have won 1 draft|\w+ has won 1 draft, you none)\.$/);
  assert.ok(groupRows(DRAFT_CATALOGUE, now, draft, null).every(row => row.place === null), 'nothing is told before the season');
  const { [best.id]: _, ...players } = now.players;
  assert.match(groupRows(DRAFT_CATALOGUE, { ...now, players }, draft, season)[0].name, /^Player \d$/, 'someone who left keeps the team, without the name');
});

test('the home screen says what waits for you', () => {
  const card = (draft, round) => groupCards([group(2, draft && { ...draft, round })])[0];
  assert.deepEqual(card(null), { name: 'Friday', turn: false, status: 'Waiting for the next draft.' });
  assert.deepEqual(card(drafted(2, 3)), { name: 'Friday', turn: true, status: 'A draft is going on.' });
  assert.deepEqual(card(drafted(2)), { name: 'Friday', turn: true, status: 'The season can start.' });
  assert.deepEqual(card(drafted(2), 4), { name: 'Friday', turn: true, status: 'The season is going on.' });
  assert.equal(card(drafted(2), 25).turn, false);
});

test('a problem is told in words', () => {
  for (const code of ['permission-denied', 'unavailable', 'auth/operation-not-allowed', 'something-new']) assert.match(groupProblem({ code }), /^[A-Z][^{}]+\.$/);
});

/** A store that keeps one group in memory, and tells whoever watches. */
function fakeStore(start) {
  const store = {
    fail: false, data: start, picked: [], races: [], watching: null,
    tell(data) { this.data = { ...this.data, at: Date.now(), ...data }; this.watching?.(this.data); },
    list: async () => [store.data], create: async () => store.data, join: async () => store.data,
    async watch(_, next) { this.watching = next; next(this.data); return () => { this.watching = null; }; },
    async start() { this.tell({ past: this.data.draft ? [...this.data.past, this.data.draft] : [], draft: { seed: `draft ${this.data.past.length + 2}`, seats: this.data.order, picks: [], version: DRAFT_VERSION } }); },
    async pick(known, card) { if (this.fail) throw { code: 'unavailable' }; this.picked.push(card); this.tell({ draft: { ...known.draft, picks: [...known.draft.picks, card] } }); },
    async bench(known, role) { this.tell({ at: this.data.at, draft: { ...this.data.draft, bench: { ...this.data.draft.bench, [known.me]: role } } }); },
    async race(_, round) { if (this.fail) throw { code: 'unavailable' }; this.races.push(round); this.tell({ at: this.data.at, draft: { ...this.data.draft, round } }); },
    async leave() {},
  };
  return store;
}
const settle = () => new Promise(resolve => setTimeout(resolve, 20));
async function openFriends(start, checkVersion = async () => false) {
  const store = fakeStore(start), page = new DraftFriendsComponent(), state = new DraftGroupState();
  state.connect = async () => store;
  Object.defineProperty(page, 'state', { value: state });
  page.checkVersion = checkVersion;
  page.g = { draftOpen: false, draftFriendsOpen: true, groupSeason: null };
  await page.load(); await settle();
  return { store, page, state, g: page.g };
}
async function openSeason(g) { const season = new DraftSeasonComponent(); season.g = g; await season.load(); return season; }

test('a draft goes from the lobby to the picks, the season and the result, without touching your own draft', async () => {
  browserStore.clear(); browserStore.set(KEY, '{"best":531}');
  const { store, page, g } = await openFriends(group(2));
  assert.deepEqual([page.phase, page.heading.title], ['lobby', 'Two players have joined']);
  await page.start();
  assert.deepEqual([page.phase, page.yourTurn, page.turns.map(turn => turn.status)], ['picking', true, ['Picking', 'Next']]);
  page.choose(3);
  store.fail = true; await page.confirm();
  assert.deepEqual([page.state.problem, page.chosen], ['The group could not be reached. Check your connection and try again.', 3], 'a pick that did not arrive does not count');
  store.fail = false; await page.confirm();
  assert.deepEqual([store.picked, page.yourTurn, page.chosen], [[3], false, null]);
  page.choose(0);
  assert.equal(page.chosen, null, 'not your turn');
  while (!allPicked(store.data.draft)) store.tell({ draft: { ...store.data.draft, picks: [...store.data.draft.picks, bestLeft(draftTable(DRAFT_CATALOGUE, store.data.draft))] } });
  assert.deepEqual([page.phase, page.season, page.rows.every(row => row.place === null)], ['season', null, true]);
  assert.equal(page.racing, false, 'nobody races before the host starts');
  await page.race(1);
  const season = await openSeason(g);
  assert.deepEqual([g.draftOpen, season.race.round, season.teamName, season.race.cars.length, season.group.host], [true, 1, 'Sam', 26, null]);
  store.fail = true; season.nextRace(); await settle(); season.ngDoCheck();
  assert.deepEqual([season.race.round, season.group.problem], [1, 'The group could not be reached. Check your connection and try again.']);
  store.fail = false; season.nextRace(); await settle(); season.ngDoCheck();
  assert.deepEqual([season.race.round, season.group.problem], [2, '']);
  season.close();
  assert.deepEqual([g.draftOpen, g.groupSeason, page.phase, page.racing, page.heading.note], [false, null, 'season', true, 'Round 2 of 24. Everyone sees the same race.']);
  page.watchSeason(); const again = await openSeason(g);
  assert.equal(again.race.round, 2);
  again.finishSeason(); await settle(); again.ngDoCheck();
  assert.deepEqual([again.race, store.races], [null, [1, 2, 25]]);
  again.close();
  assert.equal(page.phase, 'result');
  assert.equal(page.rows.find(row => row.own).points, again.result.points);
  assert.equal(browserStore.get(KEY), '{"best":531}');
  assert.deepEqual(JSON.parse(browserStore.get('gpd-draft-groups')), [{ name: 'Friday', turn: false, status: 'Waiting for the next draft.' }]);
});

test('the others go along with the host, race by race', async () => {
  browserStore.clear();
  const { store, page, g } = await openFriends(group(2, drafted(2), [], 'lise'));
  const to = round => store.tell({ at: store.data.at, draft: { ...store.data.draft, round } });
  assert.deepEqual([page.phase, g.draftOpen], ['season', false]);
  to(1);
  assert.equal(g.draftOpen, true, 'the race opens by itself');
  const season = await openSeason(g);
  assert.deepEqual([season.race.round, season.teamName, season.group.host], [1, 'Lise', 'Sam']);
  to(2); season.ngDoCheck();
  assert.equal(season.race.round, 2);
  season.close();
  assert.equal(g.draftOpen, false, 'the page of the group stays open until the next race');
  store.tell({ at: store.data.at }); assert.equal(g.draftOpen, false);
  to(3); assert.equal(g.draftOpen, true);
  const last = await openSeason(g); to(25); last.ngDoCheck();
  assert.deepEqual([last.race, last.result.constructors.length], [null, 13]);
  const late = await openFriends(group(2, { ...drafted(2), round: 7 }, [], 'lise'));
  assert.equal((await openSeason(late.g)).race.round, 7, 'someone who opens the group later comes in at the same race');
  store.tell({ order: ['lise'], players: { lise: group(2).players.lise } });
  assert.equal(last.group.host, null, 'when the host leaves, the next player takes over');
});

test('each player chooses the reserve before the season, and everyone races with it', async () => {
  browserStore.clear();
  const { store, page } = await openFriends(group(2, drafted(2))), own = () => page.rows.find(row => row.own).picks, { driver1, driver2, reserve } = own();
  for (const [driver, team] of [[driver1, [reserve, driver2, driver1]], [driver2, [driver1, reserve, driver2]], [reserve, [driver1, driver2, reserve]], [driver1, [reserve, driver2, driver1]]]) {
    await page.bench(driver.name);
    assert.deepEqual([own().driver1.name, own().driver2.name, own().reserve.name], team.map(card => card.name));
  }
  const names = me => { const now = { ...store.data, me }; return groupSeason(DRAFT_CATALOGUE, now, now.draft).rounds[23].drivers.filter(row => row.team === 'Sam').map(row => row.name).sort(); };
  assert.deepEqual(names('lise'), names('sam'));
  assert.ok(names('lise').includes(reserve.name));
  await page.race(1);
  assert.equal(page.ownPicks, null, 'not any more once the season runs');
});

test('the next draft calls you back from the season, and the old one can still be seen', async () => {
  browserStore.clear();
  const { store, page, g } = await openFriends(group(2, { ...drafted(2), round: 24 }));
  const season = await openSeason(g);
  await page.race(25); season.ngDoCheck();
  assert.equal(season.group.called, false);
  await store.start(); season.ngDoCheck();
  assert.deepEqual([season.group.called, season.race], [true, null]);
  season.close();
  assert.deepEqual([page.phase, page.number], ['picking', 2]);
  page.see(1);
  assert.deepEqual([page.phase, page.latest], ['result', false]);
  page.watchSeason();
  assert.equal((await openSeason(g)).race, null, 'it opens at the end');
});

test('when the time is up the best card left is picked, by someone who is watching', async () => {
  browserStore.clear();
  const { store, page } = await openFriends(group(2));
  await page.start();
  store.data.at = Date.now() - 30_000; page.show(store.data);
  assert.deepEqual([page.secondsLeft, page.time], [30, '0:30']);
  page.group = { ...store.data, at: Date.now() - 61_000 }; page.tick(); await settle();
  assert.deepEqual([store.picked, page.seats[page.table.seat].name], [[0], 'Lise']);
  page.group = { ...store.data, at: Date.now() - 60_500 }; page.waitUntil = 0; page.tick(); await settle();
  assert.equal(store.picked.length, 1, 'Lise gets a moment to do it herself');
  page.group = { ...store.data, at: Date.now() - 62_000 }; page.tick(); await settle();
  assert.deepEqual(store.picked, [0, 1]);
});

test('the clock follows the server when this device is off', async () => {
  const state = new DraftGroupState(), store = fakeStore({ ...group(2), at: Date.now() - 3_600_000 });
  state.connect = async () => store;
  state.watch(store.data, () => {}); await settle();
  for (const off of [40_000, -40_000]) {
    state.measured = false;
    store.tell({ at: Date.now() + off });
    assert.ok(Math.abs(state.since(store.data)) < 100, `${off}`);
  }
});

test('someone without a team sees the result once the season is finished', async () => {
  const draft = { ...drafted(2), seats: ['lise', 'noor'], round: 3 }, { page, g, store } = await openFriends(group(3, draft));
  assert.deepEqual([page.phase, page.seated, g.draftOpen], ['season', false, false]);
  assert.match(page.heading.note, /^Round 3 of 24\. You had no team in this draft\./);
  store.tell({ draft: { ...draft, round: 25 } });
  assert.equal(page.phase, 'result');
  assert.match(page.heading.note, /^You had no team in this draft\./);
});

test('an older page is told apart by its main script, and never when it is not sure', () => {
  const page = name => `<script src="https://game.example/${name}" type="module"></script>`;
  assert.equal(isOutdated(page('main-AAAA1111.js'), page('main-BBBB2222.js')), true);
  assert.equal(isOutdated(page('main-AAAA1111.js'), page('main-AAAA1111.js')), false);
  for (const [own, online] of [['main.js', 'main.js'], ['main-AAAA1111.js', 'login.html'], ['', 'main-AAAA1111.js']]) assert.equal(isOutdated(page(own), page(online)), false);
});

test('a page that became too old during the season stops, and does not follow the races any more', async () => {
  browserStore.clear();
  let old = false;
  const { store, page, g } = await openFriends(group(2, drafted(2), [], 'lise'), async () => old);
  const to = round => store.tell({ at: store.data.at, draft: { ...store.data.draft, round } });
  to(1); await settle();
  assert.deepEqual([page.outdated, g.draftOpen], [false, true]);
  old = true; to(2); await settle();
  assert.deepEqual([page.outdated, g.draftOpen, g.groupSeason], [true, false, null]);
  to(3); await settle();
  assert.equal(g.draftOpen, false, 'the next race does not open either');
  await page.open(store.data);
  assert.equal(g.draftOpen, false, 'nor does opening the group again');
  page.ngOnDestroy();
});

test('a draft from before the new ratings keeps its teams, without a result, and the next one can start', async () => {
  browserStore.clear();
  const { version, ...first } = drafted(2), old = { ...first, round: 7 };
  const drivers = DRAFT_CATALOGUE.drivers.map(({ before, ...card }) => ({ ...card, rating: before ?? card.rating }));
  const teams = draftTable({ ...DRAFT_CATALOGUE, drivers }, { ...old, version }).teams;
  const { store, page, g } = await openFriends(group(2, old));
  assert.deepEqual([page.phase, page.season, page.racing, g.draftOpen], ['result', null, false, false]);
  assert.deepEqual(page.heading, { title: 'From an earlier version', note: 'The ratings have changed since, so this draft has no result.' });
  assert.deepEqual(page.rows.map(row => [row.place, ...Object.values(row.picks).map(card => `${card.name} ${card.season}`)]), teams.map(team => [null, ...Object.values(team).map(card => `${card.name} ${card.season}`)]));
  assert.equal(groupCards([store.data])[0].status, 'Waiting for the next draft.');
  await page.start();
  assert.equal(page.phase, 'picking');
  const now = drafted(2, 10, 'later'), rows = groupRows(DRAFT_CATALOGUE, store.data, now, groupSeason(DRAFT_CATALOGUE, store.data, now));
  assert.match(resultTitle(DRAFT_CATALOGUE, store.data, rows, [old, now]).note, /won 1 draft/, 'only drafts with a result count');
});

test('closing the page ends what it follows', async () => {
  const { store, page } = await openFriends(group(2));
  assert.ok(store.watching);
  page.ngOnDestroy();
  assert.equal(store.watching, null);
});

test('the home screen and the page can ask for your groups at the same moment', async () => {
  const { page, state } = await openFriends(group(1));
  page.group = null;
  const home = state.refresh();
  await page.load();
  assert.deepEqual([await home, page.group?.name], [true, 'Friday']);
});

test('a name and a whole code are asked for before anything is sent', async () => {
  const { page, store } = await openFriends(group(1));
  page.playerName = ' '; await page.create(); assert.match(page.missing, /your name/);
  page.playerName = 'Sam'; await page.create(); assert.match(page.missing, /group a name/);
  page.code = 'K7'; await page.join(); assert.match(page.missing, /eight letters and digits/);
  assert.equal(store.picked.length, 0);
});
