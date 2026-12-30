// Ten F2 seasons in a row. In its own file because it takes long, so it runs beside the other league tests.
const test = require('node:test');
const assert = require('node:assert/strict');
const { newLeagueCareer } = require('./helpers/real-game.cjs');

test('ten seasons in F2 keep going, with new goals and stories, and the team can live on its money', () => {
  const game = newLeagueCareer('DAMS', 3);
  const titles = new Set(), stories = new Set();
  let within = 0;
  for (let season = 0; season < 10; season++) {
    const goals = game.leagueState.goals;
    assert.ok(goals.length >= 3);
    goals.forEach(goal => titles.add(goal.key));
    game.simulateFullSeason();
    assert.equal(game.completedRaces.length, 14, `${game.seasonYear}: ${game.toast}`);
    game.leagueState.storyLog.forEach(key => stories.add(key.split('|')[0]));
    if (game.careerBudget > 0) within++;
    const year = game.seasonYear;
    game.beginCareerOffseason();
    game.advanceCareerDays(60);
    assert.equal(game.seasonYear, year + 1);
    assert.deepEqual(game.fantasyDriverAssets.map(asset => asset.name).sort(), game.leagueState.drivers.filter(driver => driver.team === 'DAMS').map(driver => driver.name).sort());
  }
  assert.ok(titles.size >= 4, [...titles].join());
  assert.ok(stories.size >= 5, [...stories].join());
  assert.ok(within >= 7, `within budget in ${within} of 10 seasons`);
  assert.equal(game.careerSeasonHistory.length, 10);
});
