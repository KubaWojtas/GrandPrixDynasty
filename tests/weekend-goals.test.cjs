const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadTs } = require('./helpers/load-ts.cjs');
const goals = loadTs('src/app/domain/weekend-goals.ts');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const teams = [{ name: 'McLaren', rating: 94 }, { name: 'Ferrari', rating: 93 }, { name: 'Aston Martin', rating: 84 }, { name: 'Williams', rating: 83 }, { name: 'Haas', rating: 80 }, { name: 'Cadillac', rating: 77 }];
const car = (name, team, position, fantasy, grid, status = 'Finished') => ({ name, team, position, status, fantasy, grid });

test('the season rival is the closest car in strength, preferring one just ahead', () => {
  assert.equal(goals.chooseSeasonRival(teams, 'Williams'), 'Aston Martin');
  assert.equal(goals.chooseSeasonRival(teams, 'McLaren'), 'Ferrari');
  assert.equal(goals.teamStrengthRank(teams, 'Williams'), 4);
});

test('weekend goals fit the team level and focus on the rival every fourth round', () => {
  const front = new Set(Array.from({ length: 20 }, (_, round) => goals.weekendGoalFor({ year: 2026, round: round + 1, strengthRank: 1, fieldSize: 11, rival: 'Ferrari', lastRaceHadRetirement: false }).kind));
  assert.ok(front.has('win') || front.has('podium'));
  assert.ok(!front.has('both-finish') && !front.has('score-points'));
  const back = new Set(Array.from({ length: 20 }, (_, round) => goals.weekendGoalFor({ year: 2026, round: round + 1, strengthRank: 10, fieldSize: 11, rival: 'Haas', lastRaceHadRetirement: false }).kind));
  assert.ok(!back.has('win') && !back.has('podium'));
  assert.equal(goals.weekendGoalFor({ year: 2026, round: 8, strengthRank: 5, fieldSize: 11, rival: 'Haas', lastRaceHadRetirement: false }).kind, 'beat-rival');
  assert.equal(goals.weekendGoalFor({ year: 2026, round: 6, strengthRank: 8, fieldSize: 11, rival: 'Haas', lastRaceHadRetirement: true }).kind, 'both-finish');
  const hard = goals.weekendGoalFor({ year: 2026, round: 1, strengthRank: 1, fieldSize: 11, rival: 'Ferrari', lastRaceHadRetirement: false });
  assert.ok(hard.rewardBudget > 0 && hard.rewardBoard > 0);
});

test('goals are judged on the classification, live or final', () => {
  const cars = [car('Max Verstappen', 'Red Bull', 1, false), car('Carlos Sainz', 'Williams', 7, true, 12), car('Esteban Ocon', 'Haas', 9, false), car('Alex Albon', 'Williams', 11, true, 9), car('Oliver Bearman', 'Haas', 12, false)];
  const check = kind => goals.evaluateWeekendGoal({ kind, title: '', detail: '', difficulty: 'medium', rewardBudget: 1, rewardBoard: 1, missBoard: 0 }, cars, 'Haas');
  assert.equal(check('beat-rival').met, true);
  assert.equal(check('score-points').met, true);
  assert.equal(check('both-points').met, false);
  assert.equal(check('top-six').met, false);
  assert.equal(check('gain-places').met, false, 'Sainz +5 and Albon -2 is +3, short of five');
  assert.match(check('gain-places').summary, /\+3 places/);
});

test('head-to-head counts the better best-placed car per race and tracks streaks', () => {
  const race = (mine, theirs) => ({ results: [{ team: 'Williams', position: mine, status: 'Finished', fantasy: true }, { team: 'Haas', position: theirs, status: 'Finished', fantasy: false }] });
  const h2h = goals.headToHead([race(5, 8), race(9, 4), race(12, 6), race(15, 3)], 'Haas');
  assert.deepEqual({ wins: h2h.wins, losses: h2h.losses, streak: h2h.streak, streakOwner: h2h.streakOwner }, { wins: 1, losses: 3, streak: 3, streakOwner: 'rival' });
  const split = goals.headToHead([{ results: [{ team: 'Haas', position: 8, status: 'Finished' }], fantasyResults: [{ team: 'My Team', position: 5, status: 'Finished' }] }], 'Haas');
  assert.equal(split.wins, 1, 'your cars archived in fantasyResults count');
  assert.match(goals.rivalPrincipalQuote('Haas', 'rival-streak', 'x'), /^Haas team principal: "/);
});

test('goals are settled once per race with a reward, and the rival is saved and shown', () => {
  assert.match(read('src/app/features/race-finish.feature.ts'), /this\.settleRaceFinances\(completed\);\n    this\.settleWeekendGoal\(completed\);/);
  const feature = read('src/app/features/weekend-goals.feature.ts');
  assert.match(feature, /this\.recordFinance\(`Weekend goal met: \$\{goal\.title\}`/);
  assert.match(feature, /weekendGoalLog\.some\(record => record\.year === this\.seasonYear && record\.round === race\.round\)/);
  const saved = read('src/app/domain/save-load.ts');
  for (const field of ['seasonRivalTeam', 'seasonRivalYear', 'weekendGoalLog']) assert.ok(saved.includes(`'${field}'`), field);
  const html = appTemplate();
  assert.match(html, /home-weekend[^]*home-rival/);
  assert.match(html, /currentWeekendGoal\(\) as goal/);
  assert.match(html, /\[class\.rival-row\]="entry\.team === seasonRivalTeam/);
  assert.match(read('src/app/domain/career-inbox.ts'), /!\/team principal\/i\.test\(sender\)/, 'rival quotes are not hidden in the paddock digest');
});
