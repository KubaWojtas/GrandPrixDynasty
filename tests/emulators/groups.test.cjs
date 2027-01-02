// Draft groups against the real Firebase emulators, with the real security rules: run `npm run test:accounts`.
const test = require('node:test');
const assert = require('node:assert/strict');
const { initializeApp, deleteApp, getApps } = require('firebase/app');
const { connectAuthEmulator, getAuth, signInAnonymously } = require('firebase/auth');
const { arrayRemove, collection, connectFirestoreEmulator, deleteDoc, deleteField, doc, getDoc, getDocs, getFirestore, serverTimestamp, setDoc, updateDoc } = require('firebase/firestore/lite');
const { loadTs } = require('../helpers/load-ts.cjs');

const { firebaseGroups } = loadTs('src/app/account/firebase-groups.ts');
const { firebaseAccount } = loadTs('src/app/account/firebase-account.ts');
const { newCode } = loadTs('src/app/domain/draft-groups.ts');
const PROJECT = 'demo-grand-prix-dynasty', config = { apiKey: 'demo', projectId: PROJECT, authDomain: `${PROJECT}.firebaseapp.com` };
const denied = error => { assert.equal(error.code, 'permission-denied'); return true; };
// Node remembers who was signed in by the name of the app, so sign out first.
const clear = async () => { for (const app of getApps()) { await getAuth(app).signOut(); await deleteApp(app); } };
/** The game in a fresh browser. Only one browser is open at a time, so the others here talk to Firebase themselves. */
const browser = async () => { await clear(); return firebaseGroups(config, true); };
test.after(clear);

/** Someone who plays without the game. */
async function outsider() {
  const app = initializeApp(config, `outsider-${Math.random()}`), auth = getAuth(app), db = getFirestore(app);
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); connectFirestoreEmulator(db, '127.0.0.1', 8085);
  const me = (await signInAnonymously(auth)).user.uid, group = code => doc(db, 'groups', code), look = async code => (await getDoc(group(code))).data();
  return {
    me, db, group, look,
    async join(code, over = {}) { const { order, players } = await look(code); await updateDoc(group(code), { order: [...order, me], players: { ...players, [me]: { name: `P${order.length}`, ...over } } }); },
    async pick(code, card, over = {}) { await updateDoc(group(code), { 'draft.picks': [...(await look(code)).draft.picks, card], at: serverTimestamp(), ...over }); },
    async start(code, over = {}, rest = {}) { const { order, draft, past } = await look(code); await updateDoc(group(code), { draft: { seed: 's', seats: order, picks: [], version: 2, ...over }, past: draft ? [...past, draft] : past, at: serverTimestamp(), ...rest }); },
  };
}
/** Puts a group in the database past the rules, for a turn that began long ago. */
const force = (code, fields, mask) => fetch(`http://127.0.0.1:8085/v1/projects/${PROJECT}/databases/(default)/documents/groups/${code}?${mask.map(name => `updateMask.fieldPaths=${name}`).join('&')}`, { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ fields }) }).then(answer => assert.ok(answer.ok));
const longAgo = code => force(code, { at: { timestampValue: new Date(Date.now() - 61_000).toISOString() } }, ['at']);
const known = async (game, code) => (await game.list()).find(group => group.code === code);
/** Two players, in the order of the seats, with a draft that has just started. */
async function twoPlayers(name) {
  const game = await browser(), group = await game.create(name, 'Sam'), lise = await outsider();
  await lise.join(group.code);
  await game.start(await known(game, group.code));
  const sam = { me: group.me, pick: async card => game.pick(await known(game, group.code), card) }, { draft } = await known(game, group.code);
  return { game, group, lise, code: group.code, sam, seats: draft.seats.map(id => id === sam.me ? sam : lise) };
}
const order = (seats, pick) => seats[Math.floor(pick / seats.length) % 2 ? seats.length - 1 - pick % seats.length : pick % seats.length];

test('friends draft in turn without an account, and everyone sees every pick at once', async () => {
  const { game, group, lise, code, seats } = await twoPlayers('Friday night draft');
  const seen = [], stop = await game.watch(group, now => seen.push(now), error => assert.fail(error));
  for (let pick = 0; pick < 10; pick++) {
    const card = pick % 2 ? 5 : 0;
    await assert.rejects(order(seats, pick) === lise ? seats.find(seat => seat !== lise).pick(3) : lise.pick(code, 3), denied, 'out of turn');
    await (order(seats, pick) === lise ? lise.pick(code, card) : order(seats, pick).pick(card));
  }
  for (let wait = 0; wait < 50 && seen.at(-1)?.draft?.picks.length !== 10; wait++) await new Promise(resolve => setTimeout(resolve, 50));
  stop();
  assert.deepEqual(seen.at(-1).draft.picks, [0, 5, 0, 5, 0, 5, 0, 5, 0, 5]);
  assert.ok(seen.length >= 10 && Math.abs(seen.at(-1).at - Date.now()) < 60_000);
  await assert.rejects(order(seats, 9) === lise ? lise.pick(code, 1) : order(seats, 9).pick(1), denied, 'an eleventh pick');
  await assert.rejects(lise.start(code), denied, 'only the first player starts');
  await game.start(await known(game, code));
  const now = await known(game, code);
  assert.deepEqual([now.past.length, now.past[0].picks.length, now.draft.picks, [...now.draft.seats].sort()], [1, 10, [], [...now.order].sort()]);
});

test('only the first player runs the season, for everyone, and never back', async () => {
  const { game, group, lise, code, seats } = await twoPlayers('Season');
  const go = (round, over = {}) => updateDoc(lise.group(code), { 'draft.round': round, ...over });
  await assert.rejects(game.race(await known(game, code), 1), denied, 'before all teams are picked');
  for (let pick = 0; pick < 10; pick++) await (order(seats, pick) === lise ? lise.pick(code, pick % 2) : order(seats, pick).pick(pick % 2));
  await assert.rejects(go(1), denied, 'not the first player');
  const seen = [], stop = await game.watch(group, now => seen.push(now.draft.round), error => assert.fail(error));
  await game.race(await known(game, code), 1);
  await game.race(await known(game, code), 2);
  for (const round of [2, 1, 0, 26, 2.5, '3', null]) await assert.rejects(game.race(await known(game, code), round), denied, `${round}`);
  for (let wait = 0; wait < 50 && seen.at(-1) !== 2; wait++) await new Promise(resolve => setTimeout(resolve, 50));
  stop();
  assert.equal(seen.at(-1), 2);
  await game.leave(await known(game, code));
  for (const over of [{ 'draft.seed': 'x' }, { 'draft.picks': [] }, { name: 'x' }]) await assert.rejects(go(3, over), denied, JSON.stringify(over));
  await go(3);
  await go(25);
});

test('players choose their own reserve, until the season starts', async () => {
  const { game, group, lise, code, seats } = await twoPlayers('Reserve');
  const bench = (who, role) => updateDoc(lise.group(code), { [`draft.bench.${who}`]: role });
  await assert.rejects(bench(lise.me, 'driver1'), denied, 'before all teams are picked');
  for (let pick = 0; pick < 10; pick++) await (order(seats, pick) === lise ? lise.pick(code, pick % 2) : order(seats, pick).pick(pick % 2));
  await game.bench(group, 'driver2');
  for (const role of ['driver1', 'reserve', 'driver2']) await bench(lise.me, role);
  assert.deepEqual((await lise.look(code)).draft.bench, { [group.me]: 'driver2', [lise.me]: 'driver2' });
  for (const [who, role] of [[group.me, 'driver1'], ['x', 'driver1'], [lise.me, 'engine'], [lise.me, null], [lise.me, 1]]) await assert.rejects(bench(who, role), denied, `${who} ${role}`);
  const late = await outsider(); await late.join(code);
  await assert.rejects(updateDoc(late.group(code), { [`draft.bench.${late.me}`]: 'driver1' }), denied, 'without a team');
  await game.race(await known(game, code), 1);
  await assert.rejects(bench(lise.me, 'driver1'), denied, 'the season runs');
  await game.race(await known(game, code), 25);
  await game.start(await known(game, code));
  assert.equal((await known(game, code)).past[0].bench[group.me], 'driver2');
});

test('no pick can be made up, taken back or made twice', async () => {
  const { code, lise, seats, sam, game } = await twoPlayers('Strict');
  if (seats[0] === sam) { await sam.pick(0); }
  else { for (const card of [-1, 6, 1.5, '0', null]) await assert.rejects(lise.pick(code, card), denied, `${card}`); await lise.pick(code, 0); await sam.pick(1); await sam.pick(0); }
  // Lise is to move now, whatever the lots were.
  const { draft } = await lise.look(code), taken = draft.picks.slice(Math.floor(draft.picks.length / 2) * 2);
  for (const card of [...taken, -1, 6, 1.5, '0', null]) await assert.rejects(lise.pick(code, card), denied, `${card}`);
  await assert.rejects(lise.pick(code, 4, { 'draft.picks': [4] }), draft.picks.length ? denied : undefined, 'starting over');
  await assert.rejects(lise.pick(code, 4, { 'draft.picks': [...draft.picks, 4, 3] }), denied, 'two at once');
  await assert.rejects(lise.pick(code, 4, { 'draft.seed': 'mine' }), denied, 'other cards');
  await assert.rejects(lise.pick(code, 4, { at: new Date(0) }), denied, 'another time');
  await assert.rejects(game.start(await known(game, code)), denied, 'a new draft before this one is done');
  await lise.pick(code, 4);
});

test('when the time is up any player can pick, but only the best card left', async () => {
  const { code, lise, sam, seats, game } = await twoPlayers('Slow');
  if (seats[0] === lise) await lise.pick(code, 0);
  else { await sam.pick(0); await lise.pick(code, 1); await lise.pick(code, 0); }
  // Sam is to move.
  const { draft } = await lise.look(code), best = 1;
  await assert.rejects(lise.pick(code, best), denied, 'too early');
  await longAgo(code);
  await assert.rejects(lise.pick(code, best + 1), denied, 'not the best one');
  await assert.rejects((await outsider()).pick(code, best), denied, 'someone from outside');
  await lise.pick(code, best);
  assert.equal((await lise.look(code)).draft.picks.length, draft.picks.length + 1);
  assert.ok(Math.abs((await lise.look(code)).at.toMillis() - Date.now()) < 10_000, 'the next turn has its own 60 seconds');
  assert.ok(await known(game, code));
});

test('a draft starts with everyone in the group, and with two players at least', async () => {
  const sam = await outsider(), lise = await outsider(), code = newCode();
  await setDoc(sam.group(code), { name: 'Lots', order: [sam.me], players: { [sam.me]: { name: 'Sam' } }, past: [], draft: null, created: serverTimestamp(), at: serverTimestamp() });
  await assert.rejects(sam.start(code), denied, 'alone');
  await lise.join(code);
  for (const over of [{ seats: [sam.me] }, { seats: [sam.me, sam.me] }, { seats: [sam.me, 'x'] }, { seats: [sam.me, lise.me, 'x'] }, { picks: [0] }, { seed: '' }, { extra: 1 }, { version: 1 }, { version: null }]) await assert.rejects(sam.start(code, over), denied, JSON.stringify(over));
  await assert.rejects(sam.start(code, {}, { past: [{ seed: 'x' }] }), denied, 'a draft that never was');
  await sam.start(code, { seats: [lise.me, sam.me] });
});

test('nobody changes the group for someone else', async () => {
  const game = await browser(), { code, me } = await game.create('Mine', 'Sam'), lise = await outsider();
  await assert.rejects(getDocs(collection(lise.db, 'groups')), denied, 'all groups');
  for (const change of [{ name: 'Yours' }, { order: [lise.me] }, { [`players.${me}.name`]: 'X' }, { at: serverTimestamp() }]) await assert.rejects(updateDoc(lise.group(code), change), denied, JSON.stringify(change));
  for (const over of [{ name: '' }, { name: 'x'.repeat(25) }, { extra: 1 }]) await assert.rejects(lise.join(code, over), denied, JSON.stringify(over));
  await lise.join(code);
  await assert.rejects(updateDoc(lise.group(code), { order: arrayRemove(me), [`players.${me}`]: deleteField() }), denied, 'sending someone away');
  await assert.rejects(deleteDoc(lise.group(code)), denied);
  const fresh = { name: 'New', order: [lise.me], players: { [lise.me]: { name: 'L' } }, past: [], draft: null, created: serverTimestamp(), at: serverTimestamp() };
  for (const [id, over] of [['short', {}], ['ABCDEFG2', { order: [me] }], ['ABCDEFG2', { extra: 1 }], ['ABCDEFG2', { past: [1] }], ['ABCDEFG2', { draft: {} }], ['ABCDEFG2', { name: '' }]]) await assert.rejects(setDoc(lise.group(id), { ...fresh, ...over }), denied, JSON.stringify([id, over]));
});

test('a group holds eight players with their own names', async () => {
  await clear();
  const setup = await outsider(), code = newCode();
  await setDoc(setup.group(code), { name: 'Full', order: [setup.me], players: { [setup.me]: { name: 'Sam' } }, past: [], draft: null, created: serverTimestamp(), at: serverTimestamp() });
  const game = firebaseGroups(config, true);
  await assert.rejects(game.join('ZZZZZZZZ', 'Noor'), /no group with this code/);
  await assert.rejects(game.join(code, 'sam'), /has that name already/);
  const joined = await game.join(code, 'Noor');
  assert.deepEqual([joined.players[joined.me].name, (await game.join(code, 'Noor')).order.length], ['Noor', 2], 'joining twice changes nothing');
  for (let count = 3; count <= 8; count++) await (await outsider()).join(code);
  await assert.rejects((await outsider()).join(code), denied);
  // With eight players the last cards of a round still count as the best ones left.
  await setup.start(code);
  const seats = (await setup.look(code)).order;
  for (let card = 0; card < 8; card++) { await longAgo(code); await setup.pick(code, card); }
  assert.equal((await setup.look(code)).draft.picks.length, seats.length);
  await game.leave(joined);
  await (await outsider()).join(code);
  await assert.rejects(game.join(code, 'Noor'), /full/);
});

test('someone who leaves keeps a team without a name, and the others pick for it at once', async () => {
  const { game, group, lise, code, seats, sam } = await twoPlayers('Leaving');
  if (seats[0] === lise) await lise.pick(code, 0);
  await game.leave(group);
  assert.deepEqual(await game.list(), []);
  const left = await lise.look(code);
  assert.deepEqual([left.order, Object.keys(left.players), left.draft.seats.includes(sam.me)], [[lise.me], [lise.me], true]);
  await lise.pick(code, left.draft.picks.length);
  assert.equal((await lise.look(code)).draft.picks.length, left.draft.picks.length + 1);
});

test('a group from before the live draft can start one, and leaving clears the old results', async () => {
  const game = await browser(), group = await game.create('Old', 'Sam'), lise = await outsider(), { code, me } = group;
  await lise.join(code);
  const old = id => ({ mapValue: { fields: { name: { stringValue: id === me ? 'Sam' : 'Lise' }, from: { integerValue: 1 }, at: { integerValue: 1 }, picked: { integerValue: 6 } } } });
  await force(code, { seeds: { arrayValue: { values: [{ stringValue: 'one' }] } }, players: { mapValue: { fields: { [me]: old(me), [lise.me]: old(lise.me) } } } }, ['seeds', 'players', 'past', 'draft', 'at']);
  const before = await known(game, code);
  assert.deepEqual([before.past, before.draft, before.at], [[], null, 0]);
  await game.start(before);
  assert.equal((await known(game, code)).draft.seats.length, 2);
  await game.leave(group);
  assert.deepEqual((await lise.look(code)).order, [lise.me]);
});

test('an account plays as itself, next to the guest, and takes its groups along when it is deleted', async () => {
  const game = await browser(), guest = await game.create('As a guest', 'Sam');
  const account = firebaseAccount(config, true), password = 'a long password', user = await account.create(`groups-${Math.random().toString(36).slice(2)}@example.com`, password);
  const own = await game.create('With an account', 'Sam'), lise = await outsider();
  assert.equal(own.me, user.id);
  await lise.join(own.code);
  assert.deepEqual((await game.list()).map(({ name }) => name).sort(), ['As a guest', 'With an account']);
  await account.deleteAccount(password);
  assert.deepEqual((await game.list()).map(({ code }) => code), [guest.code]);
  assert.deepEqual((await getDoc(lise.group(own.code))).data().order, [lise.me]);
});
