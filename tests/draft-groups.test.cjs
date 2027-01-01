// Draft with friends: the same cards for everyone, one season that counts, and a table every screen works out itself.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadDomain, loadPage, browserStore } = require('./helpers/real-game.cjs');

const { cleanName, groupCards, groupProblem, groupSeason, groupTable, groupTitle, newCode, openRounds, readCode, replayDraft, showCode, yourTurn } = loadDomain('draft-groups');
const { DRAFT_CATALOGUE } = loadDomain('draft-catalogue');
const { newDraft } = loadDomain('draft-state');
const { DraftGroupState } = loadPage('../account/draft-group-state.ts');
const { DraftSeasonComponent } = loadPage('draft-season.component.ts');
const { DraftFriendsComponent } = loadPage('draft-friends.component.ts');
const KEY = 'gpd-draft-season-v1';

const player = (name, picked = 0, at = 1, from = 1) => ({ name, from, at, picked });
const group = (players, seeds = ['one'], me = 'sam') => ({ code: 'K7RB4XQ2', name: 'Friday', order: Object.keys(players), players, seeds, me });
const done = (...moves) => ({ moves: moves.length ? moves : [0, 0, 0, 0, 0], done: true, team: '' });

test('a code is easy to pass on, however it is typed', () => {
  for (let count = 0; count < 200; count++) { const code = newCode(); assert.match(code, /^[A-HJKMNP-Z2-9]{8}$/); assert.equal(readCode(showCode(code)), code); }
  assert.equal(readCode(' k7rb 4xq2 '), 'K7RB4XQ2');
  for (const wrong of ['', 'K7RB', 'K7RB-4XQ0', 'K7RB-4XQ22']) assert.equal(readCode(wrong), '');
  assert.equal(cleanName(`  Sam   de  ${'x'.repeat(40)}`).length, 24);
});

test('everyone gets the same cards, and the moves bring a draft back exactly', () => {
  assert.deepEqual(replayDraft(DRAFT_CATALOGUE, 'one', { moves: [], done: false, team: '' }).options, newDraft(DRAFT_CATALOGUE, 'one', null).options);
  const state = replayDraft(DRAFT_CATALOGUE, 'one', done(2, 3, 1, 0, 0, 1));
  assert.equal(Object.keys(state.picks).length, 5);
  assert.deepEqual(groupSeason(state), groupSeason(replayDraft(DRAFT_CATALOGUE, 'one', done(2, 3, 1, 0, 0, 1))));
  for (const odd of [done(0, 0), done(7, 'x', -1), done(3, 3, 3)]) assert.equal(groupSeason(replayDraft(DRAFT_CATALOGUE, 'one', odd)), null, 'half a draft has no season');
});

test('the table hides the others until you are done, and then ranks by points', () => {
  const before = group({ lise: player('Lise', 6), sam: player('Sam'), daan: player('Daan', 2) });
  const hidden = groupTable(DRAFT_CATALOGUE, before, 1, { 1: { open: false, results: {} } });
  assert.deepEqual(hidden.map(row => [row.name, row.status, row.points, row.picks]), [['Lise', 'Done', null, null], ['Sam', 'Not started yet', null, null], ['Daan', 'Two of five picked', null, null]]);
  assert.equal(groupTitle(before, 1, hidden).title, 'Round 1: your turn');
  const after = group({ lise: player('Lise', 6), sam: player('Sam', 6), daan: player('Daan', 2) });
  const rows = groupTable(DRAFT_CATALOGUE, after, 1, { 1: { open: true, results: { lise: done(), sam: done(1, 1, 1, 1, 1), daan: { moves: [0, 0], done: false, team: '' } } } });
  assert.ok(rows[0].points >= rows[1].points && rows[1].points !== null);
  assert.deepEqual([rows[0].place, rows[2].name, rows[2].place], [1, 'Daan', null]);
  assert.match(groupTitle(after, 1, rows).title, /^Round 1: (Lise leads|you lead)$/);
  assert.match(groupTitle(after, 1, rows).note, /^Two of three players are done\./);
});

test('a round is won once a new one has started, and level players both win it', () => {
  const now = group({ lise: player('Lise', 6), sam: player('Sam', 0, 1), noor: player('Noor', 0, 2, 2) }, ['one', 'two']);
  const rounds = { 1: { open: true, results: { lise: done(), sam: done() } }, 2: { open: false, results: {} } };
  const rows = groupTable(DRAFT_CATALOGUE, now, 2, rounds);
  assert.deepEqual(rows.map(row => [row.name, row.wins, row.status]), [['Lise', 1, 'Not started yet'], ['Sam', 1, 'Not started yet'], ['Noor', 0, 'Not started yet']]);
  const first = groupTable(DRAFT_CATALOGUE, now, 1, rounds);
  assert.deepEqual(first.map(row => [row.name, row.place]), [['Lise', 1], ['Sam', 1]], 'Noor was not there yet');
  assert.equal(groupTitle(now, 1, first).title, 'Round 1: level at the top');
  assert.deepEqual(openRounds(now, rounds), []);
  assert.deepEqual(openRounds(now, { ...rounds, 1: { open: false, results: {} } }), [1]);
  assert.deepEqual([yourTurn(now), groupCards([now])], [true, [{ name: 'Friday', round: 2, turn: true }]]);
});

test('a problem is told in words', () => {
  for (const code of ['permission-denied', 'unavailable', 'auth/operation-not-allowed', 'something-new']) assert.match(groupProblem({ code }), /^[A-Z][^{}]+\.$/);
});

/** A store that keeps one group in memory. */
function fakeStore() {
  let data = group({ sam: player('Sam') }), results = {};
  return {
    fail: false, saved: [], get data() { return data; },
    list: async () => [data], read: async () => data,
    round: async (_, round) => ({ open: !!results[round]?.done, results: results[round] ? { sam: results[round] } : {} }),
    async play(_, round, result) { if (this.fail) throw { code: 'unavailable' }; this.saved.push(result); results[round] = result; data = { ...data, players: { sam: player('Sam', result.done ? 6 : result.moves.filter(move => move !== 3).length, round) } }; },
    async newRound() { data = { ...data, seeds: [...data.seeds, 'two'] }; }, async leave() {},
  };
}
const settle = () => new Promise(resolve => setTimeout(resolve, 20));
async function openFriends() {
  const store = fakeStore(), page = new DraftFriendsComponent(), state = new DraftGroupState();
  state.connect = async () => store;
  Object.defineProperty(page, 'state', { value: state });
  page.g = { draftOpen: false, draftFriendsOpen: true, groupDraft: null };
  await page.load();
  return { store, page, state, g: page.g };
}
async function openDraft(g) { const draft = new DraftSeasonComponent(); draft.g = g; await draft.load(); return draft; }

test('a draft in a group is kept move by move, apart from your own draft, and ends in one season', async () => {
  browserStore.clear(); browserStore.set(KEY, '{"best":531}');
  const { store, page, g } = await openFriends();
  assert.equal(page.heading.title, 'Round 1: your turn');
  page.play(1);
  assert.equal(g.draftOpen, true);
  let draft = await openDraft(g);
  draft.reroll(); await settle();
  draft.choose(draft.state.options[1]); const card = draft.chosen;
  draft.confirm(); await settle();
  assert.deepEqual(store.saved.at(-1), { moves: [3, 1], done: false, team: '' });
  store.fail = true; draft.confirm(); await settle();
  assert.deepEqual([draft.role, draft.group.problem], ['driver2', 'The group could not be reached. Check your connection and try again.'], 'a pick that did not arrive does not count');
  store.fail = false;
  // Closed halfway, and opened again.
  draft.close(); await settle();
  assert.deepEqual([g.draftOpen, g.groupDraft, page.rows[0].status], [false, null, 'One of five picked']);
  page.play(1); draft = await openDraft(g);
  assert.deepEqual(draft.state.picks.driver1, card);
  while (draft.role) { draft.confirm(); await settle(); }
  draft.rename('Sam Racing');
  await draft.lightsOut(false);
  draft.run(); // The timers of the page stand still here.
  assert.deepEqual([store.saved.at(-1).done, store.saved.at(-1).team], [true, 'Sam Racing']);
  const points = draft.result.points;
  draft.close(); await settle();
  assert.deepEqual([page.rows[0].points, page.done, browserStore.get(KEY)], [points, true, '{"best":531}']);
  assert.deepEqual(JSON.parse(browserStore.get('gpd-draft-groups')), [{ name: 'Friday', round: 1, turn: false }]);
  await page.newRound();
  assert.deepEqual([page.round, page.heading.title, page.rows[0].wins], [2, 'Round 2: your turn', 1]);
});

test('leaving while a pick is on its way keeps it, and leaves your own draft alone', async () => {
  browserStore.clear(); browserStore.set(KEY, '{"best":531}');
  const { store, page, g } = await openFriends(), play = store.play;
  store.play = async function (...move) { await settle(); return play.apply(this, move); };
  page.play(1);
  const draft = await openDraft(g);
  draft.confirm(); draft.close();
  await settle(); await settle(); await settle();
  assert.deepEqual([page.rows[0].status, browserStore.get(KEY)], ['One of five picked', '{"best":531}']);
  // Away from the group before it was read again.
  const read = page.refresh(); page.group = null; await read;
  assert.equal(page.group, null);
});

test('the home screen and the page can ask for your groups at the same moment', async () => {
  const { page, state } = await openFriends();
  page.group = null;
  const home = state.refresh();
  await page.load();
  assert.deepEqual([await home, page.group?.name], [true, 'Friday']);
});

test('a name and a whole code are asked for before anything is sent', async () => {
  const { page, store } = await openFriends();
  page.playerName = ' '; await page.create(); assert.match(page.missing, /your name/);
  page.playerName = 'Sam'; await page.create(); assert.match(page.missing, /group a name/);
  page.code = 'K7'; await page.join(); assert.match(page.missing, /eight letters and digits/);
  assert.equal(store.saved.length, 0);
});
