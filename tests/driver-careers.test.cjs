const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer } = require('./helpers/real-game.cjs');
const ageing = loadTs('src/app/domain/driver-ageing.ts');
const careerOf = (rating, potential, age, until, raced = true) => {
  for (; age < until; age++) rating += ageing.winterGrowth({ age: age + 1, rating, potential, raced, luck: 0.5 }) - ageing.winterDecline(age + 1, 0.5);
  return rating;
};

test('a top talent grows from rookie to title contender in about six seasons', () => {
  assert.ok(careerOf(70, 97, 20, 23) > 84);
  assert.ok(careerOf(70, 97, 20, 26) > 91);
  assert.ok(careerOf(70, 97, 20, 30) <= 97);
});

test('an average talent stays average and a seat helps', () => {
  assert.ok(careerOf(68, 83, 20, 30) < 83);
  assert.ok(careerOf(70, 92, 20, 26, true) > careerOf(70, 92, 20, 26, false) + 2);
});

test('the peak holds until about thirty-one and the forties cost more every year', () => {
  assert.equal(careerOf(95, 95, 27, 31), 95);
  assert.ok(careerOf(95, 95, 31, 36) > 90);
  assert.ok(careerOf(95, 95, 33, 46) < 78);
});

test('a late bloomer starts slowly, overtakes after thirty and holds on longer; an early peaker is the reverse', () => {
  const at = (path, until) => { let rating = 70; for (let age = 21; age <= until; age++) rating += ageing.winterGrowth({ age, rating, potential: 95, raced: true, luck: 0.5, path }) - ageing.winterDecline(age, 0.5, path); return rating; };
  assert.ok(at('early-peaker', 23) > at('normal', 23) && at('normal', 23) > at('late-bloomer', 23) + 4);
  assert.ok(at('late-bloomer', 33) > at('late-bloomer', 28) + 3);
  assert.ok(at('late-bloomer', 36) > at('normal', 36) && at('normal', 36) > at('early-peaker', 36));
  assert.ok(at('late-bloomer', 33) <= 95);
});

test('career paths are rare, differ per career and stay the same within one', () => {
  const paths = Array.from({ length: 1000 }, (_, seed) => ageing.careerPath('Invented Name', seed));
  assert.equal(paths.filter(path => path === 'early-peaker').length, 150);
  assert.equal(paths.filter(path => path === 'late-bloomer').length, 100);
  for (let seed = 0; seed < 100; seed++) assert.equal(ageing.careerPath('Alex Albon', seed), 'normal');
  const game = newCareer('Haas', 1), names = game.careerDriverMarket.map(driver => driver.name), before = names.map(name => game.driverCareerPath(name));
  game.processDriverCareerYear();
  assert.deepEqual(names.map(name => game.driverCareerPath(name)), before);
});

test('a star who starts the career at the top is never a late bloomer, a driver who gets there later can be', () => {
  const late = Array.from({ length: 100 }, (_, seed) => seed).filter(seed => ageing.careerPath('Invented Name', seed, 89) === 'late-bloomer');
  assert.equal(late.length, 10);
  for (const seed of late) assert.equal(ageing.careerPath('Invented Name', seed, 90), 'normal');
  const game = newCareer('Haas', 1), grid = Object.values(game.originalConstructorLineups).flat(), paths = { star: new Set(), other: new Set() };
  const other = grid.find(driver => driver.rating < 85);
  for (let career = 0; career < 60; career++) {
    game.careerSaveId = `career-${career}`;
    for (const driver of grid.filter(item => item.rating >= 90)) paths.star.add(game.driverCareerPath(driver.name));
    const before = game.driverCareerPath(other.name), rating = other.rating;
    paths.other.add(before);
    for (const team of game.constructors) for (const driver of team.drivers) if (driver.name === other.name) driver.rating = 95;
    assert.equal(game.driverCareerPath(other.name), before);
    for (const team of game.constructors) for (const driver of team.drivers) if (driver.name === other.name) driver.rating = rating;
  }
  assert.ok(!paths.star.has('late-bloomer') && paths.star.has('early-peaker'));
  assert.ok(paths.other.has('late-bloomer'));
});

test('older drivers stop more often but never certainly', () => {
  assert.equal(ageing.ageRetirementRisk(30, false), 0);
  let before = 0;
  for (let age = 35; age < 60; age++) { const risk = ageing.ageRetirementRisk(age, true); assert.ok(risk >= before && risk <= 0.6); before = risk; }
});

test('the winter moves the rating on the grid, in the market and in the skills together', () => {
  const game = newCareer('Haas', 1);
  const young = game.careerDriverMarket.find(driver => driver.name === 'Kimi Antonelli'), old = game.careerDriverMarket.find(driver => driver.name === 'Fernando Alonso');
  const before = [young.rating, old.rating];
  game.processDriverCareerYear();
  assert.ok(young.rating > before[0], `${before[0]} to ${young.rating}`);
  assert.ok(old.rating < before[1]);
  for (const driver of [young, old]) {
    const seat = game.constructors.flatMap(team => team.drivers).find(item => item.name === driver.name);
    assert.equal(seat.rating, driver.rating);
    assert.equal(game.driverOverallFromAttributes(game.driverAttributeProfiles[driver.name].attributes), driver.rating);
    assert.ok(driver.rating <= game.driverCareerProfiles[driver.name].potential);
  }
});

test('some rookies are born to become the very best', () => {
  const game = newCareer('Haas', 1);
  const rookies = [];
  for (let year = 2027; year < 2087; year++) rookies.push(...game.generateSeasonRookies(year));
  assert.equal(rookies.length, 180);
  const greats = rookies.filter(rookie => rookie.potential >= 94).length;
  assert.ok(greats >= 10 && greats <= 45, `${greats} of 180`);
});
