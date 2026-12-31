const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer, startNextRace } = require('./helpers/real-game.cjs');
const wall = loadTs('src/app/domain/rival-pit-wall.ts');
const { commentaryForEvent } = loadTs('src/app/domain/race-commentary.ts');

const car = (name, position, gap, more = {}) => ({ name, team: `${name} GP`, fantasy: name === 'Me', position, status: 'Running', tyreAge: 15, elapsedSeconds: 1000 + gap, ...more });
const call = (cars, stops, more = {}) => wall.rivalCall({ lap: 20, laps: 60, cars, stopIn: item => stops[item.name] ?? Infinity, nerve: () => 1, roll: () => 0.99, ...more });

test('a crew steps out for a real stop that is close, near one of your cars', () => {
  const cars = [car('Foe', 1, 0), car('Me', 2, 2)], stops = { Foe: 2, Me: 6 };
  assert.deepEqual(call(cars, stops), { own: 'Me', rival: 'Foe', team: 'Foe GP', bluff: false });
  assert.equal(call([car('Foe', 1, 0), car('Me', 2, 5)], stops), null, 'too far away');
  assert.equal(call([car('Foe', 1, 0), car('Me', 5, 2)], stops), null, 'too many places away');
  assert.equal(call(cars, { Foe: 2 }), null, 'your own car has no stop left');
  assert.equal(call([car('Foe', 1, 0, { tyreAge: 5 }), car('Me', 2, 2)], stops), null, 'his tyres are too fresh');
  assert.equal(call([car('Foe', 1, 0, { status: 'DNF' }), car('Me', 2, 2)], stops), null);
  assert.equal(call([car('Foe', 1, 0), car('Me', 2, 2, { tyreAge: 3 })], stops), null, 'your own tyres are fresh');
  assert.equal(call(cars, stops, { lap: 3 }), null);
  assert.equal(call(cars, stops, { lap: 55 }), null);
});

test('a bluff needs luck and a stop that is really far away', () => {
  const cars = [car('Foe', 1, 0), car('Me', 2, 2)];
  assert.equal(call(cars, { Foe: 12, Me: 6 }), null);
  assert.equal(call(cars, { Foe: 12, Me: 6 }, { roll: () => 0 }).bluff, true);
  assert.equal(call(cars, { Me: 6 }, { roll: () => 0 }).bluff, true, 'also when he has no stop left');
  assert.equal(call(cars, { Foe: 4, Me: 6 }, { roll: () => 0 }), null, 'neither real nor a bluff');
});

test('the engineer reads the tyres, and a rival only reacts when his stop is not due yet', () => {
  assert.deepEqual([60, 90].map(wall.looksReal), [true, false]);
  assert.deepEqual([wall.engineerCovers(60, 2), wall.engineerCovers(60, 9), wall.engineerCovers(90, 2)], [true, false, false]);
  assert.equal(wall.rivalReacts('fake', { stopIn: 8, ahead: false }, 0.1), true);
  assert.equal(wall.rivalReacts('fake', { stopIn: 2, ahead: true }, 0.1), false);
  assert.equal(wall.rivalReacts('cover', { stopIn: 8, ahead: true }, 0.1), true);
  assert.equal(wall.rivalReacts('cover', { stopIn: 8, ahead: false }, 0.1), false);
  assert.equal(wall.rivalReacts('stay', { stopIn: 8, ahead: true }, 0), false);
});

test('a bluff is told three laps later and counted for the season', () => {
  const events = [wall.crewOut({ team: 'Foe GP', rival: 'Foe' }, 20)];
  assert.equal(wall.bluffEvent(events, 22, () => true), '');
  assert.equal(wall.bluffEvent(events, 23, () => false), '');
  const bluff = wall.bluffEvent(events, 23, (rival, from) => rival === 'Foe' && from === 20);
  assert.equal(bluff, 'BLUFF: Foe GP keep Foe out on lap 23.');
  assert.equal(wall.bluffsOf('Foe GP', [[bluff, bluff], ['BLUFF: Foe GP keep Foe out on lap 9.'], []]), 2);
  assert.equal(wall.bluffsOf('Other', [[bluff]]), 0);
});

test('every line of the game has its own commentary', () => {
  const who = { team: 'Foe GP', rival: 'Fred Foe' };
  for (const event of [wall.crewOut(who, 9), 'BLUFF: Foe GP keep Fred Foe out on lap 9.', wall.answerEvent('fake', true, who, 9), wall.answerEvent('fake', false, who, 9), wall.answerEvent('cover', true, who, 9)]) assert.match(commentaryForEvent(event, 9, []).text, /Foe GP/, event);
  assert.equal(wall.answerEvent('stay', false, who, 9), '');
});

/** Plays until a lap on which a rival is close enough, then sets his planned stop and asks. */
function askedGame(bluff) {
  const game = newCareer('Haas', 3);
  startNextRace(game, false); game.stopAutoRace();
  const race = game.pendingRace, real = game.askAboutRivalStop;
  game.askAboutRivalStop = () => false;
  while (game.liveRaceLap < 15) { if (game.pendingRaceDecision) game.letEngineerDecide(); else game.nextRaceLap(); }
  if (game.pendingRaceDecision) game.letEngineerDecide();
  const snapshot = game.liveRaceLapSnapshot, lap = snapshot.lap, own = snapshot.entries.find(entry => entry.fantasy && entry.status !== 'DNF');
  const rival = snapshot.entries.find(entry => !entry.fantasy && entry.status !== 'DNF' && Number.isFinite(game.troubleSituation(race, entry, lap).stopIn) && entry.pitStops === 0);
  own.damage = []; own.tyreAge = rival.tyreAge = 15; own.elapsedSeconds = rival.elapsedSeconds + 1;
  game.reorderLiveLap(snapshot);
  game.movePlannedStop(race, own, lap, 6); game.movePlannedStop(race, rival, lap, bluff ? 10 : 2);
  game.askAboutRivalStop = real; game.handledRaceDecisionKeys = []; game.weatherExpected = () => null;
  const random = game.hashRandom;
  game.hashRandom = text => text.startsWith(`crew-out-`) ? () => (bluff && text.endsWith(rival.name) ? 0 : 0.99) : text.startsWith('pit-game-') ? () => 0 : random.call(game, text);
  // Only this rival is near enough to matter.
  for (const other of snapshot.entries) if (!other.fantasy && other !== rival) other.tyreAge = 1;
  assert.equal(game.askAboutRivalStop(snapshot), true);
  return { game, race, snapshot, lap, own: snapshot.entries.find(entry => entry.name === game.pendingRaceDecision.driverName), rival };
}
const stopIn = ({ game, race, lap }, entry) => game.troubleSituation(race, entry, lap).stopIn;

test('the question shows what the engineer sees, and never whether it is a bluff', () => {
  const real = askedGame(false), call = real.game.raceCall();
  assert.equal(call.title, `${real.rival.team} are preparing a stop`);
  assert.deepEqual(call.options.map(option => option.choice), ['cover', 'stay', 'fake']);
  assert.equal(call.options.filter(option => option.pick).length, 1);
  assert.match(call.detail, /You have not seen .+ bluff this season\.$/);
  assert.ok(call.facts.some(fact => fact.label === 'Real stop') && call.facts.some(fact => fact.label === 'Bluff'));
  assert.equal(real.snapshot.events.filter(event => event.startsWith('RIVAL PIT WALL: ')).length, 1);
});

test('stop now: your car stops and the rival ahead answers', () => {
  const now = askedGame(true), stops = now.own.pitStops;
  const time = now.own.elapsedSeconds;
  now.game.answerRaceCall('cover');
  assert.equal(now.game.pendingRaceDecision, null);
  assert.ok(now.own.elapsedSeconds > time + 15);
  assert.equal(now.own.tyreAge, 0);
  assert.ok(now.race.liveSnapshots[now.lap].entries.find(entry => entry.name === now.own.name).pitStops > stops);
  assert.equal(stopIn(now, now.rival), 1);
  assert.ok(now.snapshot.events.some(event => event.startsWith('COVERED: ')));
});

test('a fake stop costs half a second and can bring the rival in', () => {
  const now = askedGame(true), time = now.own.elapsedSeconds, own = stopIn(now, now.own);
  now.game.answerRaceCall('fake');
  assert.equal(now.own.elapsedSeconds, time + wall.FAKE_SECONDS);
  assert.equal(stopIn(now, now.own), own, 'your own plan stays');
  assert.equal(stopIn(now, now.rival), 1);
  assert.match(now.game.raceNotice().title, / fall for it$/);
});

test('stay out: nothing changes, and three laps later the bluff comes out', () => {
  const now = askedGame(true), { game, race, rival } = now, time = now.own.elapsedSeconds;
  game.answerRaceCall('stay');
  assert.equal(now.own.elapsedSeconds, time);
  assert.equal(stopIn(now, rival), 10);
  const later = race.liveSnapshots[now.lap + 2];
  later.events = [...now.snapshot.events];
  for (const at of [now.lap, now.lap + 1, now.lap + 2]) Object.assign(race.liveSnapshots[at].entries.find(entry => entry.name === rival.name), { tyreAge: 15 + at - now.lap + 1, pitStops: rival.pitStops, status: 'Running' });
  game.neutralisationOnLap = () => '';
  game.revealBluff(race, later);
  assert.ok(later.events.includes(`BLUFF: ${rival.team} keep ${rival.name} out on lap ${now.lap + 3}.`));
});

test('a real stop is never called a bluff, and the engineer can answer for you', () => {
  const now = askedGame(false);
  now.game.letEngineerDecide();
  assert.equal(now.game.pendingRaceDecision, null);
  const end = now.lap + 4;
  while (now.game.liveRaceLap < end) { if (now.game.pendingRaceDecision) now.game.letEngineerDecide(); else now.game.nextRaceLap(); }
  assert.ok(!now.race.raceEvents.some(event => event.startsWith('BLUFF: ') && event.includes(now.rival.name)));
});
