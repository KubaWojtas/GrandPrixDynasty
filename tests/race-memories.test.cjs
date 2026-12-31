const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer, playLiveRace, startNextRace, saveForReal, reopen } = require('./helpers/real-game.cjs');
const { memoryBefore, memoryAfter, seasonMemories } = loadTs('src/app/domain/race-memories.ts');

const A = 'Al Alpha', B = 'Bo Beta', C = 'Cy Gamma';
/** A race from the places of the drivers; 0 means he did not finish. */
const ride = (year, round, race, places, league = '') => ({ year, round, race, league, own: Object.entries(places).map(([name, position]) => ({ name, position: position || 20, out: !position })) });
const many = (count, places, race = 'Elsewhere', from = 1) => Array.from({ length: count }, (_, index) => ride(2026, from + index, race, places));
const before = (history, extra = {}) => memoryBefore(history, { year: 2027, race: 'Monaco', league: '', drivers: [A, B], ...extra });
const after = (history, places, race = 'Monaco') => memoryAfter(history, ride(2027, 6, race, places));

test('before a race the rarest memory is told, and nothing when there is none', () => {
  const lastYear = ride(2026, 6, 'Monaco', { [A]: 3, [B]: 0 });
  assert.equal(before([]), '');
  assert.equal(before(many(3, { [A]: 9, [B]: 12 })), '');
  assert.equal(before([lastYear]), 'Last year here: Al Alpha P3, and Bo Beta did not finish. It was your first podium.');
  assert.equal(before([ride(2026, 6, 'Monaco', { [A]: 0, [B]: 0 })]), 'Last year here: neither car finished.');
  assert.equal(before([ride(2025, 6, 'Monaco', { [A]: 8, [B]: 7 })]), 'In 2025 here: Bo Beta P7 and Al Alpha P8.');
  assert.equal(before([lastYear], { drivers: [A, C] }), 'Cy Gamma races for you for the first time.');
  assert.equal(before([ride(2025, 6, 'Monaco', { [B]: 1 }), lastYear], { drivers: [A, C] }), 'You won here in 2025, with Bo Beta.');
  assert.equal(before([...many(24, { [A]: 9 }), ride(2026, 25, 'Monaco', { [B]: 1 })]), 'Al Alpha starts his 25th race for you.');
  assert.equal(before(many(49, { [A]: 9, [B]: 9 })), 'Al Alpha and Bo Beta start their 50th race for you.');
});

test('a race in another league is not a memory of this one', () => {
  assert.equal(before([ride(2026, 6, 'Monaco', { [A]: 1, [B]: 2 }, 'F2')]), '');
  assert.equal(after([ride(2026, 6, 'Monaco', { [A]: 4, [B]: 5 }, 'F2')], { [A]: 6, [B]: 7 }).text, '');
});

test('after the flag: a first win, a first podium, a points record, then the best result here', () => {
  assert.deepEqual(after([], { [A]: 1, [B]: 2 }), { text: 'Al Alpha wins for you for the first time.', lifted: [A] });
  assert.deepEqual(after([ride(2026, 1, 'X', { [A]: 1 })], { [A]: 1, [B]: 3 }), { text: 'Bo Beta is on the podium for you for the first time.', lifted: [] });
  const points = many(4, { [A]: 9 }), dry = many(1, { [A]: 14 }, 'Elsewhere', 20);
  assert.equal(after(points, { [A]: 8 }).text, '5 races in a row in the points: a new record for you.');
  assert.equal(after([...points, ...dry], { [A]: 8 }).text, '');
  assert.equal(after([...many(6, { [A]: 9 }), ...dry, ...many(4, { [A]: 9 })], { [A]: 8 }).text, '', 'a longer run came before');
  const here = [ride(2024, 6, 'Monaco', { [A]: 6 }), ride(2025, 6, 'Monaco', { [A]: 12 }), ride(2026, 6, 'Monaco', { [A]: 15 })];
  assert.equal(after(here, { [A]: 5 }).text, 'P5 is your best result here so far.');
  assert.equal(after(here, { [A]: 9 }).text, 'Your best result here since 2024.');
  assert.equal(after(here, { [A]: 16 }).text, '');
  assert.equal(after(here, { [A]: 0 }).text, '');
});

test('a milestone race lifts the driver, but is not told twice', () => {
  assert.deepEqual(after(many(24, { [A]: 14 }), { [A]: 15 }), { text: '', lifted: [A] });
});

test('the winter looks back at the best day, the worst day and what was new', () => {
  const history = [...many(24, { [B]: 12 }).map(race => ({ ...race, year: 2025 })), ride(2026, 1, 'Bahrain Grand Prix', { [A]: 1, [B]: 4 }), ride(2026, 2, 'Miami Grand Prix', { [A]: 0, [B]: 0 }), ride(2026, 3, 'Suzuka', { [A]: 1, [B]: 9 })];
  assert.equal(seasonMemories(history, 2026), 'Our best day was the Bahrain Grand Prix: Al Alpha P1 and Bo Beta P4. Our worst day was the Miami Grand Prix: neither car finished. Al Alpha won for you for the first time at the Bahrain Grand Prix. Bo Beta drove his 25th race for you at the Bahrain Grand Prix.');
  assert.equal(seasonMemories(history.slice(0, -2), 2026), '');
  assert.match(seasonMemories(history.map(race => ({ ...race, league: 'F2' })), 2026), /^Our best day was the Bahrain feature race: /);
});

test('in a real career the memories come from the saved races, also after a reload', () => {
  const game = newCareer('Williams', 11);
  assert.equal(game.nextRaceMemory(), '');
  playLiveRace(game);
  const [first] = game.completedRaces, names = game.ownDriversOf(first);
  assert.equal(names.length, 2);
  assert.deepEqual(game.ownRaces().map(race => race.own.map(car => car.name)), [names]);
  assert.equal(game.raceMemory(first), memoryAfter([], game.ownRace(first)).text);
  assert.equal(game.raceMemory({ ...first, beforeYou: true }), '');

  // The same race a year ago, once with the drivers kept and once from an older save.
  // The name as the race itself would be saved.
  startNextRace(game, false);
  const saved = game.pendingRace.name;
  game.pendingRace = null; game.liveRaceActive = false;
  const results = [{ name: names[0], position: 1, points: 25, status: 'Finished' }, { name: 'Somebody Else', position: 2, points: 18, status: 'Finished' }];
  const archive = extra => [{ year: 2025, racesCompleted: 1, teamPoints: 25, budgetAtFinish: 0, finalPosition: 1, driverLineup: names, raceResults: [{ round: 2, name: saved, winner: names[0], teamPoints: 25, driverResults: results, ...extra }] }];
  for (const extra of [{}, { own: [names[0]] }]) {
    game.careerSeasonHistory = archive(extra);
    assert.equal(game.nextRaceMemory(), `You won here last year, with ${names[0]}.`);
  }
  saveForReal(game);
  assert.equal(reopen(game).nextRaceMemory(), `You won here last year, with ${names[0]}.`);
  game.careerSeasonHistory = archive({ own: [] });
  assert.equal(game.ownRaces().length, 1, 'a race from before you came is not yours');
});

test('a first win lifts morale once, and the winter mail comes once', () => {
  const game = newCareer('Williams', 11);
  playLiveRace(game); playLiveRace(game);
  const [first] = game.completedRaces, [name] = game.ownDriversOf(first);
  game.completedRaces = [];
  const won = { ...first, fantasyResults: first.fantasyResults.map(row => row.name === name ? { ...row, position: 1, status: 'Finished' } : { ...row, position: 9 }) };
  game.driverMorale[name] = 60;
  game.liftFromMemories(won);
  assert.equal(game.driverMorale[name], 63);
  game.completedRaces = [won, { ...first, round: 2 }];
  game.liftFromMemories({ ...won, round: 3 });
  assert.equal(game.driverMorale[name], 63);
  game.sendSeasonMemories(); game.sendSeasonMemories();
  const mails = game.careerMail.filter(mail => mail.subject === `Looking back at ${game.seasonYear}`);
  assert.equal(mails.length, 1);
  assert.match(mails[0].body, /^Our best day was /);
});
