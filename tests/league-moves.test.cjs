const test = require('node:test');
const assert = require('node:assert/strict');
const { loadDomain } = require('./helpers/real-game.cjs');

const { LEAGUES, LADDER } = loadDomain('leagues');
const seasons = loadDomain('league-seasons');
const moves = loadDomain('league-moves');

const names = list => list.map(item => item.name);
const byRating = teams => [...teams].sort((a, b) => b.rating - a.rating).map((team, i) => ({ name: team.name, points: 200 - i * 10 }));
/** Plays a season of every league. Your own league is worked out as quick results too, so many careers can be tried in seconds. */
function playSeason(state, year, seed, skill = 0) {
  const own = { id: state.id, teams: state.teams.map(team => ({ ...team, rating: team.rating + (team.name === state.team ? skill : 0) })), drivers: state.drivers, races: [] };
  seasons.playQuickUntil(own, year, `${year}-12-31`, `${seed}|own`);
  seasons.playOthersUntil(state, year, `${year}-12-31`, seed);
  return seasons.quickTable(own);
}
const everyone = state => [...state.drivers, ...state.others.flatMap(league => league.drivers), ...state.f1.teams.flatMap(team => team.drivers), ...state.f1.reserves];

test('ten winters: every seat is filled, nobody has two, and a champion never comes back', () => {
  const state = seasons.newLeagueState(LADDER[LADDER.length - 1], LEAGUES[LADDER[LADDER.length - 1]].teams[3].name, 2027, 'walk');
  const champions = Object.fromEntries(LADDER.map(id => [id, []]));
  for (let year = 2027; year < 2037; year++) {
    const table = playSeason(state, year, 'walk');
    moves.winter(state, { year, seed: 'walk', ...table });
    for (const final of state.tables.filter(row => row.year === year)) champions[final.id].push(final.drivers[0].name);
    assert.equal(new Set(names(everyone(state))).size, everyone(state).length, `${year}: somebody has two places`);
    for (const id of LADDER) {
      const grid = moves.gridOf(state, id), seated = grid.drivers.filter(driver => driver.team);
      for (const team of grid.teams) assert.equal(seated.filter(driver => driver.team === team.name).length, 2, `${year} ${id} ${team.name}`);
      assert.equal(seated.length, grid.teams.length * 2);
      assert.deepEqual(names(grid.drivers).filter(name => champions[id].includes(name)), [], `${year}: a champion of ${id} is back`);
    }
    assert.equal(state.f1.teams.flatMap(team => team.drivers).length, 22);
  }
});

test('a driver needs 40 licence points from his last three seasons for a seat in F1', () => {
  const state = seasons.newLeagueState('F2', 'DAMS', 2027, 'licence'), row = (id, year, list) => ({ id, year, teams: [], drivers: list.map(name => ({ name, points: 1 })) });
  state.tables = [row('F2', 2024, ['Old']), row('F2', 2026, ['A', 'B', 'C', 'D', 'E']), row('F2', 2027, ['X', 'Y', 'Z', 'E', 'D'])];
  assert.equal(moves.licencePoints(state, 'C', 2027), 40);
  assert.equal(moves.licencePoints(state, 'D', 2027), 50);
  assert.equal(moves.licencePoints(state, 'Old', 2027), 0, 'too long ago');
  assert.equal(moves.licencePoints(state, 'Nobody', 2027), 0);
});

test('your driver who moves up brings money, and the page says where everybody went', () => {
  const state = seasons.newLeagueState('F2', 'DAMS', 2027, 'fee');
  const star = state.drivers.find(driver => driver.team === 'DAMS');
  Object.assign(star, { rating: 82, potential: 90, until: 2028 });
  const table = playSeason(state, 2027, 'fee');
  table.drivers = [{ name: star.name, points: 300 }, ...table.drivers.filter(row => row.name !== star.name)];
  const news = moves.winter(state, { year: 2027, seed: 'fee', ...table });
  const move = state.moves.rows.find(row => row.name === star.name);
  assert.equal(move.kind, 'up');
  assert.equal(move.toLeague, 'F1');
  assert.equal(move.tag, 'yours');
  assert.ok(news.fee > 0);
  assert.ok(state.promoted.some(row => row.name === star.name));
  assert.ok(state.openSeat && state.openSeat.options.length >= 2, 'you choose who takes the empty seat');
  assert.ok(state.openSeat.options.every(name => !state.drivers.find(driver => driver.name === name).team || seasons.seatsOf(state).some(driver => driver.name === name)));
});

const season = (state, place, year = 2027) => moves.jobOffers(state, { year, place, seed: 'offers', fired: false });
/** Offers of many seeds, so one roll cannot hide a rule. */
const allOffers = (state, place, more = {}) => Array.from({ length: 60 }, (_, i) => moves.jobOffers(state, { year: 2027, place, seed: `s${i}`, fired: false, ...more })).flat();

test('offers come from your own league or one league up, and only after a good season', () => {
  const state = seasons.newLeagueState('F2', 'DAMS', 2027, 'jobs');
  state.reputation = 90;
  assert.deepEqual(season(state, 9), [], 'a bad season brings nothing');
  const offers = allOffers(state, 2);
  assert.ok(offers.some(offer => offer.league === 'F1'));
  assert.ok(offers.every(offer => offer.league === 'F1' || offer.league === 'F2'));
  const weaker = [...state.f1.teams].sort((a, b) => a.rating - b.rating).slice(0, Math.floor(state.f1.teams.length / 2)).map(team => team.name);
  assert.ok(offers.filter(offer => offer.league === 'F1').every(offer => weaker.includes(offer.team)), 'the first call from F1 comes from the weaker half');
  state.reputation = 25;
  assert.ok(allOffers(state, 2).every(offer => offer.league !== 'F1'), 'an unknown manager does not get to F1');
});

test('a manager who is fired always finds work, never higher up', () => {
  for (const id of LADDER) {
    const state = seasons.newLeagueState(id, LEAGUES[id].teams[5].name, 2027, 'fired');
    for (let i = 0; i < 30; i++) {
      const offers = moves.jobOffers(state, { year: 2027, place: 11, seed: `f${i}`, fired: true });
      assert.ok(offers.length >= 2);
      assert.ok(offers.every(offer => LADDER.indexOf(offer.league) >= LADDER.indexOf(id) && LADDER.indexOf(offer.league) <= LADDER.indexOf(id) + 1));
      assert.ok(offers.every(offer => offer.league !== id || offer.team !== state.team));
    }
  }
});

test('the owner loses patience after three missed goals in a row, and after one on a short contract', () => {
  const state = seasons.newLeagueState('F2', 'DAMS', 2027, 'patience');
  assert.equal(moves.reviewSeason(state, false, 2027), 'missed');
  assert.equal(moves.reviewSeason(state, false, 2028), 'warned');
  assert.equal(moves.reviewSeason(state, true, 2029), 'good');
  for (const expected of ['missed', 'warned', 'fired']) assert.equal(moves.reviewSeason(state, false, 2030), expected);
  Object.assign(state, { misses: 0, contract: { until: 2031, short: true } });
  assert.equal(moves.reviewSeason(state, false, 2031), 'fired');
});

test('changing league makes the old one quick and the new one live, and loses nobody', () => {
  const state = seasons.newLeagueState('F2', 'DAMS', 2027, 'park');
  const before = names(state.drivers).sort();
  moves.leaveLeague(state);
  assert.equal(state.team, '');
  assert.deepEqual(names(state.others.find(league => league.id === 'F2').drivers).sort(), before);
  const back = seasons.restoreLeague(JSON.parse(JSON.stringify(state)), true);
  assert.deepEqual(back, state, 'a parked world is saved whole');
  moves.enterLeague(state, 'F2', 'Trident', 2028, 30, 'park');
  assert.equal(state.team, 'Trident');
  assert.deepEqual(names(state.drivers).sort(), before);
  assert.ok(!state.others.some(league => league.id === 'F2'));
});

test('fifty careers from the lowest league: one step at a time, and a good manager reaches F1 in about four to eleven seasons', () => {
  const order = ['F1', ...LADDER], lowest = LADDER[LADDER.length - 1], seasonsToF1 = [];
  for (let career = 0; career < 50; career++) {
    const seed = `career-${career}`, state = seasons.newLeagueState(lowest, LEAGUES[lowest].teams[career % LEAGUES[lowest].teams.length].name, 2027, seed);
    for (let year = 2027; year < 2047; year++) {
      const table = playSeason(state, year, seed, 12), rank = seasons.rankOf(state), place = names(table.teams).indexOf(state.team) + 1, { goals } = state;
      const fired = moves.reviewSeason(state, place <= goals.find(goal => goal.key === 'place').place, year) === 'fired';
      const offers = moves.jobOffers(state, { year, place, seed, fired }), from = order.indexOf(state.id);
      for (const offer of offers) {
        const step = from - order.indexOf(offer.league);
        assert.ok(step <= 1 || step === 2 && offer.kind === 'skip' && offer.team === state.team && offer.league !== 'F1', `${year}: ${offer.team} in ${offer.league} asks a manager of ${state.team} in ${state.id}`);
      }
      moves.winter(state, { year, seed, ...table });
      for (const row of state.moves.rows) if (row.toLeague) assert.ok(Math.abs(order.indexOf(row.fromLeague) - order.indexOf(row.toLeague)) <= 1, `${year}: ${row.name} from ${row.fromLeague} to ${row.toLeague}`);
      const met = goals.filter(goal => seasons.goalMet(state, goal, place, year)).length;
      state.reputation = moves.reputationAfter(state.reputation, { met, goals: goals.length, risen: state.promoted.filter(row => row.year === year).length, rank, place });
      const next = offers.find(offer => ['skip', 'up', 'sister'].includes(offer.kind)) ?? (fired ? offers[0] : null);
      if (next?.league === 'F1') { seasonsToF1.push(year - 2026); break; }
      if (next) moves.enterLeague(state, next.league, next.team, year + 1, moves.startingReputation(state, next), seed);
      else state.goals = seasons.newGoals(state, year + 1);
    }
  }
  seasonsToF1.sort((a, b) => a - b);
  assert.ok(seasonsToF1.length >= 48, `${seasonsToF1.length} of 50 reached F1`);
  const middle = seasonsToF1[Math.floor(seasonsToF1.length / 2)];
  assert.ok(middle >= 6 && middle <= 9, seasonsToF1.join());
  assert.ok(seasonsToF1[0] >= 3, 'nobody gets there at once');
});

test('a driver who leaves for F1 while you work there is a year older too', () => {
  const state = seasons.newLeagueState('F2', 'DAMS', 2027, 'older');
  moves.leaveLeague(state);
  let seen = 0;
  for (let year = 2027; year < 2033; year++) {
    const ages = Object.fromEntries(moves.gridOf(state, 'F2').drivers.map(driver => [driver.name, driver.age]));
    seasons.playOthersUntil(state, year, `${year}-12-31`, 'older');
    for (const driver of moves.winter(state, { year, seed: 'older' }).graduates) { seen++; assert.equal(driver.age, ages[driver.name] + 1, driver.name); }
  }
  assert.ok(seen > 0);
});
