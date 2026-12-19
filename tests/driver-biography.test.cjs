const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer } = require('./helpers/real-game.cjs');
const biography = loadTs('src/app/domain/driver-biography.ts');
const { realDriverSeasons } = loadTs('src/app/domain/driver-history.ts');
const texts = moments => moments.map(moment => `${moment.year} ${moment.text}`);

test('every driver on the starting grid has a biography without facts from the 2026 season', () => {
  const game = newCareer('Haas', 1);
  for (const driver of game.constructors.flatMap(team => team.drivers)) {
    assert.ok(biography.hasRealBiography(driver.name), driver.name);
    assert.doesNotMatch(biography.realBiography(driver.name, 2026).join(' '), /2026/, driver.name);
  }
});

test('the real 2026 season is told in careers that start after it', () => {
  assert.doesNotMatch(biography.realBiography('Kimi Antonelli', 2026).join(' '), /world champion/);
  assert.match(biography.realBiography('Kimi Antonelli', 2027).join(' '), /youngest world champion/);
});

test('key moments follow the real career and a new team name is not a move', () => {
  const moments = name => texts(biography.careerMoments(name, realDriverSeasons(name, 2026), 2026, [], [], 2026));
  assert.deepEqual(moments('Max Verstappen'), [
    '2024 World champion with Red Bull Racing', '2023 World champion with Red Bull Racing', '2022 World champion with Red Bull Racing', '2021 World champion with Red Bull Racing',
    '2016 First win: Spanish GP, with Red Bull Racing', '2016 First race for Red Bull Racing', '2015 Formula 1 debut with Toro Rosso',
  ]);
  assert.deepEqual(moments('Lance Stroll'), ['2019 First race for Racing Point', '2017 Formula 1 debut with Williams']);
  assert.ok(moments('Fernando Alonso').includes('2021 Returned to Alpine, formerly Renault'));
});

test('moves, wins and titles from the game are added to the story', () => {
  const history = [
    ...realDriverSeasons('Oliver Bearman', 2026),
    { year: 2026, team: 'Haas', position: 9, points: 60, wins: 0 },
    { year: 2027, team: 'Ferrari', position: 1, points: 400, wins: 9 },
    { year: 2028, team: 'Ferrari', position: 1, points: 50, wins: 2, running: true },
  ];
  const archive = [{ year: 2027, raceResults: [{ name: 'Chinese', winner: 'Oliver Bearman', driverResults: [] }] }];
  assert.deepEqual(biography.playedStory(history, 2026), ['Returned to Ferrari in 2027.', 'World champion in 2027.', '11 race wins since the start of 2026.']);
  assert.deepEqual(texts(biography.careerMoments('Oliver Bearman', history, 2026, archive, [], 2028)).slice(0, 3),
    ['2027 World champion with Ferrari', '2027 First win: Chinese GP', '2027 Returned to Ferrari']);
});

test('an invented driver has a short story that does not give away potential', () => {
  const game = newCareer('Haas', 1);
  const driver = game.careerDriverMarket.find(item => item.currentTeam === 'Free Agent');
  game.driverProfileTab = 'career';
  game.openDriverProfile(driver.name);
  assert.equal(game.driverProfileTab, 'overview', 'a new driver opens on the overview');
  const text = game.driverProfileView().biography.join(' ');
  assert.match(text, /years old and without a team\. A first Formula 1 race is still to come\. Driving style: /);
  assert.doesNotMatch(text, /potential/i);
});
