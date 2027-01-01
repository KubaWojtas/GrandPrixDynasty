// A career that starts without a team, in the real game: waiting, signing in every league, and taking over a team during the season.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { freshGame, reopen, saveForReal, loadDomain, browserStore } = require('./helpers/real-game.cjs');
const { goalPlace, rankOf, quickTable, f1Table, seatsOf, ownerMoney } = loadDomain('league-seasons');

/** You with this many stat points, looking for a team. */
function searching(points, seed = 7) {
  const game = freshGame(), realRandom = Math.random;
  let state = seed;
  Math.random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  game.save = () => {};
  game.managerDraft = { ...game.managerDraft, name: 'Robin Vale' };
  game.chooseManagerStart(points);
  game.finishManager();
  try { game.startWithoutTeam(); } finally { Math.random = realRandom; }
  return game;
}
const waitUntil = (game, day) => { while (game.careerCalendarDateIso < day) game.waitWithoutTeam(); return game; };
/** Puts one offer on the table, so a test decides where it goes. */
function offered(game, league, team) {
  game.freeAgent.offers = [{ league, team, kind: 'own', salary: 200_000, years: 2, asked: '', stat: 'setup', until: '2027-12-31', open: false }];
  return game;
}

test('you start in February without a team, with your own name and offers', () => {
  const game = searching(50);
  assert.equal(game.careerStarted, false);
  assert.equal(game.makingManager(), false);
  assert.equal(game.manager.name, 'Robin Vale');
  assert.equal(game.careerCalendarDateIso, '2027-02-01');
  const view = game.freeAgentView();
  assert.equal(view.reputation, 35);
  assert.match(view.title, /^No team\. (One offer|Two offers|Three offers)\.$/);
  assert.deepEqual(view.leagues.map(row => row.league), ['F4', 'F3', 'F2', 'F1']);
  assert.deepEqual(view.leagues.map(row => row.open), [true, true, false, false]);
  assert.equal(view.leagues[2].text, '5 points short');
  assert.ok(game.careerMail.length > 0);
});

test('opening the inbox reads the letters', () => {
  const game = searching(50);
  assert.ok(game.unreadMailCount > 0);
  game.openFreeAgentPage('inbox');
  assert.equal(game.unreadMailCount, 0);
});

test('the search is saved and opens again where you were', () => {
  const game = searching(50);
  waitUntil(game, '2027-02-20');
  game.askFreeContacts();
  assert.ok(saveForReal(game) > 0);
  const again = reopen(game);
  assert.deepEqual(again.freeAgent, game.freeAgent);
  assert.equal(again.careerCalendarDateIso, game.careerCalendarDateIso);
  assert.equal(again.manager.name, 'Robin Vale');
  assert.equal(again.careerSaveId, game.careerSaveId);
  assert.equal(again.careerStarted, false);
  again.leaveHomeScreen();
  assert.equal(again.makingManager(), false);
  assert.deepEqual(again.freeAgentView(), game.freeAgentView());
});

for (const [league, team, rounds] of [['F4', 'Trident', 7], ['F3', 'DAMS', 10], ['F2', 'Hitech', 14]]) {
  test(`you sign in ${league} before the season and race it from the first round`, () => {
    const game = offered(searching(50), league, team);
    game.signFreeOffer(league, team);
    assert.equal(game.freeAgent, null);
    assert.equal(game.careerStarted, true);
    assert.equal(game.lowerLeague, true);
    assert.equal(game.selectedCareerConstructorName, team);
    assert.equal(game.manager.name, 'Robin Vale');
    assert.equal(game.leagueState.reputation, 35);
    assert.equal(game.leagueState.salary, 200_000);
    assert.equal(game.careerCalendarDateIso, '2027-02-01');
    assert.equal(game.careerBudget, game.leagueState.budget);
    game.simulateFullSeason();
    assert.equal(game.completedRaces.length, rounds);
  });
}

test('a backup, a cloud save and the search key work without a team', () => {
  const game = searching(50), uploads = [];
  // The browser holds an older save: with a full storage it stays behind.
  saveForReal(game);
  game.waitWithoutTeam();
  const backup = JSON.parse(game.currentSaveText());
  assert.equal(backup.careerCalendarDateIso, '2027-02-02');
  assert.ok(backup.freeAgent);

  game.cloudToken = 'token'; game.cloudBusy = false;
  game.http = { post: (url, body) => { uploads.push(body); return { subscribe() {} }; } };
  game.saveCareerToCloud();
  assert.equal(uploads.length, 1, game.cloudMessage);
  assert.ok(uploads[0].payload.freeAgent);
  assert.equal(uploads[0].name, 'No team');

  const page = fs.readFileSync(path.join(__dirname, '../src/app/pages/account-dialog.component.html'), 'utf8');
  assert.match(page, /exportCareerSave\(\)" \[disabled\]="!g\.careerStarted && !g\.freeAgent"/);
  const app = fs.readFileSync(path.join(__dirname, '../src/app/app.component.ts'), 'utf8');
  assert.match(app, /event\.key === '\/' && !typing && \(this\.careerStarted \|\| this\.freeAgent\)/);
});

test('you sign in F1, and the other leagues race on', () => {
  const game = offered(searching(75), 'F1', 'Cadillac');
  game.signFreeOffer('F1', 'Cadillac');
  assert.equal(game.lowerLeague, false);
  assert.equal(game.selectedCareerConstructorName, 'Cadillac');
  assert.equal(game.managerAnnualSalary, 200_000);
  assert.equal(game.parkedLeagues.others.length, 3);
  assert.equal(game.freeAgent, null);
  saveForReal(game);
  const again = reopen(game);
  assert.equal(again.freeAgent, null);
  assert.equal(again.selectedCareerConstructorName, 'Cadillac');
});

test('a team in the middle of its season keeps its points, and pays you for the rest', () => {
  const game = waitUntil(searching(75), '2027-06-28'), { world } = game.freeAgent;
  const grid = world.others.find(row => row.id === 'F2'), before = quickTable(grid), raced = grid.races.length, rating = grid.teams.find(row => row.name === 'Hitech').rating;
  assert.ok(raced >= 4 && raced < 12, `${raced} rounds`);
  offered(game, 'F2', 'Hitech');
  game.signFreeOffer('F2', 'Hitech');
  assert.equal(game.completedRaces.length, raced);
  assert.equal(game.nextRound, raced + 1);
  const points = rows => Object.fromEntries(rows.map(row => [row.name, row.points]));
  assert.deepEqual(points(game.constructorStandings.concat(game.championshipStandings.filter(row => row.fantasy).map(row => ({ name: 'Hitech', points: row.points })))), points(before.teams));
  assert.deepEqual(points(game.driverStandings), points(before.drivers));
  const state = game.leagueState, place = before.teams.findIndex(row => row.name === 'Hitech') + 1, left = (14 - raced) / 14;
  assert.ok(Math.abs(game.careerBudget - state.budget) < 5);
  assert.ok(state.budget < (ownerMoney(rating, 'F2') + 1_500_000) * left && state.budget > ownerMoney(rating, 'F2') * left * 0.9);
  assert.equal(state.goals.find(goal => goal.key === 'place').place, Math.max(goalPlace(rankOf(state)), place - 1));
  assert.equal(state.misses, -1, 'the first months are not held against you');
  assert.ok(game.careerMail.some(mail => /after round/.test(mail.body)));
  assert.equal(seatsOf(state).length, 2);

  saveForReal(game);
  const again = reopen(game);
  assert.deepEqual(points(again.driverStandings), points(before.drivers));
  // One team in four runs out of money, so this season is raced without the effect of driver traits.
  game.traitEdge = () => 0;
  game.simulateFullSeason();
  assert.equal(game.completedRaces.length, 14);
  assert.ok(!state.broke, 'the money lasts');
  game.beginCareerOffseason();
  game.advanceCareerDays(80);
  assert.equal(game.seasonYear, 2028);
  assert.equal(game.completedRaces.length, 0);
});

test('an F1 team in the middle of its season keeps its points too', () => {
  const game = waitUntil(searching(75), '2027-07-12'), before = f1Table(game.freeAgent.world), raced = game.freeAgent.world.f1.races.length;
  offered(game, 'F1', 'Haas');
  game.signFreeOffer('F1', 'Haas');
  assert.equal(game.completedRaces.length, raced);
  const own = game.championshipStandings.find(row => row.fantasy);
  assert.equal(own.points, before.teams.find(row => row.name === 'Haas').points);
  assert.deepEqual(game.driverStandings.slice(0, 5).map(row => row.points), before.drivers.slice(0, 5).map(row => row.points));
  const money = game.careerBudget;
  saveForReal(game);
  assert.equal(reopen(game).careerBudget, money, 'old rounds are not paid again');
  assert.ok(Object.values(game.driverContracts).every(contract => contract.racesRemaining === 24 - raced));
  const plans = Object.values(game.rivalTeamProfiles).filter(profile => profile.plan?.length);
  assert.ok(plans.some(profile => profile.plan.length < profile.planSize), 'rivals do not bring their old parts again');
  // Before the last race the game waits until you decide about contracts that end.
  game.simulateFullSeason();
  for (const driver of game.undecidedDriverContracts()) game.toggleDriverDeparture(driver);
  game.simulateFullSeason();
  assert.equal(game.completedRaces.length, 24);
});

test('wins from before you came do not make you a better manager', () => {
  const game = waitUntil(searching(75), '2027-07-12'), { world } = game.freeAgent;
  const winner = world.f1.races[0].results[0].team;
  offered(game, 'F1', winner);
  game.signFreeOffer('F1', winner);
  assert.ok(game.completedRaces[0].fantasyResults.some(row => row.position === 1));
  assert.equal(game.managerRules().find(rule => rule.key === 'race').met, false);
});

test('without a team for a whole season the year goes on, and you can still sign', () => {
  const game = waitUntil(searching(20), '2027-03-15');
  assert.equal(game.freeAgentView().canSitOut, true);
  game.sitOutSeason();
  assert.equal(game.seasonYear, 2028);
  assert.equal(game.careerCalendarDateIso, '2028-02-01');
  const offer = game.freeAgent.offers[0];
  game.signFreeOffer(offer.league, offer.team);
  assert.equal(game.seasonYear, 2028);
  game.simulateFullSeason();
  assert.ok(game.seasonComplete);
});

test('waiting until the end of the year also brings the next one', () => {
  const game = searching(20);
  for (let i = 0; i < 500 && game.seasonYear === 2027; i++) game.waitWithoutTeam();
  assert.equal(game.seasonYear, 2028);
});

test('asking for more money works once for each offer', () => {
  const game = searching(50), offer = game.freeAgent.offers[0], before = offer.salary;
  game.askMoreForFreeOffer(offer.league, offer.team);
  assert.ok(['yes', 'no'].includes(offer.asked));
  assert.equal(offer.salary > before, offer.asked === 'yes');
  const after = offer.salary;
  game.askMoreForFreeOffer(offer.league, offer.team);
  assert.equal(offer.salary, after);
});

test('a new search replaces the career in this browser only when it starts', () => {
  const old = searching(50);
  saveForReal(old);
  const game = freshGame();
  game.replacingCareer = true; game.careerResetInProgress = true; game.careerPutAway = 'none';
  game.managerDraft = { ...game.managerDraft, name: 'Kim Noor' };
  game.finishManager();
  game.startWithoutTeam();
  assert.equal(game.replacingCareer, false);
  assert.equal(JSON.parse(browserStore.get('f1-draft-race-v2')).manager.name, 'Kim Noor');
});
