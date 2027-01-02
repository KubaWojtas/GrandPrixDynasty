const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer, startNextRace, tick } = require('./helpers/real-game.cjs');
const { eventOn, eventPose, eventLabel, SLIDE, STILL } = loadTs('src/app/domain/event-camera.ts');
const { raceHighlights } = loadTs('src/app/domain/race-highlights.ts');

const M = 'Me Own', B = 'Bo Beta', KINDS = Object.keys(STILL);
const order = (lap, out = []) => ({ lap, entries: ['Al Alpha', B, M, 'Cy Gamma', 'Di Delta'].filter(name => !out.includes(name)).concat(out).map((name, at) => ({ name, position: at + 1, status: out.includes(name) ? 'DNF' : 'Running' })) });
const seen = (events, laps = [order(6), order(7)]) => { const event = eventOn(laps, events, new Set([M])); return event && [event.kind, event.text, ...event.cars.map(car => `${car.name} P${car.position}`)]; };

test('each kind of event is read from the race log, for your own cars on this lap', () => {
  assert.deepEqual(seen([`CONTACT: ${B} and ${M} touch on lap 7 while fighting for position.`]), ['contact', 'Contact', `${M} P3`, `${B} P2`]);
  assert.deepEqual(seen([`TEAMMATE CONTACT: ${M} and Cy Gamma touch on lap 7 while racing.`]), ['contact', 'Contact', 'Cy Gamma P4', `${M} P3`]);
  assert.deepEqual(seen([`${M} has a moment and runs wide on lap 7, losing 2.14s.`]), ['wide', '−2.1 s', `${M} P3`]);
  assert.deepEqual(seen([`${M} suffers a puncture on lap 7 from critically worn tyres and makes an unscheduled stop.`]), ['puncture', 'Puncture', `${M} P3`]);
  assert.deepEqual(seen([`PROBLEM: ${M} has a slow puncture on lap 7.`]), ['puncture', 'Puncture', `${M} P3`]);
  assert.deepEqual(seen(['SAFETY CAR deployed on lap 7 after Ed Echo crashes.']), ['safety-car', 'Safety Car', 'Al Alpha P1', `${B} P2`, `${M} P3`, 'Cy Gamma P4']);
  for (const text of [`${M} has a moment and runs wide on lap 6, losing 2.1s.`, `${M} suffers a puncture on lap 70 from worn tyres.`, `${B} retires on lap 7 after a driver incident.`, 'VIRTUAL SAFETY CAR deployed on lap 7 for debris on track.', `${M} locks up on lap 7 and loses 0.40s.`]) assert.equal(seen([text]), null, text);
  assert.equal(eventOn([], [], new Set([M])), null);
});

test('a car that is out shows the place it had, and why, before anything else', () => {
  const laps = [order(6), order(7, [M])], out = cause => seen([`CONTACT: ${B} and ${M} touch on lap 7 while fighting for position.`, 'SAFETY CAR deployed on lap 7 after Me Own crashes.', `${M} retires on lap 7 ${cause}.`], laps);
  assert.deepEqual(out('after a driver incident'), ['crash', 'Out', `${M} P3`]);
  assert.deepEqual(out('with broken suspension after contact with Bo Beta'), ['crash', 'Out', `${M} P3`]);
  assert.deepEqual(out('with a power unit failure'), ['breakdown', 'Engine', `${M} P3`]);
  assert.deepEqual(out('with an electrical failure'), ['breakdown', 'Electrics', `${M} P3`]);
  // The team called him in, so no car stops on the road.
  assert.equal(seen([`${M} retires on lap 7 to save the gearbox.`], laps), null);
});

test('every picture moves without a jump, stays on the road and has words for a screen reader', () => {
  for (const kind of KINDS) {
    let last = eventPose(kind, 0);
    for (let t = 0; t <= 1; t += 0.005) {
      const now = eventPose(kind, t);
      assert.ok(now.road >= last.road - 1e-9, `${kind} never drives back`);
      now.cars.forEach((car, index) => {
        assert.ok(Math.abs(car.x - last.cars[index].x) < 3 && Math.abs(car.y - last.cars[index].y) < 2 && Math.abs(car.turn - last.cars[index].turn) < 3, `${kind} jumps at ${t}`);
        assert.ok(car.y >= 12 && car.y <= 40, `${kind} leaves the picture`);
      });
      last = now;
    }
    assert.ok(eventLabel({ lap: 7, kind, text: '', cars: [{ name: M, position: 3 }, { name: B, position: 2 }] }).startsWith(kind === 'safety-car' ? 'The Safety Car' : 'Own '));
  }
  assert.equal(eventPose('crash', 1).road, eventPose('crash', SLIDE.crash[1]).road, 'a crashed car stands still');
});

test('the highlights keep the event of a moment', () => {
  const entries = lap => order(lap, lap > 4 ? [M] : []).entries.map(car => ({ ...car, team: 'T', tyre: 'Hard', pitStops: 0, fantasy: car.name === M, elapsedSeconds: lap * 90 + car.position, lapSeconds: 90 }));
  const events = [`${M} retires on lap 5 after a driver incident.`, 'SAFETY CAR deployed on lap 5 after Me Own crashes.', 'Track clear on lap 7; racing resumes.'];
  const highlights = raceHighlights({ circuit: 'Test', snapshots: Array.from({ length: 8 }, (_, index) => ({ lap: index + 1, entries: entries(index + 1) })), events, results: [] });
  assert.deepEqual(highlights.moments[1].events, [{ lap: 5, kind: 'crash', text: 'Out', cars: [[2, 3]] }]);
});

test('real races show events of your cars', () => {
  const kinds = new Set();
  let covered = '', afterwards = 0;
  for (const [team, seed] of [['Haas', 7], ['Haas', 3]]) {
    const game = newCareer(team, seed);
    startNextRace(game, false);
    assert.equal(game.eventCloseUp(), null);
    game.autoRace();
    while (!game.liveRaceOver) {
      game.films = []; // No screen here to play them.
      if (game.pendingRaceDecision) { game.handledRaceDecisionKeys.push(`${game.pendingRaceDecision.kind}:${game.pendingRaceDecision.lap}`); game.pendingRaceDecision = null; }
      if (game.autoRaceHandle) tick(); else game.autoRace();
      const event = game.eventCloseUp();
      if (covered) { assert.ok(event, `${covered} shows after the question`); afterwards++; }
      covered = event && game.pendingRaceDecision ? event.kind : '';
      if (!event) continue;
      assert.equal(event, game.eventCloseUp(), 'the same lap keeps the same event');
      assert.ok(event.kind === 'safety-car' || event.cars.some(car => car.own));
      kinds.add(event.kind);
    }
  }
  assert.ok(kinds.size >= 2, [...kinds].join());
  assert.ok(afterwards > 0, 'a question covered an event');
});
