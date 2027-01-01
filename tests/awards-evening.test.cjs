const test = require('node:test');
const assert = require('node:assert/strict');
const { newCareer, newLeagueCareer, startNextRace, saveForReal, reopen } = require('./helpers/real-game.cjs');
const { loadTs } = require('./helpers/load-ts.cjs');
const awards = loadTs('src/app/domain/awards-evening.ts');

const car = (name, position, elapsedSeconds, more = {}) => ({ name, team: 'T', position, elapsedSeconds, status: 'Finished', pitStops: 0, tyre: 'Soft', fantasy: name.startsWith('Own'), lapSeconds: 90, ...more });
const lap = (number, ...names) => ({ lap: number, entries: names.map((name, index) => car(name, index + 1, number * 90 + index * 0.5)) });
const race = (laps, own = ['Own A', 'Own B'], name = 'Austrian Grand Prix') => ({ name, circuit: 'Red Bull Ring', laps, events: [], own: own.map(item => ({ name: item, position: laps.at(-1).entries.findIndex(entry => entry.name === item) + 1, out: false })) });

test('the pass for the highest place wins, and a teammate or a pit stop is no pass', () => {
  const laps = [lap(1, 'Rival', 'Other', 'Own A', 'Own B'), lap(2, 'Rival', 'Own A', 'Other', 'Own B'), lap(3, 'Own A', 'Rival', 'Other', 'Own B'), lap(4, 'Own A', 'Rival', 'Own B', 'Other')];
  const { fight, won } = awards.bestPass(laps, ['Own A', 'Own B']);
  assert.deepEqual([fight.chaser, fight.target, fight.lap, fight.position, won], ['Own A', 'Rival', 3, 1, 1]);
  assert.equal(awards.bestPass([lap(1, 'Own A', 'Own B', 'Rival'), lap(2, 'Own B', 'Own A', 'Rival')], ['Own A', 'Own B']), null);
  const stop = [lap(1, 'Rival', 'Own A'), lap(2, 'Own A', 'Rival')];
  stop[1].entries[1].pitStops = 1;
  assert.equal(awards.bestPass(stop, ['Own A']), null);
});

test('the season keeps the better pass with a short replay, and the biggest comeback', () => {
  const evening = awards.newAwardsEvening(2027, 'T');
  const low = [lap(1, 'X', 'Y', 'Rival', 'Own A'), lap(2, 'X', 'Y', 'Own A', 'Rival'), lap(3, 'X', 'Y', 'Own A', 'Rival')];
  awards.keepBest(evening, race(low, ['Own A']));
  assert.equal(evening.pass.position, 3);
  assert.deepEqual(evening.pass.replay.laps.map(item => item.lap), [0, 1, 2, 3]);
  assert.equal(evening.pass.replay.moments[0].change, 'P4 to P3');
  assert.equal(evening.pass.replay.cars[evening.pass.replay.moments[0].fights[0][1]].name, 'Own A');
  assert.equal(evening.comeback, undefined);
  const high = [lap(1, 'X', 'Rival', 'Own A'), lap(2, 'X', 'Own A', 'Rival')];
  high[0].entries[2].startingGridPosition = 9;
  awards.keepBest(evening, race(high, ['Own A'], 'Hungarian Grand Prix'));
  assert.equal(evening.pass.race, 'Hungarian Grand Prix');
  assert.deepEqual(evening.comeback, { race: 'Hungarian Grand Prix', driver: 'Own A', grid: 9, finish: 2 });
  awards.keepBest(evening, race(low, ['Own A']));
  assert.equal(evening.pass.position, 2, 'a lesser pass does not replace it');
  assert.deepEqual(awards.restoreAwardsEvening(JSON.parse(JSON.stringify(evening))), evening);
  for (const broken of [null, 7, 'x', [], { year: 2027 }, { year: 2027, team: 'T', pass: { driver: 'A' }, comeback: 3, speech: 'sing' }]) assert.equal(awards.restoreAwardsEvening(broken).pass, undefined);
});

test('driver of the year: points first, then the best finish', () => {
  const row = (name, points, position, out = false) => ({ name, points, position, out });
  assert.equal(awards.driverOfTheYear([[row('A', 8, 6), row('B', 10, 5)], [row('A', 4, 8), row('B', 0, 20, true)]]).name, 'A');
  assert.equal(awards.driverOfTheYear([[row('A', 0, 14), row('B', 0, 12)]]).name, 'B');
  assert.equal(awards.driverOfTheYear([[row('A', 0, 20, true)]]), null);
});

const finished = () => { const game = newCareer('Williams', 5, 2027); while (!game.seasonComplete) startNextRace(game, true); return game; };
const game = finished();
const fresh = () => { game.showSeasonSummary = true; game.careerDismissed = false; game.awardsEvening = { ...game.thisEvening(), seen: false, speech: undefined, promise: undefined }; return game; };

test('a real season ends with the evening, then the tables, and survives a reload', () => {
  fresh();
  const view = game.awardsEveningView(), { pass, comeback } = game.awardsEvening;
  assert.ok(game.awardsEveningOpen() && view.winner && pass && comeback);
  assert.ok(pass.replay.laps.length <= 4 && JSON.stringify(pass).length < 6000, String(JSON.stringify(pass).length));
  assert.ok(comeback.grid - comeback.finish >= 3);
  assert.deepEqual(view.prizes.slice(0, 3).map(prize => prize.title), ['Best team weekend', 'Pass of the year', 'Best comeback']);
  assert.equal(game.awardsEveningView(), view, 'the same content keeps the same rows');
  saveForReal(game);
  assert.deepEqual(JSON.parse(JSON.stringify(reopen(game).awardsEvening.pass)), JSON.parse(JSON.stringify(pass)));
  game.leaveAwardsEvening();
  assert.equal(game.awardsEveningOpen(), false);
  assert.equal(game.showSeasonSummary, true);
});

test('each speech does what it says, and there is only one', () => {
  const names = fresh().fantasyDriverAssets.map(asset => game.driverName(asset));
  for (const name of names) game.driverMorale[name] = 60;
  const role = Object.keys(game.staffRoster).find(key => game.staffRoster[key]), trust = game.staffRelationship(role).trust, board = game.boardConfidence = 60;
  game.giveSpeech('drivers');
  game.giveSpeech('promise');
  assert.deepEqual(names.map(name => game.driverMorale[name]), [64, 64]);
  assert.equal(game.boardConfidence, board);
  fresh().giveSpeech('factory');
  assert.equal(game.staffRelationship(role).trust, Math.min(100, trust + 4));
  fresh().giveSpeech('promise');
  assert.equal(game.boardConfidence, 64);
  assert.deepEqual({ ...game.awardsEvening.promise }, { year: 2028, team: 'Williams' });
  fresh().careerDismissed = true;
  game.giveSpeech('promise');
  assert.equal(game.boardConfidence, 64, 'no speech after a dismissal');
  assert.equal(game.speechOptions().length, 0);
  game.careerDismissed = false;
});

const promised = (races, position, round) => {
  const own = newCareer('Williams', 5, 2027);
  own.boardConfidence = 60;
  own.awardsEvening = { year: 2026, team: 'Williams', seen: true, promise: { year: 2027, team: 'Williams' } };
  own.completedRaces = Array.from({ length: races }, (_, index) => ({ round: index + 1, name: 'R', results: [], fantasyResults: [] }));
  own.keepForAwards({ round, name: 'R', results: [], fantasyResults: [{ name: 'Alex Albon', position, status: 'Finished', points: 0 }] });
  return own;
};
test('a promised win is kept by the first win and broken after the last race', () => {
  const won = promised(3, 1, 4);
  assert.equal(won.awardsEvening.promise, undefined);
  assert.equal(won.boardConfidence, 60);
  assert.ok(won.careerMail.some(mail => mail.subject === 'You kept your word'));
  const waiting = promised(3, 2, 4);
  assert.equal(waiting.awardsEvening.promise.year, 2027);
  const last = waiting.seasonRaceCount - 1, broken = promised(last, 2, last + 1);
  assert.equal(broken.boardConfidence, 52);
  assert.ok(broken.careerMail.some(mail => mail.subject === 'The win never came'));
  const moved = newCareer('Haas', 5, 2027);
  moved.awardsEvening = { year: 2026, team: 'Williams', seen: true, promise: { year: 2027, team: 'Williams' } };
  assert.equal(moved.thisEvening().promise, undefined, 'a promise stays with the team you made it to');
});

test('a lower league has the evening too, with your reputation and without leading staff', () => {
  const league = newLeagueCareer('Prema Racing', 5);
  assert.deepEqual(league.speechOptions().map(option => option.key), ['drivers', 'promise']);
  const before = league.leagueState.reputation;
  league.moveBoardTrust(-8);
  assert.equal(league.leagueState.reputation, before - 8);
});
