const test = require('node:test');
const assert = require('node:assert/strict');
const loadTs = require('./helpers/load-ts.cjs').loadTs ?? require('./helpers/load-ts.cjs');
const { newCareer, startNextRace, saveForReal, reopen } = require('./helpers/real-game.cjs');
const trouble = loadTs('src/app/domain/race-trouble.ts');
const pitPlan = loadTs('src/app/domain/live-pit-plan.ts');

/** A live race at `lap` with nothing asked yet. */
function raceAt(lap, team = 'Williams', seed = 12) {
  const game = newCareer(team, seed);
  startNextRace(game, false);
  game.stopAutoRace();
  game.racePlaybackResumes = false;
  while (game.liveRaceLap < lap) { if (game.pendingRaceDecision) game.letEngineerDecide(); game.nextRaceLap(); }
  if (game.pendingRaceDecision) game.letEngineerDecide();
  return game;
}
const cars = game => game.liveRaceLapSnapshot.entries;
const ownCar = game => cars(game).find(car => car.fantasy && car.status !== 'DNF');
/** Gives one of your cars a problem and lets the game ask about it. */
function ask(game, kind) {
  const car = ownCar(game);
  car.trouble = { kind, lap: game.liveRaceLap, answer: 'push', until: game.liveRaceLap + 10 };
  game.openTroubleCall(car);
  assert.equal(game.pendingRaceDecision?.kind, 'trouble');
  return car;
}

test('a total risk is spread over the laps it lasts', () => {
  const perLap = trouble.riskPerLap(0.25, 10);
  assert.ok(Math.abs(1 - (1 - perLap) ** 10 - 0.25) < 1e-9);
  assert.equal(trouble.riskPerLap(0, 10), 0);
});

test('worn tyres, heat, traffic and a weak car make problems likelier', () => {
  const calm = { tyreCondition: 90, circuitWear: 1, reliability: 92, engineWear: 5, gearboxWear: 5, hotDay: false, close: false, stopIn: 20 };
  const base = trouble.troubleChances(calm);
  assert.ok(trouble.troubleChances({ ...calm, tyreCondition: 40 }).puncture > base.puncture);
  assert.ok(trouble.troubleChances({ ...calm, hotDay: true }).engine > base.engine);
  assert.ok(trouble.troubleChances({ ...calm, close: true }).brakes > base.brakes);
  assert.ok(trouble.troubleChances({ ...calm, reliability: 75 }).gearbox > base.gearbox);
  assert.equal(trouble.troubleChances({ ...calm, stopIn: 2 }).puncture, 0, 'he stops soon anyway');
});

test('the engineer weighs time against risk', () => {
  assert.equal(trouble.engineerAnswer('puncture', { lapsLeft: 37, stopIn: 11, stopCost: 22.8 }), 'pit');
  assert.equal(trouble.engineerAnswer('puncture', { lapsLeft: 8, stopIn: Infinity, stopCost: 22.8 }), 'nurse', 'an extra stop costs more than nursing it home');
  assert.equal(trouble.engineerAnswer('engine', { lapsLeft: 23, stopIn: Infinity, stopCost: 22.8 }), 'cool');
  assert.equal(trouble.engineerAnswer('gearbox', { lapsLeft: 16, stopIn: Infinity, stopCost: 22.8 }), 'gentle');
  assert.equal(trouble.engineerAnswer('gearbox', { lapsLeft: 45, stopIn: Infinity, stopCost: 22.8 }), 'push', 'too long to give the time away');
});

test('a better pit crew has fewer bad stops, and one costs three to ten seconds', () => {
  assert.ok(trouble.badStopChance(3) < trouble.badStopChance(0));
  assert.ok(trouble.badStopChance(3) > 0);
  assert.equal(trouble.rollBadStop(() => 0.99, 0), null);
  for (const roll of [0, 0.01, 0.03]) { const bad = trouble.rollBadStop(() => roll, 0); assert.ok(bad.seconds >= 3 && bad.seconds <= 10); assert.ok(bad.cause); }
});

test('a planned stop moves earlier or later without touching the next one', () => {
  const plan = () => [1, 2, 3, 4, 5, 6, 7, 8].map(lap => ({ lap, events: lap >= 4 ? ['A pits on lap 4 for fresh tyres (Hard).'] : [], entries: [{ name: 'A', fantasy: false, pitStops: lap >= 7 ? 2 : lap >= 4 ? 1 : 0, tyre: lap >= 7 ? 'Soft' : lap >= 4 ? 'Hard' : 'Medium' }] }));
  const stops = laps => laps.map(lap => lap.entries[0].pitStops).join('');
  const later = plan();
  assert.deepEqual(pitPlan.moveStop(later, { name: 'A', fantasy: false }, 4, 6, 0, 'Medium'), ['A pits on lap 4 for fresh tyres (Hard).']);
  assert.equal(stops(later), '00000122');
  assert.equal(later[4].entries[0].tyre, 'Medium');
  const sooner = plan();
  pitPlan.moveStop(sooner, { name: 'A', fantasy: false }, 4, 2, 0, 'Medium');
  assert.equal(stops(sooner), '01111122');
  assert.equal(sooner[1].entries[0].tyre, 'Hard');
});

test('a slow puncture: pitting now changes the tyres and ends the problem', () => {
  const game = raceAt(10), car = ask(game, 'puncture'), before = car.elapsedSeconds;
  const call = game.raceCall();
  assert.match(call.title, /slow puncture/);
  assert.equal(call.options.length, 3);
  assert.equal(call.options.filter(option => option.pick).length, 1);
  assert.match(call.options[0].rows[0].value, /back in P\d+/);
  game.answerRaceCall('pit');
  assert.equal(game.pendingRaceDecision, null);
  assert.equal(car.tyreAge, 0);
  assert.ok(car.elapsedSeconds > before + 15);
  assert.ok(car.trouble.done);
});

test('nursing a puncture costs time every lap and the question does not come back', () => {
  const nursed = raceAt(10), left = raceAt(10);
  const name = ask(nursed, 'puncture').name;
  nursed.answerRaceCall('nurse');
  const start = nursed.liveRaceLapSnapshot.entries.find(car => car.name === name).elapsedSeconds;
  assert.equal(start, left.liveRaceLapSnapshot.entries.find(car => car.name === name).elapsedSeconds, 'nothing is paid at once');
  nursed.nextRaceLap();
  assert.notEqual(nursed.pendingRaceDecision?.kind, 'trouble');
  assert.equal(nursed.liveRaceLapSnapshot.entries.find(car => car.name === name).trouble.answer, 'nurse');
});

test('stopping the car with gearbox trouble ends his race and saves the gearbox; a breakdown ruins it', () => {
  const game = raceAt(10), car = ask(game, 'gearbox'), wear = car.gearboxWearPercent;
  game.answerRaceCall('stop');
  assert.equal(car.status, 'DNF');
  assert.equal(car.gearboxWearPercent, wear);
  game.nextRaceLap();
  assert.equal(cars(game).find(entry => entry.name === car.name).status, 'DNF');
  assert.ok(game.liveRetirement(car.name), 'the banner knows why he stopped');

  const broken = raceAt(10), other = ownCar(broken);
  other.trouble = { kind: 'gearbox', lap: 10, answer: 'push', until: 11, risk: 1 };
  broken.nextRaceLap();
  const after = cars(broken).find(entry => entry.name === other.name);
  assert.equal(after.status, 'DNF');
  assert.equal(after.gearboxWearPercent, 100);
});

test('team radio: saying no costs mood, saying yes brings him in', () => {
  const game = raceAt(10), car = ownCar(game), mood = game.driverMoraleValue(car.name);
  game.openRadioCall(car, 'early');
  assert.equal(game.pendingRaceDecision.kind, 'radio');
  assert.match(game.raceCall().headline, /^“/);
  game.answerRaceCall('refuse');
  assert.equal(game.driverMoraleValue(car.name), mood - 3);
  assert.equal(game.pendingRace.driverMinds[car.name].morale, mood - 3, 'he drives with that mood');
  const kind = raceAt(10), him = ownCar(kind);
  kind.openRadioCall(him, 'early');
  kind.answerRaceCall('agree');
  assert.equal(him.tyreAge, 0);
  assert.ok(kind.driverMoraleValue(him.name) > mood);
});

test('the AI teams get the same problems, radio calls and bad stops', () => {
  const seen = { PROBLEM: 0, RADIO: 0, 'SLOW STOP': 0 };
  let races = 0;
  for (const [team, seed] of [['Ferrari', 3], ['Haas', 8]]) {
    const game = newCareer(team, seed);
    for (let round = 0; round < 3; round++) {
      startNextRace(game, true);
      races++;
      const own = game.fantasyDriverAssets.map(asset => asset.displayName || asset.name);
      for (const event of game.latestRace.raceEvents) for (const kind of Object.keys(seen)) if (event.startsWith(`${kind}: `) && !own.some(name => event.includes(name))) seen[kind]++;
    }
  }
  assert.ok(seen.PROBLEM >= races * 2, JSON.stringify(seen));
  assert.ok(seen.RADIO >= races, JSON.stringify(seen));
  assert.ok(seen['SLOW STOP'] >= 1, JSON.stringify(seen));
});

test('new questions about your cars are at least five laps apart', () => {
  const game = newCareer('Williams', 12), asked = [];
  startNextRace(game, false);
  game.stopAutoRace();
  while (game.liveRaceLap < game.pendingRace.totalLaps) {
    const open = game.pendingRaceDecision;
    if (open) { asked.push([open.kind, open.lap]); game.letEngineerDecide(); assert.notEqual(game.pendingRaceDecision, open); }
    // His answer can play a lap, and that lap can bring the next question.
    if (game.pendingRaceDecision) continue;
    game.nextRaceLap();
  }
  asked.forEach(([kind, lap], i) => { if (i && (kind === 'trouble' || kind === 'radio')) assert.ok(lap - asked[i - 1][1] >= 5, JSON.stringify(asked)); });
});

test('a problem and its open question survive a reload', () => {
  const game = raceAt(10), car = ask(game, 'engine');
  saveForReal(game);
  const opened = reopen(game);
  assert.equal(opened.pendingRaceDecision.kind, 'trouble');
  assert.equal(opened.raceCall().title, game.raceCall().title);
  opened.answerRaceCall('cool');
  assert.equal(opened.liveRaceLapSnapshot.entries.find(entry => entry.name === car.name).trouble.answer, 'cool');
});

test('every question of the race uses the same pop-up', () => {
  const game = raceAt(12), lap = game.liveRaceLap, car = ownCar(game);
  for (const kind of ['safety-car', 'vsc', 'damage', 'strategy', 'team-orders', 'rain']) {
    game.pendingRaceDecision = { kind, event: 'test', lap, title: 'Title', description: 'Text', driverName: car.name };
    const call = game.raceCall();
    assert.ok(call.options.length >= 2, kind);
    assert.equal(call.options.filter(option => option.pick).length, 1, kind);
    assert.ok(call.options.every(option => option.title && option.text && option.button), kind);
  }
});
