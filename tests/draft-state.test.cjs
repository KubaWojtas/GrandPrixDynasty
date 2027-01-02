// A draft in progress: the picks in order, one reroll per pick, and a copy in the browser that survives a reload.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const draft = loadTs('src/app/domain/draft-state.ts');

const cards = role => Array.from({ length: 12 }, (_, index) => ({ name: `${role} ${index}`, team: `Team ${index}`, season: 2000 + index, rating: 80 + index, color: '#123456' }));
const catalogue = { drivers: cards('Driver'), engines: cards('Engine'), principals: cards('Principal') };
const fresh = (best = null) => draft.newDraft(catalogue, 'seed', best);
const pickFirst = state => draft.pickCard(state, catalogue, state.options[0]);
const memory = (text = null) => ({ text, setItem(key, value) { this.key = key; this.text = value; } });

test('five picks go through the roles in order', () => {
  let state = fresh();
  for (const role of ['driver1', 'driver2', 'reserve', 'engine', 'principal']) {
    assert.equal(draft.nextRole(state), role);
    assert.equal(state.options.length, 3);
    const card = state.options[0];
    state = pickFirst(state);
    assert.deepEqual(state.picks[role], card);
  }
  assert.equal(draft.nextRole(state), null);
  assert.deepEqual(state.options, []);
});

test('every pick has one reroll', () => {
  const first = fresh();
  const second = draft.rerollCards(first, catalogue);
  assert.ok(second.options.every(card => !first.options.some(other => other.name === card.name)));
  assert.deepEqual(draft.rerollCards(second, catalogue), second);
  const next = pickFirst(second);
  assert.equal(next.rerolled, false);
  assert.notDeepEqual(draft.rerollCards(next, catalogue).options, next.options);
});

test('a card that is not on offer cannot be picked', () => {
  const state = fresh();
  const other = catalogue.drivers.find(card => !state.options.includes(card));
  assert.deepEqual(draft.pickCard(state, catalogue, other), state);
});

test('a reload gives the same draft with the same three cards', () => {
  const storage = memory();
  const state = draft.rerollCards(pickFirst({ ...fresh(531), teamName: 'Night Shift' }), catalogue);
  assert.equal(draft.writeDraft(storage, state), true);
  assert.equal(storage.key, 'gpd-draft-season-v1');
  assert.deepEqual(draft.readDraft({ getItem: () => storage.text }), state);
});

test('a damaged draft is ignored', () => {
  const { options, ...withoutOptions } = fresh();
  const texts = [null, '{', '[]', 'null', '7', JSON.stringify(withoutOptions), JSON.stringify({ ...fresh(), options: [{ name: 'Half' }] }),
    JSON.stringify({ ...fresh(), picks: { driver1: { name: 'Half' } } }), JSON.stringify({ ...fresh(), picks: { engine: catalogue.engines[0] } }), JSON.stringify({ ...fresh(), options: [] })];
  for (const text of texts) assert.equal(draft.readDraft({ getItem: () => text }), null, String(text).slice(0, 60));
  assert.equal(draft.readDraft({ getItem: () => { throw new Error('blocked'); } }), null);
});

test('full or blocked storage does not stop the draft', () => {
  assert.equal(draft.writeDraft({ setItem: () => { throw new Error('QuotaExceededError'); } }, fresh()), false);
});

test('the best score of an old draft survives when its picks are damaged', () => {
  assert.equal(draft.readBest({ getItem: () => JSON.stringify({ best: 531 }) }), 531);
  for (const text of [null, '{', '{"best":"many"}', '{"best":null}']) assert.equal(draft.readBest({ getItem: () => text }), null);
});

test('a stored round is a whole number the season has, and an older draft has none', () => {
  const read = round => { return draft.readDraft({ getItem: () => JSON.stringify({ ...fresh(), round }) }).round; };
  assert.deepEqual([undefined, 'x', -3, 7, 7.8, 900].map(read), [0, 0, 0, 7, 7, 25]);
});

test('a better reserve can take a seat before the season, and the choice stays in place', () => {
  const { benchDriver, benchChoice } = loadTs('src/app/domain/draft-picks.ts');
  let state = fresh();
  while (draft.nextRole(state)) state = pickFirst(state);
  const { driver1, driver2, reserve, engine } = state.picks, names = picks => benchChoice(picks).map(({ card }) => card.name);
  const swapped = benchDriver(state.picks, 'driver1');
  assert.deepEqual([swapped.driver1, swapped.driver2, swapped.reserve, swapped.engine], [reserve, driver2, driver1, engine]);
  assert.deepEqual(names(swapped), names(state.picks));
  assert.deepEqual(benchDriver(swapped, 'driver1'), state.picks, 'and back');
  assert.deepEqual(benchDriver(state.picks, 'reserve'), state.picks);
  const store = memory(); draft.writeDraft(store, { ...state, picks: swapped });
  assert.deepEqual(draft.readDraft({ getItem: () => store.text }).picks, swapped, 'a reload keeps it');
});

test('a draft from before the new ratings keeps its picks, and goes back to before its season', () => {
  let state = { ...fresh(531), teamName: 'Night Shift' };
  while (draft.nextRole(state)) state = pickFirst(state);
  assert.equal(draft.renewDraft(state, catalogue), state, 'a draft of now stays as it is');
  const { version, ...old } = { ...state, seasons: 3, round: 7 }, better = { ...catalogue, drivers: catalogue.drivers.map(card => ({ ...card, rating: card.rating + 3 })) };
  const renewed = draft.renewDraft(draft.readDraft({ getItem: () => JSON.stringify(old) }), better);
  assert.deepEqual([renewed.seasons, renewed.round, renewed.best, renewed.teamName, renewed.version], [0, 0, 531, 'Night Shift', version]);
  for (const role of ['driver1', 'driver2', 'reserve']) assert.deepEqual(renewed.picks[role], { ...state.picks[role], rating: state.picks[role].rating + 3 });
  assert.deepEqual(renewed.picks.engine, state.picks.engine);
});
