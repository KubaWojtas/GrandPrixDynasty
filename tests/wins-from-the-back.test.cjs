const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer } = require('./helpers/real-game.cjs');
const risk = loadTs('src/app/domain/race-risk.ts');
const order = cars => [...cars].sort((a, b) => a.time - b.time).map(car => car.name).join('');
const queue = () => [{ name: 'A', time: 100 }, { name: 'B', time: 100.2 }, { name: 'C', time: 100.4 }, { name: 'D', time: 99.9 }];

test('a faster car passes a queue one car at a time', () => {
  const asked = [], cars = queue();
  risk.settleRunningOrder(cars, 0.2, (behind, ahead) => { asked.push(behind.name + ahead.name); return ahead.name === 'C'; });
  assert.deepEqual(asked, ['DC', 'DB']);
  assert.equal(order(cars), 'ABDC');
});

test('a car that passes nobody stays behind, and one that passes everybody leads', () => {
  const stuck = queue(), free = queue();
  risk.settleRunningOrder(stuck, 0.2, () => false);
  assert.equal(order(stuck), 'ABCD');
  assert.ok(stuck[3].time > stuck[2].time);
  risk.settleRunningOrder(free, 0.2, () => true);
  assert.equal(order(free), 'DABC');
  assert.equal(free[3].time, 99.9, 'a free car keeps its own lap time');
});

test('a car far ahead is never involved', () => {
  const cars = [{ name: 'A', time: 100 }, { name: 'B', time: 130 }, { name: 'C', time: 125 }];
  risk.settleRunningOrder(cars, 0.2, () => true);
  assert.deepEqual(cars.map(car => car.time), [100, 130, 125]);
});

test('the fastest cars rarely go out in the first part of qualifying', () => {
  let fast = 0, out = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const game = newCareer('Haas', seed);
    game.acknowledgeAllRequiredBriefings();
    const date = game.calendarDateIsoForRound(game.nextRound);
    if (date) game.simulateCalendarDaysTo(date);
    game.acknowledgeAllRequiredBriefings();
    game.runQualifying();
    const best = [...game.qualifyingPool].sort((a, b) => b.pace - a.pace).slice(0, 3);
    assert.equal(game.qualifyingPool.length, 22);
    const before = new Map(game.qualifyingPool.map(car => [car.name, car.lapSeconds]));
    game.runQualifying();
    for (const car of game.qualifyingPool) assert.equal(car.lapSeconds, before.get(car.name), 'luck is not carried to the next session');
    fast += 3; out += best.filter(car => game.q1Results.find(result => result.name === car.name).status.startsWith('Eliminated')).length;
  }
  assert.ok(out <= 1, `${out} of ${fast}`);
});

test('a stop brought forward by a Safety Car gets a tyre for the longer stint', () => {
  const pace = loadTs('src/app/domain/lap-pace.ts'), monaco = loadTs('src/app/domain/circuit-profiles.ts').circuitProfile('Monaco Grand Prix');
  assert.equal(pace.compoundForNextStint(['Medium'], 51, true, monaco.tyreWear), 'Hard');
  assert.equal(pace.compoundForNextStint(['Soft'], 51, true, monaco.tyreWear), 'Hard');
  assert.notEqual(pace.compoundForNextStint(['Hard'], 51, true, monaco.tyreWear), 'Hard', 'two compounds are required');
  assert.equal(pace.compoundForNextStint(['Hard', 'Medium'], 40, true, 1.2), 'Hard');
});

test('most cars make one stop at Monaco', () => {
  const { startNextRace } = require('./helpers/real-game.cjs');
  let stops = 0, cars = 0;
  for (let seed = 1; seed <= 4; seed++) {
    const game = newCareer('Haas', seed);
    game.calendar = [...game.calendar].sort((a, b) => Number(/Monaco/.test(b.name)) - Number(/Monaco/.test(a.name)));
    assert.match(game.nextRace.name, /Monaco/);
    startNextRace(game, false);
    if (/rain|wet/i.test(game.pendingRace.weather ?? '')) continue;
    for (const car of game.pendingRace.liveSnapshots.at(-1).entries) if (car.status !== 'DNF' && !car.fantasy) { cars++; stops += car.pitStops; }
  }
  assert.ok(cars > 0);
  assert.ok(stops / cars < 1.4, String(stops / cars));
});

test('worn tyres are changed later where places are hard to win back', () => {
  const pit = loadTs('src/app/domain/pit-wall.ts');
  assert.ok(pit.trackPositionCost(risk.passingEase(0.25)) > 11);
  assert.equal(pit.trackPositionCost(risk.passingEase(1.35)), 0);
});

test('a team answers a Safety Car on its first lap or not at all', () => {
  const pit = loadTs('src/app/domain/pit-wall.ts'), plan = loadTs('src/app/domain/live-pit-plan.ts');
  // Tyres of 8 laps are too fresh to replace when the Safety Car comes out; they must not become old enough behind it.
  for (const roll of [0.1, 0.6, 0.97]) for (const tyreAge of [8, 15, 25]) for (const due of [30, 45, Number.POSITIVE_INFINITY]) {
    const planned = since => pit.decide({ lap: 20 + since, laps: 57, scheduledStop: due, tyreAge: tyreAge + since, tyre: 'Medium', neutralisationType: 'SAFETY CAR', isNeutralised: true, rainActive: false,
      wetTyresMismatch: false, neutralisationWindow: true, tyreUrgency: true, undercutValue: 0, rivalResponseLikely: false, decisionRoll: roll, lapsSinceDeployed: since })?.kind;
    const live = since => plan.liveStopReason({ lap: 20 + since, totalLaps: 57, tyre: 'Medium', tyreAge: tyreAge + since, wear: 0.3, pitLoss: 22.8, next: { lap: due, weatherChange: false }, neutralisation: 'SAFETY CAR', decisionRoll: roll, lapsSinceDeployed: since });
    for (const since of [1, 2, 4]) { assert.equal(planned(since), planned(0)); assert.equal(live(since), live(0)); }
  }
});
