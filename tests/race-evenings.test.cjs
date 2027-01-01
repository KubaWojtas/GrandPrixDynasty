const test = require('node:test');
const assert = require('node:assert/strict');
const { newCareer, newLeagueCareer, startNextRace, saveForReal, reopen } = require('./helpers/real-game.cjs');
const { loadTs } = require('./helpers/load-ts.cjs');
const evenings = loadTs('src/app/domain/race-evenings.ts');

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);
const before = (race, year = 2026, sprints = false) => {
  const game = newCareer('Williams', 5, year, sprints), index = game.calendar.findIndex(item => item.name === race);
  game.calendar = [game.calendar[index], ...game.calendar.filter((_, other) => other !== index)];
  return game;
};

test('every Grand Prix of both calendars has its own evening with three different choices', () => {
  const titles = new Set(), used = new Set();
  for (const year of [2026, 2027]) for (const race of newCareer('Williams', 5, year).calendar) {
    const game = before(race.name, year), place = game.eveningPlace(), { key } = game.nextCircuitProfile;
    assert.ok(place, `${race.name} ${year}`);
    used.add(key); titles.add(place.title);
    assert.equal(new Set(place.choices.map(([kind]) => kind)).size, 3, race.name);
    assert.equal(new Set(place.choices.map(([, label]) => label)).size, 3, race.name);
  }
  assert.equal(titles.size, 27);
  assert.deepEqual([...used].sort(), Object.keys(evenings.EVENING_PLACES).sort());
});

test('a choice can be taken back, is saved, counts once when qualifying starts and is over after the race', () => {
  const game = before('Italian'), fans = game.commercialFanPopularity, gain = game.fanGain(2);
  game.openEvening();
  assert.ok(game.eveningOpen());
  assert.equal(game.pageHero().title, 'The tifosi at the gate');
  assert.equal(game.eveningOptions(), game.eveningOptions(), 'the same content keeps the same list');
  game.chooseEvening('sponsors');
  assert.equal(game.eveningChosen(), '', 'Monza has no evening for the sponsors');
  game.chooseEvening('fans'); game.chooseEvening('fans');
  assert.equal(game.eveningChosen(), '');
  game.chooseEvening('fans');
  assert.equal(game.commercialFanPopularity, fans, 'nothing changes before qualifying');
  saveForReal(game);
  assert.equal(reopen(game).eveningChosen(), 'fans');
  game.settleEvening(); game.settleEvening();
  assert.equal(game.commercialFanPopularity, fans + gain);
  near(game.eveningStopSeconds(), 0.1);
  assert.ok(game.eveningLocked());
  game.chooseEvening('crew');
  assert.equal(game.eveningChosen(), 'fans');
  startNextRace(game, true);
  assert.equal(game.eveningChosen(), '');
  assert.equal(game.eveningLocked(), false);
  assert.equal(game.careerHqTab, 'overview');
});

test('the seconds are really in the qualifying laps and the pit stops', () => {
  const laps = choice => {
    const game = before('Italian');
    if (choice) game.chooseEvening(choice);
    // Only the seconds are compared, so the morale that comes with the choice is left out.
    const morale = { ...game.driverMorale }; const settle = game.settleEvening;
    game.settleEvening = function () { settle.call(this); this.driverMorale = morale; };
    game.runQualifying();
    return { game, own: game.qualifyingPool.filter(car => car.fantasy).map(car => car.lapSeconds), rivals: game.qualifyingPool.filter(car => !car.fantasy).map(car => car.lapSeconds) };
  };
  const plain = laps(''), drivers = laps('drivers');
  assert.equal(plain.own.length, 2);
  plain.own.forEach((lap, i) => near(drivers.own[i], lap + 0.02));
  assert.deepEqual(drivers.rivals, plain.rivals);
  const stop = game => game.pitStopSeconds({ name: 'x' }, '');
  near(stop(laps('crew').game), stop(plain.game) - 0.1);
  near(stop(laps('fans').game), stop(plain.game) + 0.1);
});

test('sponsors and morale change by what the page says, and without sponsors the fans pay', () => {
  const game = before('Monaco');
  game.sponsorContracts = [{ id: 'a', name: 'A', satisfaction: 70 }, { id: 'b', name: 'B', satisfaction: 99 }];
  game.chooseEvening('sponsors'); game.settleEvening();
  assert.deepEqual(Array.from(game.sponsorContracts, deal => deal.satisfaction), [72, 100]);
  const crew = before('Monaco');
  crew.sponsorContracts = [];
  assert.equal(crew.eveningOptions()[0].blocked, true);
  crew.chooseEvening('sponsors');
  assert.equal(crew.eveningChosen(), '');
  const fans = crew.commercialFanPopularity;
  assert.match(crew.eveningOptions()[2].detail, /fans −1/);
  crew.chooseEvening('crew'); crew.settleEvening();
  assert.equal(crew.commercialFanPopularity, fans - 1);
  const mood = before('Italian'), name = mood.driverName(mood.fantasyDriverAssets[0]), morale = mood.driverMoraleValue(name);
  mood.chooseEvening('drivers'); mood.settleEvening();
  assert.equal(mood.driverMoraleValue(name), morale + 2);
});

test('on a sprint weekend the choice closes on Friday and leaves the sprint stops alone', () => {
  const name = newCareer('Williams', 5, 2027, true).calendar.find(race => { const game = before(race.name, 2027, true); return game.sprintWeekendNow() && game.eveningPlace().choices.some(([kind]) => kind === 'crew'); }).name;
  const game = before(name, 2027, true);
  game.chooseEvening('crew'); game.settleEvening();
  assert.equal(game.eveningStopSeconds(), 0);
  game.sprintPending = () => false;
  near(game.eveningStopSeconds(), -0.1);
  assert.ok(game.eveningLocked(), 'still closed between the sprint and qualifying');
});

test('the page is open in race week until qualifying starts, and lower leagues have none', () => {
  const game = before('Italian');
  game.weekendMode = () => true;
  game.openEvening(); game.holdWeekendScreen();
  assert.ok(game.eveningOpen());
  game.qualifyingStage = 1; game.holdWeekendScreen();
  assert.equal(game.activeTab, 'race');
  const league = newLeagueCareer(loadTs('src/app/domain/leagues.ts').LEAGUES.F2?.teams?.[0]?.name ?? 'Prema Racing', 5);
  assert.equal(league.eveningPlace(), null);
  for (const broken of [null, 4, {}, { race: 4 }]) assert.deepEqual({ ...evenings.restoreEvening(broken) }, { race: '', choice: '', settled: false });
  assert.equal(evenings.restoreEvening({ race: '2026-1', choice: 'sing' }).choice, '');
});
