const test = require('node:test');
const assert = require('node:assert/strict');
const { newCareer, freshGame, startNextRace, saveForReal, reopen } = require('./helpers/real-game.cjs');
const { appTemplate } = require('./helpers/app-template.cjs');
const { loadTs } = require('./helpers/load-ts.cjs');
const own = loadTs('src/app/domain/own-team.ts');

/** A career with a new team, made on the screen "Build your team". The seed fixes its luck. */
const ownCareer = ({ name = 'Polder Racing', engine = 'Honda', seed = 7, year = 2027, picks } = {}) => {
  const game = freshGame();
  const random = Math.random;
  let state = seed;
  Math.random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  try {
    game.leaveHomeScreen(); game.managerDraft.name = 'Sam de Vries'; game.finishManager();
    game.chooseStartSeason(year);
    game.openTeamMaker();
    Object.assign(game.ownTeamDraft, { name, engine });
    if (picks) picks(game);
    game.startOwnTeam();
  } finally { Math.random = random; }
  game.save = () => {};
  game.sprintsFrom = 9999;
  return game;
};

test('every engine has a price, and more power costs more', () => {
  assert.deepEqual(own.ownTeamEngines().map(item => [item.name, item.power, item.price]), [
    ['Mercedes', 92, 16_000_000], ['Ferrari', 89, 13_000_000], ['Honda', 88, 12_000_000], ['Red Bull Ford', 87, 11_000_000], ['Audi', 84, 8_000_000]]);
  const ratings = own.ownTeamEngines().map(item => own.ownCarRating(item.name));
  assert.deepEqual(ratings, [...ratings].sort((a, b) => b - a));
  assert.ok(ratings[0] > ratings[4] && ratings[0] < 76, 'also with the best engine the new car is the slowest');
});

test('a team name must be new, short and safe to use', () => {
  const taken = ['Ferrari', 'McLaren'];
  assert.equal(own.ownTeamNameProblem(' Polder  Racing ', taken), '');
  for (const name of ['', '   ', 'ferrari', 'A|B', 'Free Agent', 'constructor', '__proto__', 'x'.repeat(25)]) assert.ok(own.ownTeamNameProblem(name, taken), name);
});

test('a new team joins as the twelfth team, with the drivers and engine you chose', () => {
  let agents;
  const game = ownCareer({ picks: item => { agents = item.ownTeamAgents(); item.chooseOwnDriver(0, agents[2].name); item.chooseOwnDriver(1, agents[2].name); } });
  assert.equal(game.careerStarted, true);
  assert.equal(game.constructors.length, 12);
  assert.equal(game.selectedCareerConstructorName, 'Polder Racing');
  assert.deepEqual(game.fantasyDriverAssets.map(item => item.name), [agents[2].name, agents[1].name], 'one driver cannot have two cars');
  assert.ok(!game.careerDriverMarket.some(item => item.name === agents[2].name && item.currentTeam === 'Free Agent'), 'your drivers are no longer free');
  assert.ok(game.careerDriverMarket.some(item => item.name === agents[0].name && item.currentTeam === 'Free Agent'), 'the driver you left is still free');
  assert.equal(game.engineSupplierOf('Polder Racing'), 'Honda');
  assert.equal(game.manager.name, 'Sam de Vries');
  const cost = 12_000_000 + agents[1].signingBonus + agents[2].signingBonus;
  assert.equal(game.careerBudget, 40_000_000 - cost);
  assert.equal(game.careerTransactions.length, 3, 'the costs are in the transactions');
});

test('an own team cannot start with a name that is taken', () => {
  const game = ownCareer({ name: 'Ferrari' });
  assert.equal(game.careerStarted, false);
  assert.ok(game.ownTeamProblem);
  assert.equal(game.constructors.length, 11);
});

test('24 cars qualify and race, and seven drop out in each of the first two parts', () => {
  const game = ownCareer();
  let sizes;
  const { simulateRace } = game;
  game.simulateRace = function (...args) { sizes = [this.q1Results.length, this.q2Results.length, this.q3Results.length]; return simulateRace.apply(this, args); };
  startNextRace(game, true);
  assert.deepEqual(sizes, [24, 17, 10]);
  const race = game.completedRaces[0], cars = [...race.results, ...race.fantasyResults];
  assert.equal(cars.length, 24);
  assert.equal(new Set(cars.map(car => car.name)).size, 24);
  assert.deepEqual(cars.map(car => car.position).sort((a, b) => a - b), Array.from({ length: 24 }, (_, i) => i + 1));
});

test('the new team comes back from a save', () => {
  const game = ownCareer({ engine: 'Audi' });
  startNextRace(game, true);
  saveForReal(game);
  const again = reopen(game);
  assert.equal(again.constructors.length, 12);
  assert.deepEqual(again.ownTeam, game.ownTeam);
  assert.equal(again.engineSupplierOf('Polder Racing'), 'Audi');
  assert.equal(again.selectedCareerConstructor.color, game.selectedCareerConstructor.color);
  assert.deepEqual(again.fantasyDriverAssets.map(item => item.name), game.fantasyDriverAssets.map(item => item.name));
  assert.equal(again.managedTeamRating(again.selectedCareerConstructor.rating), game.managedTeamRating(game.selectedCareerConstructor.rating));
});

test('a career with an existing team still has eleven teams', () => {
  const game = newCareer('Haas', 5);
  assert.equal(game.ownTeam, null);
  assert.equal(game.constructors.length, 11);
});

test('going back to the team picker takes the new team off the grid', () => {
  const game = ownCareer();
  game.returnToCareerSelection();
  assert.equal(game.ownTeam, null);
  assert.equal(game.constructors.length, 11);
});

test('the new team stays on the grid with a new principal when you leave it', () => {
  const game = ownCareer();
  game.seasonYear = 2028;
  game.applyManagerTakeover({ team: 'Haas', previousTeam: 'Polder Racing', wasDismissed: false, objective: 'top10', annualSalary: 1_500_000, years: 2 });
  assert.equal(game.selectedCareerConstructorName, 'Haas');
  const { name } = game.principalOf('Polder Racing');
  assert.ok(name && name !== 'Team principal' && name !== 'Sam de Vries', name);
  game.seasonYear = 2029;
  game.applyManagerTakeover({ team: 'Audi', previousTeam: 'Haas', wasDismissed: false, objective: 'top10', annualSalary: 1_500_000, years: 2 });
  assert.equal(game.principalOf('Polder Racing').name, name, 'your next job does not change who leads it');
  assert.ok(game.rivalTeamStrategyProfiles.some(team => team.name === 'Polder Racing'));
  saveForReal(game);
  assert.equal(reopen(game).constructors.length, 12);
});

test('the profile of the new team says since when it races and with which engine', () => {
  const game = ownCareer();
  game.openTeamProfile('Polder Racing');
  const facts = Object.fromEntries(game.teamProfileView().overview.map(fact => [fact.label, fact.value]));
  assert.deepEqual([facts.Engine, facts['In Formula 1 since']], ['Honda', '2027']);
});

test('a broken new team in a save is left out', () => {
  assert.equal(own.restoredOwnTeam(undefined), null);
  const good = { name: 'Polder Racing', color: '#a66cff', engine: 'Honda', drivers: [{ name: 'A B', rating: 80 }, { name: 'C D', rating: 79 }] };
  assert.deepEqual(own.restoredOwnTeam(good), good);
  for (const change of [{ name: 'a|b' }, { color: 'red;x' }, { engine: 'Lada' }, { drivers: [] }, { drivers: [{ name: 'A' }, { name: 'B' }] }]) assert.equal(own.restoredOwnTeam({ ...good, ...change }), null);
});

test('the team picker leads to the screen where you build a team', () => {
  const html = appTemplate();
  assert.match(html, /Build your own team/);
  assert.match(html, /<h1>Build your team<\/h1>/);
  const game = freshGame();
  game.leaveHomeScreen(); game.managerDraft.name = 'Sam'; game.finishManager();
  game.openTeamMaker(); assert.equal(game.makingTeam(), true);
  game.leaveTeamMaker(); assert.equal(game.makingTeam(), false);
});
