// What the Calendar and Standings pages show, taken from a real career.
const test = require('node:test');
const assert = require('node:assert/strict');
const { newCareer, startNextRace } = require('./helpers/real-game.cjs');
const { loadTs } = require('./helpers/load-ts.cjs');
const seasons = loadTs('src/app/domain/start-seasons.ts');

const after = (races, team = 'Williams') => {
  const game = newCareer(team, 5, 2027);
  for (let i = 0; i < races; i++) startNextRace(game, true);
  return game;
};

test('every race of both seasons has its own three-letter code', () => {
  for (const year of [2026, 2027]) {
    const codes = seasons.startSeason(year).races.map(race => seasons.raceCode(race.name));
    assert.equal(new Set(codes).size, codes.length, codes.join());
    assert.ok(codes.every(code => /^[A-Z]{3}$/.test(code)), codes.join());
  }
  assert.equal(seasons.raceCode('British'), 'GBR');
  assert.equal(seasons.raceCode('Somewhere'), 'SOM');
});

test('the calendar strip shows points for done races, then the next race, then dates', () => {
  const game = after(2);
  game.completedRaces[0].fantasyPoints = 3;
  game.completedRaces[1].fantasyPoints = 1;
  const tiles = game.seasonTiles();
  assert.equal(tiles.length, 24);
  assert.deepEqual(tiles.slice(0, 4).map(tile => [tile.round, tile.code, tile.state]), [[1, 'BHR', 'scored'], [2, 'KSA', 'scored'], [3, 'AUS', 'next'], [4, 'JPN', 'later']]);
  assert.deepEqual(tiles.slice(0, 2).map(tile => tile.note), ['3 pts', '1 pt']);
  assert.match(tiles[2].note, /^\d+ [A-Z][a-z]{2}/);
});

test('the calendar headline counts down to the race and says how long you can train', () => {
  const game = after(0), { title, sub } = game.calendarHeadline();
  assert.equal(title, `Bahrain GP in ${game.calendarDaysUntilRaceWeekend} days`);
  assert.match(sub, /^Bahrain International Circuit, 14 March\. .+ training days before this race$/);
  while (!game.seasonComplete) startNextRace(game, true);
  assert.equal(game.calendarHeadline().title, 'Season finished');
  assert.ok(game.seasonTiles().every(tile => tile.state !== 'next' && tile.state !== 'later'));
});

test('race week has five days in plain words, ending with the race', () => {
  const week = after(0).raceWeek();
  assert.equal(week.length, 5);
  assert.deepEqual(week.map(day => day.title), ['Freight arrives', 'Engineering day', 'Paddock meetings', 'Qualifying', 'Bahrain Grand Prix']);
  assert.match(week[4].date, /^Sun 14 Mar/);
  assert.deepEqual(week.map(day => day.choices), [false, true, true, false, false]);
});

test('contract dates put your own drivers first and together', () => {
  const dates = after(0).contractDates();
  assert.deepEqual([dates[0].title, dates[0].text], ['Alex Albon and Carlos Sainz', 'Both contracts end on 12 December.']);
  assert.match(dates[1].title, /^[^,]+, [^,]+$/);
  assert.equal(dates[1].text, 'Can sign with you for 2028.');
});

test('the standings headline names the team in front and the team behind', () => {
  const game = after(1);
  const table = [['Haas', 13], ['You', 11, true], ['Audi', 8]].map(([name, points, fantasy]) => ({ name, points, fantasy: !!fantasy }));
  Object.defineProperty(game, 'championshipStandings', { get: () => table });
  assert.deepEqual(game.standingsHeadline(), { title: 'Second. Two behind Haas', sub: '11 points after 1 of 24 races. Audi is three points back' });
  table[1].points = 13; table[2].points = 12;
  assert.deepEqual(game.standingsHeadline(), { title: 'Second. Level with Haas', sub: '13 points after 1 of 24 races. Audi is one point back' });
  table.unshift(table.splice(1, 1)[0]); table[0].points = 14;
  assert.equal(game.standingsHeadline().title, 'First. One ahead of Haas');
  assert.match(after(0).standingsHeadline().sub, /first race is the Bahrain Grand Prix/);
});

test('the team rows carry wins, colours and a bar measured against the leader', () => {
  const game = after(3), rows = game.teamStandingRows();
  assert.equal(rows.length, 11);
  assert.equal(rows[0].percent, 100);
  assert.equal(rows.reduce((sum, row) => sum + row.wins, 0), 3);
  const own = rows.find(row => row.fantasy);
  assert.equal(own.color, game.selectedCareerConstructor.color);
});

test('the driver rows are the top eight and your own drivers, or everybody', () => {
  const game = after(3), short = game.driverStandingRows(), all = game.driverStandingRows(true);
  assert.equal(all.length, game.driverStandings.length);
  assert.deepEqual(short.slice(0, 8).map(row => row.position), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(short.filter(row => row.own).length, 2);
  assert.ok(short.every(row => row.position <= 8 || row.own));
});

test('the duel between your drivers ignores a retirement as a best finish', () => {
  const game = after(1), [a, b] = game.regularRaceSeatAssets.map(seat => game.driverName(seat));
  const race = (first, second) => ({ ...game.completedRaces[0], fantasyResults: [{ ...game.completedRaces[0].fantasyResults[0], name: a, ...first }, { ...game.completedRaces[0].fantasyResults[0], name: b, ...second }] });
  const fin = position => ({ position, status: 'Finished' }), out = { position: 21, status: 'DNF' };
  game.completedRaces = [race(fin(7), fin(9)), race(fin(12), out), race(out, fin(10)), race(out, out)];
  const [left, right] = game.teammateDuel();
  assert.deepEqual([left.name, left.ahead, left.best], [a, 2, 'P7']);
  assert.deepEqual([right.name, right.ahead, right.best], [b, 1, 'P9']);
  game.completedRaces = [race(out, out)];
  assert.equal(game.teammateDuel()[0].best, 'No finish');
});

test('the points chart keeps the last ten races and the facts add up', () => {
  const game = after(12), chart = game.pointsByRace();
  assert.equal(chart.length, 10);
  assert.equal(chart.at(-1).round, 12);
  const facts = Object.fromEntries(game.seasonFacts().map(fact => [fact.label, fact.value]));
  assert.equal(facts['Points per race'], (game.fantasyTotal / 12).toFixed(1));
  assert.match(facts['Most wins'], /, \d+$/);
  assert.equal(after(0).seasonFacts().find(fact => fact.label === 'Most wins').value, '–');
});

test('the search opens the rules under Car, and a save on the old statistics page opens the standings', () => {
  const { saveForReal, reopen } = require('./helpers/real-game.cjs');
  const game = after(1);
  game.executeCommand(game.commandPaletteItems.find(item => item.id === 'regulations'));
  assert.deepEqual([game.activeTab, game.activeDockSection, game.carViewTab], ['development', 'car', 'regulations']);
  game.activeTab = 'analysis';
  saveForReal(game);
  assert.equal(reopen(game).activeTab, 'standings');
});
