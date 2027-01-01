const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer, startNextRace } = require('./helpers/real-game.cjs');
const plan = loadTs('src/app/domain/live-pit-plan.ts');
const { stopPaysOff } = loadTs('src/app/domain/tyre-life.ts');

const ME = { name: 'Max Mine', fantasy: true, pitStops: 0, tyre: 'Medium' }, RACE = { totalLaps: 60, wear: 1, pitLoss: 22 };
/** Sixty laps with these stops in the plan: [lap, tyre]. */
function laps(stops) {
  return Array.from({ length: 60 }, (_, at) => {
    const done = stops.filter(([lap]) => lap <= at + 1);
    return { lap: at + 1, entries: [{ ...ME, pitStops: done.length, tyre: done.at(-1)?.[1] ?? 'Medium' }], events: done.map(([lap, tyre]) => `${ME.name} pits on lap ${lap} for fresh tyres (${tyre}).`) };
  });
}
const stopsIn = list => list.flatMap((lap, at) => (at && lap.entries[0].pitStops > list[at - 1].entries[0].pitStops ? [lap.lap] : []));

test('a stop for rain that has not come yet is dropped, with its line in the race log', () => {
  const list = laps([[39, 'Intermediate'], [50, 'Medium']]);
  const lines = plan.dropWeatherStops(list, ME, 35, 'Medium', RACE);
  assert.deepEqual(stopsIn(list), []);
  assert.equal(lines.length, 2);
  assert.deepEqual(list.at(-1).events, []);
});

test('the dry stops before the rain stay in the plan', () => {
  const list = laps([[20, 'Hard'], [45, 'Intermediate']]);
  plan.dropWeatherStops(list, ME, 10, 'Hard', RACE);
  assert.deepEqual(stopsIn(list), [20]);
  assert.equal(list.at(-1).entries[0].tyre, 'Hard');
});

test('a dry plan is left alone', () => {
  const list = laps([[20, 'Hard'], [40, 'Medium']]);
  assert.deepEqual(plan.dropWeatherStops(list, ME, 10, 'Hard', RACE), []);
  assert.deepEqual(stopsIn(list), [20, 40]);
});

test('a second set of rain tyres stays only when it is worth the stop', () => {
  const late = laps([[42, 'Intermediate'], [55, 'Intermediate']]);
  plan.dropWeatherStops(late, ME, 41, 'Intermediate', RACE);
  assert.deepEqual(stopsIn(late), [42], 'five laps before the flag it is not');
  const early = laps([[6, 'Intermediate'], [35, 'Intermediate']]), wear = 1.6;
  assert.equal(stopPaysOff({ tyre: 'Intermediate', tyreAge: 30, wear, laps: 25, pitLoss: 22 }), true);
  plan.dropWeatherStops(early, ME, 5, 'Intermediate', { ...RACE, wear });
  assert.deepEqual(stopsIn(early), [6, 35]);
});

/** A dry live race on lap 20 under a Safety Car, with rain (and the stop for it) coming on lap 26. */
function safetyCarRace(calls = []) {
  const game = newCareer('Williams', 21);
  startNextRace(game, false); game.stopAutoRace();
  const race = game.pendingRace, total = race.totalLaps;
  race.sky = '0'.repeat(25) + '2'.repeat(total - 25); race.weatherCalls = calls;
  for (const snap of race.liveSnapshots) for (const car of snap.entries) if (car.fantasy) { car.status = 'Finished'; car.pitStops = snap.lap >= 26 ? 1 : 0; car.tyre = snap.lap >= 26 ? 'Intermediate' : 'Medium'; }
  while (game.liveRaceLap < 20) { game.pendingRaceDecision = null; game.nextRaceLap(); }
  game.pendingRaceDecision = { kind: 'safety-car', event: 'SAFETY CAR deployed on lap 20', lap: 20, title: 'Safety Car', description: '' };
  return game;
}
const own = game => game.liveRaceLapSnapshot.entries.filter(car => car.fantasy && car.status !== 'DNF');

test('after a Safety Car stop the team never comes in for rain without asking you', () => {
  const game = safetyCarRace(), race = game.pendingRace;
  game.answerRaceCall('pit');
  for (const car of own(game)) assert.equal(game.troubleSituation(race, car, 20).stopIn, Infinity, 'nothing hidden is left in the plan');
  let asked = 0;
  while (game.liveRaceLap < 32 && !asked) {
    if (game.pendingRaceDecision?.kind === 'rain') asked = game.liveRaceLap;
    else { game.pendingRaceDecision = null; game.nextRaceLap(); }
    if (!asked && game.pendingRaceDecision?.kind !== 'rain') for (const car of own(game)) if (!car.damage?.length && !car.trouble) assert.equal(car.pitStops, 1, `lap ${game.liveRaceLap}`);
  }
  assert.ok(asked >= 26, 'the rain question comes when it rains');
});

test('the engineer waits with the stop when he expects rain soon', () => {
  const { neutralisedPitCalls } = loadTs('src/app/domain/pit-wall.ts');
  const car = { name: 'Max Mine', tyre: 'Medium', tyreAge: 20, tyreConditionPercent: 50, pitStops: 0 }, box = (more, rainIn) => neutralisedPitCalls([{ ...car, ...more }], 30, rainIn)[0].box;
  assert.deepEqual([box({}), box({}, 4), box({}, 12)], [true, false, true]);
  assert.equal(box({ tyreConditionPercent: 20 }, 4), true, 'these tyres do not last until the rain');
  assert.equal(neutralisedPitCalls([car], 30, 4)[0].reason, 'rain is expected in about 4 laps, so wait with the stop');
  const pick = sure => { const game = safetyCarRace([{ lap: 18, at: 25, sky: 2, sure }]); for (const own of game.liveRaceLapSnapshot.entries) if (own.fantasy) Object.assign(own, { tyre: 'Medium', tyreAge: 20, tyreConditionPercent: 50, damage: [] }); return game.raceCall().options.find(option => option.pick).choice; };
  assert.equal(pick(0.8), 'stay');
  assert.equal(pick(0.5), 'pit', 'not on a guess');
});

test('the Safety Car question warns for the weather your engineer expects, and only then', () => {
  assert.doesNotMatch(safetyCarRace().raceCall().detail, /expects/);
  const game = safetyCarRace([{ lap: 18, at: 25, sky: 2, sure: 0.8 }]);
  assert.match(game.raceCall().detail, / Your engineer expects rain in about 5 laps \(very sure\), so you may need another stop then\.$/);
});
