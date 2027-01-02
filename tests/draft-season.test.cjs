// A draft season: 24 races against the real 2027 grid, with an injury now and then.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadTs } = require('./helpers/load-ts.cjs');

const domain = file => loadTs(path.join(__dirname, '..', 'src', 'app', 'domain', file));
const { draftCar, draftDriverNote, draftMoments, draftNews, draftRaceChips, draftRaceSummary, draftSeasonNote, draftSeasonTitle, REAL_TEAM_CHEMISTRY, simulateDraftSeason } = domain('draft-season.ts');
const { DRAFT_CATALOGUE } = domain('draft-catalogue.ts');
const { chemistry } = domain('draft-chemistry.ts');
const { newDraft, nextRole, pickCard } = domain('draft-state.ts');

const card = (name, rating) => ({ name, team: 'Team', season: 2004, rating, color: '#ffffff' });
/** People who know each other as well as those in a real team do. */
const team = (rating, name = 'Draft Racing') => ({ name, chemistry: REAL_TEAM_CHEMISTRY, picks: {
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

test('the better driver is clearly ahead in the same car, but not always', () => {
  const ahead = (star, other) => {
    let races = 0, won = 0;
    for (const seed of seasons) {
      const { rounds } = simulateDraftSeason({ ...team(90), picks: { ...team(90).picks, driver1: card('Star', star), driver2: card('Other', other) } }, seed);
      for (const { cars } of rounds) {
        const [first, second] = ['Star', 'Other'].map(name => cars.find(car => car.name === name)?.place);
        if (first && second) { races++; if (second < first) won++; }
      }
    }
    return won / races;
  };
  const shares = [92, 85, 70].map(other => ahead(99, other)), found = shares.join(', ');
  assert.ok(shares[0] > 0.28 && shares[0] < 0.38, found);
  assert.ok(shares[1] > 0.14 && shares[1] < 0.24, found);
  assert.ok(shares[2] < 0.08, found);
});

test('the lower leagues keep their own balance', () => {
  const { draftPace, quickRace } = domain('draft-season.ts');
  assert.equal(draftPace(90, 80, 70), 90 * 0.36 + 80 * 0.58 + 70 * 0.06);
  const seats = [80, 82, 84].map(pace => ({ pace, reliability: 90 })), none = () => 0.5;
  assert.deepEqual(quickRace(seats, () => 0, none).grid.map(row => row.score), [84, 82, 80], 'without a pace for one lap, the one of the race counts');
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
    return { name: 'Draft Racing', picks: state.picks, chemistry: chemistry(DRAFT_CATALOGUE, state.picks) };
  })) / seasons.length;
  const found = `titles ${titles}, poor ${poor}, random ${random}`;
  assert.ok(titles >= 0.6 && titles <= 0.95, found);
  assert.ok(poor > 6, found);
  assert.ok(random >= 3 && random <= 7, found);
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

test('the season header gives the place, and the distance to the title', () => {
  assert.deepEqual([1, 2, 12].map(draftSeasonTitle), ['Champions', 'Second', 'Twelfth']);
  const note = (place, gap) => draftSeasonNote({ place, gap, rounds: { length: 24 }, constructors: [{ name: place === 1 ? 'Draft Racing' : 'Mercedes' }, { name: 'Ferrari' }] });
  assert.equal(note(1, 21), '21 points clear of Ferrari after 24 races.');
  assert.equal(note(2, 1), '1 point short of Mercedes after 24 races.');
  assert.equal(note(1, 0), 'Level on points with Ferrari after 24 races, and ahead on wins.');
  assert.equal(note(2, 0), 'Level on points with Mercedes after 24 races, and behind on wins.');
});

test('the race header says how both cars did, from where they started', () => {
  const summary = (...cars) => draftRaceSummary({ cars: [{ own: false, name: 'Rival', place: 1, grid: 1 }, ...cars.map(([name, place, grid]) => ({ own: true, name, place, grid }))] });
  assert.equal(summary(['Kamui Kobayashi', 4, 8], ['Michael Schumacher', 9, 10]), 'Kamui Kobayashi fourth from eighth on the grid, Michael Schumacher ninth from tenth.');
  assert.equal(summary(['Kamui Kobayashi', 1, 1], ['Michael Schumacher', null, 3]), 'Kamui Kobayashi first from pole, Michael Schumacher out after starting third.');
  assert.equal(summary(['Kamui Kobayashi', null, 1], ['Michael Schumacher', null, 24]), 'Kamui Kobayashi out after starting first, Michael Schumacher out after starting 24th.');
});

test('the chips give the points, the place in the championship and the nearest gap that counts', () => {
  const chips = (round, moved, ...rows) => draftRaceChips({ round, standings: rows.map(([name, points]) => ({ name, points, own: name === 'Us', gained: 14, moved: name === 'Us' ? moved : 0 })) }).map(chip => [chip.label, chip.value, chip.tone]);
  assert.deepEqual(chips(9, -1, ['Mercedes', 205], ['Us', 191]), [['Points', '+14', 'good'], ['Constructors', 'P1 to P2', 'warn'], ['Behind Mercedes', '14 points', undefined]]);
  assert.deepEqual(chips(9, 1, ['Us', 206], ['Mercedes', 205]).slice(1), [['Constructors', 'P2 to P1', 'good'], ['Ahead of Mercedes', '1 point', undefined]]);
  assert.deepEqual(chips(1, 0, ['Us', 14], ['Mercedes', 14]).slice(1), [['Constructors', 'P1', undefined], ['Mercedes', 'Level on points', undefined]]);
});

test('every race of a season has a track to draw', () => {
  const { trackOutlineFor } = domain('track-outlines.ts');
  const { races } = domain('start-seasons.ts').startSeason(2027);
  assert.ok(races.every(race => trackOutlineFor(race.circuit)));
  const { rounds } = simulateDraftSeason(team(85), 'circuits');
  assert.deepEqual(rounds.map(round => round.circuit), races.map(race => race.circuit));
});

test("every round keeps the drivers' standings, and the last one is the championship", () => {
  for (const seed of seasons.slice(0, 40)) {
    const result = simulateDraftSeason(team(85), seed);
    const totals = new Map();
    for (const { cars, drivers } of result.rounds) {
      for (const car of cars) totals.set(`${car.name}|${car.team}`, (totals.get(`${car.name}|${car.team}`) ?? 0) + car.points);
      assert.equal(drivers.length, totals.size, 'only drivers who have raced');
      drivers.forEach((driver, index) => {
        assert.equal(driver.place, index + 1);
        assert.equal(driver.points, totals.get(`${driver.name}|${driver.team}`));
        assert.equal(driver.gained, cars.find(car => car.name === driver.name && car.team === driver.team)?.points ?? 0);
        assert.ok(!index || drivers[index - 1].points >= driver.points);
      });
    }
    const end = result.rounds.at(-1).drivers;
    for (const own of result.drivers.filter(driver => driver.races)) assert.equal(end.find(driver => driver.own && driver.name === own.name).place, own.place);
  }
});
