const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer } = require('./helpers/real-game.cjs');
const { startSeason } = loadTs('src/app/domain/start-seasons.ts');
const { circuitProfile } = loadTs('src/app/domain/circuit-profiles.ts');
const { flightBetween, along, onGlobe, angleBetween } = loadTs('src/app/domain/flights.ts');

test('every race of both start seasons has a flight from the race before it', () => {
  for (const year of [2026, 2027]) {
    const keys = startSeason(year).races.map(race => circuitProfile(race.name, race.circuit).key);
    keys.slice(1).forEach((key, i) => assert.ok(flightBetween(keys[i], key), `${year}: ${keys[i]} to ${key}`));
  }
});

test('the distance is the shortest way, and short or unknown trips have no flight', () => {
  const { from, to, km } = flightBetween('saudi', 'australia');
  assert.deepEqual([from.city, to.city, Math.round(km / 100)], ['Jeddah', 'Melbourne', 128]);
  assert.equal(Math.round(flightBetween('australia', 'saudi').km), Math.round(km));
  for (const [a, b] of [['mugello', 'misano'], ['monza', 'monza'], ['monza', 'nowhere']]) assert.equal(flightBetween(a, b), null);
  const a = onGlobe(21, 39), b = onGlobe(-37, 144), half = along(a, b, 0.5);
  assert.ok(Math.abs(angleBetween(a, half) - angleBetween(half, b)) < 1e-9);
});

const later = (iso, days) => { const date = new Date(`${iso}T12:00:00Z`); date.setUTCDate(date.getUTCDate() + days); return date.toISOString().slice(0, 10); };
test('every real team has a town to fly from', () => {
  const { realTeamRecord } = loadTs('src/app/domain/team-history.ts');
  for (const team of startSeason(2027).teams) assert.ok(flightBetween(realTeamRecord(team.name, 2027).base.split(',')[0], 'australia'), team.name);
});
test('the flight starts when race week arrives, and leaves for the race weekend', () => {
  const game = newCareer('Williams', 11);
  for (const task of ['processAgentReplies', 'processTransferRules', 'maybeGenerateDepartmentDispute']) game[task] = () => {};
  const arrive = () => { game.careerCalendarDateIso = later(game.nextCalendarRaceStartIso, -2); game.advanceToNextCalendarEvent(); };
  arrive();
  assert.equal(game.calendarDaysUntilRaceWeekend, 0);
  assert.deepEqual([game.flight.from.city, game.flight.to.city, game.flight.round], ['Grove', 'Melbourne', 1], 'the season starts at the factory');
  game.leaveFlight();
  game.completedRaces = [{ round: 1, name: game.nextRace.name, fantasyResults: [] }];
  arrive();
  assert.deepEqual([game.flight.from.city, game.flight.to.city, game.flight.race, game.flight.round, game.flight.dates], ['Melbourne', 'Shanghai', 'Chinese Grand Prix', 2, '13–15 Mar']);
  game.leaveFlight();
  assert.deepEqual([game.flight, game.activeTab], [null, 'race']);
});
