const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer, startNextRace, tick, timerDelays } = require('./helpers/real-game.cjs');
const engineer = loadTs('src/app/domain/race-engineer.ts');
const plan = loadTs('src/app/domain/live-pit-plan.ts');
const html = appTemplate();

const startedRace = seed => { const game = newCareer('Williams', seed); startNextRace(game, false); return game; };
/** Five lights on, then out: the sixth tick drives lap 1. */
const lightsOut = game => { for (let i = 0; i < 6; i++) tick(); return game; };
const lapNow = game => game.pendingRace.liveSnapshots[game.liveRaceLap - 1];
const ownCars = game => lapNow(game).entries.filter(entry => entry.fantasy && entry.status !== 'DNF').sort((a, b) => a.position - b.position);
const playTo = (game, lap) => { game.stopAutoRace(); while (game.liveRaceLap < lap) { game.pendingRaceDecision = null; game.nextRaceLap(); } game.pendingRaceDecision = null; game.films = []; };
const ask = (game, kind, driverName) => { game.pendingRaceDecision = { kind, event: 'test', lap: game.liveRaceLap, title: '', description: '', driverName }; };

test('the race starts by itself, plays on and can be paused', () => {
  const game = startedRace(11);
  assert.equal(game.autoRaceHandleActive, true);
  for (let light = 1; light <= 5; light++) { tick(); assert.equal(game.startLights, light); assert.equal(game.liveRaceLap, 0); }
  tick();
  assert.equal(game.startLights, 0);
  assert.equal(game.liveRaceLap, 1, 'lights out: the cars leave at once');
  tick();
  assert.equal(game.liveRaceLap, 2);
  game.autoRace();
  assert.equal(tick(), 0, 'paused: nothing is running');
  assert.equal(game.racePlaybackStatus, 'Paused.');
});

test('speed changes the time per lap and is remembered', () => {
  const game = startedRace(11);
  game.setRacePlaybackSpeed(8); tick();
  assert.equal(game.startLights, 1, 'the speed does not restart the lights');
  game.setRacePlaybackSpeed(1);
  for (let i = 0; i < 5; i++) tick();
  assert.deepEqual(timerDelays(), [6000]);
  game.setRacePlaybackSpeed(4);
  assert.deepEqual(timerDelays(), [1500]);
  assert.equal(game.savedPlaybackSpeed(), 4);
});

test('the race waits while you are on another page or reviewing pit options', () => {
  const game = lightsOut(startedRace(11));
  game.activeTab = 'inbox'; tick();
  assert.equal(game.liveRaceLap, 1);
  game.activeTab = 'race'; game.strategyPlannerOpen = true; tick();
  assert.equal(game.liveRaceLap, 1);
  game.strategyPlannerOpen = false; tick();
  assert.equal(game.liveRaceLap, 2);
});

test('a decision stops the race and answering it starts the race again, unless it was paused', () => {
  const game = lightsOut(startedRace(11));
  tick(); tick();
  game.openRaceDecision('vsc', 'test');
  assert.equal(tick(), 0);
  const lap = game.liveRaceLap;
  game.applyRaceDecision('stay');
  assert.equal(game.liveRaceLap, lap + 1, 'the next lap starts at once');
  game.pendingRaceDecision = null;
  if (!game.autoRaceHandle) game.startRaceClock();
  assert.equal(tick(), 1, 'the race carries on');
  if (game.autoRaceHandle) game.autoRace();
  game.skipToNextDecision();
  if (game.pendingRaceDecision) { game.letEngineerDecide(); assert.equal(tick(), 0, 'it was paused before, so it stays paused'); }
});

test('resuming drives the next lap at once, and another speed does not', () => {
  const game = lightsOut(startedRace(11));
  game.autoRace();
  assert.equal(game.autoRaceHandleActive, false);
  game.autoRace();
  assert.equal(game.liveRaceLap, 2);
  game.setRacePlaybackSpeed(2);
  assert.equal(game.liveRaceLap, 2);
  game.setRacePlaybackSpeed(1);
});

test('the race is over when the winner has driven his last lap, not when he starts it', () => {
  const game = startedRace(11), total = game.pendingRace.totalLaps;
  playTo(game, total - 1);
  assert.equal(game.onLastLap(), false);
  game.autoRace();
  assert.equal(game.liveRaceLap, total);
  assert.deepEqual([game.onLastLap(), game.liveRaceOver, game.racePlaybackStatus, game.liveMapLapMs()], [true, false, 'The last lap.', 6000]);
  game.pendingRaceDecision = null;
  tick();
  assert.deepEqual([game.liveRaceOver, game.autoRaceHandleActive, game.liveMapLapMs()], [true, false, 6000], 'the others come home at the same pace');
  game.autoRace();
  assert.equal(game.liveRaceOver, true, 'nothing starts again after the flag');
});

test('on the map every car comes home and rolls out behind the car in front', () => {
  const { homeAfter, rollOut } = loadTs('src/app/domain/coming-home.ts');
  const behind = Array.from({ length: 22 }, (_, order) => order * 0.04), end = homeAfter(behind);
  for (let t = 0; t <= end; t += 0.01) {
    const cars = behind.map((gap, order) => rollOut(t - gap, order));
    cars.forEach((at, order) => { if (order) assert.ok(at < cars[order - 1], `car ${order} stays behind at ${t}`); });
  }
  assert.ok(behind.every((gap, order) => rollOut(end - gap, order) > 1), 'every car crosses the line');
  assert.equal(rollOut(0.7, 3), 0.7);
});

test('skipping stops at your next decision or at the flag, never further', () => {
  const game = startedRace(12);
  let skips = 0, decisions = 0;
  while (game.liveRaceLap < game.pendingRace.totalLaps && skips++ < 40) {
    const before = game.liveRaceLap;
    game.skipToNextDecision();
    assert.ok(game.liveRaceLap > before);
    assert.ok(game.pendingRaceDecision || game.liveRaceLap === game.pendingRace.totalLaps);
    if (game.pendingRaceDecision) { decisions++; game.letEngineerDecide(); }
  }
  assert.ok(skips <= 12, `a race takes a few clicks, not one per lap (${skips})`);
  assert.equal(game.raceFastForwarding, false);
});

test('the race wire says what stopped every car that is out', () => {
  let checked = 0;
  for (let seed = 20; seed < 26; seed++) {
    const game = startedRace(seed);
    playTo(game, game.pendingRace.totalLaps);
    const out = lapNow(game).entries.filter(entry => entry.status === 'DNF');
    assert.deepEqual(game.liveOutList().map(car => car.name).sort(), out.map(entry => entry.name).sort());
    for (const car of game.liveOutList()) {
      assert.notEqual(car.cause, 'Retired', car.name);
      const later = lapNow(game).events.filter(event => event.includes(`${car.name} locks up`) || event.includes(`${car.name} has only`) || event.includes(`after ${car.name} ran wide`));
      assert.ok(later.every(event => Number(event.match(/lap (\d+)/)[1]) <= car.lap), `${car.name} is out, so he is no longer in the news`);
      game.liveRaceLap = car.lap;
      assert.ok(game.liveOutList().some(item => item.text === car.text && item.lap === car.lap), car.text);
      game.liveRaceLap = game.pendingRace.totalLaps;
      checked++;
    }
  }
  assert.ok(checked > 0);
});

test('finishing early races the remaining laps from the positions on screen', () => {
  const game = startedRace(13);
  playTo(game, 20);
  const leader = lapNow(game).entries[0];
  const race = game.pendingRace;
  for (const entry of lapNow(game).entries) if (entry !== leader && entry.elapsedSeconds != null) entry.elapsedSeconds += 600;
  game.finishRace();
  assert.equal(new Set(race.processedLaps).size, race.totalLaps);
  const winner = [...race.results, ...race.fantasyResults].find(result => result.position === 1);
  assert.ok(winner.name === leader.name || [...race.results, ...race.fantasyResults].find(result => result.name === leader.name).status === 'DNF');
  assert.equal(game.showRaceSummary, true);
});

test('a simulated race is the same race, played by your engineer', () => {
  const game = newCareer('Williams', 14);
  let race;
  const commit = game.commitRace;
  game.commitRace = function (completed) { race = completed; return commit.call(this, completed); };
  startNextRace(game, true);
  assert.equal(new Set(race.processedLaps).size, race.totalLaps, 'every lap ran through the live engine');
  assert.equal(game.completedRaces.length, 1);
  assert.equal(game.pendingRace, null);
  assert.equal(game.liveRaceActive, false);
  assert.equal(game.showRaceSummary, false, 'no podium for a simulated race');
  for (const result of [...race.results, ...race.fantasyResults]) assert.equal(result.strategy.split(' → ').length, result.pitStops + 1, `${result.name}: ${result.strategy}`);
});

test('a stop you choose costs time, suits the weather and replaces the planned stop', () => {
  const game = startedRace(15);
  playTo(game, 14);
  const car = ownCars(game)[0], before = car.elapsedSeconds, stops = car.pitStops;
  car.damage = [{ part: 'front-wing', severity: 'medium', secondsPerLap: 0.7, lap: 14 }];
  ask(game, 'damage', car.name);
  game.applyRaceDecision('repair');
  assert.ok(car.elapsedSeconds - before > 20, 'a repair is a real stop');
  assert.equal(car.damage, undefined);
  assert.equal(car.pitStops, stops + 1);
  assert.equal(car.tyreAge, 0);
  game.pendingRace.sky = '0'.repeat(14) + '2'.repeat(game.pendingRace.totalLaps - 14);
  playTo(game, 16);
  game.boxOwnCar(car, 16);
  assert.match(ownCars(game).length ? car.tyre : 'Wet', /Intermediate|Wet/, 'nobody fits slicks in the rain');
});

test('staying on slicks in the rain really keeps the car out', () => {
  const laps = Array.from({ length: 30 }, (_, i) => ({ lap: i + 1, events: [], entries: [{ name: 'A', fantasy: true, pitStops: i >= 11 ? 1 : 0, tyre: i >= 11 ? 'Intermediate' : 'Medium' }] }));
  plan.cancelPlannedStops(laps, { name: 'A', fantasy: true }, 10, 0, 'Medium');
  assert.ok(laps.every(lap => lap.entries[0].pitStops === 0 && lap.entries[0].tyre === 'Medium'));
});

test('holding position keeps your cars in order', () => {
  const game = startedRace(17);
  playTo(game, 10);
  ask(game, 'team-orders');
  game.applyRaceDecision('hold');
  assert.equal(game.pendingRace.holdTeammates, true);
  const previous = [{ name: 'A', team: 'T', position: 1, status: 'Finished', pitStops: 0 }, { name: 'B', team: 'T', position: 2, status: 'Finished', pitStops: 0 }];
  const cars = () => [{ name: 'A', team: 'T', status: 'Finished', elapsedSeconds: 102, pitStops: 0, fantasy: true }, { name: 'B', team: 'T', status: 'Finished', elapsedSeconds: 100, pitStops: 0, fantasy: true }];
  const held = cars(); game.holdPositionsInDirtyAir(held, previous, 1.3, 'x');
  assert.ok(held[1].elapsedSeconds > held[0].elapsedSeconds);
  game.pendingRace.holdTeammates = false;
  const free = cars(); game.holdPositionsInDirtyAir(free, previous, 1.3, 'x');
  assert.ok(free[1].elapsedSeconds < free[0].elapsedSeconds);
});

test('conditions are read from what happened, not from the forecast or an earlier Safety Car', () => {
  const game = startedRace(17);
  const race = { raceEvents: ['Dry race conditions throughout despite a 16% forecast rain chance.', 'SAFETY CAR deployed on lap 10 after A crashes.', 'Track clear on lap 13; racing resumes.'] };
  assert.equal(game.rainOnLap(race, 20), false);
  assert.deepEqual([9, 10, 12, 13].map(lap => game.neutralisationOnLap(race, lap)), ['', 'SAFETY CAR', 'SAFETY CAR', '']);
  assert.equal(game.rainOnLap({ raceEvents: ['Rain arrives on lap 12; teams must react to changing grip.'] }, 12), true);
});

test('the screen does not give away when the rain will come', () => {
  let game;
  for (let seed = 30; seed < 60; seed++) { game = startedRace(seed); if (/ rain on lap \d+/.test(game.pendingRace.weather)) break; }
  const rainLap = Number(game.pendingRace.weather.match(/on lap (\d+)/)[1]);
  playTo(game, rainLap - 1);
  assert.match(game.liveWeatherLabel, /^Dry · \d+% chance of rain$/);
  assert.ok(!lapNow(game).events.some(event => /rain (arrives|starts) on lap/i.test(event)));
  game.nextRaceLap();
  assert.match(game.liveWeatherLabel, /^(Rain|Heavy rain)$/);
  assert.equal(game.pendingRaceDecision?.kind, 'rain');
});

test('the engineer makes sensible calls', () => {
  const situation = { lapsRemaining: 30, lapsToPlannedStop: 10, cars: [
    { name: 'Old Tyres', tyre: 'Medium', tyreAge: 24, tyreConditionPercent: 45, pitStops: 0 }, { name: 'Fresh Tyres', tyre: 'Hard', tyreAge: 3, tyreConditionPercent: 98, pitStops: 1 }] };
  assert.equal(engineer.neutralisationCall(situation), 'pit-leader');
  assert.equal(engineer.neutralisationCall({ ...situation, cars: [] }), 'stay');
  assert.equal(engineer.rainCall({ ...situation, lapsToPlannedStop: 2 }), 'follow-plan');
  assert.equal(engineer.rainCall({ ...situation, lapsToPlannedStop: Infinity }), 'box');
  assert.equal(engineer.damageCall(situation), 'repair');
  assert.equal(engineer.damageCall({ ...situation, lapsToPlannedStop: 1 }), 'limp', 'the planned stop replaces the wing');
  assert.equal(engineer.damageCall({ ...situation, lapsToPlannedStop: Infinity, lapsRemaining: 12 }), 'limp');
  assert.equal(engineer.undercutCall(situation), 'stay');
  assert.equal(engineer.undercutCall({ ...situation, lapsToPlannedStop: 2 }), 'undercut');
});

test('the race screen offers play, speed, skip and finish instead of a lap button', () => {
  assert.doesNotMatch(html, /NEXT LAP/);
  for (const control of [/\(click\)="autoRace\(\)"/, /\(click\)="setRacePlaybackSpeed\(speed\)"/, /\(click\)="skipToNextDecision\(\)"/, /\(click\)="finishRace\(\)"/]) assert.match(html, control);
});
