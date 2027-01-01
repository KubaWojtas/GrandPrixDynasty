const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { newCareer, newLeagueCareer, startNextRace } = require('./helpers/real-game.cjs');
const { loadTs } = require('./helpers/load-ts.cjs');
const crowd = loadTs('src/app/domain/home-crowd.ts');
const mindset = loadTs('src/app/domain/driver-mindset.ts');
const { raceCues } = loadTs('src/app/domain/race-sounds.ts');
const { unusedDriverName } = loadTs('src/app/domain/driver-names.ts');

/** A career that stands just before the named race. */
const before = (team, race, year = 2026) => {
  const game = newCareer(team, 5, year), at = game.calendar.findIndex(item => item.name === race);
  game.calendar = [game.calendar[at], ...game.calendar.filter((_, index) => index !== at)];
  return game;
};

test('everybody on the grid and every invented name has a home', () => {
  for (const year of [2026, 2027]) {
    const game = newCareer('Williams', 5, year);
    for (const driver of game.constructors.flatMap(team => team.drivers)) assert.ok(crowd.homeCountry(driver.name), driver.name);
    for (const driver of game.careerDriverMarket) assert.ok(crowd.homeCountry(driver.name), driver.name);
  }
  const taken = new Set();
  for (let seed = 0; seed < 1600; seed++) taken.add(unusedDriverName(seed, taken));
  for (const name of taken) assert.ok(crowd.homeCountry(name), name);
  // The lists that suggest a name for rookies and juniors.
  const source = ['academy-and-reserves', 'driver-development', 'driver-market'].map(file => fs.readFileSync(`src/app/features/${file}.feature.ts`, 'utf8')).join('\n');
  for (const [, list] of source.matchAll(/\b(?:names|surnames|lastNames) ?= ?\[('[^\]]*)\]/g)) for (const [, name] of list.matchAll(/'([^']+)'/g)) assert.ok(crowd.homeCountry(name.includes(' ') && name !== 'De Wilde' ? name : `Alex ${name}`), name);
  assert.equal(crowd.homeCountry('Nico Hulkenberg'), 'Germany', 'with or without accents');
  assert.equal(crowd.homeCountry('Alex De Wilde'), 'Belgium');
  assert.equal(crowd.homeCountry('Luca Sato 1600'), 'Japan');
  assert.equal(crowd.homeCountry('Somebody Else'), '');
});

test('the crowd weighs on a driver only in his own country, and only in F1', () => {
  const game = before('Williams', 'Madrid');
  assert.ok(game.driverCrowd('Carlos Sainz').pressure >= 0.5);
  assert.ok(game.driverCrowd('Fernando Alonso').pressure >= 0.5, 'rivals too');
  assert.equal(game.driverCrowd('Alex Albon'), null);
  assert.notEqual(game.driverPressurePace('Carlos Sainz'), 0);
  assert.equal(game.driverPressurePace('Alex Albon'), 0);
  assert.match(game.homeRaceLine(), /^Home race for Carlos Sainz\. The crowd /);
  assert.equal(before('Williams', 'Japanese').homeRaceLine(), '');
  const league = newLeagueCareer('Prema Racing', 5);
  league.calendar = league.calendar.filter(race => race.country === 'Italy');
  assert.ok(league.fantasyDriverAssets.some(asset => crowd.homeCountry(league.driverName(asset)) === 'Italy'));
  assert.equal(league.homeRaceLine(), '');
});

test('character decides between lift and pressure, and the title fight and the crowd together have a limit', () => {
  const style = name => mindset.drivingStyle(name);
  const at = (name, composure, more = {}) => ({ personality: name, composure, style: style(name), title: 0, form: 0, expected: false, ...more });
  const line = (name, composure) => crowd.homeLine('X', crowd.crowdTotal(at(name, composure)));
  assert.match(line('The Future Champion', 92), /The crowd lifts him\.$/);
  assert.match(line('The Hothead', 70), /puts extra pressure on him\.$/);
  assert.match(line('The Ambitious Star', 90), /faster, but also more likely to make a mistake\.$/);
  assert.match(line('The Team Player', 84), /does not change how he drives\.$/);
  assert.equal(mindset.totalPressure(0.8, 0.5), 1);
  assert.ok(Math.abs(crowd.crowdEffect(at('The Hothead', 70, { title: 0.8 })).pressure - 0.2) < 1e-9);
  const mind = { personality: 'The Hothead', morale: 60, pressure: 0 };
  assert.ok(Math.abs(mindset.mistakeFactor({ ...mind, home: 0.5 }) / mindset.mistakeFactor(mind) - 1.3) < 1e-9, '30% more mistakes');
});

test('a podium at home lifts the mood, a retirement costs some, and another race changes nothing', () => {
  const game = before('Williams', 'Madrid'), result = (name, position, status = 'Finished') => ({ name, team: 'Any', position, points: 0, status, gap: '' });
  const race = (country, ...results) => ({ round: 1, name: 'Race', country, results, fantasyResults: [] });
  assert.equal(game.homeMorale(race('Spain', result('Carlos Sainz', 3)), 'Carlos Sainz'), 3);
  assert.equal(game.homeMorale(race('Spain', result('Carlos Sainz', 4)), 'Carlos Sainz'), 0);
  assert.equal(game.homeMorale(race('Spain', result('Carlos Sainz', 20, 'DNF')), 'Carlos Sainz'), -2);
  assert.equal(game.homeMorale(race('Italy', result('Carlos Sainz', 1)), 'Carlos Sainz'), 0);
  assert.equal(game.homeMorale(race('', result('Somebody Else', 1)), 'Somebody Else'), 0, 'an unknown home is not a home race');
  const after = country => { const own = before('Williams', 'Madrid'); own.updateDriverMoraleAfterRace({ ...race(country), fantasyResults: [result('Alex Albon', 9), result('Carlos Sainz', 2)], raceEvents: [] }); return own.driverMoraleValue('Carlos Sainz'); };
  assert.equal(after('Spain') - after('Italy'), 3);
});

test('the race keeps who is at home, team orders do not take the crowd for a title fight, and the crowd is heard', () => {
  const game = before('Williams', 'Madrid');
  startNextRace(game, false);
  const minds = game.pendingRace.driverMinds;
  assert.ok(minds['Carlos Sainz'].home >= 0.5);
  assert.equal(minds['Alex Albon'].home, undefined);
  assert.equal(minds['Fernando Alonso'].pressure, 0);
  assert.equal(game.teammateOrder({ name: 'Lance Stroll', fantasy: false }, { name: 'Fernando Alonso', fantasy: false }), 'none');
  assert.equal(game.raceSoundMoment().home, 'own');
  game.liveRaceLapSnapshot.entries.find(car => car.name === 'Carlos Sainz').status = 'DNF';
  assert.equal(game.raceSoundMoment().home, 'rival');
  const moment = { race: 'r', lap: 0, lights: 5, over: false, speed: 1, decision: '', flag: '', rain: false, stops: 0, out: 0, best: 5, points: true, home: 'rival', slowStop: false, contact: false };
  assert.deepEqual(raceCues(moment, { ...moment, lap: 1 }), ['start', 'crowd-home']);
  assert.deepEqual(raceCues(moment, { ...moment, lap: 1, rain: true }), ['start', 'crowd-home', 'rain']);
  const last = { ...moment, lap: 50 };
  assert.deepEqual(raceCues(last, { ...last, over: true }), ['crowd-points']);
  assert.deepEqual(raceCues({ ...last, home: 'own' }, { ...last, home: 'own', over: true }), ['crowd-points', 'crowd-home']);
});
