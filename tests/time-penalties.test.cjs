const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const { RaceFinishFeature } = loadTs('src/app/features/race-finish.feature.ts');

const penalty = name => `PENALTY: ${name} receives a 5-second time penalty for repeated track limits on lap 9.`;
/** Finishes a race with these cars, [name, seconds on the road, yours?, status], in order on the road. */
function finish(cars, events) {
  const row = ([name, elapsedSeconds, fantasy = false, status = 'Finished'], index) => ({ name, team: 'Team', position: index + 1, points: 0, status, gap: 'old', fantasy, elapsedSeconds, pitStops: 1, tyre: 'Hard' });
  const rows = cars.map(row);
  const race = { name: 'Monaco Grand Prix', results: rows.filter(r => !r.fantasy).map(r => ({ ...r })), fantasyResults: rows.filter(r => r.fantasy).map(r => ({ ...r })), raceEvents: [...events], liveSnapshots: [{ lap: 10, entries: rows, events }] };
  RaceFinishFeature.prototype.applyFinalSnapshotClassification.call({ handledRaceDecisionKeys: [], formatRaceTime: seconds => `time ${seconds}`, pointsForPlace: (_, place) => [25, 18, 15, 12, 10, 8, 6, 4, 2, 1][place - 1] ?? 0 }, race);
  const order = [...race.results, ...race.fantasyResults].sort((a, b) => a.position - b.position);
  return { race, names: order.map(r => r.name), gaps: order.map(r => r.gap), points: order.map(r => r.points), stewards: race.raceEvents.filter(event => event.startsWith('STEWARDS')) };
}

test('a time penalty costs places, points and the win when you finish the race yourself', () => {
  const result = finish([['Albon', 100, true], ['Leclerc', 102], ['Norris', 104], ['Piastri', 110]], [penalty('Albon')]);
  assert.deepEqual(result.names, ['Leclerc', 'Norris', 'Albon', 'Piastri']);
  assert.deepEqual(result.gaps, ['time 102', '+2.000s', '+3.000s', '+8.000s']);
  assert.deepEqual(result.points, [25, 18, 15, 12]);
  assert.equal(result.race.winner, 'Leclerc');
  assert.equal(result.race.fantasyPoints, 15);
  assert.deepEqual(result.stewards, ['STEWARDS: 5-second penalty for Albon · P1 → P3']);
});

test('a penalty that changes no places is still counted, once, and reported', () => {
  const result = finish([['Albon', 100, true], ['Leclerc', 110]], [penalty('Albon'), penalty('Albon')]);
  assert.deepEqual(result.gaps, ['time 105', '+5.000s']);
  assert.deepEqual(result.stewards, ['STEWARDS: 5-second penalty for Albon · stays P1']);
});

test('warnings and retired cars do not change the result', () => {
  const result = finish([['Leclerc', 100], ['Norris', 102], ['Albon', 60, true, 'DNF']], ['TRACK LIMITS: Leclerc receives a warning on lap 4 for exceeding track limits.', penalty('Albon')]);
  assert.deepEqual(result.names, ['Leclerc', 'Norris', 'Albon']);
  assert.deepEqual(result.gaps, ['time 100', '+2.000s', 'DNF']);
  assert.deepEqual(result.stewards, []);
});
