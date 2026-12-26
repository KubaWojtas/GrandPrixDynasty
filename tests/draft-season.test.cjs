// A draft season: 24 races against the real 2027 grid, with an injury now and then.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadTs } = require('./helpers/load-ts.cjs');

const domain = file => loadTs(path.join(__dirname, '..', 'src', 'app', 'domain', file));
const { draftCar, simulateDraftSeason } = domain('draft-season.ts');
const { DRAFT_CATALOGUE } = domain('draft-catalogue.ts');
const { newDraft, nextRole, pickCard } = domain('draft-state.ts');

const card = (name, rating) => ({ name, team: 'Team', season: 2004, rating, color: '#ffffff' });
const team = (rating, name = 'Draft Racing') => ({ name, picks: {
  driver1: card('First Driver', rating), driver2: card('Second Driver', rating), reserve: card('Reserve Driver', rating), engine: card('Engine', rating), principal: card('Principal', rating),
} });
const sum = numbers => numbers.reduce((total, number) => total + number, 0);
const seasons = Array.from({ length: 300 }, (_, index) => `season-${index}`);

test('the engine is 70% of the car and the principal 30%, who also decides the reliability', () => {
  const picks = { ...team(90).picks, engine: card('Engine', 100), principal: card('Principal', 80) };
  assert.deepEqual(draftCar(picks), { rating: 94, reliability: 80 });
});

test('a season has 24 rounds and twelve teams, and every race gives all its points', () => {
  for (const seed of seasons.slice(0, 40)) {
    const result = simulateDraftSeason(team(85), seed);
    assert.deepEqual([result.rounds.length, result.constructors.length], [24, 12]);
    assert.equal(sum(result.constructors.map(row => row.points)), 24 * 101);
    assert.equal(sum(result.constructors.map(row => row.wins)), 24);
  }
});

test('the same team and seed give the same season, another seed another one', () => {
  assert.deepEqual(simulateDraftSeason(team(85), 'a'), simulateDraftSeason(team(85), 'a'));
  assert.notDeepEqual(simulateDraftSeason(team(85), 'a'), simulateDraftSeason(team(85), 'b'));
});

test('the points, the place and the gap of the team fit the standings', () => {
  for (const seed of seasons.slice(0, 60)) {
    const result = simulateDraftSeason(team(95), seed), own = result.constructors.findIndex(row => row.own);
    assert.equal(result.points, sum(result.drivers.map(driver => driver.points)));
    assert.equal(result.points, result.constructors[own].points);
    assert.equal(result.place, own + 1);
    assert.equal(result.gap, own === 0 ? result.points - result.constructors[1].points : result.constructors[0].points - result.points);
    assert.equal(result.rounds.filter(round => round.best === 1).length, sum(result.drivers.map(driver => driver.wins)));
  }
});

test('the reserve races only when a driver is injured, and never for two at once', () => {
  let injuries = 0;
  for (const seed of seasons) {
    const { drivers: [first, second, reserve], rounds } = simulateDraftSeason(team(85), seed);
    const missed = [...first.missed, ...second.missed];
    assert.equal(new Set(missed).size, missed.length);
    assert.equal(reserve.races, missed.length);
    assert.deepEqual([first.races, second.races], [24 - first.missed.length, 24 - second.missed.length]);
    assert.deepEqual(rounds.filter(round => round.reserveFor).map(round => round.round), missed.sort((a, b) => a - b));
    injuries += missed.length;
  }
  assert.ok(injuries / seasons.length > 0.5 && injuries / seasons.length < 3, `${injuries / seasons.length} races missed a season`);
});

test('a team with the name of a real team is still one own team of twelve', () => {
  const { constructors } = simulateDraftSeason(team(85, 'Ferrari'), 'a');
  assert.deepEqual([constructors.length, constructors.filter(row => row.name === 'Ferrari').length, constructors.filter(row => row.own).length], [12, 2, 1]);
});

test('great picks usually win, poor picks do not, and a random draft ends in the middle', () => {
  const places = make => seasons.map(seed => simulateDraftSeason(make(seed), seed).place);
  const titles = places(() => team(98)).filter(place => place === 1).length / seasons.length;
  const poor = sum(places(() => team(80))) / seasons.length;
  const random = sum(places(seed => {
    let state = newDraft(DRAFT_CATALOGUE, seed, null);
    while (nextRole(state)) state = pickCard(state, DRAFT_CATALOGUE, state.options[0]);
    return { name: 'Draft Racing', picks: state.picks };
  })) / seasons.length;
  const found = `titles ${titles}, poor ${poor}, random ${random}`;
  assert.ok(titles >= 0.6 && titles <= 0.95, found);
  assert.ok(poor > 6, found);
  assert.ok(random >= 3 && random <= 7, found);
});
