// The cards of draft mode: which three a pick offers, and the generated card file.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const picks = loadTs('src/app/domain/draft-picks.ts');
const { DRAFT_CATALOGUE: catalogue } = loadTs('src/app/domain/draft-catalogue.ts');

const seeds = Array.from({ length: 200 }, (_, index) => `seed-${index}`);
const options = (role, seed, chosen = {}, not) => picks.draftOptions(catalogue, chosen, role, picks.draftRandom(seed), not);

test('every pick offers three cards with three different names', () => {
  assert.deepEqual([...picks.DRAFT_ROLES], ['driver1', 'driver2', 'reserve', 'engine', 'principal']);
  for (const role of picks.DRAFT_ROLES) for (const seed of seeds) {
    const cards = options(role, seed);
    assert.equal(cards.length, 3);
    assert.equal(new Set(cards.map(card => card.name)).size, 3, `${role} ${seed}`);
  }
});

test('a driver who is already picked is never offered again, also not from another season', () => {
  const schumacher = catalogue.drivers.find(card => card.name === 'Michael Schumacher' && card.season === 2004);
  assert.ok(schumacher);
  assert.ok(seeds.some(seed => options('driver1', seed).some(card => card.name === 'Michael Schumacher')), 'the seeds do reach him');
  for (const seed of seeds) for (const role of ['driver2', 'reserve'])
    assert.ok(options(role, seed, { driver1: schumacher }).every(card => card.name !== 'Michael Schumacher'));
});

test('the first three cards do not come back in the second set', () => {
  for (const role of picks.DRAFT_ROLES) for (const seed of seeds) {
    const first = options(role, seed);
    const second = options(role, seed, {}, first);
    assert.equal(second.length, 3);
    assert.ok(second.every(card => !first.includes(card)));
  }
});

test('the same seed gives the same cards', () => {
  assert.deepEqual(options('driver1', 'a'), options('driver1', 'a'));
  assert.notDeepEqual(options('driver1', 'a'), options('driver1', 'b'));
});

test('every season from 2000 to 2026 has drivers, engines and principals', () => {
  for (const cards of [catalogue.drivers, catalogue.engines, catalogue.principals]) {
    for (let season = 2000; season <= 2026; season++) assert.ok(cards.filter(card => card.season === season).length >= 3, `${season}`);
    for (const card of cards) {
      assert.ok(Number.isInteger(card.rating) && card.rating >= 68 && card.rating <= 99, JSON.stringify(card));
      assert.match(card.color, /^#[0-9a-f]{6}$/);
      assert.ok(card.name && card.team);
      assert.doesNotMatch(card.name, /Team Principal/);
    }
  }
});

test('engines and principals are rated by the place of their team', () => {
  const engine = (team, season) => catalogue.engines.find(card => card.team === team && card.season === season);
  const principal = (team, season) => catalogue.principals.find(card => card.team === team && card.season === season);
  assert.equal(engine('Ferrari', 2004).rating, 98);
  assert.equal(principal('Ferrari', 2004).name, 'Jean Todt');
  assert.equal(principal('Minardi', 2004).rating, 78);
  assert.equal(principal('Brawn', 2009).name, 'Ross Brawn');
  assert.match(engine('Brawn', 2009).name, /^Mercedes/);
  assert.match(engine('BAR', 2004).name, /^Honda/);
});

test('an engine that several teams used is one card for that season', () => {
  const keys = catalogue.engines.map(card => `${card.name}|${card.season}`);
  assert.equal(new Set(keys).size, keys.length);
});

test('one person has one name in every season', () => {
  const names = new Set([...catalogue.drivers, ...catalogue.principals].map(card => card.name));
  for (const other of ['Alexander Albon', 'Andrea Kimi Antonelli', 'Frederic Vasseur']) assert.ok(!names.has(other), other);
  for (const name of ['Alex Albon', 'Kimi Antonelli', 'Fred Vasseur']) assert.ok(names.has(name), name);
});

test('driver ratings follow what a driver could do, never a number made from his name', () => {
  const rating = name => Math.max(...catalogue.drivers.filter(card => card.name === name).map(card => card.rating));
  for (const strong of ['Giancarlo Fisichella', 'Heinz-Harald Frentzen', 'Jean Alesi']) {
    for (const weak of ['Yuji Ide', 'Gastón Mazzacane', 'Zsolt Baumgartner', 'Tarso Marques', 'Patrick Friesacher']) {
      assert.ok(rating(strong) >= rating(weak) + 8, `${strong} ${rating(strong)}, ${weak} ${rating(weak)}`);
    }
  }
  assert.ok(catalogue.drivers.filter(card => card.name === 'Olivier Panis').every(({ rating, before = rating }) => before === 83), 'the game rates him as "oliverpanis"');
});
