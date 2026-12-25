const test = require('node:test');
const assert = require('node:assert/strict');
const { newCareer, onRaceDay, saveForReal, reopen } = require('./helpers/real-game.cjs');

const rating = (game, name) => {
  const team = game.constructors.find(item => item.name === name);
  return name === game.selectedCareerConstructorName ? game.managedTeamRating(team.rating) : game.rivalRating(name, team.rating);
};
const rule = (area, year) => ({ id: 'test', year, title: 'Test rules', description: 'Test.', category: area, efficiency: 1, adaptationCost: 15_000_000, adapted: false, major: true });

/** Lets the weeks pass until no part is left in the works. */
function finishParts(game) {
  let weeks = 0;
  for (; game.developmentProjects.length && weeks < 60; weeks++) game.advanceDevelopmentProjects(1);
  return weeks;
}

test('an upgrade reaches the car after analysis, factory and test, and changes the car rating only', () => {
  const game = onRaceDay(newCareer('Haas', 5));
  const gain = game.managedCarLapTimeGain, before = rating(game, 'Haas');
  game.careerBudget = 30_000_000;
  game.buyUpgrade('engine');
  assert.equal(rating(game, 'Haas'), before, 'ordering a part does not make the car faster');
  assert.ok(finishParts(game) >= 6);
  assert.ok(Math.abs(rating(game, 'Haas') - before - 0.9) < 0.01);
  assert.equal(game.managedCarLapTimeGain, gain, 'the same upgrade must not also be a lap-time bonus');
});

test('one part per area at a time, however much money there is', () => {
  const game = newCareer('Ferrari', 5);
  game.careerBudget = 500_000_000;
  for (let order = 0; order < 10; order++) game.buyUpgrade('aero');
  assert.equal(game.developmentProjects.length, 1);
  const item = game.developmentPackages.find(candidate => candidate.category === 'aero');
  assert.equal(game.canStartDevelopmentProject(item), false);
  for (const key of ['engine', 'chassis', 'reliability']) game.buyUpgrade(key);
  assert.equal(game.developmentProjects.length, 3, 'three engineering groups');
  let built = 0;
  for (let week = 0; week < 40; week++) { built += game.developmentProjects.length; game.advanceDevelopmentProjects(1); built -= game.developmentProjects.length; game.buyUpgrade('aero'); }
  assert.ok(game.careerUpgrades.aero <= 5);
  assert.ok(built <= 9, `${built} parts in 40 weeks`);
});

test('a failed test costs weeks, and the part still comes', () => {
  const game = onRaceDay(newCareer('Haas', 5));
  game.careerBudget = 30_000_000;
  game.buyUpgrade('aero');
  const weeks = game.developmentProjects[0].duration;
  game.hashRandom = () => () => 0;
  for (let week = 0; week < weeks; week++) game.advanceDevelopmentProjects(1);
  assert.equal(game.careerUpgrades.aero, 0);
  assert.equal(game.developmentProjects[0].failedTests, 1);
  assert.match(game.careerMail[0].subject, /test failed/);
  assert.equal(finishParts(game), 6, 'two repairs of two weeks, each with a new test');
  assert.equal(game.careerUpgrades.aero, 1);
});

test('season plans do not hand out finished upgrades or buildings', () => {
  for (const plan of ['facilities', 'performance', 'reliability']) {
    const game = newCareer('Haas', 6);
    game.careerBudget = 50_000_000;
    game.setCareerRebuildPhilosophy(plan);
    assert.equal(game.careerRebuildPhilosophyYear, game.seasonYear, plan);
    assert.deepEqual([game.totalUpgradeLevels, game.totalFacilityLevels], [0, 0], plan);
    assert.equal(game.developmentProjects.length, plan === 'facilities' ? 0 : 1, plan);
  }
});

test('parts in the works survive saving, also those from before parts had stages', () => {
  const game = newCareer('Haas', 5);
  game.careerBudget = 60_000_000;
  game.buyUpgrade('aero'); game.buyUpgrade('engine');
  game.startDevelopmentProject(game.developmentPackages.find(item => item.id === 'stable-platform'));
  for (let week = 0; week < 4; week++) game.advanceDevelopmentProjects(1);
  saveForReal(game);
  assert.deepEqual(reopen(game).developmentProjects, game.developmentProjects);
  const { restoredPlan } = require('./helpers/load-ts.cjs').loadTs('src/app/domain/part-development.ts');
  assert.deepEqual(restoredPlan({ duration: 4, progress: 3 }), { stages: [2, 1, 1], duration: 4, progress: 3, failedTests: 0 });
  assert.deepEqual(restoredPlan({ duration: 2, progress: 9, stages: ['x'] }), { stages: [0, 1, 1], duration: 2, progress: 1, failedTests: 0 });
});

test('the cost cap stops development even when there is money left', () => {
  const game = newCareer('Ferrari', 6);
  game.careerBudget = 500_000_000;
  for (let week = 0; week < 60; week++) { for (const key of ['engine', 'aero', 'chassis', 'reliability']) if (game.canStartUpgrade(key)) game.buyUpgrade(key); game.advanceDevelopmentProjects(1); }
  assert.ok(game.costCapSpent <= game.costCap);
  assert.ok(game.totalUpgradeLevels >= 5 && game.totalUpgradeLevels < 12, 'nobody buys the whole car in one season');
  assert.equal(500_000_000 - game.careerBudget, game.costCapSpent);
  game.buyUpgrade('aero'); game.buyUpgrade('engine');
  assert.match(game.toast, /cost cap/);
  assert.equal(game.canStartDevelopmentProject(game.developmentPackages.find(item => item.id === 'high-downforce')), false);
});

test('rivals stay under the same cap and bring their upgrades during the season', () => {
  const game = newCareer('Haas', 7);
  const start = game.constructors.filter(team => team.name !== 'Haas').map(team => rating(game, team.name));
  assert.ok(Object.values(game.rivalTeamProfiles).every(profile => profile.budget >= 0 && profile.planSize > 0));
  game.deliverRivalUpgrades(12);
  const middle = game.constructors.filter(team => team.name !== 'Haas').map(team => rating(game, team.name));
  assert.ok(middle.every((value, index) => value > start[index]));
  game.deliverRivalUpgrades(24);
  for (const [name, profile] of Object.entries(game.rivalTeamProfiles)) { assert.equal(profile.plan.length, 0, name); assert.ok(['engine', 'aero', 'chassis', 'reliability'].every(key => profile[key] <= 5), name); }
});

test('new engine rules hit every car with that engine, reset the cap and the player can rebuild', () => {
  const game = newCareer('Ferrari', 8);
  game.costCapSpent = 30_000_000;
  const before = { ...game.carDesigns, Ferrari: game.carDesignOf('Ferrari'), Haas: game.carDesignOf('Haas') };
  game.seasonYear = 2027; game.currentRegulation = rule('engine', 2027);
  game.buildCarsForNewSeason(2027);
  assert.equal(game.costCapSpent, 0);
  for (const team of game.constructors) assert.ok(game.carDesigns[team.name].lost > 0, team.name);
  assert.ok(game.carDesigns.Ferrari.engine < before.Ferrari.engine - 2);
  assert.match(game.careerMail[0].subject, /our car after the rule change/);
  const broken = rating(game, 'Ferrari');
  const lost = game.carDesigns.Ferrari.lost * 0.3;
  game.careerBudget = 50_000_000;
  game.adaptToCurrentRegulation();
  assert.equal(game.currentRegulation.adapted, true);
  const won = rating(game, 'Ferrari') - broken;
  assert.ok(won >= lost * 0.1 - 0.01 && won <= lost * 0.95 + 0.01, `${won} of ${lost}`);
  assert.equal(game.costCapSpent, game.regulationAdaptationCost);
});

test('two major changes never follow within a year or hit the same area twice in a row', () => {
  const game = newCareer('Audi', 9);
  const changes = Array.from({ length: 40 }, (_, index) => [2027 + index, game.majorRuleChange(2027 + index)]).filter(([, area]) => area);
  assert.ok(changes.length >= 10 && changes.length <= 20, `${changes.length} changes`);
  changes.slice(1).forEach(([year, area], index) => { assert.ok(year - changes[index][0] >= 2); assert.notEqual(area, changes[index][1]); });
});

test('a driver promised development still sees it kept after the winter', () => {
  const game = newCareer('Williams', 10);
  const contract = Object.values(game.driverContracts)[0];
  game.careerUpgrades.aero = 3;
  Object.assign(contract, { developmentPromise: 'aero', developmentPromiseBaseline: 3, developmentPromiseResolved: false });
  game.buildCarsForNewSeason(2027);
  assert.equal(game.careerUpgrades.aero, 1);
  assert.equal(contract.developmentPromiseBaseline, 1);
});

test('taking over a team gives you its car, and your old car stays with your old team', () => {
  const game = newCareer('Haas', 11);
  game.careerUpgrades = { engine: 2, aero: 3, chassis: 1, reliability: 1 };
  const haas = rating(game, 'Haas'), ferrari = rating(game, 'Ferrari');
  game.swapManagedCar('Haas', 'Ferrari');
  game.selectedCareerConstructorName = 'Ferrari';
  assert.ok(Math.abs(rating(game, 'Ferrari') - ferrari) < 0.1);
  assert.ok(Math.abs(rating(game, 'Haas') - haas) < 0.1);
});

test('cars and cap survive saving, and careers from before the cost cap keep their rival ratings', () => {
  const game = newCareer('Alpine', 12);
  game.careerBudget = 30_000_000; game.buyUpgrade('aero');
  game.seasonYear = 2026; game.buildCarsForNewSeason(2026); game.costCapSpent = 7_000_000;
  saveForReal(game);
  const again = reopen(game);
  assert.equal(again.costCapSpent, 7_000_000);
  for (const team of game.constructors) assert.ok(Math.abs(rating(again, team.name) - rating(game, team.name)) < 0.01, team.name);
  // An older save has no designs; rivals had development points and levels up to 8 that meant something else.
  const old = newCareer('Alpine', 13);
  old.rivalTeamProfiles.Ferrari = { focus: 'aero', aero: 6, chassis: 2, reliability: 2, budget: 4_000_000, adaptedYear: 2026, lastDecision: 'Old.' };
  old.rivalCarDevelopment = { Ferrari: 2 };
  old.restoreCarDesigns({});
  assert.deepEqual([old.rivalTeamProfiles.Ferrari.aero, old.rivalCarDevelopment.Ferrari], [0, 0]);
  assert.ok(Math.abs(rating(old, 'Ferrari') - Math.min(97, 93 + 2 + 6 * 0.18)) < 0.01, String(rating(old, 'Ferrari')));
});

test('the owners take the surplus once, at the end of the season', () => {
  const game = newCareer('McLaren', 14);
  game.careerBudget = 200_000_000;
  game.payOwnersProfitShare();
  assert.ok(game.careerBudget > game.costCap && game.careerBudget < 120_000_000);
  assert.match(game.careerMail[0].subject, /profit share/);
});
