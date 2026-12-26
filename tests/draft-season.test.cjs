// A draft season: 24 races against the real 2027 grid, with an injury now and then.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadTs } = require('./helpers/load-ts.cjs');

const domain = file => loadTs(path.join(__dirname, '..', 'src', 'app', 'domain', file));
const { draftCar, draftDriverNote, draftHeadline, draftMoments, draftNews, draftRaceHeadline, draftRaceNote, simulateDraftSeason } = domain('draft-season.ts');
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

test('an injured driver never misses more than three races in a row', () => {
  for (const seed of Array.from({ length: 3000 }, (_, index) => `injury-${index}`)) {
    for (const { missed } of simulateDraftSeason(team(85), seed).drivers) assert.ok(!missed.some(round => [1, 2, 3].every(more => missed.includes(round + more))), `${seed}: ${missed}`);
  }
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

test('the headline gives the place and the distance to the title', () => {
  const headline = (place, gap) => draftHeadline({ place, gap });
  assert.equal(headline(1, 21), 'Champions. 21 points clear.');
  assert.equal(headline(1, 1), 'Champions. 1 point clear.');
  assert.equal(headline(1, 0), 'Champions on wins.');
  assert.equal(headline(2, 14), 'Second. 14 points short.');
  assert.equal(headline(2, 1), 'Second. 1 point short.');
  assert.equal(headline(2, 0), 'Second on wins.');
  assert.equal(headline(12, 640), 'Twelfth. 640 points short.');
});

const round = (number, best, extra = {}) => ({ round: number, race: `Race ${number}`, best, grid: 3, driver: 'First Driver', reserveFor: null, reserveFinish: null, ...extra });
const moments = rounds => draftMoments({ rounds, drivers: [{ name: 'First Driver' }, { name: 'Second Driver' }, { name: 'Reserve Driver' }] });

test('the moments are the win from furthest back, the first race of the reserve and the first double retirement', () => {
  assert.deepEqual(moments([
    round(1, null), round(2, 1, { grid: 2 }), round(3, 1, { grid: 7, driver: 'Second Driver' }), round(4, null),
    round(5, 4, { reserveFor: 'First Driver', reserveFinish: 11 }), round(6, 4, { reserveFor: 'First Driver', reserveFinish: 4 }),
  ]), [
    { round: 1, text: 'Both cars retire from the Race 1.' },
    { round: 3, text: 'Second Driver wins the Race 3 from seventh on the grid.' },
    { round: 5, text: 'Reserve Driver steps in for First Driver and finishes eleventh.' },
  ]);
});

test('a season without a win names the best finish, and one round is never told twice', () => {
  assert.deepEqual(moments([round(1, 9), round(2, 5), round(3, 5)]), [{ round: 2, text: 'First Driver finishes fifth in the Race 2, the best result of the season.' }]);
  assert.deepEqual(moments([round(1, 1, { grid: 1, driver: 'Reserve Driver', reserveFor: 'First Driver', reserveFinish: 1 })]), [{ round: 1, text: 'Reserve Driver wins the Race 1 from pole.' }]);
  assert.deepEqual(moments([round(1, 9, { reserveFor: 'First Driver' })]).map(moment => moment.text), [
    'Reserve Driver steps in for First Driver and retires.',
  ]);
});

test('every driver has a line about his season', () => {
  const note = (driver, reserve) => draftDriverNote({ place: 2, missed: [], races: 24, ...driver }, reserve);
  assert.equal(note({}, false), 'Second in the drivers’ championship');
  assert.equal(note({ missed: [9] }, false), 'Second in the drivers’ championship. Injured for round 9.');
  assert.equal(note({ missed: [9, 10, 14] }, false), 'Second in the drivers’ championship. Injured for rounds 9, 10 and 14.');
  assert.equal(note({ races: 0 }, true), 'Was not needed this season');
  assert.equal(note({ races: 1 }, true), 'Stepped in for 1 race');
  assert.equal(note({ races: 3 }, true), 'Stepped in for 3 races');
});

test('every round has the result of all 24 cars and the standings after it', () => {
  for (const seed of seasons.slice(0, 40)) {
    const result = simulateDraftSeason(team(85), seed), points = new Map();
    let before = null;
    for (const { cars, standings, best, grid, reserveFor } of result.rounds) {
      assert.deepEqual([cars.length, cars.filter(car => car.own).length, new Set(cars.map(car => car.grid)).size], [24, 2, 24]);
      const finished = cars.filter(car => car.place !== null);
      assert.deepEqual(cars.map(car => car.place), [...finished.map((_, index) => index + 1), ...Array(24 - finished.length).fill(null)]);
      const own = finished.find(car => car.own);
      assert.deepEqual([own?.place ?? null, own?.grid ?? 0], [best, grid]);
      assert.equal(cars.some(car => car.name === 'Reserve Driver'), !!reserveFor);
      for (const car of cars) points.set(car.team, (points.get(car.team) ?? 0) + car.points);
      for (const row of standings) assert.equal(row.points, points.get(row.name));
      assert.equal(sum(standings.map(row => row.gained)), 101);
      if (before) standings.forEach((row, index) => assert.equal(row.moved, before.indexOf(row.name) - index));
      else assert.ok(standings.every(row => row.moved === 0));
      before = standings.map(row => row.name);
    }
    assert.deepEqual(before, result.constructors.map(row => row.name));
  }
});

test('the injury news counts the races a driver still misses, and never past the last race', () => {
  let seen = 0;
  for (const seed of seasons) {
    const { rounds, drivers } = simulateDraftSeason(team(85), seed);
    for (const { round, reserveFor, stillOut } of rounds) {
      if (!reserveFor) { assert.equal(stillOut, 0); continue; }
      const { missed } = drivers.find(driver => driver.name === reserveFor);
      let left = 0;
      while (missed.includes(round + left)) left++;
      assert.equal(stillOut, left);
      seen++;
    }
  }
  assert.ok(seen > 0);
  const news = stillOut => draftNews({ reserveFor: 'First Driver', stillOut }, 'Reserve Driver');
  assert.equal(news(1), 'He misses this race. Reserve Driver drives his car.');
  assert.equal(news(2), 'He misses this race and the next. Reserve Driver drives his car.');
  assert.equal(news(3), 'He misses this race and the next two. Reserve Driver drives his car.');
});

test('the headline of a race gives both cars', () => {
  const headline = (...places) => draftRaceHeadline({ cars: [{ own: false, place: 1 }, ...places.map(place => ({ own: true, place }))] });
  assert.equal(headline(4, 9), 'Fourth and ninth.');
  assert.equal(headline(1, null), 'First, one car out.');
  assert.equal(headline(null, null), 'Both cars out.');
});

test('the line below it gives the points and what they did in the championship', () => {
  const note = (round, ownIndex, gained, own, other, moved) => {
    const rival = { name: 'Mercedes', own: false, points: other }, mine = { name: 'Draft Racing', own: true, points: own, gained, moved };
    const standings = ownIndex ? [rival, ...Array(ownIndex - 1).fill({ own: false, points: other }), mine] : [mine, rival];
    return draftRaceNote({ round, standings });
  };
  assert.equal(note(9, 1, 14, 191, 205, -1), '14 points. You drop to second, 14 points behind Mercedes.');
  assert.equal(note(9, 0, 1, 191, 190, 2), '1 point. You move up to first, 1 point ahead of Mercedes.');
  assert.equal(note(9, 4, 0, 10, 205, 0), 'No points. You stay fifth, 195 points behind Mercedes.');
  assert.equal(note(1, 2, 12, 12, 25, 0), '12 points. You are third, 13 points behind Mercedes.');
  assert.equal(note(9, 1, 25, 200, 200, 0), '25 points. You stay second, level on points with Mercedes.');
});
