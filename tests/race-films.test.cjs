const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer, startNextRace } = require('./helpers/real-game.cjs');
const { finishFrame, crossingTimes, listedPlaces, FINISH_SECONDS } = loadTs('src/app/domain/finish-film.ts');

/** Drives the race up to the flag, with the engineer making every decision. */
function toTheFlag(seed) {
  const game = newCareer('Williams', seed, 2027);
  startNextRace(game, false);
  while (game.liveRaceLap < game.pendingRace.totalLaps || game.pendingRaceDecision) {
    if (game.pendingRaceDecision) game.letEngineerDecide(); else game.nextRaceLap();
  }
  game.stopAutoRace();
  game.films = [];
  return game;
}

test('the finish film shows the places and points of the official result', () => {
  for (const seed of [11, 12, 13, 14, 15, 16]) {
    const game = toTheFlag(seed), race = game.pendingRace;
    game.showFinish(); game.showFinish();
    assert.equal(game.films.length, 1, 'one finish per race');
    const film = game.films[0], end = finishFrame(film, FINISH_SECONDS);
    game.leaveFilm();
    assert.deepEqual([game.films.length, game.pendingRace, game.showRaceSummary], [0, null, true], 'the button opens the results');
    for (const car of film.own) {
      const result = race.fantasyResults.find(row => row.name === car.name);
      assert.deepEqual([car.place ? car.official : 0, car.points], [result.status === 'DNF' ? 0 : result.position, result.points], `seed ${seed}: ${car.name}`);
      assert.ok(end.facts.some(fact => fact.value === (car.place ? `P${car.official}` : 'Out')));
    }
  }
});

test('every car crosses in order, well inside the film, and never on top of another car', () => {
  const gaps = Array.from({ length: 22 }, (_, i) => i * i * .4), times = crossingTimes(gaps);
  times.slice(1).forEach((time, i) => assert.ok(time - times[i] >= .089));
  assert.ok(times.at(-1) < FINISH_SECONDS - .5);
  assert.deepEqual(crossingTimes([]), []);
});

const film = (places, official = places) => ({ kind: 'finish', race: 'Test Grand Prix', color: '#64c4ff',
  cars: Array.from({ length: 20 }, (_, i) => ({ name: `Driver Name${i + 1}`, color: '#fff', own: places.includes(i + 1), gap: i })),
  own: places.map((place, i) => ({ name: place ? `Driver Name${place}` : `Driver Out${i}`, team: 'Team', place, official: official[i], points: 0 })) });
test('the words follow the result: a win, a penalty and two cars out', () => {
  assert.equal(finishFrame(film([1, 12]), FINISH_SECONDS).head, 'You win!');
  assert.equal(finishFrame(film([1, 12]), 0).head, 'To the line');
  const penalty = finishFrame(film([1, 12], [3, 12]), FINISH_SECONDS);
  assert.equal(penalty.head, 'P3');
  assert.match(penalty.sub, /Name1 goes from P1 to P3/);
  const out = finishFrame(film([0, 0]), FINISH_SECONDS);
  assert.equal(out.head, 'Out');
  assert.match(out.sub, /None of your cars finished/);
  assert.deepEqual(listedPlaces(film([12, 18])), [0, 1, 2, 3, 4, 5, 6, 7, 11, 17]);
});

test('names a player typed are drawn as text', () => {
  const typed = film([1, 2]);
  typed.cars[0].name = typed.own[0].name = '<img/src=x>';
  assert.doesNotMatch(finishFrame(typed, FINISH_SECONDS).art, /<img/);
});
