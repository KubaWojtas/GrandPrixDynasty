const test = require('node:test');
const assert = require('node:assert/strict');
const { freshGame, newCareer } = require('./helpers/real-game.cjs');
const { loadTs } = require('./helpers/load-ts.cjs');
const { pickerTeams } = loadTs('src/app/domain/team-picker.ts');

test('the team picker shows the fastest car first, and equal cars share a place', () => {
  const team = (name, rating) => ({ name, color: '#fff', rating, reliability: 80, drivers: [{ name: 'Slow', rating: 70 }, { name: 'Quick', rating: 90 }] });
  const list = pickerTeams([team('D', 70), team('B', 90), team('C', 90), team('A', 95)]);
  assert.deepEqual(list.map(item => [item.team.name, item.place]), [['A', '1st'], ['B', '2nd'], ['C', '2nd'], ['D', '4th']]);
  assert.deepEqual(list.map(item => item.gap), ['Fastest', '+0.35 s', '+0.35 s', '+1.75 s']);
  assert.deepEqual(list[0].drivers.map(driver => driver.name), ['Quick', 'Slow']);
});

for (const year of [2026, 2027]) test(`the ${year} picker promises what the career starts with`, () => {
  const game = freshGame();
  game.chooseStartSeason(year);
  for (const item of pickerTeams(game.constructors)) {
    const career = newCareer(item.team.name, 3, year);
    assert.equal(career.careerBudget, item.budget, item.team.name);
    const target = career.sponsorContracts.find(deal => deal.tier === 'title').target;
    assert.equal({ podium: 'A podium', top5: 'A top five', points: 'Points' }[target], item.sponsorWants, item.team.name);
  }
});
