const test = require('node:test');
const assert = require('node:assert/strict');
const loadTs = require('./helpers/load-ts.cjs').loadTs ?? require('./helpers/load-ts.cjs');
const { newCareer, startNextRace, saveForReal, reopen } = require('./helpers/real-game.cjs');
const control = loadTs('src/app/domain/race-control.ts');
const { announcedTimePenalties } = loadTs('src/app/domain/classification.ts');

/** A live race at `lap` with nothing asked and no red flag so far. */
function raceAt(lap, team = 'Williams', seed = 12) {
  const game = newCareer(team, seed);
  startNextRace(game, false);
  game.stopAutoRace();
  game.racePlaybackResumes = false;
  while (game.liveRaceLap < lap) { if (game.pendingRaceDecision) game.letEngineerDecide(); game.nextRaceLap(); }
  if (game.pendingRaceDecision) game.letEngineerDecide();
  return game;
}
const snap = game => game.liveRaceLapSnapshot;
const running = game => snap(game).entries.filter(car => car.status !== 'DNF');
const own = game => running(game).filter(car => car.fantasy);
const step = game => { if (game.pendingRaceDecision) game.letEngineerDecide(); game.nextRaceLap(); };

test('an investigation is open until its verdict lap and then ends one way or the other', () => {
  const opened = control.investigationEvent('Albon', 'unsafe-release', 22, 26);
  assert.deepEqual(control.openInvestigations([opened], 24).map(item => [item.name, item.offence, item.verdictLap]), [['Albon', 'unsafe-release', 26]]);
  assert.equal(control.openInvestigations([opened, control.penaltyEvent('Albon', 'unsafe-release', 26)], 26).length, 0);
  assert.equal(control.openInvestigations([opened, control.noActionEvent('Albon', 'unsafe-release', 26)], 26).length, 0);
});

test('a second investigation of the same driver stays open after the first verdict', () => {
  const events = [control.investigationEvent('Albon', 'unsafe-release', 10, 13), control.noActionEvent('Albon', 'unsafe-release', 13), control.investigationEvent('Albon', 'unsafe-release', 20, 24)];
  assert.deepEqual(control.openInvestigations(events, 21).map(item => item.verdictLap), [24]);
});

test('a penalty served at a stop is not added after the race', () => {
  const given = control.penaltyEvent('Albon', 'pit-speed', 12);
  assert.equal(announcedTimePenalties([given]).get('Albon'), 5);
  assert.equal(announcedTimePenalties([given, control.servedEvent('Albon', 5, 20)]).has('Albon'), false);
  assert.equal(announcedTimePenalties([given, control.servedEvent('Albon', 5, 20), control.penaltyEvent('Albon', 'off-track', 30)]).get('Albon'), 5);
});

test('soft tyres get away best at the restart and good starters gain', () => {
  const launch = (tyre, starts) => control.restartSeconds(tyre, starts, () => 0.5);
  assert.ok(launch('Soft', 80) < launch('Medium', 80) && launch('Medium', 80) < launch('Hard', 80));
  assert.ok(launch('Medium', 95) < launch('Medium', 70));
});

test('a red flag closes the gaps, gives everybody new tyres for free and asks you for yours', () => {
  const game = raceAt(20), order = running(game).map(car => car.name), stopsAhead = snap(game).entries[0].elapsedSeconds;
  game.startRedFlag(snap(game), order.at(-1));
  assert.deepEqual(running(game).map(car => car.name), order, 'nobody loses a place');
  assert.equal(running(game)[0].elapsedSeconds, stopsAhead);
  assert.ok(running(game).at(-1).elapsedSeconds - stopsAhead < 12, 'the gaps are gone');
  assert.ok(running(game).filter(car => !car.fantasy).every(car => car.tyreAge === 0));
  assert.equal(game.pendingRaceDecision?.kind, 'red-flag');
  const call = game.raceCall();
  assert.equal(call.options.filter(option => option.pick).length, 1);
  assert.ok(call.options.length >= 2 && call.options.every(option => option.rows.length === 2 && option.button));
  const before = own(game).map(car => car.elapsedSeconds);
  game.answerRaceCall(call.options[0].choice);
  assert.equal(game.pendingRaceDecision, null);
  assert.ok(own(game).every(car => car.tyreAge === 0));
  assert.deepEqual(own(game).map(car => car.elapsedSeconds), before, 'the change costs no time');
});

test('soft tyres after a red flag still need a stop when they cannot last', () => {
  const game = raceAt(20);
  game.startRedFlag(snap(game), 'Lance Stroll');
  const soft = game.raceCall().options.find(option => /^Soft/.test(option.title));
  assert.ok(soft, 'soft is one of the choices');
  game.answerRaceCall(soft.choice);
  for (const car of own(game)) {
    assert.equal(car.tyre, 'Soft');
    assert.ok(Number.isFinite(game.troubleSituation(game.pendingRace, car, 20).stopIn), `${car.name} has a stop planned`);
  }
});

test('the restart is a standing start: the race goes on with a small field spread', () => {
  const game = raceAt(20);
  game.startRedFlag(snap(game), 'Lance Stroll');
  step(game);
  const cars = running(game);
  assert.equal(game.liveRaceLap, 21);
  assert.ok(cars.at(-1).elapsedSeconds - cars[0].elapsedSeconds < 25);
  assert.equal(game.liveTrackFlag()?.kind === 'red', false, 'the red flag is over');
  assert.match(game.raceNotice()?.title ?? '', /standing start/i);
});

test('a red flag replaces the Safety Car that the crash brought out', () => {
  const game = raceAt(20), race = game.pendingRace, sc = 'SAFETY CAR deployed on lap 21 after a crash.', clear = 'Track clear on lap 24; racing resumes.';
  race.raceEvents = [...race.raceEvents.filter(event => !/SAFETY CAR deployed|Track clear/.test(event)), sc, clear];
  for (const lap of race.liveSnapshots) { lap.events = lap.events.filter(event => !/SAFETY CAR deployed|Track clear/.test(event)); if (lap.lap >= 21) lap.events.push(sc); if (lap.lap >= 24) lap.events.push(clear); }
  game.startRedFlag(snap(game), 'Lance Stroll');
  assert.equal(game.neutralisationOnLap(race, 21), '');
  assert.ok(!race.liveSnapshots.some(lap => lap.events.includes(sc)));
});

test('a penalty is served at the next stop and costs its seconds there', () => {
  const game = raceAt(10), car = own(game)[0], race = game.pendingRace;
  game.logLiveRaceEvent(snap(game), race, control.penaltyEvent(car.name, 'pit-speed', 10));
  const before = car.elapsedSeconds;
  game.badStopSeconds = () => 0;
  assert.equal(game.servePenalties(snap(game), race, car), 5);
  assert.equal(car.elapsedSeconds, before + 5);
  assert.equal(game.servePenalties(snap(game), race, car), 0, 'only once');
  assert.equal(announcedTimePenalties(snap(game).events).has(car.name), false);
});

test('a verdict falls on its lap', () => {
  const game = raceAt(10), rival = running(game).find(car => !car.fantasy);
  game.logLiveRaceEvent(snap(game), game.pendingRace, control.investigationEvent(rival.name, 'unsafe-release', 10, 13));
  while (game.liveRaceLap < 13) step(game);
  assert.equal(control.openInvestigations(snap(game).events, 13).filter(item => item.name === rival.name && item.verdictLap === 13).length, 0);
  assert.ok(running(game).every(car => car.name !== rival.name) || snap(game).events.some(event => event === control.penaltyEvent(rival.name, 'unsafe-release', 13) || event === control.noActionEvent(rival.name, 'unsafe-release', 13)));
});

test('your driver passed off the track: giving the place back swaps the cars, keeping it brings an investigation', () => {
  for (const choice of ['give', 'keep', 'gap']) {
    const game = raceAt(14), car = own(game)[0], passed = snap(game).entries.find(other => other.position === car.position + 1 && !other.fantasy && other.status !== 'DNF');
    if (!passed) continue;
    game.openPlaceCall(car, passed);
    assert.equal(game.pendingRaceDecision.kind, 'place');
    assert.equal(game.raceCall().options.filter(option => option.pick).length, 1);
    game.answerRaceCall(choice);
    assert.equal(game.pendingRaceDecision, null);
    assert.equal(car.position > passed.position, choice === 'give');
    assert.equal(control.openInvestigations(snap(game).events, 14).some(item => item.name === car.name), choice !== 'give');
    if (choice === 'gap') assert.equal(game.paceModeFor(car.name), 'push');
  }
});

test('nobody passes near a car that just ran wide', () => {
  const near = control.underYellow([100], 101, 101.4), far = control.underYellow([100], 140, 141);
  assert.equal(near, true);
  assert.equal(far, false);
  assert.equal(control.underYellow([], 1, 2), false);
});

test('the race control tab lists flags, investigations and penalties of the laps shown', () => {
  const game = raceAt(10), race = game.pendingRace, [a, b, c] = running(game).filter(car => !car.fantasy);
  snap(game).events = [];
  assert.deepEqual(game.raceControlBoard(), { flags: [], investigations: [], penalties: [] });
  for (const event of [control.redFlagEvent(9, a.name), control.investigationEvent(a.name, 'unsafe-release', 9, 13), control.penaltyEvent(b.name, 'jump-start', 1), control.penaltyEvent(c.name, 'pit-speed', 5), control.servedEvent(b.name, 5, 8)]) game.logLiveRaceEvent(snap(game), race, event);
  const board = game.raceControlBoard();
  assert.equal(board.flags.length, 1);
  assert.equal(board.investigations[0].when, 'Lap 13');
  assert.equal(board.penalties.length, 2);
  assert.match(board.penalties.find(item => item.name === b.name.split(' ').at(-1)).text, /Served .*lap 8/);
  assert.match(board.penalties.find(item => item.name === c.name.split(' ').at(-1)).text, /next stop|after the race/);
});

test('notices of race control are about your cars', () => {
  const game = raceAt(10), race = game.pendingRace, mine = own(game)[0], rival = running(game).find(car => !car.fantasy);
  snap(game).events = [];
  game.logLiveRaceEvent(snap(game), race, control.penaltyEvent(rival.name, 'pit-speed', 10));
  assert.equal(game.raceNotice(), null);
  game.logLiveRaceEvent(snap(game), race, control.penaltyEvent(mine.name, 'pit-speed', 10));
  assert.match(game.raceNotice().title, /^5 seconds for /);
  assert.equal(game.raceNotice().value, '+5 s');
});

test('an open red flag question survives a reload', () => {
  const game = raceAt(20);
  game.startRedFlag(snap(game), 'Lance Stroll');
  saveForReal(game);
  const again = reopen(game) ?? game;
  assert.equal(again.pendingRaceDecision?.kind, 'red-flag');
  assert.ok(again.raceCall().options.length >= 2);
});

test('the field panel has a race control tab', () => {
  const html = require('node:fs').readFileSync('src/app/pit-wall/pit-wall-panels.component.html', 'utf8');
  assert.match(html, /\(click\)="g\.liveBox = 'control'"/);
  assert.match(html, /Under investigation/);
});
