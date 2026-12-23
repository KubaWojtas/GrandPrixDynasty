// New careers start in 2027 with the real grid, ratings and calendar; saves from before stay in 2026.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer, freshGame, startNextRace, saveForReal, reopen } = require('./helpers/real-game.cjs');
const seasons = loadTs('src/app/domain/start-seasons.ts');
const profiles = loadTs('src/app/domain/circuit-profiles.ts');
const outlines = loadTs('src/app/domain/track-outlines.ts');
const history = loadTs('src/app/domain/driver-history.ts');
const { restoreSaved } = loadTs('src/app/domain/save-restore.ts');

const day = 86400000;
const time = iso => new Date(`${iso}T12:00:00Z`).getTime();

test('every race weekend of both start seasons is in its year, in order and at least a week apart', () => {
  for (const year of seasons.START_SEASON_YEARS) {
    const races = seasons.startSeason(year).races;
    for (const [index, race] of races.entries()) {
      // 2026 keeps the dates the game always had, with Baku on its Saturday.
      if (year === 2027) assert.equal(new Date(time(race.dateIso)).getUTCDay(), 0, `${year} ${race.name} is not on a Sunday`);
      assert.equal(Number(race.dateIso.slice(0, 4)), year);
      if (index) assert.ok(time(race.dateIso) - time(races[index - 1].dateIso) >= 7 * day, `${year} ${race.name} is too close to the race before`);
    }
  }
});

test('the 2027 calendar runs from Bahrain to Abu Dhabi, and every race has its own circuit and map', () => {
  const races = seasons.startSeason(2027).races;
  assert.deepEqual([races.length, races[0].name, races.at(-1).name], [24, 'Bahrain', 'Abu Dhabi']);
  for (const race of races) {
    assert.notEqual(profiles.circuitProfile(race.name, race.circuit).key, 'default', `${race.name} has no circuit profile`);
    assert.ok(outlines.trackOutlineFor(race.circuit), `${race.name} has no track map`);
  }
  assert.equal(profiles.circuitProfile('Portuguese', 'Algarve International Circuit, Portimão').shortName, 'Portimão');
  assert.equal(profiles.circuitProfile('Turkish', 'Istanbul Park').shortName, 'Istanbul Park');
});

test('the 2027 ratings follow the real 2026 results', () => {
  const teams = seasons.startSeason(2027).teams;
  const rating = name => teams.find(team => team.name === name).rating;
  const driver = name => teams.flatMap(team => team.drivers).find(item => item.name === name);
  assert.equal([...teams].sort((a, b) => b.rating - a.rating)[0].name, 'Mercedes', 'the champions have the best car');
  assert.ok(rating('Ferrari') > rating('Racing Bulls') && rating('Racing Bulls') > rating('Aston Martin'));
  assert.equal(rating('Cadillac'), Math.min(...teams.map(team => team.rating)));
  assert.equal(driver('Kimi Antonelli').rating, 92);
  assert.equal(driver('Esteban Ocon'), undefined, 'Ocon has no 2027 seat');
  assert.deepEqual(teams.find(team => team.name === 'Haas').drivers.map(item => item.name), ['Rafael Câmara', 'Oliver Bearman']);
  // A move of more than 6 points would let one season outweigh a career.
  for (const item of seasons.startSeason(2026).teams.flatMap(team => team.drivers)) {
    const after = driver(item.name);
    if (after) assert.ok(Math.abs(after.rating - item.rating) <= 6, `${item.name} moves too far`);
  }
});

test('the start screen offers 2027 first and shows its grid', () => {
  const fresh = freshGame();
  fresh.save = () => {};
  assert.deepEqual([fresh.careerStarted, fresh.startSeason], [false, 2027]);
  assert.deepEqual(fresh.constructors.find(team => team.name === 'Haas').drivers.map(item => item.name), ['Rafael Câmara', 'Oliver Bearman']);
  fresh.chooseStartSeason(2026);
  assert.equal(fresh.constructors.find(team => team.name === 'Haas').drivers[0].name, 'Esteban Ocon');
  assert.equal(fresh.calendar.length, 23);
});

test('a 2027 career starts in 2027 with its grid, calendar and rules', () => {
  const game = newCareer('Haas', 1, 2027);
  assert.equal(game.seasonYear, 2027);
  assert.equal(game.seasonRaceCount, 24);
  assert.equal(game.nextRace.name, 'Bahrain');
  assert.equal(game.careerCalendarDateIso.slice(0, 4), '2027');
  assert.deepEqual(game.fantasyDriverAssets.map(asset => asset.name), ['Rafael Câmara', 'Oliver Bearman']);
  assert.ok(game.fantasyDriverAssets.every(asset => asset.season === 2027));
  assert.deepEqual([game.currentRegulation.year, game.currentRegulation.adapted, game.upcomingRegulation.year], [2027, true, 2028]);
  assert.equal(game.canAdaptCurrentRegulation, false, 'there is nothing to adapt in the first season');
  assert.equal(game.contractState(game.fantasyDriverAssets[0]).contractEndYear, 2027);
  assert.equal(game.driverCareerProfile('Kimi Antonelli').age, 21, 'ages are a year on from 2026');
  assert.equal(game.weekendForecast.length, 3);
});

test("the real 2026 season is part of a 2027 career's history", () => {
  const last = history.driverHistory('Kimi Antonelli', [], 2027).at(-1);
  assert.deepEqual([last.year, last.position], [2026, 1]);
});

test('a 2027 career plays its first race in Bahrain and the next season keeps the 2027 calendar', () => {
  const game = newCareer('Mercedes', 3, 2027);
  startNextRace(game, true);
  assert.equal(game.completedRaces.length, 1);
  assert.match(game.completedRaces[0].name, /Bahrain/);
  const next = game.calendarDateIsoForRound(1, 2028);
  assert.equal(next.slice(0, 7), '2028-03');
  assert.equal(new Date(time(next)).getUTCDay(), 0);
});

test('a 2027 career is still 2027 after a reload', () => {
  const game = newCareer('Ferrari', 2, 2027);
  saveForReal(game);
  const again = reopen(game);
  assert.deepEqual([again.startSeason, again.seasonYear, again.calendar.length], [2027, 2027, 24]);
  assert.equal(again.constructors.find(team => team.name === 'Mercedes').rating, 95);
});

test('a 2026 career, and a save from before the start year was saved, stay in 2026', () => {
  const game = newCareer('Haas', 1, 2026);
  saveForReal(game);
  const again = reopen(game);
  assert.deepEqual([again.startSeason, again.calendar.length, again.constructors.find(team => team.name === 'Haas').drivers[0].name], [2026, 23, 'Esteban Ocon']);
  assert.equal(restoreSaved.startSeason({ careerStarted: true }), 2026);
  assert.equal(restoreSaved.startSeason([]), 2026);
  assert.equal(restoreSaved.startSeason({ careerStarted: true, startSeason: 1999 }), 2026);
  assert.equal(restoreSaved.startSeason({ careerStarted: true, startSeason: 2027 }), 2027);
  assert.equal(restoreSaved.startSeason({ careerStarted: false }), 2027, 'a player still on the start screen gets the new default');
});
