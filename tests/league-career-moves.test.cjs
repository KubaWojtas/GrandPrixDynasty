// Moving between leagues in the real game: job offers, the step to F1 and back, and being fired.
const test = require('node:test');
const assert = require('node:assert/strict');
const { newLeagueCareer, newCareer, loadDomain, saveForReal, reopen } = require('./helpers/real-game.cjs');
const { LEAGUES } = loadDomain('leagues');

const offer = (league, team, more = {}) => ({ league, team, kind: 'up', salary: 3_000_000, years: 3, asked: '', ...more });
/** Plays the season and opens the winter with exactly these offers. */
function winterWith(game, offers) {
  game.simulateFullSeason();
  game.beginCareerOffseason();
  Object.assign(game.leagueState, { offers, fired: false });
  return game;
}
/** Before the last race the game waits until you decide about contracts that end. */
function playF1Season(game) {
  game.simulateFullSeason();
  for (const driver of game.undecidedDriverContracts()) game.toggleDriverDeparture(driver);
  game.simulateFullSeason();
}
const inTheGrid = game => new Set(game.constructors.flatMap(team => team.name === game.selectedCareerConstructorName ? game.fantasyDriverAssets.map(asset => asset.name) : team.drivers.map(driver => driver.name)));

test('an offer from F1 takes your whole career to F1, and F2 goes on without you', () => {
  const game = winterWith(newLeagueCareer('DAMS', 3), [offer('F1', 'Haas')]);
  const saveId = game.careerSaveId, cars = game.leagueState.f1.teams.length;
  assert.equal(game.dockNextStep().key, 'league-offer');
  game.runDockNextStep();
  assert.equal(game.leagueView(), 'offer');
  game.signLeagueOffer('Haas');
  game.advanceCareerDays(60);
  assert.equal(game.lowerLeague, false);
  assert.equal(game.selectedCareerConstructorName, 'Haas');
  assert.equal(game.seasonYear, 2028);
  assert.equal(game.constructors.length, cars);
  assert.equal(game.calendar.length, 24);
  assert.equal(game.careerSaveId, saveId);
  assert.equal(game.managerAnnualSalary, 3_000_000);
  assert.equal(game.currentRegulation.year, 2028);
  assert.ok(game.careerBudget > 5_000_000);
  assert.ok(Object.keys(game.staffRoster).length > 0);
  assert.equal(game.careerSeasonHistory.length, 0, 'F2 tables must not count as F1 results');
  assert.equal(game.pastLeagueSeasons.length, 1);
  assert.ok(game.careerCalendarDateIso.startsWith('2028'));
  const parked = new Set(game.parkedLeagues.others.flatMap(league => league.drivers.map(driver => driver.name)));
  assert.equal(inTheGrid(game).size, cars * 2);
  assert.deepEqual([...inTheGrid(game), ...game.careerDriverMarket.map(driver => driver.name)].filter(name => parked.has(name)), [], 'nobody is in F1 and in F2');

  const ratings = game.constructors.map(team => [team.name, team.rating, team.drivers.map(driver => driver.name)]);
  saveForReal(game);
  const again = reopen(game);
  assert.deepEqual(again.parkedLeagues, game.parkedLeagues);
  assert.deepEqual(again.constructors.map(team => [team.name, team.rating, team.drivers.map(driver => driver.name)]), ratings);
  assert.equal(again.pastLeagueSeasons.length, 1);

  playF1Season(game);
  assert.equal(game.completedRaces.length, 24);
  assert.equal(game.parkedLeagues.others.find(league => league.id === 'F2').races.length, 14, 'F2 raced as well');
  if (game.careerDismissed) return;
  game.beginCareerOffseason();
  // The staff can disagree in the winter too, and then time waits for an answer.
  for (let day = 0; day < 40 && game.seasonYear === 2028; day++) { game.resolveDepartmentDispute('balanced'); game.advanceCareerDays(1); }
  if (game.careerDismissed) return;
  assert.equal(game.seasonYear, 2029);
  assert.ok(game.parkedLeagues.tables.some(table => table.year === 2028));
  assert.equal(game.parkedLeagues.others.find(league => league.id === 'F2').drivers.filter(driver => driver.team).length, 22);
  const below = new Set(game.parkedLeagues.others.flatMap(league => league.drivers.map(driver => driver.name)));
  assert.deepEqual([...inTheGrid(game), ...game.careerDriverMarket.map(driver => driver.name)].filter(name => below.has(name)), []);
});

test('saying no costs nothing, and an offer without an answer runs out after a week', () => {
  const game = winterWith(newLeagueCareer('DAMS', 3), [offer('F1', 'Haas'), offer('F2', 'Trident')]);
  const reputation = game.leagueState.reputation;
  game.declineLeagueOffer('Haas');
  assert.deepEqual(game.leagueState.offers.map(row => row.team), ['Trident']);
  assert.equal(game.leagueState.reputation, reputation);
  game.advanceCareerDays(6);
  assert.equal(game.leagueState.offers.length, 1);
  game.advanceCareerDays(2);
  assert.equal(game.leagueState.offers.length, 0);
  game.advanceCareerDays(60);
  assert.equal(game.leagueState.team, 'DAMS');
});

test('a move inside F2 puts you in charge of the other team with its drivers and money', () => {
  const game = winterWith(newLeagueCareer('DAMS', 3), [offer('F2', 'Trident', { kind: 'own', salary: 260_000, years: 2 })]);
  game.signLeagueOffer('Trident');
  game.advanceCareerDays(60);
  const state = game.leagueState;
  assert.equal(state.team, 'Trident');
  assert.equal(game.selectedCareerConstructorName, 'Trident');
  assert.equal(state.salary, 260_000);
  assert.equal(state.contract.until, 2029);
  assert.deepEqual(game.fantasyDriverAssets.map(asset => asset.name).sort(), state.drivers.filter(driver => driver.team === 'Trident').map(driver => driver.name).sort());
  assert.equal(game.careerBudget, state.budget);
  game.simulateFullSeason();
  assert.equal(game.completedRaces.length, 14);
  assert.equal(game.careerSeasonHistory.length, 1);
});

test('a manager who is fired in F2 chooses another team, or gets one when the winter ends', () => {
  const game = newLeagueCareer('DAMS', 3);
  game.leagueState.misses = 2;
  game.leagueState.goals = [{ key: 'place', place: 0 }];
  game.simulateFullSeason();
  game.beginCareerOffseason();
  assert.equal(game.leagueState.fired, true);
  assert.ok(game.leagueState.offers.length >= 2);
  assert.equal(game.dockNextStep().label, 'Find a new team');
  game.declineLeagueOffer(game.leagueState.offers[0].team);
  assert.ok(game.leagueState.offers.length >= 2, 'without a team you cannot say no');
  game.advanceCareerDays(60);
  assert.notEqual(game.leagueState.team, 'DAMS');
  assert.equal(game.leagueState.fired, false);
  assert.equal(game.seasonYear, 2028);
});

test('an F1 manager without a job can go on in F2, and the F1 teams stay as they were', () => {
  const game = newCareer('Williams', 4, 2027, true);
  playF1Season(game);
  game.careerDismissed = true;
  game.generateManagerJobOffers(true);
  const below = game.managerJobOffers.filter(row => row.league);
  assert.ok(below.length >= 1);
  assert.ok(game.managerJobOffers.some(row => !row.league), 'F1 teams still ask as well');
  assert.ok(below.every(row => LEAGUES[row.league].teams.some(team => team.name === row.team)));
  const grid = [...inTheGrid(game)].sort();
  game.acceptManagerJobOffer(below[0].id);
  assert.equal(game.lowerLeague, true);
  assert.equal(game.leagueState.team, below[0].team);
  assert.equal(game.seasonYear, 2028);
  assert.equal(game.careerDismissed, false);
  assert.deepEqual(game.leagueState.f1.teams.flatMap(team => team.drivers.map(driver => driver.name)).sort(), grid);
  assert.equal(game.pastLeagueSeasons.length, 1);
  saveForReal(game);
  assert.deepEqual(reopen(game).leagueState, game.leagueState);
  game.simulateFullSeason();
  assert.equal(game.completedRaces.length, 14);
  assert.equal(game.leagueState.f1.races.length, 24);
});

test('the winter page shows the moves, and you can give the open seat to somebody else', () => {
  const game = winterWith(newLeagueCareer('DAMS', 3), []);
  for (const driver of game.leagueState.drivers.filter(row => row.team === 'DAMS')) Object.assign(driver, { until: 2027, age: 30 });
  game.advanceCareerDays(60);
  assert.equal(game.leagueView(), 'winter');
  const { options } = game.leagueState.openSeat, budget = game.careerBudget;
  assert.ok(game.leagueWinter().columns.length >= 2);
  assert.ok(game.leagueState.drivers.find(driver => driver.name === options[0]).team === 'DAMS');
  game.navigateDock('hq', 'career');
  // Tense drivers bring their own question for the calendar, which comes first.
  game.driverRivalry = 0;
  assert.equal(game.dockNextStep().key, 'league-seat');
  const [was, now] = [options[0], options[2] ?? options[1]].map(name => game.leagueState.drivers.find(driver => driver.name === name)), brings = driver => Math.max(0, -driver.pay);
  game.chooseLeagueSeat(now.name);
  assert.ok(game.fantasyDriverAssets.some(asset => asset.name === now.name));
  assert.ok(!game.fantasyDriverAssets.some(asset => asset.name === was.name));
  assert.equal(game.careerBudget, budget - brings(was) + brings(now));
  assert.equal(game.leagueState.openSeat, null);
});

test('a job in F2 that you signed during the season is still there after a reload', () => {
  const game = newCareer('Williams', 4, 2027, true);
  game.careerDismissed = true;
  game.generateManagerJobOffers(true);
  const job = game.managerJobOffers.find(row => row.league);
  game.acceptManagerJobOffer(job.id);
  assert.equal(game.pendingManagerTakeover.league, 'F2');
  saveForReal(game);
  assert.deepEqual(reopen(game).pendingManagerTakeover, game.pendingManagerTakeover);
});

test('new drivers keep coming to F1 when earlier F2 graduates are still on the market', () => {
  const game = newCareer('Williams', 4, 2027, true);
  const young = ['Aa Bb', 'Cc Dd', 'Ee Ff'].map(name => ({ name, rating: 75, potential: 80, age: 21 }));
  game.addLeagueGraduates(young);
  assert.equal(game.generateSeasonRookies(2027).length, 0, 'they take the places of this winter');
  assert.equal(game.generateSeasonRookies(2028).length, 3);
});

test('the winter page promises money only when your driver left the team you still work for', () => {
  const game = winterWith(newLeagueCareer('DAMS', 3), []);
  game.advanceCareerDays(60);
  game.leagueState.moves.rows = [{ name: 'Ana Test', from: 'DAMS', fromLeague: 'F2', to: 'Haas', toLeague: 'F1', kind: 'up', tag: 'yours', place: 1 }];
  assert.match(game.leagueWinterHero().sub, /You get/);
  game.leagueState.since = game.seasonYear;
  assert.doesNotMatch(game.leagueWinterHero().sub, /You get/);
});

test('seasons in F2 are in a driver\'s history, but do not count as F1 titles, wins or points', () => {
  const game = winterWith(newLeagueCareer('DAMS', 3), [offer('F1', 'Haas')]);
  const champion = game.driverStandings[0].name;
  game.signLeagueOffer('Haas');
  game.advanceCareerDays(60);
  assert.equal(game.lowerLeague, false);
  const profile = game.driverProfileFor(champion), text = [...profile.moments.map(moment => moment.text), ...profile.biography].join(' ');
  assert.equal(profile.history.find(row => row.year === 2027).league, 'F2');
  assert.equal(profile.f1Seasons, 0);
  assert.deepEqual(profile.totals, { titles: 0, wins: 0, points: 0 });
  assert.doesNotMatch(text, /World champion|Formula 1 debut|race wins? since/);
});

test('every F1 driver has a birthday in the winter you leave F1', () => {
  const game = newCareer('Williams', 4, 2027, true);
  playF1Season(game);
  game.careerDismissed = true;
  game.generateManagerJobOffers(true);
  const ages = Object.fromEntries([...inTheGrid(game)].map(name => [name, game.driverCareerProfile(name).age]));
  game.acceptManagerJobOffer(game.managerJobOffers.find(row => row.league).id);
  for (const driver of game.leagueState.f1.teams.flatMap(team => team.drivers)) assert.equal(driver.age, ages[driver.name] + 1, driver.name);
});
