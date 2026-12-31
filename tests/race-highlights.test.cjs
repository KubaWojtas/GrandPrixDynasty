const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer, newLeagueCareer, startNextRace, saveForReal, reopen } = require('./helpers/real-game.cjs');
const { raceHighlights, replayLaps, MOST_MOMENTS } = loadTs('src/app/domain/race-highlights.ts');

/** A race from the running order of each lap, best first. `stops` holds the laps a car stops on, `out` the lap it retires. */
function race(grid, laps, { stops = {}, out = {}, events = [] } = {}) {
  const snapshots = laps.map((order, index) => {
    const lap = index + 1, gone = Object.keys(out).filter(name => out[name] <= lap);
    return { lap, entries: [...order.filter(name => !gone.includes(name)), ...gone].map((name, place) => ({ name, team: 'T', position: place + 1, startingGridPosition: grid.indexOf(name) + 1, tyre: 'Hard',
      pitStops: (stops[name] ?? []).filter(stop => stop <= lap).length, status: gone.includes(name) ? 'DNF' : 'Finished', fantasy: name === 'Me Own', elapsedSeconds: lap * 90 + place, lapSeconds: 90 })) };
  });
  const last = snapshots.at(-1).entries;
  return raceHighlights({ circuit: 'Test', snapshots, events, results: last.map(({ name, position, status }) => ({ name, position, status })) });
}
const same = (order, count) => Array.from({ length: count }, () => order);
const A = 'Al Alpha', B = 'Bo Beta', C = 'Cy Gamma', M = 'Me Own';
const texts = highlights => highlights.moments.map(moment => `${moment.label}: ${moment.text}`);

test('the start and the finish are always there, and a pass on track names the car', () => {
  const highlights = race([A, B, M, C], [...same([A, B, C, M], 4), ...same([A, B, M, C], 4)]);
  assert.deepEqual(texts(highlights), ['Start: Own goes from P3 to P4.', 'Lap 5: Own passes Gamma.', 'Finish: Alpha wins. Own finishes P3.']);
  assert.equal(highlights.moments[1].change, 'P4 to P3');
  assert.deepEqual(highlights.drivers, [{ name: M, grid: 3, finish: 3, best: 'lap 5 (1 place)', worst: 'the start (1 place)' }]);
});

test('a rival who stops or retires is not a pass', () => {
  const stopped = race([A, B, M, C], [...same([A, B, M, C], 4), ...same([A, M, C, B], 4)], { stops: { [B]: [5] } });
  assert.deepEqual(texts(stopped), ['Start: Own holds P3.', 'Finish: Alpha wins. Own finishes P2.']);
  const retired = race([A, B, M, C], [...same([A, B, M, C], 8)], { out: { [B]: 5 } });
  assert.deepEqual(retired.drivers[0], { name: M, grid: 3, finish: 2 });
});

test('a stop is judged once the rival has made the same stop', () => {
  const highlights = race([A, B, M, C], [...same([A, B, M, C], 3), ...same([A, B, C, M], 2), ...same([A, M, C, B], 3)], { stops: { [M]: [4], [B]: [6], [A]: [], [C]: [] } });
  assert.equal(highlights.moments[1].text, 'Own stops for hard tyres. It gets him past Beta.');
  assert.equal(highlights.moments[1].change, '1 place won');
});

test('a loss tells its cause, and your retirement replaces the Safety Car it brings out', () => {
  const lost = race([A, B, M, C], [...same([A, B, M, C], 4), ...same([A, B, C, M], 4)], { events: [`CONTACT: ${C} and ${M} touch on lap 5 while fighting for position.`] });
  assert.equal(lost.moments[1].text, 'Own and Gamma touch. Gamma gets past Own.');
  const won = race([A, B, M, C], [...same([A, B, M, C], 4), ...same([A, M, B, C], 4)], { events: [`CONTACT: ${M} and ${B} touch on lap 5 while fighting for position.`] });
  assert.deepEqual(texts(won), ['Start: Own holds P3.', 'Lap 5: Own and Beta touch. Own passes Beta.', 'Finish: Alpha wins. Own finishes P2.'], 'one moment, not two');
  const slide = race([A, M, B, C], [...same([A, M, B, C], 4), ...same([A, B, M, C], 1), ...same([A, B, C, M], 3)], { events: [`${M} locks up on lap 5 and loses 2.1s.`] });
  assert.equal(texts(slide)[1], 'Laps 5 to 6: Own locks up. Beta and Gamma get past him.');
  const out = race([A, B, M, C], same([A, B, M, C], 8), { out: { [M]: 5 }, events: [`${M} retires on lap 5 after a driver incident.`, `SAFETY CAR deployed on lap 5 after ${M} crashes.`, 'Track clear on lap 7; racing resumes.'] });
  assert.deepEqual(texts(out), ['Start: Own holds P3.', 'Lap 5: Own is out of the race: crash.', 'Finish: Alpha wins.']);
  assert.deepEqual(out.drivers[0], { name: M, grid: 3, finish: 0, out: 'lap 5, crash' });
  assert.deepEqual(out.laps.map(lap => `${lap.lap}${lap.flag ?? ''}`), ['0', '1', '2', '3', '4', '5sc', '6sc', '7', '8']);
});

test('a replay starts two laps early, so the lap before is driven too', () => {
  assert.deepEqual(replayLaps({ from: 23, to: 23 }, 54), [21, 22, 23, 24]);
  assert.deepEqual(replayLaps({ from: 1, to: 1 }, 54), [0, 1, 2]);
  assert.deepEqual(replayLaps({ from: 54, to: 54 }, 54), [52, 53, 54]);
});

test('a pass and the laps around it can be shown close up, in the direction the moment tells', () => {
  const won = race([A, B, M, C], [...same([A, B, M, C], 4), ...same([A, M, B, C], 4)]).moments[1];
  // The cars are one second apart, so there is a fight on every lap once the start has settled.
  assert.deepEqual(won.fights.map(([lap]) => lap), [4, 5, 6]);
  assert.deepEqual(won.fights.find(fight => fight[0] === 5), [5, 2, 1, 1, -1, 2]);
  const lost = race([A, M, B, C], [...same([A, M, B, C], 4), ...same([A, B, M, C], 4)]).moments[1];
  assert.deepEqual(lost.fights.find(fight => fight[0] === 5), [5, 2, 1, 1, -1, 2]);
  const flagged = race([A, B, M, C], [...same([A, B, M, C], 4), ...same([A, M, B, C], 4)], { events: ['SAFETY CAR deployed on lap 5 for debris on track.', 'Track clear on lap 7; racing resumes.'] });
  assert.ok(flagged.moments.every(moment => (moment.fights ?? []).every(fight => fight[0] < 5 || fight[0] > 7)));
});

test('no laps or no cars of your own means no highlights', () => {
  assert.equal(raceHighlights({ circuit: 'Test', snapshots: [], events: [], results: [] }), null);
});

/** Every lap a replay needs is there, and the block stays small. */
function complete(highlights) {
  assert.ok(highlights.moments.length >= 2 && highlights.moments.length <= MOST_MOMENTS);
  const laps = new Set(highlights.laps.map(lap => lap.lap));
  for (const moment of highlights.moments) for (const lap of replayLaps(moment, highlights.totalLaps)) assert.ok(laps.has(lap), `lap ${lap}`);
  assert.ok(JSON.stringify(highlights).length < 16000, `${JSON.stringify(highlights).length} characters`);
}

test('only the last race keeps its highlights, also after a reload', () => {
  const game = newCareer('Haas', 7);
  for (let round = 0; round < 3; round++) { startNextRace(game, true); if (game.pendingRace) game.finishRace(); }
  assert.deepEqual(game.completedRaces.map(done => !!done.highlights), [false, false, true]);
  complete(game.completedRaces[2].highlights);
  assert.equal(game.completedRaces[2].liveSnapshots, undefined);
  const kept = JSON.stringify(game.completedRaces[2].highlights);
  saveForReal(game);
  assert.equal(JSON.stringify(reopen(game).completedRaces[2].highlights), kept);
});

test('a race in a lower league has highlights too', () => {
  const game = newLeagueCareer('MP Motorsport', 7);
  for (let run = 0; run < 3 && !game.completedRaces.length; run++) { startNextRace(game, true); if (game.pendingRace) game.finishRace(); }
  complete(game.completedRaces[0].highlights);
});
