const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const parts = loadTs('src/app/domain/car-parts.ts');
const { CAR_POINT_SECONDS } = loadTs('src/app/domain/lap-pace.ts');
const { browserStore, newCareer, onRaceDay, saveForReal, reopen } = require('./helpers/real-game.cjs');

const rating = (game, name) => {
  const team = game.constructors.find(item => item.name === name);
  return name === game.selectedCareerConstructorName ? game.managedTeamRating(team.rating) : game.rivalRating(name, team.rating);
};
const rule = (area, year) => ({ id: 'test', year, title: 'Test rules', description: 'Test.', category: area, efficiency: 1, adaptationCost: 15_000_000, adapted: false, major: true });

const order = (game, part, risk = 'normal', forReliability = false) => game.startPart({ part, risk, forReliability });
const KINDS = parts.CAR_PARTS.map(part => part.key);
const own = game => game.carPartsOf(game.selectedCareerConstructorName);
const fitted = (part, seconds, extra = {}) => ({ part, seconds, reliability: 0, kg: 0, ...extra });

/** Lets the weeks pass until no part is left in the works. */
function finishParts(game) {
  let weeks = 0;
  for (; game.developmentProjects.length && weeks < 60; weeks++) game.advanceDevelopmentProjects(1);
  return weeks;
}

test('a part reaches the car after analysis, factory and test, with 90 to 110 percent of what was promised', () => {
  const game = onRaceDay(newCareer('Haas', 5));
  const gain = game.managedCarLapTimeGain, before = rating(game, 'Haas');
  game.careerBudget = 30_000_000;
  order(game, 'floor');
  assert.equal(rating(game, 'Haas'), before, 'ordering a part does not make the car faster');
  assert.equal(game.costCapSpent, 7_400_000);
  assert.ok(finishParts(game) >= 6);
  const [floor] = own(game), seconds = (rating(game, 'Haas') - before) * CAR_POINT_SECONDS;
  assert.ok(floor.seconds >= 0.108 - 1e-6 && floor.seconds <= 0.132 + 1e-6, String(floor.seconds));
  assert.ok(Math.abs(seconds - floor.seconds * game.regulationEfficiency('aero')) < 0.0006, `${seconds} against ${floor.seconds}`);
  assert.equal(game.managedCarLapTimeGain, gain, 'the same part must not also be a lap-time bonus');
  assert.ok(Math.abs(game.developmentReports[0].seconds + seconds) < 0.006, 'the report says what the car gained');
});

test('one part of each kind at a time and three groups, however much money there is', () => {
  const game = newCareer('Ferrari', 5);
  game.careerBudget = 500_000_000;
  for (let turn = 0; turn < 10; turn++) order(game, 'floor');
  assert.equal(game.developmentProjects.length, 1);
  assert.match(game.partProblem({ part: 'floor', risk: 'normal', forReliability: false }), /One of each kind/);
  order(game, 'frontWing');
  assert.equal(game.developmentProjects.length, 2, 'two parts in the same area are fine when they are different things');
  for (const part of ['brakes', 'battery']) order(game, part);
  assert.equal(game.developmentProjects.length, 3, 'three engineering groups');
  assert.match(game.partProblem({ part: 'battery', risk: 'normal', forReliability: false }), /three engineering groups/);
});

test('risk decides the gain, the price and the chance of a failed test', () => {
  const game = onRaceDay(newCareer('Haas', 5)); game.careerBudget = 90_000_000;
  const view = game.partChoiceView({ part: 'floor', risk: 'normal', forReliability: false });
  const [safe, normal, bold] = view.risks;
  assert.deepEqual([safe.gain, normal.gain, bold.gain], ['−0.09 s', '−0.12 s', '−0.17 s']);
  assert.ok(safe.fails < normal.fails && normal.fails < bold.fails);
  assert.notEqual(normal.price, bold.price);
  order(game, 'floor', 'bold');
  assert.equal(game.costCapSpent, 9_250_000);
  assert.equal(game.partFailurePercent(game.developmentProjects[0]), bold.fails, 'the window and the test use the same chance');
});

test('a second part of the same kind gives less, and weight saving stops at the minimum', () => {
  const game = onRaceDay(newCareer('Haas', 5));
  game.carParts.Haas = [fitted('floor', 0.12)];
  assert.ok(Math.abs(game.partPromise({ part: 'floor', risk: 'normal', forReliability: false }).seconds - 0.102) < 1e-6);
  const kg = game.carWeightLeft('Haas'); assert.ok(kg >= 0 && kg <= 8);
  game.carParts.Haas = [fitted('weight', 0.2, { kg: 8 })];
  assert.equal(game.carWeightLeft('Haas'), 0);
  assert.match(game.partProblem({ part: 'weight', risk: 'normal', forReliability: false }), /minimum weight/);
});

test('a gearbox made for reliability makes both cars more reliable and not faster', () => {
  const game = onRaceDay(newCareer('Haas', 5)); game.careerBudget = 30_000_000;
  const before = rating(game, 'Haas'), reliability = game.effectiveReliability;
  order(game, 'gearbox', 'normal', true); finishParts(game);
  assert.equal(rating(game, 'Haas'), before);
  assert.ok(game.effectiveReliability > reliability + 2 && game.effectiveReliability < reliability + 4);
  assert.match(game.partEffect(game.developmentReports[0]), /^\+\d(\.\d)? reliability$/);
});

test('a corner part is worth more at a twisting circuit, for every team', () => {
  const game = newCareer('Haas', 5), twisting = { power: 20, downforce: 100 }, fast = { power: 100, downforce: 5 };
  for (const team of ['Haas', 'Ferrari']) {
    game.carParts[team] = [];
    assert.ok(!game.partsTrackFit(team, twisting));
    game.carParts[team] = [fitted('floor', 0.12)];
    assert.ok(game.partsTrackFit(team, twisting) < -0.03 && game.partsTrackFit(team, fast) > 0.04);
  }
});

test('a failed test costs weeks, and the part still comes', () => {
  const game = onRaceDay(newCareer('Haas', 5));
  game.careerBudget = 30_000_000;
  order(game, 'floor');
  const weeks = game.developmentProjects[0].duration;
  game.hashRandom = () => () => 0;
  for (let week = 0; week < weeks; week++) game.advanceDevelopmentProjects(1);
  assert.equal(own(game).length, 0);
  assert.equal(game.developmentProjects[0].failedTests, 1);
  assert.match(game.careerMail[0].subject, /test failed/);
  assert.equal(finishParts(game), 6, 'two repairs of two weeks, each with a new test');
  assert.equal(own(game).length, 1);
});

test('season plans do not hand out finished upgrades or buildings', () => {
  for (const plan of ['facilities', 'performance', 'reliability']) {
    const game = newCareer('Haas', 6);
    game.careerBudget = 50_000_000;
    game.setCareerRebuildPhilosophy(plan);
    assert.equal(game.careerRebuildPhilosophyYear, game.seasonYear, plan);
    assert.deepEqual([own(game).length, game.totalFacilityLevels], [0, 0], plan);
    assert.equal(game.developmentProjects.length, plan === 'facilities' ? 0 : 1, plan);
  }
});

test('parts in the works survive saving, also those from before parts had stages', () => {
  const game = newCareer('Haas', 5);
  game.careerBudget = 60_000_000;
  order(game, 'floor', 'bold'); order(game, 'battery', 'safe', true); order(game, 'weight');
  assert.equal(game.developmentProjects.length, 3);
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
  for (let week = 0; week < 60; week++) { for (const key of KINDS) order(game, key); game.advanceDevelopmentProjects(1); }
  assert.ok(game.costCapSpent <= game.costCap);
  assert.ok(own(game).length >= 5 && own(game).length <= 10, `${own(game).length}: nobody buys the whole car in one season`);
  assert.equal(500_000_000 - game.careerBudget, game.costCapSpent);
  game.developmentProjects = [];
  order(game, 'floor');
  assert.match(game.toast, /cost cap/);
  assert.equal(game.developmentProjects.length, 0);
});

test('rivals stay under the same cap and bring named parts during the season', () => {
  const game = newCareer('Haas', 7);
  const start = game.constructors.filter(team => team.name !== 'Haas').map(team => rating(game, team.name));
  assert.ok(Object.values(game.rivalTeamProfiles).every(profile => profile.budget >= 0 && profile.planSize > 0));
  game.deliverRivalUpgrades(12);
  const middle = game.constructors.filter(team => team.name !== 'Haas').map(team => rating(game, team.name));
  assert.ok(middle.every((value, index) => value > start[index]));
  game.deliverRivalUpgrades(24);
  for (const [name, profile] of Object.entries(game.rivalTeamProfiles)) {
    assert.equal(profile.plan.length, 0, name);
    const list = game.carPartsOf(name), price = list.reduce((sum, item) => sum + parts.partInfo(item.part).cost, 0);
    assert.ok(list.length > 0 && price <= game.costCap, `${name}: ${list.length} parts for ${price}`);
    assert.ok(game.carWeightLeft(name) >= 0);
  }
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
  game.carParts.Williams = [fitted('floor', 0.1), fitted('sidepods', 0.07), fitted('floor', 0.09)];
  Object.assign(contract, { developmentPromise: 'aero', developmentPromiseBaseline: 2, developmentPromiseResolved: false });
  game.buildCarsForNewSeason(2027);
  assert.deepEqual(own(game), []);
  assert.equal(contract.developmentPromiseBaseline, -1, 'the part after the promise still counts');
});

test('taking over a team gives you its car, and your old car stays with your old team', () => {
  const game = newCareer('Haas', 11);
  game.carParts.Haas = [fitted('floor', 0.12), fitted('gearbox', 0, { reliability: 3 })];
  const haas = rating(game, 'Haas'), ferrari = rating(game, 'Ferrari');
  game.swapManagedCar('Haas', 'Ferrari');
  game.selectedCareerConstructorName = 'Ferrari';
  assert.ok(Math.abs(rating(game, 'Ferrari') - ferrari) < 0.1);
  assert.ok(Math.abs(rating(game, 'Haas') - haas) < 0.1);
});

test('cars and cap survive saving, and careers from before the cost cap keep their rival ratings', () => {
  const game = newCareer('Alpine', 12);
  game.careerBudget = 30_000_000; order(game, 'floor'); finishParts(game); game.deliverRivalUpgrades(12);
  game.costCapSpent = 7_000_000;
  saveForReal(game);
  const again = reopen(game);
  assert.equal(again.costCapSpent, 7_000_000);
  for (const team of game.constructors) assert.ok(Math.abs(rating(again, team.name) - rating(game, team.name)) < 0.01, team.name);
  assert.deepEqual(again.carParts, game.carParts);
  assert.deepEqual(again.rivalTeamProfiles, game.rivalTeamProfiles);
  // A save from before the cost cap has no designs; rivals had development points and levels up to 8 that meant something else.
  const old = newCareer('Alpine', 13);
  old.restoreCarDesigns({ rivalTeamProfiles: { Ferrari: { focus: 'aero', aero: 6, chassis: 2, reliability: 2 } }, rivalCarDevelopment: { Ferrari: 2 } });
  assert.ok(Math.abs(rating(old, 'Ferrari') - Math.min(97, 93 + 2 + 6 * 0.18)) < 0.01, String(rating(old, 'Ferrari')));
});

test('a save with levels and packages keeps every car as it was and pays unfinished work back', () => {
  const game = newCareer('Alpine', 12), contract = Object.values(game.driverContracts)[0];
  Object.assign(contract, { developmentPromise: 'aero', developmentPromiseBaseline: 2, developmentPromiseResolved: false });
  game.carParts = {};
  const alpine = rating(game, 'Alpine'), ferrari = rating(game, 'Ferrari'), reliability = game.effectiveReliability, ferrariReliability = game.rivalReliability('Ferrari', 90);
  const budget = game.careerBudget; game.costCapSpent = 8_000_000;
  const parsed = { carDesigns: game.carDesigns, costCapSpent: 8_000_000, careerUpgrades: { engine: 1, aero: 2, chassis: 0, reliability: 1 }, careerPackages: {}, developmentProjects: [{ packageId: 'level-aero', category: 'aero', tested: false }],
    rivalTeamProfiles: { Ferrari: { focus: 'aero', engine: 0, aero: 1, chassis: 0, reliability: 1 } }, rivalCarDevelopment: { Ferrari: 0.6 } };
  game.restoreCarDesigns(parsed);
  assert.ok(Math.abs(rating(game, 'Alpine') - alpine - 0.9 - 2.2) < 0.2, String(rating(game, 'Alpine') - alpine));
  assert.ok(Math.abs(rating(game, 'Ferrari') - ferrari - 1.1 - 0.6) < 0.2, String(rating(game, 'Ferrari') - ferrari));
  assert.ok(Math.abs(game.effectiveReliability - reliability - 2) < 0.3);
  assert.ok(Math.abs(game.rivalReliability('Ferrari', 90) - ferrariReliability - 2) < 0.01);
  assert.equal(game.careerBudget - budget, 5_500_000); assert.equal(game.costCapSpent, 2_500_000);
  assert.match(game.careerMail[0].subject, /part by part/);
  assert.equal(contract.developmentPromiseBaseline, 0, 'the next aero part keeps the promise');
});

test('opening a real save from before the ten parts converts it once, after money, mail and contracts are back', () => {
  const game = newCareer('Alpine', 12), driver = Object.keys(game.driverContracts)[0];
  Object.assign(game.driverContracts[driver], { developmentPromise: 'aero', developmentPromiseBaseline: 2, developmentPromiseResolved: false });
  game.careerBudget = 10_000_000; game.costCapSpent = 8_000_000; game.carParts = {};
  const alpine = rating(game, 'Alpine');
  saveForReal(game);
  for (const [key, text] of [...browserStore]) {
    if (!text.includes('"carParts"')) continue;
    const save = JSON.parse(text);
    delete save.carParts;
    Object.assign(save, { careerUpgrades: { engine: 0, aero: 2, chassis: 0, reliability: 0 }, careerPackages: {}, developmentProjects: [{ id: 'a', packageId: 'level-aero', category: 'aero', tested: false, duration: 6, progress: 2 }] });
    for (const profile of Object.values(save.rivalTeamProfiles)) Object.assign(profile, { engine: 0, aero: 0, chassis: 0, reliability: 0, plan: ['aero', 'package'], planSize: 2 });
    browserStore.set(key, JSON.stringify(save));
  }
  const again = reopen(game);
  assert.equal(again.careerBudget, 15_500_000); assert.equal(again.costCapSpent, 2_500_000);
  assert.ok(again.careerMail.some(mail => /part by part/.test(mail.subject)));
  assert.equal(again.driverContracts[driver].developmentPromiseBaseline, 0);
  assert.deepEqual(again.developmentProjects, []);
  assert.ok(Math.abs(rating(again, 'Alpine') - alpine - 2.2) < 0.2, String(rating(again, 'Alpine') - alpine));
  assert.ok(Object.values(again.rivalTeamProfiles).every(profile => profile.plan.every(step => step.part)));
  saveForReal(again);
  const third = reopen(again);
  assert.equal(third.careerBudget, 15_500_000, 'the money comes back once');
  assert.ok(Math.abs(rating(third, 'Alpine') - rating(again, 'Alpine')) < 0.01);
});

test('the owners take the surplus once, at the end of the season', () => {
  const game = newCareer('McLaren', 14);
  game.careerBudget = 200_000_000;
  game.payOwnersProfitShare();
  assert.ok(game.careerBudget > game.costCap && game.careerBudget < 120_000_000);
  assert.match(game.careerMail[0].subject, /profit share/);
});
