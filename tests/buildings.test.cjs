// The seven buildings: what they cost, what each level gives, who can use them and how old saves get them.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer, saveForReal, reopen } = require('./helpers/real-game.cjs');
const buildings = loadTs('src/app/domain/buildings.ts');
const parts = loadTs('src/app/domain/part-development.ts');

const near = (a, b, text) => assert.ok(Math.abs(a - b) < 1e-3, `${text ?? ''} ${a} is not ${b}`);
const choice = (part, forReliability = false) => ({ part, risk: 'normal', forReliability });
const built = (levels, team = 'Williams') => { const game = newCareer(team, 5, 2027); Object.assign(game.facilities, levels); game.careerBudget = 60_000_000; return game; };
const seconds = (game, part) => game.partPromise(choice(part)).seconds;
const fails = (game, part) => game.partFailurePercent({ part, risk: 'normal', tested: false, failedTests: 0 });
const card = (game, key) => game.facilitiesView().flatMap(group => group.cards).find(item => item.key === key);

test('there are seven buildings with a price and a building time for each level', () => {
  const game = built({});
  const plan = key => [0, 1, 2].map(level => { game.facilities[key] = level; return [game.facilityCost(key) / 1e6, game.facilityConstructionDays(key)]; });
  assert.equal(buildings.BUILDINGS.length, 7);
  assert.deepEqual(plan('windTunnel'), [[2.8, 56], [4.2, 70], [5.8, 84]]);
  assert.deepEqual(plan('cfd'), [[1.8, 28], [2.8, 42], [4, 56]]);
  assert.deepEqual(plan('factory'), [[3, 56], [4.6, 70], [6.5, 84]]);
  assert.deepEqual(plan('suspensionRig'), [[1.6, 28], [2.6, 42], [3.8, 56]]);
  assert.deepEqual(plan('simulator'), [[2.2, 35], [3.4, 49], [4.8, 63]]);
  assert.deepEqual(plan('engineBench'), [[3.2, 56], [4.8, 70], [6.6, 84]]);
  assert.deepEqual(plan('pitCrew'), [[1.4, 28], [2.4, 42], [3.8, 56]]);
});

test('the wind tunnel, the rig and the test bench make their own parts better and safer', () => {
  for (const [key, team, own, other, gain] of [['windTunnel', 'Williams', ['floor', 'rearWing'], 'brakes', 0.04], ['suspensionRig', 'Williams', ['suspension', 'brakes'], 'floor', 0.05], ['engineBench', 'Ferrari', ['combustion', 'battery', 'gearbox'], 'floor', 0.05]]) {
    const plain = built({}, team), better = built({ [key]: 2 }, team);
    for (const part of own) {
      near(seconds(better, part) / seconds(plain, part), 1 + gain * 2, part);
      assert.equal(fails(plain, part) - fails(better, part), 6, part);
    }
    near(seconds(better, other), seconds(plain, other), other);
    assert.equal(fails(better, other), fails(plain, other), other);
  }
});

test('an old building helps less', () => {
  const fresh = built({ windTunnel: 2 }), old = built({ windTunnel: 2 }), none = built({});
  old.facilityCondition.windTunnel = 50;
  near(seconds(old, 'floor') - seconds(none, 'floor'), (seconds(fresh, 'floor') - seconds(none, 'floor')) / 2);
  assert.match(card(old, 'windTunnel').nowLabel, /50% condition/);
});

test('CFD computers give more tunnel runs, and a quicker aero analysis from level 2', () => {
  const plain = built({}), one = built({ cfd: 1 }), two = built({ cfd: 2 });
  assert.equal(one.tunnelRunsLeft(), Math.round(plain.tunnelRunsLeft() * 1.08));
  const analysis = (game, part) => game.partPlan(choice(part))[0];
  assert.equal(analysis(one, 'floor'), analysis(plain, 'floor'));
  assert.equal(analysis(two, 'floor'), analysis(plain, 'floor') - 1);
  assert.equal(analysis(two, 'brakes'), analysis(plain, 'brakes'));
});

test('the factory takes two parts at once, then works faster, then saves more weight', () => {
  const part = (id, progress) => ({ id, progress, stages: [2, 3, 1] });
  assert.deepEqual([...parts.partsAtWork([part('a', 2), part('b', 3), part('c', 2)], 2)], ['b', 'a']);
  assert.deepEqual([...parts.partsAtWork([part('a', 5), part('b', 5)], 2)], ['a'], 'there is still one test rig');
  assert.deepEqual(parts.weeksUntilFitted([part('a', 0), part('b', 0)], 2), { a: 6, b: 7 });
  const weeks = level => built({ factory: level }).partPlan(choice('floor'))[1];
  assert.deepEqual([0, 1, 2, 3].map(weeks), [3, 3, 2, 2]);
  const heavy = game => { game.carWeightLeft = () => 8; return game.partPromise(choice('weight')); };
  assert.deepEqual([heavy(built({ factory: 2 })).kg, heavy(built({ factory: 3 })).kg], [2, 3]);
  near(heavy(built({ factory: 3 })).seconds / heavy(built({ factory: 2 })).seconds, 1.5, 'weight');
});

test('two parts really move on in a factory with two places', () => {
  const run = level => {
    const game = built({ factory: level });
    for (const key of ['suspension', 'brakes']) game.launchPart(choice(key), true);
    for (const project of game.developmentProjects) project.progress = project.stages[0];
    game.advanceDevelopmentProjects(1);
    return game.developmentProjects.filter(project => project.progress > project.stages[0]).length;
  };
  assert.deepEqual([run(0), run(1)], [1, 2]);
});

test('the rig saves tyres, and only yours', () => {
  const plain = built({}), better = built({ suspensionRig: 3 });
  near(better.partsTyreWear('Williams') / plain.partsTyreWear('Williams'), 0.94);
  assert.equal(better.partsTyreWear('Haas'), plain.partsTyreWear('Haas'));
});

test('the simulator makes Friday worth more and tests safer, but gives no free lap time', () => {
  const plain = built({}), better = built({ simulator: 3 });
  assert.equal(better.managedCarLapTimeGain, plain.managedCarLapTimeGain);
  for (const part of ['floor', 'weight', 'combustion']) assert.equal(fails(plain, part) - fails(better, part), 6, part);
  const outcome = { qualifyingGain: 0.1, raceGain: 0.05, wetSetup: 1 }, { sessionShare } = loadTs('src/app/domain/friday-practice.ts');
  near(sessionShare(outcome, 1.3).qualifyingGain / sessionShare(outcome).qualifyingGain, 1.3);
  near(sessionShare(outcome, 1.3).raceGain / sessionShare(outcome).raceGain, 1.3);
});

test('only a team that builds its own engine can use the test bench', () => {
  const buyer = built({}), maker = built({}, 'Ferrari');
  assert.match(buyer.facilityTalkProblem('engineBench'), /own engine/);
  assert.equal(maker.facilityTalkProblem('engineBench'), '');
  assert.equal(card(buyer, 'engineBench').button, 'Not for you');
  assert.match(card(buyer, 'engineBench').now, /^You buy your engine from /);
  for (const key of buildings.BUILDING_KEYS) if (key !== 'engineBench') buyer.facilities[key] = 3;
  assert.equal(buyer.ownerBuilding(), '', 'the owner does not offer it either');
  assert.equal(buyer.everyBuildingDone, true);
});

test('the page shows every building in two groups, with what it gives now and next', () => {
  const game = built({ windTunnel: 1 }), view = game.facilitiesView();
  assert.deepEqual(view.map(group => group.cards.length), [4, 3]);
  assert.match(card(game, 'windTunnel').now, /4% more/);
  assert.match(card(game, 'windTunnel').next, /8% more/);
  assert.deepEqual(card(game, 'windTunnel').levels, ['built', '', '']);
  assert.equal(card(game, 'cfd').now, 'Not built yet');
  game.facilities.pitCrew = 3;
  assert.equal(card(game, 'pitCrew').button, 'Highest level');
});

test('a building in progress shows when it opens and what was paid', () => {
  const game = built({ windTunnel: 1 });
  game.boardConfidence = 100; game.investorPressure = 0; game.investorMandate = 'growth';
  game.upgradeFacility('factory'); game.presentFacilityCase('performance'); game.closeFacilityTalk();
  const factory = card(game, 'factory');
  assert.deepEqual([factory.now, factory.nextLabel, factory.button, factory.price], ['Opens in 56 days', 'When it opens', 'Being built', '€3.0m paid']);
  assert.deepEqual(factory.levels, ['building', '', '']);
  assert.deepEqual(game.facilitiesHeadline(), { title: 'One building open', sub: 'A new factory opens in 56 days. The owner agrees to at most two buildings a season.' });
  for (let day = 0; day < 56; day++) game.processCareerCalendarDay(new Date(Date.parse(game.careerCalendarDateIso) + 86_400_000));
  assert.equal(game.facilities.factory, 1);
});

test('new buildings survive a save, and an old save starts them at level 0', () => {
  const game = built({ cfd: 2, factory: 1 });
  game.facilityCondition.cfd = 80; game.facilityConstruction.suspensionRig = { targetLevel: 1, daysRemaining: 9, startedOn: game.careerCalendarDateIso };
  saveForReal(game);
  const back = reopen(game);
  assert.deepEqual([back.facilities.cfd, back.facilities.factory, back.facilityCondition.cfd, back.facilityConstruction.suspensionRig.daysRemaining], [2, 1, 80, 9]);
  assert.deepEqual(buildings.savedLevels({ simulator: 2, windTunnel: 9, pitCrew: 'x' }), { windTunnel: 3, cfd: 0, factory: 0, suspensionRig: 0, simulator: 2, engineBench: 0, pitCrew: 0 });
  assert.equal(buildings.savedConditions({ simulator: 10 }).simulator, 45);
  assert.equal(buildings.savedConditions(undefined).factory, 100);
});
