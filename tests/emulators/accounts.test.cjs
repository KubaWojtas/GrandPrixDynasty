// Accounts against the real Firebase emulators, with the real security rules: run `npm run test:accounts`.
const test = require('node:test');
const assert = require('node:assert/strict');
const { initializeApp, deleteApp, getApps } = require('firebase/app');
const { connectAuthEmulator, getAuth, signInWithEmailAndPassword } = require('firebase/auth');
const { Bytes, connectFirestoreEmulator, deleteDoc, doc, getDoc, getDocs, collection, getFirestore, serverTimestamp, setDoc, writeBatch } = require('firebase/firestore/lite');
const { loadTs } = require('../helpers/load-ts.cjs');

const { firebaseAccount } = loadTs('src/app/account/firebase-account.ts');
const { packCareer, unpackCareer } = loadTs('src/app/domain/account-save.ts');
const PROJECT = 'demo-grand-prix-dynasty', PASSWORD = 'a long password';
const config = { apiKey: 'demo', projectId: PROJECT, authDomain: `${PROJECT}.firebaseapp.com` };
const career = { id: 'career-1', name: 'Blue years', playedAt: '2027-01-01T10:00:00.000Z', summary: { started: true, teamName: 'Williams', seasonYear: 2027, status: 'Round 2 of 24.', cars: [{ name: 'A', place: 1, own: true, color: '#fff' }] } };
const coded = code => error => { assert.equal(error.code, code); return true; };
let account;
/** The game's own sign-in, as on a new device. */
async function device() { await account?.signOut(); for (const app of getApps()) await deleteApp(app); return account = firebaseAccount(config, true); }
/** Someone who talks to Firebase without the game. */
async function outsider(email) {
  const app = initializeApp(config, `outsider-${Math.random()}`), auth = getAuth(app), db = getFirestore(app);
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); connectFirestoreEmulator(db, '127.0.0.1', 8085);
  if (email) await signInWithEmailAndPassword(auth, email, PASSWORD);
  return db;
}
const address = name => `${name}-${Math.random().toString(36).slice(2)}@example.com`;
test.after(async () => { for (const app of getApps()) await deleteApp(app); });

test('a career goes to the account and comes back the same on another device', async () => {
  const email = address('player'), save = JSON.stringify({ teamName: 'Williams', text: 'é'.repeat(500_000) });
  await device();
  const user = await account.create(email, PASSWORD);
  assert.deepEqual([user.email, user.google], [email, false]);
  assert.equal(await account.save(career, await packCareer(save), 0), 1);
  await device();
  assert.equal(await account.user(), null);
  await account.signIn(email, PASSWORD);
  assert.deepEqual(await account.list(), [{ ...career, revision: 1 }]);
  const found = await account.read(career.id);
  assert.equal(await unpackCareer(found.data), save);
  assert.equal(await account.read('no-such-career'), null);
});

test('the second of two devices is told, and nothing is overwritten', async () => {
  await device(); await account.create(address('two'), PASSWORD);
  const first = await packCareer('{"first":1}'), second = await packCareer('{"second":1}');
  await account.save(career, first, 0);
  assert.equal(await account.save({ ...career, name: 'Later' }, second, 1), 2);
  await assert.rejects(account.save(career, first, 1), coded('career/conflict'));
  await assert.rejects(account.save(career, first, 0), coded('career/conflict'));
  const found = await account.read(career.id);
  assert.deepEqual([found.career.name, found.career.revision, await unpackCareer(found.data)], ['Later', 2, '{"second":1}']);
  await account.remove(career.id);
  assert.deepEqual([await account.list(), await account.read(career.id)], [[], null]);
});

test('nobody else can read, change or delete your careers', async () => {
  await device();
  const mine = address('mine'), user = await account.create(mine, PASSWORD);
  await account.save(career, await packCareer('{}'), 0);
  const other = address('other'); await account.signOut(); await account.create(other, PASSWORD);
  for (const db of [await outsider(), await outsider(other)]) for (const part of ['careers', 'saves']) {
    const place = doc(db, 'users', user.id, part, career.id);
    await assert.rejects(getDoc(place), coded('permission-denied'));
    await assert.rejects(getDocs(collection(db, 'users', user.id, part)), coded('permission-denied'));
    await assert.rejects(setDoc(place, { revision: 2 }), coded('permission-denied'));
    await assert.rejects(deleteDoc(place), coded('permission-denied'));
  }
  await assert.rejects(setDoc(doc(await outsider(other), 'anything', 'else'), { a: 1 }), coded('permission-denied'));
});

test('the rules refuse a save that is too large, half or out of turn', async () => {
  await device();
  const email = address('rules'), user = await account.create(email, PASSWORD), db = await outsider(email);
  const write = (card, save) => {
    const batch = writeBatch(db), { id, ...rest } = career;
    if (card) batch.set(doc(db, 'users', user.id, 'careers', id), { ...rest, revision: 1, savedAt: serverTimestamp(), ...card });
    if (save) batch.set(doc(db, 'users', user.id, 'saves', id), { data: Bytes.fromUint8Array(new Uint8Array(10)), revision: 1, ...save });
    return batch.commit();
  };
  for (const [card, save] of [[{}, null], [null, {}], [{ revision: 2 }, { revision: 2 }], [{ revision: 1 }, { revision: 2 }], [{ extra: 1 }, {}], [{ name: 'x'.repeat(101) }, {}], [{}, { data: 'text' }], [{}, { data: Bytes.fromUint8Array(new Uint8Array(1_000_001)) }]])
    await assert.rejects(write(card, save), coded('permission-denied'), JSON.stringify([card, save && Object.keys(save)]));
  await write({}, {});
  await assert.rejects(write({}, {}), coded('permission-denied'), 'the same revision twice');
  await assert.rejects(deleteDoc(doc(db, 'users', user.id, 'saves', career.id)), coded('permission-denied'), 'half a career');
});

test('deleting the account needs the password, and takes the careers with it', async () => {
  await device();
  const email = address('gone'); await account.create(email, PASSWORD);
  await account.save(career, await packCareer('{}'), 0);
  await assert.rejects(account.deleteAccount('not the password'));
  assert.equal((await account.list()).length, 1, 'a wrong password deletes nothing');
  await account.deleteAccount(PASSWORD);
  assert.equal(await account.user(), null);
  await assert.rejects(account.signIn(email, PASSWORD));
});
