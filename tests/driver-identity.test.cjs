const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer } = require('./helpers/real-game.cjs');
const { unusedDriverName } = loadTs('src/app/domain/driver-names.ts');
const nameOf = asset => asset.displayName || asset.name;
const race = round => ({ round, name: 'Test', results: [], fantasyResults: [], raceEvents: [] });
const cover = (team, original, standIn, rounds = 1) => ({ id: 'x', year: 2026, round: 1, team, unavailableDriverName: original.name, replacementName: standIn, originalDriver: { ...original }, replacementRating: 75, source: 'free-agent', annualisedSalary: 1, roundsRemaining: rounds, lastProcessedKey: '' });

test('new drivers never get a name that is already used', () => {
  const taken = new Set();
  for (let index = 0; index < 1600; index++) { const name = unusedDriverName(index * 7919, taken); assert.ok(!taken.has(name), name); taken.add(name); }
  assert.ok(unusedDriverName(5, taken));
  assert.equal(unusedDriverName(5, new Set(), 'Theo Berg'), 'Theo Berg');
  assert.notEqual(unusedDriverName(5, new Set(['Theo Berg']), 'Theo Berg'), 'Theo Berg');
});

test('twelve years of juniors, rookies and scouting give every driver an own name', () => {
  const game = newCareer('Haas', 3);
  for (let year = 2026; year < 2038; year++) {
    game.seasonYear = year; game.careerBudget = 50_000_000;
    game.processRivalAcademyEcosystem();
    game.generateSeasonRookies(year);
    game.scoutAcademyProspects();
    const names = [...game.rivalAcademyProspects, ...game.academyProspects, ...game.careerDriverMarket].map(driver => driver.name);
    assert.equal(new Set(names).size, names.length, `${year}: ${names.filter((name, index) => names.indexOf(name) !== index)}`);
  }
});

test('a retired driver\'s name is not given to a newcomer', () => {
  const game = newCareer('Haas', 3);
  const [first] = game.generateSeasonRookies(2030);
  game.driverCareerProfiles[first.name].retired = true;
  game.careerDriverMarket = game.careerDriverMarket.filter(driver => driver.name !== first.name);
  assert.ok(game.generateSeasonRookies(2030).every(rookie => rookie.name !== first.name));
  assert.equal(game.driverCareerProfiles[first.name].retired, true);
});

test('an injured rival does not return to a seat after joining your team', () => {
  const game = newCareer('Haas', 1);
  const ferrari = game.constructors.find(team => team.name === 'Ferrari');
  const original = { ...ferrari.drivers[0] }, standIn = game.careerDriverMarket.find(driver => driver.currentTeam === 'Free Agent');
  ferrari.drivers[0] = { name: standIn.name, rating: standIn.rating, team: 'Ferrari' };
  standIn.currentTeam = 'Ferrari';
  game.rivalEmergencyCoverLog = [cover('Ferrari', original, standIn.name)];
  const mine = game.fantasyDriverAssets[0];
  mine.name = mine.displayName = original.name;
  game.processRivalEmergencyCover(race(2));
  assert.equal(ferrari.drivers[0].name, standIn.name);
  assert.equal(standIn.currentTeam, 'Ferrari');
});

test('an injured rival returns when the cover is over, and at the latest in the winter', () => {
  for (const winter of [false, true]) {
    const game = newCareer('Haas', 1);
    const ferrari = game.constructors.find(team => team.name === 'Ferrari');
    const original = { ...ferrari.drivers[0] }, standIn = game.careerDriverMarket.find(driver => driver.currentTeam === 'Free Agent');
    ferrari.drivers[0] = { name: standIn.name, rating: standIn.rating, team: 'Ferrari' };
    standIn.currentTeam = 'Ferrari';
    game.rivalEmergencyCoverLog = [cover('Ferrari', original, standIn.name, winter ? 3 : 1)];
    if (winter) game.finishRivalEmergencyCover(game.rivalEmergencyCoverLog[0]); else game.processRivalEmergencyCover(race(2));
    assert.equal(ferrari.drivers[0].name, original.name);
    assert.equal(standIn.currentTeam, 'Free Agent');
  }
});

test('the winter heals your drivers', () => {
  const game = newCareer('Haas', 1);
  const driverName = nameOf(game.fantasyDriverAssets[0]);
  game.driverHealthStatuses[driverName] = { driverName, condition: 'injury', severity: 'major', roundsRemaining: 3, lapPenalty: 0.42, startedYear: 2026, startedRound: 24, note: '' };
  game.resolveRivalOffseasonTransferWindow();
  assert.equal(game.isDriverMedicallyUnavailable(driverName), false);
});

test('an injured free agent is not offered as a stand-in', () => {
  const game = newCareer('Haas', 1);
  const best = game.eligibleEmergencyFreeAgents[0];
  game.driverHealthStatuses[best.name] = { driverName: best.name, condition: 'injury', severity: 'major', roundsRemaining: 3, lapPenalty: 0.42, startedYear: 2026, startedRound: 1, note: '' };
  assert.ok(game.eligibleEmergencyFreeAgents.length > 0);
  assert.ok(game.eligibleEmergencyFreeAgents.every(driver => driver.name !== best.name));
});

test('a junior gets one year older per season', () => {
  const game = newCareer('Haas', 1);
  game.careerBudget = 50_000_000;
  game.scoutAcademyProspects();
  game.recruitAcademyProspect(game.academyProspects[0]);
  const junior = game.academyRoster[0], age = junior.age;
  junior.recruitedYear = junior.ageLastUpdatedYear = 2025;
  game.completedRaces = Array.from({ length: game.seasonRaceCount }, (_, index) => ({ ...race(index + 1), results: [], fantasyResults: [] }));
  game.startNewYear();
  assert.equal(game.seasonYear, 2027);
  assert.equal(game.academyRoster[0].age, age + 1);
});

test('a rival that loses a driver to another team fills the seat with someone else', () => {
  let transfers = 0;
  for (let seed = 1; seed <= 25; seed++) {
    const game = newCareer('Haas', seed);
    for (const driver of game.careerDriverMarket) driver.racesRemaining = Math.min(driver.racesRemaining, 10);
    for (let year = 2026; year < 2032; year++) {
      game.seasonYear = year;
      game.resolveRivalOffseasonTransferWindow();
      transfers += game.driverTransferHistory.filter(move => move.year === year + 1 && move.reason.startsWith('replaces ')).length;
      const names = game.constructors.filter(team => team.name !== 'Haas').flatMap(team => team.drivers.map(driver => driver.name));
      assert.equal(new Set(names).size, 20, `seed ${seed}, ${year}`);
    }
  }
  assert.ok(transfers > 5, `drivers do move between rivals (${transfers})`);
});

test('taking over a team never gives you a driver who has retired', () => {
  const game = newCareer('Haas', 1);
  const ferrari = game.constructors.find(team => team.name === 'Ferrari'), leaver = ferrari.drivers[0].name;
  game.driverCareerProfile(leaver).retired = true;
  game.careerDriverMarket = game.careerDriverMarket.filter(driver => driver.name !== leaver);
  game.applyManagerTakeover({ team: 'Ferrari', previousTeam: 'Haas', wasDismissed: true });
  assert.equal(game.selectedCareerConstructorName, 'Ferrari');
  assert.ok(game.fantasyDriverAssets.every(asset => nameOf(asset) !== leaver));
  assert.equal(new Set(game.raceSeats().keys()).size, 22);
});
