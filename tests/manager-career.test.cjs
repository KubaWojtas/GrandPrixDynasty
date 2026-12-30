const test = require('node:test');
const assert = require('node:assert/strict');
const { newCareer, freshGame, startNextRace, saveForReal, reopen } = require('./helpers/real-game.cjs');
const { appTemplate } = require('./helpers/app-template.cjs');
const { loadTs } = require('./helpers/load-ts.cjs');
const m = loadTs('src/app/domain/manager.ts');

/** The same career with every stat of the manager at one value. */
const withStats = (value, seed = 5) => {
  const game = newCareer('Williams', seed);
  game.manager = m.restoredManager({ name: 'Sam de Vries', style: 'allrounder', stats: Object.fromEntries(m.MANAGER_STATS.map(stat => [stat.key, value])) });
  return game;
};

test('you make your manager before you pick a team', () => {
  const game = freshGame();
  game.leaveHomeScreen();
  assert.deepEqual([game.makingManager(), game.managerReady], [true, false]);
  game.finishManager();
  assert.equal(game.makingManager(), true, 'a manager needs a name');
  assert.ok(game.managerProblem);
  game.managerDraft.name = '  Sam de Vries ';
  game.managerDraft.nationality = 'Dutch';
  game.chooseManagerStart(20); game.chooseManagerStyle('talent');
  game.changeManagerStat('youth', 1); game.changeManagerStat('board', -1); game.changeManagerStat('board', -1);
  assert.deepEqual([game.managerDraft.stats.youth, game.managerDraft.stats.board], [6, 0]);
  game.finishManager();
  assert.deepEqual([game.makingManager(), game.managerReady], [false, true]);
  game.startCareer(game.constructors.find(team => team.name === 'Williams'));
  assert.deepEqual([game.manager.name, game.manager.nationality, game.manager.style, game.manager.stats.youth, game.manager.points], ['Sam de Vries', 'Dutch', 'talent', 6, 0]);
  assert.equal(game.fantasyRoster.find(item => item.type === 'TEAM PRINCIPAL').name, 'Sam de Vries');
});

test('you can use 75 points at the start and no more', () => {
  const game = freshGame();
  game.chooseManagerStyle('allrounder'); game.chooseManagerStart(75);
  assert.equal(m.totalPoints(game.managerDraft.stats), 75);
  game.changeManagerStat('board', 1);
  assert.equal(m.totalPoints(game.managerDraft.stats), 75);
  game.changeManagerStat('board', -1); game.changeManagerStat('youth', 1);
  assert.equal(m.totalPoints(game.managerDraft.stats), 75);
});

test('a career without a manager, and one with an average manager, play the same', () => {
  const old = newCareer('Williams', 5), average = withStats(5);
  average.careerSaveId = old.careerSaveId;
  for (const game of [old, average]) { startNextRace(game, true); if (game.liveRaceActive) game.finishRace(); }
  const order = game => [...game.completedRaces[0].results, ...game.completedRaces[0].fantasyResults].map(row => `${row.name} ${row.position}`);
  assert.deepEqual(order(average), order(old));
  assert.deepEqual(average.driverMorale, old.driverMorale);
});

test('an older career can make its manager once', () => {
  const game = newCareer('Williams', 5);
  assert.equal(game.manager, null);
  game.openManagerMaker();
  assert.equal(game.makingManager(), true);
  game.managerDraft.name = 'Sam de Vries';
  game.finishManager();
  assert.deepEqual([game.makingManager(), game.manager.name, game.careerStarted, game.managerReady], [false, 'Sam de Vries', true, false]);
  game.openManagerMaker();
  assert.equal(game.makingManager(), false);
});

test('the stats work in the game', () => {
  const best = withStats(10), worst = withStats(0);
  worst.careerSaveId = best.careerSaveId;
  const driver = best.fantasyDriverAssets[0].name, target = best.careerDriverMarket[0];
  assert.ok(best.driverRenewalDemandFor(driver) <= worst.driverRenewalDemandFor(driver));
  assert.ok(best.marketDemandEstimate(target) < worst.marketDemandEstimate(target));
  worst.sponsorOfferSequence = best.sponsorOfferSequence;
  assert.ok(best.makeSponsorOffer('title').basePayment > worst.makeSponsorOffer('title').basePayment);
  const part = { risk: 'normal', tested: false, failedTests: 0, headStart: 0 };
  const risk = Object.keys(loadTs('src/app/domain/car-parts.ts').PART_RISKS)[0];
  assert.ok(best.partFailurePercent({ ...part, risk }) < worst.partFailurePercent({ ...part, risk }));
  assert.ok(best.boardPenalty(10) < 10 && worst.boardPenalty(10) > 10);
  const steps = game => Array.from({ length: 300 }, (_, round) => game.youthStep('A junior', round)).reduce((sum, step) => sum + step, 0);
  assert.ok(steps(best) > 50 && steps(worst) < -50);
  for (const game of [best, worst]) { game.careerBudget = 50_000_000; game.scoutDriver(game.careerDriverMarket[0]); }
  const quality = game => Object.values(game.driverScoutReports)[0].scoutQuality;
  assert.ok(quality(best) > quality(worst));
});

test('setup work and rain calls get better with the stat', () => {
  const setup = loadTs('src/app/domain/car-setup.ts'), weather = loadTs('src/app/domain/race-weather.ts');
  const runs = [{ laps: 20, programme: 'setup' }];
  assert.equal(setup.setupKnowledge(runs, 84, 1), setup.setupKnowledge(runs, 84));
  assert.ok(setup.setupKnowledge(runs, 84, 1.25) > setup.setupKnowledge(runs, 84, 0.75));
  const dice = seed => () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const sky = '0'.repeat(20) + '2'.repeat(30);
  const right = skill => Array.from({ length: 400 }, (_, i) => weather.weatherCalls(dice(i * 31 + 5), sky, 50, skill)).filter(calls => calls.some(call => call.at === 21 && call.sky === 2)).length;
  assert.ok(right(1) > right(0) && right(0) > right(-1));
});

test('a finished season pays points once, and you choose where they go', () => {
  const game = withStats(3);
  game.completedRaces = [{ round: 1, name: 'Test', results: [], fantasyResults: [{ name: game.fantasyDriverAssets[0].name, position: 1, points: 25, status: 'Finished' }], fantasyPoints: 25, winner: game.fantasyDriverAssets[0].name }];
  assert.ok(!game.managerRules().find(rule => rule.key === 'finish').state.includes('Done'));
  game.awardManagerPoints();
  const earned = game.manager.seasons[0].earned;
  assert.ok(earned >= 3, 'finishing and winning a race');
  assert.equal(game.manager.points, earned);
  assert.ok(game.careerMail.some(mail => /points/.test(mail.subject)));
  game.awardManagerPoints();
  assert.equal(game.manager.points, earned, 'only once a season');
  game.spendManagerPoint('youth');
  assert.deepEqual([game.manager.points, game.manager.stats.youth, game.manager.spent.youth], [earned - 1, 4, 1]);
  game.manager.stats.board = 10; game.spendManagerPoint('board');
  assert.deepEqual([game.manager.points, game.manager.stats.board], [earned - 1, 10]);
  game.manager.points = 0; game.spendManagerPoint('youth');
  assert.equal(game.manager.stats.youth, 4, 'nothing left to spend');
});

test('the manager is saved, and an older save has none', () => {
  const game = withStats(4);
  Object.assign(game.manager, { points: 2, seasons: [{ year: 2026, earned: 4, rules: ['finish', 'target'] }] });
  saveForReal(game);
  assert.deepEqual(reopen(game).manager, game.manager);
  const old = newCareer('Williams', 5);
  saveForReal(old);
  assert.equal(reopen(old).manager, null);
});

test('every other team has a principal with ten stats, and a new one after a change', () => {
  const game = newCareer('Williams', 5);
  for (const team of game.constructors) {
    const principal = game.principalOf(team.name);
    assert.ok(principal.name && Object.keys(principal.stats).length === 10, team.name);
  }
  assert.equal(game.principalOf('Mercedes').name, 'Toto Wolff');
  game.constructorEvolutionHistory.push({ year: 2026, team: 'Haas', type: 'principal', from: 'Ayao Komatsu', to: 'Ross Brawn', impact: '' });
  assert.equal(game.principalOf('Haas').name, 'Ross Brawn');
  assert.ok(m.totalPoints(game.principalOf('Haas').stats) > m.totalPoints(m.principalStats('Ayao Komatsu', 82)));
  assert.equal(game.managerStatOf('Williams', 'people'), 5, 'your own team has you');
  assert.equal(game.managerStatOf('Mercedes', 'sponsors'), game.principalOf('Mercedes').stats.sponsors);
  assert.equal(game.managerStatOf('Free Agent', 'people'), 5);
});

test('nobody leads two teams at once', () => {
  const game = newCareer('Williams', 5);
  for (let year = 2026; year < 2056; year++) { game.seasonYear = year; game.processConstructorEvolution(); }
  const changes = game.constructorEvolutionHistory.filter(item => item.type === 'principal');
  assert.ok(changes.length, 'some teams changed their principal');
  assert.ok(changes.every(item => item.from !== 'Current team principal'));
  const names = game.constructors.filter(team => team.name !== 'Williams').map(team => game.principalOf(team.name).name);
  assert.equal(new Set(names).size, names.length);
});

test('You is the first view of Your job, unless the board waits for an answer', () => {
  const game = withStats(5), html = appTemplate();
  game.navigateDock('team', 'careerLegacy');
  assert.equal(game.jobView(), 'you');
  assert.equal(game.pageHero().title, 'Sam de Vries');
  assert.match(game.pageHero().sub, /All-rounder\. Team principal of Williams since 2026\./);
  game.openJobView('board');
  assert.equal(game.jobView(), 'board');
  game.investorOfferStatus = 'pending';
  game.navigateDock('team', 'careerLegacy');
  assert.equal(game.jobView(), 'board');
  assert.match(html, /openJobView\('you'\)/);
  const old = newCareer('Williams', 5);
  old.openJobView('you');
  assert.equal(old.pageHero().title, 'Who are you?');
});

test('your career adds up over the seasons', () => {
  const game = withStats(5), name = game.fantasyDriverAssets[0].name;
  game.careerSeasonHistory = [{ year: 2025, racesCompleted: 2, teamPoints: 0, budgetAtFinish: 0, finalPosition: 4, driverLineup: [name], raceResults: [
    { round: 1, name: 'A', winner: name, teamPoints: 25, driverResults: [{ name, position: 1, points: 25, status: 'Finished' }] },
    { round: 2, name: 'B', winner: 'X', teamPoints: 0, driverResults: [{ name, position: 3, points: 0, status: 'Finished' }, { name: 'X', position: 1, points: 25, status: 'Finished' }] }] }];
  game.completedRaces = [{ round: 1, name: 'C', results: [], fantasyResults: [{ name, position: 0, points: 0, status: 'DNF' }], fantasyPoints: 0, winner: 'X' }];
  const facts = Object.fromEntries(game.managerCareer().facts.map(fact => [fact.name, fact.value]));
  assert.deepEqual(facts, { Seasons: '2', Races: '3', Wins: '1', Podiums: '2', 'Best finish': 'P1', 'Best season': 'P4' });
  assert.deepEqual(game.managerCareer().teams, ['Williams, 2026 to now']);
});

test('the team profile shows who leads the team, with ten stats', () => {
  const game = withStats(7);
  game.openTeamProfile('Ferrari');
  const { principal } = game.teamProfileView();
  assert.deepEqual([principal.name, principal.about], ['Fred Vasseur', 'Talent builder, strongest in youth, driver coaching and scouting']);
  assert.deepEqual(principal.stats.map(stat => [stat.name, stat.value]), m.MANAGER_STATS.map(stat => [stat.name, game.principalOf('Ferrari').stats[stat.key]]));
  game.openTeamProfile('Williams');
  assert.equal(game.teamProfileView().principal.name, 'Sam de Vries', 'your own team has you');
  game.manager = null;
  assert.equal(game.teamProfileView().principal, null, 'a career without a manager shows nobody');
  assert.match(require('node:fs').readFileSync('src/app/profiles/team-profile.component.html', 'utf8'), /aria-label="Team principal" \*ngIf="team\.principal as principal"/);
});
