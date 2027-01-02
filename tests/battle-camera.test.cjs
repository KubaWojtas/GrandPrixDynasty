const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer, startNextRace, tick } = require('./helpers/real-game.cjs');
const { closeFight, closeUpPose, ROAD } = loadTs('src/app/domain/battle-camera.ts');

/** Laps from the times behind the leader: `{ A: 0, B: 0.8 }`. A second number is the pit stops made. */
const race = (first, ...laps) => laps.map((times, index) => ({ lap: first + index, entries: Object.entries(times).map(([name, value]) => [name, ...[value].flat()]).sort((a, b) => a[1] - b[1])
  .map(([name, elapsedSeconds, pitStops = 0], at) => ({ name, elapsedSeconds, pitStops, position: at + 1, status: 'Running' })) }));
const own = new Set(['B']), never = () => false;
const show = (laps, mine = own, quiet = never) => { const fight = closeFight(laps, mine, quiet); return fight && [fight.chaser, fight.target, +fight.from.toFixed(2), +fight.to.toFixed(2), fight.position]; };

test('a fight opens after two laps within a second and closes above a second and a half', () => {
  assert.equal(show(race(5, { A: 0, B: 0.8 })), null);
  assert.deepEqual(show(race(5, { A: 0, B: 0.8 }, { A: 0, B: 0.6 })), ['B', 'A', 0.8, 0.6, 1]);
  assert.equal(show(race(5, { A: 0, B: 0.8 }, { A: 0, B: 1.2 })), null);
  assert.deepEqual(show(race(5, { A: 0, B: 0.8 }, { A: 0, B: 0.6 }, { A: 0, B: 1.4 })), ['B', 'A', 0.6, 1.4, 1]);
  assert.equal(show(race(5, { A: 0, B: 0.8 }, { A: 0, B: 0.6 }, { A: 0, B: 1.6 })), null);
});

test('a pass swaps the cars, and the fight goes on the other way round', () => {
  const laps = race(5, { A: 0, B: 0.8 }, { A: 0, B: 0.4 }, { B: 0, A: 0.3 }, { B: 0, A: 0.5 });
  assert.deepEqual(show(laps.slice(0, 3)), ['B', 'A', 0.4, -0.3, 1]);
  assert.deepEqual(show(laps), ['A', 'B', 0.3, 0.5, 1]);
  assert.deepEqual(show(race(5, { B: 0, A: 0.8 }, { B: 0, A: 0.4 }, { A: 0, B: 2 })), ['A', 'B', 0.4, -2, 1]);
});

test('nothing shows at the start, on quiet laps, after a stop, or between two rivals', () => {
  assert.equal(show(race(2, { A: 0, B: 0.8 }, { A: 0, B: 0.6 })), null);
  assert.equal(show(race(5, { A: 0, B: 0.8 }, { A: 0, B: 0.6 }), own, lap => lap === 5), null);
  assert.equal(show(race(5, { A: 0, B: 0.8 }, { A: 0, B: 0.6 }, { B: 0, A: [0.5, 1] })), null);
  assert.equal(show(race(5, { A: 0, B: 0.8 }, { A: 0, B: 0.6 }), new Set(['C'])), null);
  assert.equal(closeFight([], own, never), null);
});

test('of two fights the highest place shows, but a pass comes first, and your own two cars count', () => {
  const both = new Set(['B', 'D']);
  assert.deepEqual(show(race(5, { A: 0, B: 0.5, C: 9, D: 9.5 }, { A: 0, B: 0.5, C: 9, D: 9.5 }), both).slice(0, 2), ['B', 'A']);
  assert.deepEqual(show(race(5, { A: 0, B: 0.5, C: 9, D: 9.5 }, { A: 0, B: 0.5, C: 9, D: 9.5 }, { A: 0, B: 0.5, D: 9, C: 9.5 }), both).slice(0, 2), ['D', 'C']);
  assert.deepEqual(show(race(5, { B: 0, D: 0.5 }, { B: 0, D: 0.4 }), both).slice(0, 2), ['D', 'B']);
});

test('the car behind stays on the road, moves up smoothly, and never touches the car in front', () => {
  let last = closeUpPose(3).back;
  assert.ok(last > 27, 'the whole car is on the road');
  for (let gap = 1.5; gap >= 0; gap -= 0.01) {
    const { back, side, scale } = closeUpPose(gap);
    assert.ok(back >= last - 0.001 && back - last < 8, `no jump at ${gap}`);
    assert.ok(ROAD.front - back >= 105 * scale - 1 || side * 2 >= 47 * scale - 1, `the cars overlap at ${gap}`);
    last = back;
  }
  assert.equal(closeUpPose(0).back, ROAD.front);
  assert.deepEqual(closeUpPose(-0.4), closeUpPose(0.4));
});

test('a real race shows fights of your cars under the map, and the legend at other times', () => {
  const game = newCareer('Williams', 11), seen = [];
  startNextRace(game, false);
  assert.equal(game.closeUp(), null);
  game.autoRace();
  while (!game.liveRaceOver) {
    game.films = []; // No screen here to play them.
    if (game.pendingRaceDecision) { game.handledRaceDecisionKeys.push(`${game.pendingRaceDecision.kind}:${game.pendingRaceDecision.lap}`); game.pendingRaceDecision = null; }
    if (!game.autoRaceHandle) game.autoRace();
    tick();
    const fight = game.closeUp();
    if (!fight) continue;
    seen.push(fight);
    assert.equal(fight, game.closeUp(), 'the same lap keeps the same fight');
    assert.ok(fight.chaser.own || fight.target.own);
    assert.equal(fight.result !== '', fight.to < 0);
    assert.ok(!['sc', 'red'].includes(game.liveTrackFlag()?.kind));
  }
  assert.ok(seen.length > 3 && seen.length < game.liveRaceLap, `${seen.length} laps`);
  assert.match(fs.readFileSync('src/app/pit-wall/pit-wall-panels.component.html', 'utf8'), /gpd-event-camera \*ngIf="g\.eventCloseUp\(\) as event; else noEvent"[^]+gpd-battle-camera \*ngIf="g\.closeUp\(\) as fight; else mapLegend"/);
});
