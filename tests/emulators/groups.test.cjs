// Draft groups against the real Firebase emulators, with the real security rules: run `npm run test:accounts`.
const test = require('node:test');
const assert = require('node:assert/strict');
const { initializeApp, deleteApp, getApps } = require('firebase/app');
const { connectAuthEmulator, getAuth, signInAnonymously } = require('firebase/auth');
const { arrayRemove, collection, connectFirestoreEmulator, deleteDoc, deleteField, doc, getDoc, getDocs, getFirestore, serverTimestamp, setDoc, updateDoc, writeBatch } = require('firebase/firestore/lite');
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
  const me = (await signInAnonymously(auth)).user.uid;
  const group = code => doc(db, 'groups', code), result = (code, round, id = me) => doc(db, 'groups', code, 'rounds', `${round}`, 'results', id);
  return {
    me, db, group, result,
    async join(code, over = {}) {
      const { order, players, seeds } = (await getDoc(group(code))).data();
      await updateDoc(group(code), { order: [...order, me], players: { ...players, [me]: { name: `P${order.length}`, from: seeds.length, at: seeds.length, picked: 0, ...over } } });
    },
    async play(code, round, moves, done = false, picked = done ? 6 : moves.filter(move => move !== 3).length) {
      const batch = writeBatch(db);
      batch.set(result(code, round), { moves, done, team: '' });
      if (picked !== null) batch.update(group(code), { [`players.${me}.at`]: round, [`players.${me}.picked`]: picked });
      await batch.commit();
    },
    async season(code, round, late = false) { for (let count = 1; count <= 5; count++) await this.play(code, round, Array(count).fill(0), false, late ? null : count); await this.play(code, round, Array(5).fill(0), true, late ? null : 6); },
  };
}
const moves = async (game, group, round, list) => { for (let count = 1; count <= list.length; count++) await game.play(group, round, { moves: list.slice(0, count), done: false, team: '' }); await game.play(group, round, { moves: list, done: true, team: 'Sam Racing' }); };

test('friends play a round without an account, and see each other’s picks only when they are done', async () => {
  const game = await browser();
  assert.deepEqual(await game.list(), []);
  const group = await game.create('Friday night draft', 'Sam'), lise = await outsider();
  await lise.join(group.code);
  assert.deepEqual((await game.list()).map(({ name, order }) => [name, order]), [['Friday night draft', [group.me, lise.me]]]);
  await moves(game, group, 1, [0, 3, 2, 1, 1, 0]);
  const list = () => getDocs(collection(lise.db, 'groups', group.code, 'rounds', '1', 'results'));
  await assert.rejects(getDoc(lise.result(group.code, 1, group.me)), denied);
  await assert.rejects(list(), denied);
  await lise.season(group.code, 1);
  assert.equal((await list()).size, 2);
  const round = await game.round(await game.read(group), 1);
  assert.equal(round.open, true);
  assert.deepEqual(round.results[group.me], { moves: [0, 3, 2, 1, 1, 0], done: true, team: 'Sam Racing' });
  assert.equal((await game.read(group)).players[lise.me].picked, 6);
});

test('no move can be taken back, skipped or made up', async () => {
  const game = await browser(), { code, me } = await game.create('Strict', 'Sam'), lise = await outsider();
  await assert.rejects(lise.play(code, 1, [0]), 'not in the group');
  await lise.join(code);
  for (const first of [[4], ['0'], [0, 1], []]) await assert.rejects(lise.play(code, 1, first), denied, JSON.stringify(first));
  await assert.rejects(lise.play(code, 1, [0], true), denied, 'done after one pick');
  await assert.rejects(lise.play(code, 2, [0], false, null), denied, 'a round that is not there');
  await lise.play(code, 1, [0]);
  for (const other of [[1], [1, 1], [0], [0, 1, 2]]) await assert.rejects(lise.play(code, 1, other), denied, JSON.stringify(other));
  await assert.rejects(deleteDoc(lise.result(code, 1)), denied, 'starting over');
  await assert.rejects(updateDoc(lise.group(code), { [`players.${lise.me}.picked`]: 6 }), denied, 'done without a season');
  for (let count = 2; count <= 5; count++) await lise.play(code, 1, Array(count).fill(0));
  await assert.rejects(lise.play(code, 1, Array(6).fill(0), false, 5), denied, 'a sixth pick');
  await assert.rejects(lise.play(code, 1, Array(5).fill(0), true, 5), denied, 'done without telling the group');
  await lise.play(code, 1, Array(5).fill(0), true);
  await assert.rejects(lise.play(code, 1, Array(5).fill(0), true), denied, 'a second season');
  await assert.rejects(setDoc(lise.result(code, 1, me), { moves: [0], done: false, team: '' }), denied, 'for someone else');
});

test('nobody changes the group for someone else', async () => {
  const game = await browser(), { code, me } = await game.create('Mine', 'Sam'), lise = await outsider();
  await assert.rejects(getDocs(collection(lise.db, 'groups')), denied, 'all groups');
  for (const change of [{ name: 'Yours' }, { seeds: ['a', 'b'] }, { order: [lise.me] }, { [`players.${me}.name`]: 'X' }]) await assert.rejects(updateDoc(lise.group(code), change), denied, JSON.stringify(change));
  for (const over of [{ name: '' }, { name: 'x'.repeat(25) }, { picked: 6 }, { from: 0 }, { extra: 1 }]) await assert.rejects(lise.join(code, over), denied, JSON.stringify(over));
  await lise.join(code);
  await assert.rejects(updateDoc(lise.group(code), { order: arrayRemove(me), [`players.${me}`]: deleteField() }), denied, 'sending someone away');
  await assert.rejects(updateDoc(lise.group(code), { seeds: [(await getDoc(lise.group(code))).data().seeds[0], 'next'] }), denied, 'only the first player starts a round');
  await assert.rejects(deleteDoc(lise.group(code)), denied);
  const entry = { name: 'L', from: 1, at: 1, picked: 0 }, fresh = { name: 'New', order: [lise.me], players: { [lise.me]: entry }, seeds: ['s'], created: serverTimestamp() };
  for (const [id, over] of [['short', {}], ['ABCDEFG2', { order: [me] }], ['ABCDEFG2', { extra: 1 }], ['ABCDEFG2', { seeds: [] }], ['ABCDEFG2', { name: '' }]]) await assert.rejects(setDoc(lise.group(id), { ...fresh, ...over }), denied, JSON.stringify([id, over]));
});

test('a group holds eight players with their own names', async () => {
  await clear();
  const setup = await outsider(), code = newCode();
  await setDoc(setup.group(code), { name: 'Full', order: [setup.me], players: { [setup.me]: { name: 'Sam', from: 1, at: 1, picked: 0 } }, seeds: ['s'], created: serverTimestamp() });
  const game = firebaseGroups(config, true);
  await assert.rejects(game.join('ZZZZZZZZ', 'Noor'), /no group with this code/);
  await assert.rejects(game.join(code, 'sam'), /has that name already/);
  const joined = await game.join(code, 'Noor');
  assert.deepEqual([joined.players[joined.me].name, (await game.join(code, 'Noor')).order.length], ['Noor', 2], 'joining twice changes nothing');
  for (let count = 3; count <= 8; count++) await (await outsider()).join(code);
  await assert.rejects((await outsider()).join(code), denied);
  await game.leave(joined);
  await (await outsider()).join(code);
  await assert.rejects(game.join(code, 'Noor'), /full/);
});

test('a late player finishes an old round, and someone who joined later can look back', async () => {
  const game = await browser(), group = await game.create('Rounds', 'Sam'), lise = await outsider(), noor = await outsider();
  await lise.join(group.code);
  await moves(game, group, 1, [0, 0, 0, 0, 0]);
  await game.newRound(await game.read(group));
  const now = await game.read(group);
  assert.equal(now.seeds.length, 2);
  await noor.join(group.code);
  assert.equal((await getDocs(collection(noor.db, 'groups', group.code, 'rounds', '1', 'results'))).size, 1);
  await assert.rejects(noor.play(group.code, 1, [0], false, null), denied, 'a round from before');
  await assert.rejects(getDocs(collection(lise.db, 'groups', group.code, 'rounds', '1', 'results')), denied);
  await lise.season(group.code, 1, true);
  assert.equal(Object.keys((await game.round(now, 1)).results).length, 2);
});

test('a new round that starts while you draft does not stop you', async () => {
  const game = await browser(), group = await game.create('Meanwhile', 'Sam');
  await game.play(group, 1, { moves: [0], done: false, team: '' });
  await game.newRound(group);
  await game.play(group, 1, { moves: [0, 1], done: false, team: '' });
  assert.deepEqual((await game.round(group, 1)).results[group.me].moves, [0, 1]);
});

test('leaving takes your results along, and the next player takes over', async () => {
  const game = await browser(), group = await game.create('Leaving', 'Sam'), lise = await outsider();
  await lise.join(group.code);
  await moves(game, group, 1, [0, 0, 0, 0, 0]);
  await lise.season(group.code, 1);
  await game.leave(group);
  assert.deepEqual(await game.list(), []);
  const left = (await getDoc(lise.group(group.code))).data();
  assert.deepEqual([left.order, Object.keys(left.players)], [[lise.me], [lise.me]]);
  assert.equal((await getDocs(collection(lise.db, 'groups', group.code, 'rounds', '1', 'results'))).size, 1);
  await updateDoc(lise.group(group.code), { seeds: [...left.seeds, 'next'] });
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
