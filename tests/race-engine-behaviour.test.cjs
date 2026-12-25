const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer, playLiveRace } = require('./helpers/real-game.cjs');
const tyres = loadTs('src/app/domain/tyre-life.ts');
const pitWall = loadTs('src/app/domain/pit-wall.ts');
const plan = loadTs('src/app/domain/live-pit-plan.ts');
const careers = loadTs('src/app/domain/career-seed.ts');
const environment = loadTs('src/app/domain/race-environment.ts');

const raceLaps = (count, car) => Array.from({ length: count }, (_, index) => ({ lap: index + 1, events: [], entries: [{ name: 'A Driver', fantasy: false, ...car(index + 1) }] }));
const driver = { name: 'A Driver', fantasy: false };

test('rain tyres last a normal wet stint; dry tyres still wear out in order Soft, Medium, Hard', () => {
  assert.equal(tyres.punctureRisk(tyres.tyreCondition('Intermediate', tyres.RAIN_TYRE_STINT_LAPS)), 0);
  assert.ok(tyres.tyreCondition('Soft', 20) < tyres.tyreCondition('Medium', 20));
  assert.ok(tyres.tyreCondition('Medium', 20) < tyres.tyreCondition('Hard', 20));
  assert.ok(tyres.tyreCondition('Intermediate', 70) <= 15, 'but they do not last for ever');
});

test('a puncture is impossible above 25% condition and severe on dead tyres', () => {
  assert.equal(tyres.punctureRisk(26), 0);
  assert.ok(tyres.punctureRisk(20) > 0 && tyres.punctureRisk(20) < 0.03);
  assert.ok(tyres.punctureRisk(10) > 0.1);
  assert.equal(tyres.punctureRisk(-100), 0.3);
});

test('worn tyres are changed when stopping now is the best choice, not too early or too late', () => {
  const car = { tyre: 'Medium', wear: 1, pitLoss: 22.8 };
  assert.equal(tyres.shouldChangeWornTyres({ ...car, tyreAge: 34, laps: 25 }), true);
  assert.equal(tyres.shouldChangeWornTyres({ ...car, tyreAge: 5, laps: 50 }), false, 'young tyres on a long run: a later stop is better');
  assert.equal(tyres.shouldChangeWornTyres({ ...car, tyreAge: 34, laps: 3 }), false, 'a stop this late never pays off');
});

test('under a Safety Car teams keep fresh tyres on, and take a stop that is due', () => {
  const base = { laps: 57, lap: 22, scheduledStop: 28, tyre: 'Hard', neutralisationType: 'SAFETY CAR', isNeutralised: true, rainActive: false,
    wetTyresMismatch: false, neutralisationWindow: true, tyreUrgency: false, undercutValue: 0, rivalResponseLikely: false, decisionRoll: 0.4 };
  assert.equal(pitWall.decide({ ...base, tyreAge: 4 }), null);
  assert.equal(pitWall.decide({ ...base, tyreAge: 15 })?.kind, 'neutralisation');
  const chance = (type, lapsToPlannedStop) => pitWall.neutralisedStopChance({ neutralisationType: type, tyre: 'Medium', tyreAge: 15, lapsToPlannedStop });
  assert.ok(chance('SAFETY CAR', 5) > chance('SAFETY CAR', 25), 'fewer teams gamble on a very long last stint');
  assert.ok(chance('SAFETY CAR', 5) > chance('VIRTUAL SAFETY CAR', 5), 'a VSC saves less time');
});

test('rain replaces the stops that were planned for dry tyres', () => {
  assert.deepEqual(pitWall.stopsWithRain([15, 36], 20, 22, 50), [15, 22]);
  assert.deepEqual(pitWall.stopsWithRain([25], 20, 22, 70), [22, 46], 'a long wet run gets one more stop');
});

test('a rival stops early under a live Safety Car and does not stop again for the same reason', () => {
  const laps = raceLaps(50, lap => ({ pitStops: lap >= 30 ? 1 : 0, tyre: lap >= 30 ? 'Hard' : 'Medium' }));
  for (const lap of laps) if (lap.lap >= 30) lap.events.push('A Driver pits on lap 30 for fresh tyres (Medium).');
  const next = plan.nextPlannedStop(laps, driver, 20, 0, 'Medium');
  assert.deepEqual(next, { lap: 30, weatherChange: false });
  assert.equal(plan.liveStopReason({ lap: 20, totalLaps: 50, tyre: 'Medium', tyreAge: 19, wear: 1, pitLoss: 22.8, next, neutralisation: 'SAFETY CAR', decisionRoll: 0.5 }), 'neutralisation');
  const cancelled = plan.stopNow(laps, driver, 20, 0, 'Hard', next);
  assert.deepEqual([19, 20, 30, 50].map(lap => laps[lap - 1].entries[0].pitStops), [0, 1, 1, 1]);
  assert.deepEqual([19, 20, 29].map(lap => laps[lap - 1].entries[0].tyre), ['Medium', 'Hard', 'Hard']);
  assert.equal(cancelled.length, 1);
  assert.ok(laps.every(lap => !lap.events.length), 'the stop that no longer happens is not reported');
});

test('an early stop keeps a later change to rain tyres, and rivals do not know the rain is coming', () => {
  const laps = raceLaps(50, lap => ({ pitStops: lap >= 30 ? 1 : 0, tyre: lap >= 30 ? 'Intermediate' : 'Medium' }));
  const next = plan.nextPlannedStop(laps, driver, 10, 0, 'Medium');
  assert.deepEqual(next, { lap: 30, weatherChange: true });
  assert.equal(plan.liveStopReason({ lap: 12, totalLaps: 50, tyre: 'Medium', tyreAge: 11, wear: 1, pitLoss: 22.8, next, neutralisation: 'SAFETY CAR', decisionRoll: 0 }), null);
  plan.stopNow(laps, driver, 10, 0, 'Hard', next);
  assert.deepEqual([9, 10, 29, 30].map(lap => laps[lap - 1].entries[0].pitStops), [0, 1, 1, 2]);
  assert.equal(laps[29].entries[0].tyre, 'Intermediate');
});

test('every new career has its own luck; an existing career keeps the races it had', () => {
  assert.equal(careers.careerSeedSuffix('career-2026-red-bull-racing'), '');
  const first = newCareer('Williams', 1), second = newCareer('Williams', 2), again = newCareer('Williams', 1);
  assert.notEqual(first.raceSeasonSeedSuffix, second.raceSeasonSeedSuffix);
  assert.equal(first.raceSeasonSeedSuffix, again.raceSeasonSeedSuffix);
  assert.ok(first.raceSeasonSeedSuffix.length > 5);
});

test('race control answers a crash more strongly than a breakdown, and not every time', () => {
  const share = (cause, factor, type) => Array.from({ length: 1000 }, (_, i) => environment.neutralisationForRetirement(cause, factor, i / 1000)).filter(answer => answer === type).length / 1000;
  assert.ok(share('crash', 1, 'SAFETY CAR') > share('breakdown', 1, 'SAFETY CAR'));
  assert.ok(share('breakdown', 1, '') > 0.5, 'most broken-down cars only need yellow flags');
  assert.ok(share('breakdown', 1.8, 'SAFETY CAR') > share('breakdown', 1, 'SAFETY CAR'), 'street circuits have less room');
});

test('in real live races nobody gets new tyres without a stop, and wet races are not a puncture lottery', () => {
  const game = newCareer('Williams', 4);
  let wetRaces = 0, neutralised = 0;
  for (let round = 0; round < 8; round++) {
    const race = playLiveRace(game);
    if (race.weather !== 'Dry') wetRaces++;
    for (let index = 1; index < race.laps.length; index++) for (const car of race.laps[index].entries) {
      const before = race.laps[index - 1].entries.find(entry => entry.name === car.name);
      if (car.status === 'DNF' || before.status === 'DNF' || car.pitStops > before.pitStops) continue;
      assert.ok(car.tyre === before.tyre && car.tyreAge > before.tyreAge, `${race.name} lap ${index + 1}: ${car.name} got new tyres without stopping`);
    }
    const deployments = race.laps.at(-1).events.filter(event => /SAFETY CAR deployed/.test(event));
    assert.ok(deployments.length <= 1, `${race.name}: ${deployments.join(' ')}`);
    neutralised += deployments.length;
    for (const event of deployments) assert.match(event, /debris|crashes|stops on track|retirement/, 'a Safety Car always has a cause');
    const punctures = race.laps.at(-1).events.filter(event => /suffers a puncture/.test(event)).length;
    assert.ok(punctures <= 5, `${race.name} (${race.weather}): ${punctures} punctures`);
  }
  assert.ok(neutralised < 8, 'not every race has a Safety Car or VSC');
  assert.ok(wetRaces > 0, 'the sample needs at least one wet race');
});

test('a retired driver loses the seat and ratings follow the driver on the grid', () => {
  const game = newCareer('Williams', 4);
  const ferrari = game.constructors.find(team => team.name === 'Ferrari');
  const [first, second] = ferrari.drivers.map(seat => seat.name);
  game.changeDriverAttribute(first, 'racePace', -12, 'test');
  assert.equal(ferrari.drivers[0].rating, game.careerDriverMarket.find(item => item.name === first).rating);
  game.driverCareerProfile(second).retired = true;
  game.careerDriverMarket = game.careerDriverMarket.filter(item => item.name !== second);
  game.seasonYear++;
  game.processAiDriverMarket();
  assert.ok(!game.constructors.some(team => team.drivers.some(seat => seat.name === second)), 'the retired driver is off the grid');
  assert.ok(!game.careerDriverMarket.some(item => item.name === second), 'and not for hire');
  assert.equal(new Set(game.constructors.flatMap(team => team.drivers.map(seat => seat.name))).size, 22, 'every seat has its own driver');
});

test('real drivers have their real age, accents or not', () => {
  const game = newCareer('Williams', 5);
  assert.equal(game.driverCareerProfile('Nico Hülkenberg').age, 39);
  assert.equal(game.driverCareerProfile('Sergio Pérez').age, 36);
});
