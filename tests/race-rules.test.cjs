const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer, playLiveRace } = require('./helpers/real-game.cjs');
const rules = loadTs('src/app/domain/race-rules.ts');

/** A career that goes straight to the given race. */
function careerAt(name, seed, year) {
  const game = newCareer('Williams', seed, year);
  const round = game.calendar.findIndex(race => race.name === name);
  game.calendar = [game.calendar[round], ...game.calendar.filter((_, index) => index !== round)];
  assert.equal(game.nextRace.name, name);
  return game;
}
/** The longest run on one set of dry tyres of every car that finished, in laps. */
function longestStints(race) {
  const longest = {}, running = {};
  for (const { entries } of race.laps) for (const car of entries) {
    if (car.status === 'DNF') { delete longest[car.name]; continue; }
    const stint = running[car.name] ??= { stops: 0, laps: 0 };
    // The stop is at the end of the lap, so that lap still counts for the old set.
    if (!['Intermediate', 'Wet'].includes(stint.tyre ?? car.tyre)) longest[car.name] = Math.max(longest[car.name] ?? 0, stint.laps + 1);
    stint.laps = car.pitStops > stint.stops ? 0 : stint.laps + 1;
    stint.stops = car.pitStops; stint.tyre = car.tyre;
  }
  return longest;
}

test('races are shorter from 2027, and Monaco keeps its distance', () => {
  const laps = (name, year) => careerAt(name, 1, year).strategyRaceLaps;
  assert.deepEqual([laps('Qatar', 2026), laps('Qatar', 2027)], [57, 54]);
  assert.deepEqual([laps('Belgian', 2026), laps('Belgian', 2027)], [44, 42]);
  assert.deepEqual([laps('Monaco', 2026), laps('Monaco', 2027)], [78, 78]);
});

test('stops move only as far as the tyre limit asks', () => {
  assert.deepEqual([rules.minimumStops(57), rules.minimumStops(57, 27), rules.minimumStops(54, 25), rules.minimumStops(50, 25)], [0, 2, 2, 1]);
  assert.deepEqual(rules.stopsWithinLimit([20, 38], 57, 27), [20, 38]);
  assert.deepEqual(rules.stopsWithinLimit([2, 4], 57, 27), [3, 30]);
  assert.deepEqual(rules.stopsWithinLimit([30, 50], 57, 27), [27, 50]);
  assert.deepEqual(rules.stopsWithinLimit([30], 57), [30]);
});

test('the race plan in Qatar has two stops within the limit, and your own choice returns elsewhere', () => {
  for (const [year, limit] of [[2026, 27], [2027, 25]]) {
    const game = careerAt('Qatar', 2, year);
    game.strategyChartFocus = 'one';
    assert.equal(game.oneStopAllowed, false);
    assert.equal(game.strategyChartFocus, 'two');
    assert.match(game.raceRuleNotes()[0], new RegExp(`at most ${limit} laps`));
    const [asset] = game.fantasyDriverAssets;
    game.setStrategyChoice(asset, 'conservative');
    assert.equal(game.driverStopKind(asset), 'two');
    const legal = () => assert.ok(game.strategyPlanStints('two').every(stint => stint.laps <= limit), JSON.stringify(game.strategyPlanStints('two')));
    for (const [first, second] of [[2, 4], [50, 52], [2, 53], [20, 40]]) { game.strategyPitLapTwoA = first; game.strategyPitLapTwoB = second; legal(); }
    game.setQuickestStrategyLaps('two'); legal();
    game.calendar = [...game.calendar.slice(1), game.calendar[0]];
    assert.equal(game.strategyChartFocus, 'one');
  }
});

test('no car in Qatar runs a set of tyres past the limit, also when you call off your stops', () => {
  let forced = 0;
  for (const [year, limit] of [[2026, 27], [2027, 25]]) for (const seed of [3, 4, 5]) {
    const game = careerAt('Qatar', seed, year);
    if (seed === 5) {
      const nextLap = game.nextRaceLap;
      const { cancelPlannedStops } = loadTs('src/app/domain/live-pit-plan.ts');
      game.nextRaceLap = function () {
        const snapshot = this.pendingRace.liveSnapshots[Math.max(0, this.liveRaceLap - 1)];
        for (const car of snapshot.entries) if (car.fantasy) cancelPlannedStops(this.pendingRace.liveSnapshots, car, snapshot.lap, car.pitStops, car.tyre);
        return nextLap.call(this);
      };
    }
    Object.defineProperty(game, 'trueWeekendForecast', { value: game.trueWeekendForecast.map(day => ({ ...day, rainChance: 0 })) });
    const race = playLiveRace(game), log = [...new Set(race.laps.flatMap(lap => lap.events))].join('\n');
    const longest = longestStints(race);
    assert.ok(Object.keys(longest).length > 10);
    for (const [name, laps] of Object.entries(longest)) assert.ok(laps <= limit, `${year}, seed ${seed}: ${name} did ${laps} laps`);
    if (seed === 5) { forced += (log.match(/has to stop on lap \d+: this set/g) ?? []).length; assert.match(log, /TYRE LIMIT: .* has to stop by lap/); }
  }
  assert.ok(forced >= 3, 'the team calls the cars in itself');
});

test('a hot race day is a heat hazard: the rule is shown and every lap is a little slower', () => {
  const lapTime = heat => {
    const game = careerAt('Italian', 6, 2026);
    const forecast = game.trueWeekendForecast.map(day => ({ ...day, temperature: heat }));
    Object.defineProperty(game, 'trueWeekendForecast', { value: forecast });
    const notes = game.raceRuleNotes();
    const race = playLiveRace(game);
    return { notes, base: race.laps[0].entries[0].baseLapSeconds, log: race.laps[0].events.join('\n') };
  };
  const mild = lapTime(30), hot = lapTime(31);
  assert.deepEqual(mild.notes, []);
  assert.match(hot.notes[0], /^Heat hazard: 31°C/);
  assert.match(hot.log, /heat hazard is declared/);
  assert.ok(Math.abs(hot.base - mild.base - rules.HEAT_HAZARD_LAP_COST) < 1e-9);
});
