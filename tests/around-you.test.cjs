const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const loadTs = require('./helpers/load-ts.cjs').loadTs ?? require('./helpers/load-ts.cjs');
const { newCareer, startNextRace, saveForReal, reopen } = require('./helpers/real-game.cjs');
const moments = loadTs('src/app/domain/circuit-moments.ts');
const trouble = loadTs('src/app/domain/race-trouble.ts');
const { circuitProfile } = loadTs('src/app/domain/circuit-profiles.ts');

function onGrid(team = 'Williams', seed = 12) {
  const game = newCareer(team, seed);
  startNextRace(game, false);
  game.stopAutoRace();
  game.racePlaybackResumes = false;
  return game;
}
function raceAt(lap, team, seed) {
  const game = onGrid(team, seed);
  while (game.liveRaceLap < lap) { if (game.pendingRaceDecision) game.letEngineerDecide(); game.nextRaceLap(); }
  if (game.pendingRaceDecision) game.letEngineerDecide();
  return game;
}
const snap = game => game.liveRaceLapSnapshot;
const running = game => snap(game).entries.filter(car => car.status !== 'DNF');
const own = game => running(game).filter(car => car.fantasy);

test('every circuit in the list of moments exists, and each one tells what it does', () => {
  const names = { monaco: 'Monaco', singapore: 'Singapore', baku: 'Azerbaijan', saudi: 'Saudi', 'las-vegas': 'Las Vegas', canada: 'Canadian', monza: 'Italian', spa: 'Belgian', mexico: 'Mexico', bahrain: 'Bahrain', qatar: 'Qatar', dutch: 'Dutch', 'abu-dhabi': 'Abu Dhabi', austria: 'Austrian', austin: 'United States', silverstone: 'British', hungary: 'Hungarian', imola: 'Imola' };
  for (const kind of Object.keys(moments.MOMENT_CIRCUITS)) for (const key of moments.MOMENT_CIRCUITS[kind]) assert.equal(circuitProfile(names[key] + ' Grand Prix').key, key);
  assert.deepEqual(moments.momentsOf('monaco'), ['walls', 'narrow']);
  assert.deepEqual(moments.momentsOf('barcelona'), []);
  assert.ok(Object.values(moments.MOMENT_WORDS).every(([title, text]) => title && text));
});

test('a good starter stalls and gets away slowly less often', () => {
  assert.ok(moments.stallChance(95) < moments.stallChance(75));
  assert.ok(moments.slowStartChance(95) < moments.slowStartChance(75));
  // About one stall in six races, about one slow getaway a race, with twenty-two average cars.
  assert.ok(Math.abs(moments.stallChance(84) * 22 - 1 / 6) < 0.05);
  assert.ok(Math.abs(moments.slowStartChance(84) * 22 - 1) < 0.3);
});

test('a car laps another when the gap grows past a whole lap', () => {
  assert.equal(moments.laps({ before: 88, now: 91, lapSeconds: 90 }), true);
  assert.equal(moments.laps({ before: 91, now: 94, lapSeconds: 90 }), false);
  assert.equal(moments.laps({ before: 178, now: 181, lapSeconds: 90 }), true);
  assert.ok(moments.trafficSeconds(0.25, () => 0.5) > moments.trafficSeconds(1.35, () => 0.5), 'more on a narrow circuit');
  for (const roll of [0, 0.999]) for (const overtaking of [0.25, 1.35]) { const lost = moments.trafficSeconds(overtaking, () => roll); assert.ok(lost >= 0.3 && lost <= 1.5, `${lost}`); }
});

test('walls and thin air change the problems of a car, and nothing else does', () => {
  const calm = { tyreCondition: 90, circuitWear: 1, reliability: 92, engineWear: 5, gearboxWear: 5, hotDay: false, close: false, stopIn: 20 };
  assert.equal(trouble.troubleChances(calm).wall, 0);
  assert.ok(trouble.troubleChances({ ...calm, walls: 1 }).wall > 0);
  assert.ok(trouble.troubleChances({ ...calm, walls: 1.5, tyreCondition: 40 }).wall > trouble.troubleChances({ ...calm, walls: 1 }).wall);
  assert.ok(trouble.troubleChances({ ...calm, thinAir: true }).engine > trouble.troubleChances(calm).engine);
});

test('a touched wall: take it easy, drive on or have it checked', () => {
  assert.deepEqual([...trouble.answersFor('wall')].sort(), ['easy', 'pit', 'push']);
  assert.equal(trouble.engineerAnswer('wall', { lapsLeft: 23, stopIn: Infinity, stopCost: 28 }), 'easy');
  assert.equal(trouble.engineerAnswer('wall', { lapsLeft: 40, stopIn: 3, stopCost: 28 }), 'pit');
  assert.equal(trouble.afterStop({ kind: 'wall', lap: 5 }).done, true);
  const game = raceAt(12), car = own(game)[0];
  car.trouble = { kind: 'wall', lap: 12 };
  game.openTroubleCall(car);
  const call = game.raceCall();
  assert.match(call.title, /touched the wall/);
  assert.equal(call.options.length, 3);
  assert.equal(call.options.filter(option => option.pick).length, 1);
  game.answerRaceCall('easy');
  assert.equal(car.trouble.answer, 'easy');
  assert.equal(car.trouble.until, 17);
});

test('a stall on the grid puts a car at the back and is told once', () => {
  const game = onGrid(), first = game.pendingRace.liveSnapshots[0], car = first.entries.find(entry => entry.fantasy && entry.status !== 'DNF');
  game.stallOnGrid(first, game.pendingRace, car, 14);
  assert.equal(car.position, first.entries.filter(entry => entry.status !== 'DNF').length);
  assert.ok(first.events.some(event => event.startsWith(`START: ${car.name} stalls on the grid on lap 1`)));
});

test('after lap 1 a card tells how your cars started, and it is gone on lap 2', () => {
  const game = onGrid();
  assert.equal(game.startReport(), null);
  game.nextRaceLap();
  if (game.pendingRaceDecision) game.letEngineerDecide();
  const report = game.startReport();
  assert.equal(report.cars.length, own(game).length);
  for (const car of report.cars) { assert.equal(car.places, car.grid - car.now); assert.ok(car.text); }
  assert.ok(report.title);
  game.handledRaceDecisionKeys = [];
  game.nextRaceLap();
  assert.equal(game.startReport(), null);
  game.pendingRaceDecision = null;
  game.handledRaceDecisionKeys = ['damage:1'];
  assert.ok(game.startReport(), 'a question on lap 1 covered the card');
});

test('the car that laps another loses time, but no place', () => {
  const game = raceAt(20), race = game.pendingRace, now = snap(game), previous = race.liveSnapshots[18];
  const cars = running(game), leader = cars[0], last = cars.at(-1), lap = game.lapSecondsOf(now);
  // Put the last car one lap down on exactly this lap.
  const was = previous.entries.find(entry => entry.name === last.name), first = previous.entries.find(entry => entry.name === leader.name);
  was.elapsedSeconds = first.elapsedSeconds + lap - 1; last.elapsedSeconds = leader.elapsedSeconds + lap + 1;
  const before = leader.elapsedSeconds;
  now.events = now.events.filter(event => !event.startsWith('TRAFFIC'));
  game.rollLappedCars(race, previous, now);
  assert.ok(leader.elapsedSeconds >= before && leader.elapsedSeconds <= before + 1.5);
  assert.equal(running(game)[0].name, leader.name);
});

test('a notice about traffic is only for your car and only when it costs more than a second', () => {
  const game = raceAt(10), mine = own(game)[0];
  const say = seconds => { snap(game).events = [`TRAFFIC: ${mine.name} laps Lance Stroll on lap 10 and loses ${seconds} s.`]; return game.raceNotice(); };
  assert.equal(say('0.6'), null);
  assert.match(say('1.4').title, /stuck behind a lapped car/);
  assert.equal(say('1.4').value, '+1.4 s');
});

test('sand blows only on a windy, dry day at a sandy circuit', () => {
  assert.equal(moments.sandLap({ wind: 0, laps: 57, random: () => 0 }), 0);
  const lap = moments.sandLap({ wind: 2, laps: 57, random: () => 0.1 });
  assert.ok(lap > 4 && lap < 50);
  const game = raceAt(10);
  snap(game).events = ['SAND: the wind blows sand on the track on lap 10.'];
  assert.match(game.raceNotice().title, /sand on the track/i);
});

test('a long fight is one card in the race wire, not a message every lap', () => {
  const entry = (name, position, elapsedSeconds) => ({ name, team: name, position, elapsedSeconds, status: 'Finished', fantasy: name === 'A One', pitStops: 0, tyreAge: 9 });
  const lap = (number, gap, swapped = false) => ({ lap: number, events: [], entries: swapped ? [entry('A One', 1, number * 90), entry('B Two', 2, number * 90 + gap)] : [entry('B Two', 1, number * 90), entry('A One', 2, number * 90 + gap)] });
  const going = moments.fights([1, 2, 3, 4, 5, 6].map(n => lap(n, n < 2 ? 4 : 0.6)));
  assert.deepEqual(going.map(f => [f.behind, f.ahead, f.from, f.to, f.over, f.passed]), [['A One', 'B Two', 2, 6, false, false]]);
  const done = moments.fights([lap(1, 0.6), lap(2, 0.6), lap(3, 0.6), lap(4, 0.6), lap(5, 0.4, true), lap(6, 3, true)]);
  assert.deepEqual(done.map(f => [f.behind, f.to, f.over, f.passed]), [['A One', 5, true, true]]);
  assert.equal(moments.fights([lap(1, 0.6), lap(2, 0.6), lap(3, 3)]).length, 0, 'two laps is not a fight');
  const game = raceAt(15);
  assert.ok(!game.liveWire().some(item => /attacks|tries to pass|defends against/.test(item.text)));
  assert.ok(!game.pendingRace.raceEvents.some(event => /cannot complete the pass/.test(event)));
});

test('the race plan tells what the circuit does, only where it does something', () => {
  const game = onGrid();
  const cards = game.circuitMomentCards();
  assert.deepEqual(cards.map(card => card.kind), moments.momentsOf(game.nextCircuitProfile.key));
  assert.match(fs.readFileSync('src/app/pit-wall/pit-wall-panels.component.html', 'utf8'), /What this circuit does/);
});

test('a race with a touched wall survives a reload', () => {
  const game = raceAt(12), car = own(game)[0];
  car.trouble = { kind: 'wall', lap: 12 };
  game.openTroubleCall(car);
  saveForReal(game);
  const again = reopen(game) ?? game;
  assert.equal(again.raceCall().options.length, 3);
});
