const test = require('node:test');
const assert = require('node:assert/strict');
const { appTemplate } = require('./helpers/app-template.cjs');
const { newCareer, startNextRace } = require('./helpers/real-game.cjs');

const html = appTemplate();

test('the job tab sits in Team, with four views, and no longer in Season', () => {
  const game = newCareer('Williams', 5);
  assert.ok(game.dockSubPages('team').some(page => page.label === 'Your job'));
  assert.deepEqual(game.dockSubPages('season').filter(page => /job|career/i.test(page.label)), []);
  game.openJobView('board');
  assert.deepEqual([game.activeDockSection, game.activeTab, game.careerHqTab, game.jobView()], ['team', 'career', 'legacy', 'board']);
  for (const view of ['reputation', 'story', 'records']) {
    game.openJobView(view);
    assert.deepEqual([game.activeDockSection, game.careerHqTab, game.jobView()], ['team', 'seasonFinance', view]);
  }
  game.navigateDock('team', 'drivers');
  assert.equal(game.jobView(), null);
  game.navigateDock('hq', 'career');
  assert.equal(game.jobView(), null);
  assert.match(html, /navigateDock\('team','careerLegacy'\)/);
  assert.doesNotMatch(html, /navigateDock\('season','career(Legacy|History)'\)/);
});

test('the places show the target and where you are', () => {
  const game = newCareer('Williams', 5);
  assert.equal(game.boardPlaces().length, game.constructors.length);
  assert.ok(game.boardPlaces().every(item => !item.own), 'no place before the first race');
  game.boardMinimumGoal = 'top10';
  for (const [goal, last] of [['title', 1], ['top3', 3], ['top6', 6], ['top8', 8], ['top10', 10]]) {
    game.setBoardSeasonGoal(goal);
    assert.equal(game.boardPlaces().filter(item => item.meets).length, last, goal);
  }
  assert.match(game.pageHero().title ?? '', /./);
  startNextRace(game, true); if (game.liveRaceActive) game.finishRace();
  assert.equal(game.boardPlaces().filter(item => item.own).length, 1);
  assert.equal(game.boardPlaces().find(item => item.own).place, game.finalFantasyStanding.position);
});

test('the headline follows the mood of the board', () => {
  const game = newCareer('Williams', 5);
  const title = confidence => { game.boardConfidence = confidence; return game.boardHeadline().title; };
  assert.equal(new Set([80, 60, 40, 20].map(title)).size, 4);
  assert.equal(title(80), 'The board is happy');
  assert.equal(title(20), 'Your job is at risk');
  assert.match(game.boardHeadline().sub, /top (ten|eight|six|three)|championship/);
  game.careerDismissed = true;
  assert.equal(game.boardHeadline().title, 'You need a new team');
});

test('one plan a season: the others wait for next year', () => {
  const game = newCareer('Williams', 5);
  game.careerBudget = 40_000_000;
  assert.deepEqual(game.seasonPlans().map(plan => plan.key), ['facilities', 'academy', 'reliability', 'performance']);
  assert.ok(game.seasonPlans().every(plan => plan.open && !plan.chosen));
  game.careerBudget = 1_300_000;
  assert.deepEqual(game.seasonPlans().filter(plan => plan.open).map(plan => plan.key), ['academy']);
  assert.equal(game.seasonPlans()[0].note, 'Not enough money');
  game.careerBudget = 40_000_000; game.setCareerRebuildPhilosophy('academy');
  assert.deepEqual(game.seasonPlans().map(plan => [plan.chosen, plan.open]), [[false, false], [true, false], [false, false], [false, false]]);
  assert.equal(game.seasonPlans()[0].note, 'Next season');
});

test('the contract shows every year and marks this one', () => {
  const game = newCareer('Williams', 5);
  Object.assign(game, { startSeason: 2027, managerContractYears: 1, managerContractEndYear: 2040 });
  game.startCareer(game.constructors.find(team => team.name === 'Haas'));
  assert.equal(game.seasonYear, 2027);
  assert.equal(game.managerContractStartYear, game.seasonYear);
  assert.deepEqual(game.contractYears(), [0, 1, 2].map(add => ({ year: game.seasonYear + add, now: add === 0 })));
});
