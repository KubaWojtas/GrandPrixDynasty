const test = require('node:test');
const assert = require('node:assert/strict');
const { newCareer, saveForReal, reopen } = require('./helpers/real-game.cjs');
const injuries = require('./helpers/load-ts.cjs').loadTs('src/app/domain/driver-injuries.ts');

const nameOf = asset => asset.displayName || asset.name;
/** A race with everyone who has a seat right now, except the drivers who are left out. */
const race = (game, round, out = []) => {
  const row = (name, team) => ({ name, team, position: 1, points: 0, status: 'Finished' });
  return { round, name: 'Test', raceEvents: [], results: game.constructors.filter(team => team.name !== game.selectedCareerConstructorName).flatMap(team => team.drivers.map(driver => row(driver.name, team.name))),
    fantasyResults: game.fantasyDriverAssets.map(nameOf).filter(name => !out.includes(name)).map(name => row(name, game.selectedCareerConstructorName)) };
};
const profileOf = (game, name) => { game.openDriverProfile(name); return game.driverProfileView(); };

test('only the newest injury of a driver who is still out counts a missed race', () => {
  const record = (driver, missed) => ({ driver, missed });
  const counted = injuries.countMissedRace([record('Ana', 0), record('Ana', 2), record('Bo', 0), record('Cy', 1)], new Set(['Bo']), name => name !== 'Cy');
  assert.deepEqual(counted.map(item => item.missed), [1, 2, 0, 1]);
  assert.equal(injuries.injuryOutcome({ missed: 0 }, false), 'No races missed');
  assert.equal(injuries.injuryOutcome({ missed: 1 }, true), 'Still recovering, 1 race missed so far');
});

test('an injury of your own driver stays in the history after the recovery', () => {
  const game = newCareer('Haas', 3), [name] = game.fantasyDriverAssets.map(nameOf);
  assert.deepEqual(profileOf(game, name).injuries, []);
  let round = 0;
  while (!game.driverInjuries.some(item => item.driver === name)) { assert.ok(++round < 5000); game.driverHealthStatuses = {}; game.processDriverHealthAfterRace(race(game, round)); }
  assert.equal(profileOf(game, name).injuries[0].outcome, 'Still recovering');
  game.driverHealthStatuses[name].roundsRemaining = 2;
  game.processDriverHealthAfterRace(race(game, round + 5001, [name]));
  assert.equal(profileOf(game, name).injuries[0].outcome, 'Still recovering, 1 race missed so far');
  game.processDriverHealthAfterRace(race(game, round + 5002));
  const view = profileOf(game, name);
  assert.deepEqual([view.health, view.racesMissed, view.injuries.length, view.injuries[0].outcome], ['', 1, 1, '1 race missed']);
  assert.match(view.injuries[0].title, /^(Minor|Moderate|Major) [a-z ]+, Test GP$/);
});

test('a rival driver who is out has the injury on the profile, and the races missed match the absence', () => {
  const game = newCareer('Haas', 3);
  let round = 0;
  while (!game.rivalEmergencyCoverLog.length) { assert.ok(++round < 500); game.processDriverHealthAfterRace(race(game, round)); }
  const cover = game.rivalEmergencyCoverLog[0], name = cover.unavailableDriverName, length = cover.roundsRemaining;
  const view = profileOf(game, name);
  assert.equal(view.team, cover.team);
  assert.match(view.health, new RegExp(`out ${length} races`));
  for (let i = 1; i <= length; i++) game.processDriverHealthAfterRace(race(game, round + i));
  assert.equal(cover.roundsRemaining, 0);
  assert.equal(game.driverInjuries.find(item => item.driver === name).missed, length);
  assert.equal(game.driverInjuries.filter(item => item.driver === name).length, 1);
});

test('the history survives saving and loading, and a new career starts empty', () => {
  const game = newCareer('Haas', 3), record = { driver: 'Lando Norris', team: 'McLaren', year: 2026, round: 2, race: 'Chinese GP', date: '2026-03-15', condition: 'injury', severity: 'major', detail: 'wrist', missed: 3 };
  game.driverInjuries = [record];
  saveForReal(game);
  assert.deepEqual(JSON.parse(JSON.stringify(reopen(game).driverInjuries)), [record]);
  assert.deepEqual(injuries.restoredInjuries(undefined), []);
  assert.deepEqual(injuries.restoredInjuries([null, { driver: 'Ana' }, { ...record, date: 'x', missed: -2 }]), [{ ...record, date: '', missed: 0 }]);
  game.startCareer(game.constructors.find(team => team.name === 'Haas'));
  assert.deepEqual(game.driverInjuries, []);
});

const hurt = (driver, year, detail, condition = 'injury') => ({ driver, team: '', year, round: 1, race: 'Test GP', date: '', condition, severity: 'moderate', detail, missed: 1 });

test('the same body part twice within three seasons is a recurring injury', () => {
  assert.deepEqual(injuries.recurringInjury([hurt('Ana', 2028, 'neck'), hurt('Ana', 2026, 'neck')], 'Ana', 2028), { detail: 'neck', count: 2 });
  assert.equal(injuries.recurringInjury([hurt('Ana', 2028, 'neck'), hurt('Ana', 2026, 'neck')], 'Ana', 2029), null, 'an old injury is forgotten');
  assert.equal(injuries.recurringInjury([hurt('Ana', 2026, 'neck'), hurt('Ana', 2026, 'wrist'), hurt('Bo', 2026, 'neck')], 'Ana', 2026), null);
  assert.equal(injuries.recurringInjury([hurt('Ana', 2026, 'flu', 'illness'), hurt('Ana', 2026, 'flu', 'illness')], 'Ana', 2026), null, 'flu is bad luck, not a weak spot');
  assert.equal(injuries.injuryRisk([hurt('Ana', 2026, 'neck')], 'Ana', 2027), 2);
  assert.equal(injuries.injuryRisk([hurt('Ana', 2026, 'neck')], 'Bo', 2027), 1);
  const again = Array.from({ length: 1000 }, (_, i) => injuries.injuryDetail([hurt('Ana', 2026, 'neck')], 'Ana', 2026, 'injury', Math.imul(i + 1, 2654435761) >>> 0)).filter(detail => detail === 'neck').length;
  assert.ok(again > 550 && again < 750, String(again));
});

test('a recurring injury lowers the asking salary, and both talks and profile say why', () => {
  const game = newCareer('Haas', 3), driver = game.careerDriverMarket.filter(item => item.currentTeam !== 'Haas').sort((a, b) => b.annualSalary - a.annualSalary)[0];
  const before = game.marketDemandEstimate(driver), [own] = game.fantasyDriverAssets.map(nameOf);
  assert.equal(game.injuryTalksNote(driver.name), '');
  game.driverInjuries = [hurt(driver.name, 2026, 'back'), hurt(driver.name, 2026, 'back')];
  assert.ok(game.marketDemandEstimate(driver) < before);
  assert.match(game.injuryTalksNote(driver.name), /^Recurring back injury: 2 times in three seasons\..* about 8% less\.$/);
  assert.deepEqual(profileOf(game, driver.name).weakSpot, { detail: 'back', count: 2 });
  assert.equal(game.injurySalaryShift(own), 0);
});
