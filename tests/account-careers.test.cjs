const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { newCareer, saveForReal, reopen, browserStore, loadPage, loadDomain } = require('./helpers/real-game.cjs');
const { memoryShelf } = require('./helpers/memory-shelf.cjs');

const session = new Map();
globalThis.sessionStorage = { getItem: key => session.get(key) ?? null, setItem: (key, value) => session.set(key, value), removeItem: key => session.delete(key) };
const careers = loadDomain('careers'), { accountStatus, goodPassword } = loadDomain('account-careers'), { packCareer, unpackCareer, problemText } = loadDomain('account-save'), { readHomeSummary } = loadDomain('home-summary');
const { HomeScreenComponent } = loadPage('home-screen.component.ts'), { CareerListComponent } = loadPage('career-list.component.ts'), { AccountPageComponent } = loadPage('account-page.component.ts');
const { AccountState } = loadPage('../account/account-state.ts'), config = loadPage('../account/firebase-config.ts');
const store = { getItem: key => browserStore.get(key) ?? null, setItem: (key, value) => void browserStore.set(key, value) };
const SAVE = 'f1-draft-race-v2', current = () => careers.readCurrent(store), coded = code => Object.assign(new Error(code), { code });
const save = game => Object.getPrototypeOf(game).save.call(game);

/** The accounts of all players, without Firebase. Set `broken` to an error to make everything fail. */
function server() {
  const players = new Map(), cloud = { broken: null, players };
  cloud.device = () => {
    let me = null; const mine = () => players.get(me.id).careers, ok = () => { if (cloud.broken) throw cloud.broken; };
    const enter = email => { ok(); me = { id: `id-${email}`, email, google: false }; if (!players.has(me.id)) players.set(me.id, { careers: new Map() }); return me; };
    return {
      user: async () => { ok(); return me; }, signIn: async email => enter(email), create: async email => enter(email), signInWithGoogle: async () => enter('google@example.com'),
      sendReset: async () => ok(), signOut: async () => { ok(); me = null; },
      list: async () => { ok(); return [...mine().values()].map(({ data, ...career }) => career); },
      read: async id => { ok(); const found = mine().get(id); if (!found) return null; const { data, ...career } = found; return { career, data }; },
      save: async (career, data, expected) => { ok(); const revision = mine().get(career.id)?.revision ?? 0; if (revision !== expected) throw coded('career/conflict'); mine().set(career.id, { ...JSON.parse(JSON.stringify(career)), data, revision: revision + 1 }); return revision + 1; },
      remove: async id => { ok(); mine().delete(id); }, deleteAccount: async () => { ok(); players.delete(me.id); me = null; },
    };
  };
  return cloud;
}
/** One browser with a career, signed in. Keep `browser` apart to play on two devices. */
async function device(cloud, email = 'you@example.com') {
  const account = new AccountState(), connection = cloud.device();
  account.available = true; account.connect = async () => connection;
  await account.signIn(there => there.signIn(email));
  return account;
}
async function screen(account, shelf) {
  const home = new HomeScreenComponent(), list = new CareerListComponent();
  Object.assign(home, { account, shelf, g: null, summary: readHomeSummary(store) }); await home.refresh();
  Object.assign(list, { home, g: null });
  return { home, list, states: () => list.cards.map(card => [card.title, card.status]) };
}
const fresh = (team = 'Haas') => { browserStore.clear(); session.clear(); const game = newCareer(team, 11, 2027), shelf = memoryShelf(); saveForReal(game); const open = () => Object.assign(reopen(game), { careerShelf: shelf }); /* The first time, opening fills in missing parts. */ save(open()); save(open()); return { shelf, open }; };
const play = (open, budget) => { const game = open(); game.leaveHomeScreen(); game.careerBudget = budget; save(game); return game; };
const later = () => new Promise(done => setTimeout(done, 3));

test('where a career is, and which version is newer', () => {
  const link = { account: 'me', revision: 2, playedAt: 'a', name: '' }, local = { id: '1', name: '', playedAt: 'a', summary: null, cloud: link }, there = { id: '1', name: '', playedAt: 'a', summary: null, revision: 2 };
  assert.deepEqual([
    accountStatus(local, null, 'me'), accountStatus(null, there, 'me'), accountStatus(local, there, 'me'), accountStatus({ ...local, playedAt: 'b' }, there, 'me'), accountStatus({ ...local, name: 'x' }, there, 'me'),
    accountStatus(local, { ...there, revision: 3 }, 'me'), accountStatus({ ...local, playedAt: 'b' }, { ...there, revision: 3 }, 'me'),
    accountStatus({ ...local, cloud: undefined }, there, 'me'), accountStatus({ ...local, cloud: undefined, playedAt: 'b' }, there, 'me'), accountStatus({ ...local, playedAt: 'b' }, there, 'someone else'),
  ], ['here', 'there', 'saved', 'newer-here', 'newer-here', 'newer-there', 'both', 'saved', 'both', 'both']);
});

test('a career goes to the account, and on to another device and back', async () => {
  const cloud = server(), { shelf, open } = fresh(), account = await device(cloud), before = browserStore.get(SAVE);
  let view = await screen(account, shelf); const id = current().id;
  assert.deepEqual(view.states(), [['Haas', 'here']]);
  assert.ok(await account.save(open(), id, 0), account.problem);
  view = await screen(account, shelf); assert.deepEqual(view.states(), [['Haas', 'saved']]);
  assert.equal(await unpackCareer(cloud.players.get('id-you@example.com').careers.get(id).data), before);
  const first = new Map(browserStore);

  const other = fresh('Williams'), there = await device(cloud);
  view = await screen(there, other.shelf); assert.deepEqual(view.states(), [['Williams', 'here'], ['Haas', 'there']]);
  const williams = current().id;
  assert.ok(await there.openCareer(other.open(), id), there.problem);
  assert.deepEqual([browserStore.get(SAVE) === before, current().id, JSON.parse(await other.shelf.read(williams)).teamName], [true, id, 'Williams']);
  await later(); const game = play(other.open, 1234);
  view = await screen(there, other.shelf); assert.deepEqual(view.states(), [['Haas', 'newer-here'], ['Williams', 'here']]);
  assert.ok(await there.save(game, id, 1), there.problem);

  browserStore.clear(); for (const [key, value] of first) browserStore.set(key, value);
  await account.refresh(); view = await screen(account, shelf);
  assert.deepEqual(view.states(), [['Haas', 'newer-there']]);
  const waiting = []; view.home.ask = { emit: action => waiting.push(action) }; view.list.open(view.list.cards[0]); await waiting[0](open());
  assert.equal(JSON.parse(browserStore.get(SAVE)).careerBudget, 1234);
});

test('two versions: neither is lost until you choose', async () => {
  const cloud = server(), { shelf, open } = fresh(), account = await device(cloud), id = current().id;
  await account.save(open(), id, 0);
  const elsewhere = await cloud.device(); await elsewhere.signIn('you@example.com');
  const old = (await elsewhere.read(id)), text = JSON.stringify({ ...JSON.parse(await unpackCareer(old.data)), careerBudget: 99 });
  await elsewhere.save({ ...old.career, playedAt: '2030-01-01T00:00:00.000Z' }, await packCareer(text), 1);
  await later(); play(open, 55);
  assert.equal(await account.save(open(), id, 1), false, 'the list was old');
  assert.match(account.problem, /just saved on another device/);
  let view = await screen(account, shelf); assert.deepEqual(view.states(), [['Haas', 'both']]);
  assert.equal(await unpackCareer((await elsewhere.read(id)).data), text);

  const kept = new Map(browserStore);
  await open().splitCareer(id);
  view = await screen(account, shelf); assert.deepEqual(view.states(), [['Haas', 'here'], ['Haas', 'there']]);
  assert.notEqual(current().id, id); assert.equal(JSON.parse(browserStore.get(SAVE)).careerBudget, 55);

  for (const [key, value] of kept) browserStore.set(key, value);
  assert.ok(await account.save(open(), id, 2), account.problem);
  assert.equal(JSON.parse(await unpackCareer((await elsewhere.read(id)).data)).careerBudget, 55);
});

test('a career on the shelf can be saved and split too', async () => {
  const cloud = server(), { shelf, open } = fresh(), account = await device(cloud), haas = current().id;
  await open().startNewCareer();
  const next = open(); next.startCareer(next.constructors.find(team => team.name === 'Williams'));
  assert.ok(await account.save(open(), haas, 0), account.problem);
  let view = await screen(account, shelf); assert.deepEqual(view.states(), [['Williams', 'here'], ['Haas', 'saved']]);
  await open().splitCareer(haas);
  view = await screen(account, shelf); assert.deepEqual(view.states(), [['Williams', 'here'], ['Haas', 'here'], ['Haas', 'there']]);
});

test('without a connection, or signed in as someone else, this browser keeps working', async () => {
  const cloud = server(), { shelf, open } = fresh(), account = await device(cloud), id = current().id, before = browserStore.get(SAVE);
  await account.save(open(), id, 0);
  const view = await screen(await device(cloud, 'other@example.com'), shelf);
  assert.deepEqual(view.states(), [['Haas', 'here']]);
  cloud.broken = coded('auth/network-request-failed');
  for (const work of [() => account.refresh(), () => account.save(open(), id, 1), () => account.openCareer(open(), id), () => account.remove(id), () => account.signOut()]) {
    assert.equal(await work(), false); assert.match(account.problem, /could not be reached/); assert.equal(account.busy, false);
  }
  assert.ok(account.user); assert.equal(browserStore.get(SAVE), before);
  cloud.broken = null; assert.ok(await account.signOut()); assert.deepEqual([account.user, account.careers, browserStore.get('gpd-signed-in')], [null, [], undefined]);
  assert.equal(browserStore.get(SAVE), before);
});

test('Firebase is only fetched for who signs in, and a next visit goes on signed in', async () => {
  browserStore.clear(); const cloud = server(), connection = cloud.device(); let asked = 0;
  const visit = async () => { const account = new AccountState(); account.available = true; account.connect = async () => { asked++; return connection; }; await account.start(); return account; };
  assert.deepEqual([(await visit()).user, asked], [null, 0]);
  await (await visit()).signIn(there => there.create('you@example.com', 'x'));
  asked = 0; assert.deepEqual([(await visit()).user.email, asked], ['you@example.com', 1]);
});

test('the sign-in form says what is wrong before it asks Firebase', async () => {
  const cloud = server(); browserStore.clear(); const account = await device(cloud); await account.signOut();
  const page = new AccountPageComponent(); page.home = { account, page: 'account' };
  await page.submit(); assert.match(account.problem, /Enter your email/);
  page.show('create'); page.email = ' new@example.com '; page.password = 'Short-pass1';
  await page.submit(); assert.match(account.problem, /at least 12/); assert.equal(account.user, null);
  page.password += '2'; await page.submit();
  assert.deepEqual([account.user.email, page.home.page, page.password], ['new@example.com', 'careers', '']);
  await account.signOut(); page.show('reset'); await page.submit(); assert.match(account.message, /on its way/);
  assert.equal(problemText(coded('auth/popup-closed-by-user')), ''); assert.match(problemText(new Error('x')), /did not work/);
});

test('a password needs 12 characters with a capital, a small letter, a number and a symbol', () => {
  assert.ok(goodPassword('Long-enough-1'));
  for (const password of ['Long-enou-1', 'long-enough-1', 'LONG-ENOUGH-1', 'Long-enough-x', 'Longenough123', 'Long enough 1']) assert.ok(!goodPassword(password), password);
});

test('accounts go online only with a privacy address, and never from a developer computer', () => {
  assert.equal(config.accountsAvailable(), !!config.PRIVACY_CONTACT, 'players must be able to ask about their data');
  assert.ok(!('measurementId' in config.firebaseConfig));
  const source = fs.readFileSync(path.join(__dirname, '../src/app/account/firebase-account.ts'), 'utf8');
  assert.match(source, /useEmulators\(\) \? \{ apiKey: 'demo'/);
});

test('a browser that is full never passes its old version for the saved one', async () => {
  const cloud = server(), { shelf, open } = fresh(), account = await device(cloud), id = current().id;
  await account.save(open(), id, 0);
  const game = open(), before = browserStore.get(SAVE); game.leaveHomeScreen(); game.careerBudget = 77;
  const set = browserStore.set; browserStore.set = function (key, value) { if (key === SAVE || key.startsWith(SAVE)) throw new Error('QuotaExceededError'); return set.call(this, key, value); };
  try { assert.ok(await account.save(game, id, 1), account.problem); } finally { browserStore.set = set; }
  assert.equal(browserStore.get(SAVE), before);
  assert.equal(JSON.parse(await unpackCareer(cloud.players.get('id-you@example.com').careers.get(id).data)).careerBudget, 77);
  assert.deepEqual((await screen(account, shelf)).states(), [['Haas', 'newer-there']]);
});

test('splitting the career another tab opened does not let this tab save over it', async () => {
  const { shelf, open } = fresh(), game = open(), haas = current().id;
  await open().startNewCareer(); const other = open(); other.startCareer(other.constructors.find(team => team.name === 'Williams'));
  const williams = current().id; assert.ok(game.openElsewhere());
  await game.splitCareer(williams);
  assert.ok(game.openElsewhere()); game.leaveHomeScreen(); game.careerBudget = 1; save(game);
  assert.equal(JSON.parse(browserStore.get(SAVE)).teamName, 'Williams'); assert.ok(await shelf.read(haas));
});

test('an account that is deleted halfway shows what is left', async () => {
  const cloud = server(), { shelf, open } = fresh(), account = await device(cloud), id = current().id;
  await account.save(open(), id, 0);
  const connection = await account.connect(); connection.deleteAccount = async () => { await connection.remove(id); throw coded('auth/network-request-failed'); };
  assert.equal(await account.deleteAccount('x'), false);
  assert.match(account.problem, /could not be reached/); assert.ok(account.user);
  assert.deepEqual((await screen(account, shelf)).states(), [['Haas', 'here']]);
});

test('a career that is too large stays here, and says so', async () => {
  const noise = Array.from({ length: 1_500_000 }, () => String.fromCharCode(33 + Math.floor(Math.random() * 90))).join('');
  await assert.rejects(packCareer(noise), error => /too large/.test(problemText(error)));
});
