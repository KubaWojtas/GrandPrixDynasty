const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer } = require('./helpers/real-game.cjs');

const lapPace = loadTs('src/app/domain/lap-pace.ts');
const seconds = pace => lapPace.paceAdvantage({ paceRating: pace, racePaceSkill: 80, driverRating: 80, managedCarLapTimeGain: 0 });
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} is not ${expected}`);

test('one point of car rating is worth 0.07 s a lap, and a driver point stays worth 0.0126 s', () => {
  near(seconds(lapPace.paceRating(80, 80, 80)) - seconds(lapPace.paceRating(80, 81, 80)), 0.07);
  near(seconds(lapPace.paceRating(80, 80, 80)) - seconds(lapPace.paceRating(81, 80, 80)), 0.36 * 0.035);
});

test('an average car laps as fast as before, so lap times and tyre strategy keep their level', () => {
  near(lapPace.paceRating(84, 84, 84), 84);
});

test('the best and the worst car of 2027 start 1.25 to 1.7 s a lap apart', () => {
  const game = newCareer('Williams', 11, 2027);
  const ratings = [...game.rivalPaddockCards.map(team => team.rating), game.effectiveConstructorRating];
  const gap = (Math.max(...ratings) - Math.min(...ratings)) * lapPace.CAR_POINT_SECONDS;
  assert.ok(gap >= 1.25 && gap <= 1.7, `the field is ${gap.toFixed(2)} s wide`);
});

const round = value => Math.round(value * 100) / 100;

test('every team is on the speed list in seconds, and the areas add up to the gap', () => {
  const game = newCareer('Williams', 11, 2027);
  const grid = game.carGrid(), you = grid.find(row => row.own);
  assert.equal(grid.length, game.constructors.length);
  assert.equal(grid[0].toBest, 0);
  assert.deepEqual(grid.map(row => row.place), grid.map((_, i) => i + 1));
  for (const row of grid) {
    assert.equal(row.toYou, round(row.toBest - you.toBest), row.name);
    const areas = row.areas.engine + row.areas.aero + row.areas.chassis;
    assert.ok(Math.abs(areas - row.toYou) < 0.021, `${row.name}: ${areas} and ${row.toYou}`);
  }
  assert.ok(you.toBest > 0 && you.toYou === 0);
});

test('the car header names the car ahead and the best car', () => {
  const game = newCareer('Williams', 11, 2027);
  const grid = game.carGrid(), at = grid.findIndex(row => row.own);
  game.activeTab = 'development'; game.careerHqTab = 'development'; game.activeDockSection = 'car';
  game.carViewTab = 'spec';
  assert.match(game.pageHero().title, /fastest\.$/i);
  assert.ok(game.pageHero().sub.includes(grid[at - 1].name) && game.pageHero().sub.includes(grid[0].name));
  assert.equal(game.heroSideKind(), 'car');
  game.carViewTab = 'rivals';
  assert.equal(game.pageHero().title, `Chase ${grid[at - 1].name}`);
});

test('the fastest team reads its lead, not a loss', () => {
  const game = newCareer('Mercedes', 11, 2027), grid = game.carGrid();
  assert.ok(grid[0].own);
  assert.match(game.carSpeedSentence(), new RegExp(`ahead of ${grid[1].name}`));
  assert.ok(game.carAreaLosses().reduce((sum, area) => sum + area.seconds, 0) < 0, 'compared with the next best car');
});

test('a fitted part says what it brings in seconds, and old reports do not make up a number', () => {
  const game = newCareer('Williams', 11, 2027), before = game.effectiveConstructorRating;
  game.fitDevelopmentPart({ id: 'x', part: 'floor', forReliability: false, seconds: 0.12, reliability: 0, kg: 0, category: 'aero', tested: false, qualityEstimate: 1, failedTests: 0 }, 1);
  const gained = (game.effectiveConstructorRating - before) * lapPace.CAR_POINT_SECONDS;
  assert.ok(gained > 0.05);
  assert.equal(game.developmentReports[0].seconds, -round(gained));
  assert.equal(game.partEffect(game.developmentReports[0]), `\u2212${gained.toFixed(2)} s`);
  assert.equal(game.partEffect({ ...game.developmentReports[0], seconds: undefined }), '\u2013');
  assert.equal(game.partEffect({ category: 'reliability', beforeStat: 80, afterStat: 82 }), '+2 reliability');
});

test('no screen or mail shows car rating points any more', () => {
  const fs = require('node:fs'), path = require('node:path');
  const files = fs.readdirSync('src/app', { recursive: true }).map(String).filter(file => /\.(html|ts)$/.test(file)).map(file => path.join('src/app', file));
  for (const file of files) {
    const text = fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');
    assert.doesNotMatch(text, /car rating|car-rating points|rating points|Out of 99|out of 99/i, file);
  }
});
