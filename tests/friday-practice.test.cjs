const test = require('node:test');
const assert = require('node:assert/strict');
const { newCareer, onRaceDay, saveForReal, reopen, startNextRace } = require('./helpers/real-game.cjs');
const { loadTs } = require('./helpers/load-ts.cjs');

// Practice (GPD-38): FP1, FP2 and FP3, a programme and a setup per car in each, told in words; rivals run programmes too.

const practice = loadTs('src/app/domain/friday-practice.ts');

function toRaceWeek(game) {
  game.acknowledgeAllRequiredBriefings();
  const date = game.calendarDateIsoForRound(game.nextRound);
  if (date) game.simulateCalendarDaysTo(date);
  game.acknowledgeAllRequiredBriefings();
}

test('each programme brings its own gain, and good feedback makes setup work better', () => {
  const { programmeGains } = practice;
  const setup = programmeGains('setup', 84), quali = programmeGains('qualifying', 84), long = programmeGains('longRuns', 84);
  assert.ok(setup.qualifyingGain > 0 && setup.raceGain > 0);
  assert.ok(quali.qualifyingGain > setup.qualifyingGain && quali.raceGain === 0, 'qualifying runs help on Saturday only');
  assert.ok(long.tyreRead && !setup.tyreRead);
  assert.ok(programmeGains('setup', 94).raceGain > setup.raceGain, 'a driver with good feedback gets more from setup work');
  assert.ok(programmeGains('wet', 84).wetSetup < 1);
});

test('a spin or a failure cuts the day short, and the report never gives a number', () => {
  const { runProgramme, engineerReport } = practice;
  const clean = runProgramme('setup', 84, () => 0.99);
  const failure = runProgramme('setup', 84, () => 0.001);
  assert.equal(clean.incident, null);
  assert.equal(failure.incident, 'failure');
  assert.ok(Math.abs(failure.raceGain - clean.raceGain / 2) < 1e-9);
  assert.ok(failure.engineWearPercent > failure.laps * 0.1);
  for (const outcome of [clean, failure, runProgramme('longRuns', 84, () => 0.03), runProgramme('qualifying', 90, () => 0.5)]) {
    assert.doesNotMatch(engineerReport(outcome), /\d/);
  }
});

test('the plan runs on Friday of race week: gains, engine wear and the rivals read', () => {
  const game = newCareer('Williams', 21, 2026);
  startNextRace(game, true);
  if (game.liveRaceActive) game.finishRace();
  assert.ok(game.calendarDaysUntilRaceWeekend > 0);
  assert.equal(game.canRunFridayPractice(), false, 'not before race week');
  game.setPracticeProgramme(0, 'qualifying');
  game.setPracticeProgramme(1, 'longRuns');
  toRaceWeek(game);
  assert.equal(game.canRunFridayPractice(), true);
  const before = game.fantasyDriverAssets.map(asset => game.powerUnitState(asset).engineWearPercent);
  game.runFridayPractice();
  const friday = game.fridayPracticeView();
  assert.equal(friday.ran, true);
  assert.deepEqual(friday.cars.map(car => car.outcome.programme), ['qualifying', 'longRuns']);
  assert.equal(friday.reads.length, 3);
  game.fantasyDriverAssets.forEach((asset, seat) => assert.ok(game.powerUnitState(asset).engineWearPercent > before[seat]));
  const [first, second] = friday.cars.map(car => car.driver);
  // On top of the programme comes the setup, the same in qualifying and the race.
  assert.ok(game.practiceGainFor(first, 'qualifying') - game.setupSecondsFor(first) > 0);
  assert.equal(game.practiceGainFor(first, 'race'), game.setupSecondsFor(first), 'qualifying runs bring nothing for Sunday');
  assert.ok(game.practiceGainFor(second, 'race') - game.setupSecondsFor(second) > 0);
  assert.equal(game.practiceTyreRead(), true);
  assert.equal(game.tyreReadError(), 1, 'long runs give the real tyre wear');
  assert.equal(game.canRunFridayPractice(), false, 'three sessions a weekend');
  assert.equal(friday.session, 3);
  assert.equal(friday.log.length, 3);
});

test('without long runs the race plan works with a guess of the tyre wear', () => {
  const game = newCareer('Williams', 22, 2026);
  game.setPracticeProgramme(0, 'setup');
  game.setPracticeProgramme(1, 'qualifying');
  toRaceWeek(game);
  game.runFridayPractice();
  const error = Math.abs(game.tyreReadError() - 1);
  assert.ok(error >= 0.04 && error <= 0.12, `off by ${error}`);
});

test('qualifying runs a Friday nobody ran, with the engineer choosing', () => {
  const game = newCareer('Williams', 23, 2026);
  toRaceWeek(game);
  for (let session = 0; game.qualifyingRound !== game.nextRound && session < 6; session++) game.runQualifying();
  const friday = game.fridayPracticeView();
  assert.equal(friday.ran, true);
  assert.equal(friday.engineerChose, true);
  assert.equal(friday.cars.length, game.fantasyDriverAssets.length);
  assert.equal(game.fridayPracticeShown(), true, 'the report stays after qualifying');
  assert.equal(game.fridayPracticeOpen(), false, 'the plan is closed');
});

test('rivals run programmes that work for them the same way, the same all weekend', () => {
  const game = newCareer('Williams', 24, 2026);
  const rivals = game.constructors.filter(team => team.name !== 'Williams');
  for (const team of rivals) assert.equal(game.rivalPracticeProgramme(team.name), game.rivalPracticeProgramme(team.name));
  assert.ok(new Set(rivals.map(team => game.rivalPracticeProgramme(team.name))).size >= 2, 'not every team runs the same day');
  const { programmeGains } = practice;
  for (const team of rivals) {
    const gains = programmeGains(game.rivalPracticeProgramme(team.name), game.teamFeedback(team.name));
    assert.equal(game.rivalPracticeGain(team.name, 'qualifying'), gains.qualifyingGain + game.rivalSetupSeconds(team.name));
    assert.equal(game.rivalPracticeGain(team.name, 'race'), gains.raceGain + game.rivalSetupSeconds(team.name));
  }
});

test('the Friday plan and report are saved and come back', () => {
  const game = newCareer('Williams', 25, 2026);
  game.setPracticeProgramme(0, 'longRuns');
  toRaceWeek(game);
  game.runFridayPractice();
  saveForReal(game);
  const again = reopen(game);
  assert.deepEqual(again.fridayPracticeView(), game.fridayPracticeView());
});

test('practice is its own step of the weekend, before qualifying', () => {
  const game = newCareer('Williams', 26, 2026);
  toRaceWeek(game);
  game.activeTab = 'race';
  assert.equal(game.raceStage(), 'practice');
  assert.deepEqual(game.weekendFlow().map(step => step.label), ['Briefings', 'Practice', 'Qualifying', 'Grid', 'Race plan', 'Race', 'Results']);
  assert.equal(game.raceHeroTitle().title, 'Practice 1');
  assert.deepEqual(game.heroChips(), [], 'the header shows the track, not chips');
  assert.equal(game.heroSideKind(), 'circuit-track', 'the track on the right of the header');
  assert.equal(game.dockNextStep().key, 'practice');
  assert.ok(game.heroActions().some(action => action.key === 'engineer'));
  game.runHeroAction('engineer');
  assert.equal(game.fridayPracticeView().engineerChose, true);
  assert.equal(game.raceStage(), 'qualifying');
  assert.equal(game.weekendFlow()[1].state, 'done');
});

const carSetup = loadTs('src/app/domain/car-setup.ts');

test('drivers like their car their own way: Verstappen wants it low with a sharp front end', () => {
  const max = carSetup.setupStyleFor('Max Verstappen', () => 0.5);
  assert.ok(max.offsets[0] > 0 && max.offsets[1] < 0, 'sharp front, low ride height');
  assert.match(max.likes, /sits low/);
  assert.ok(carSetup.setupStyleFor('Fernando Alonso', () => 0.5).window < 1, 'Alonso drives around a setup that is off');
  let state = 7; const random = () => (state = (state * 16807) % 2147483647) / 2147483647;
  const someone = carSetup.setupStyleFor('Unknown Driver', random);
  assert.equal(someone.offsets.length, 4);
  assert.ok(someone.likes.length > 0);
});

test('practice laps show the setup window, and a setup in it is quicker', () => {
  const { setupKnowledge, setupScore, setupSeconds, knownZone } = carSetup;
  const run = (programme, laps) => ({ programme, laps });
  assert.ok(setupKnowledge([run('setup', 22)], 84) > setupKnowledge([run('longRuns', 28)], 84), 'setup work learns most about the setup');
  assert.ok(setupKnowledge([run('setup', 22)], 94) > setupKnowledge([run('setup', 22)], 74), 'good feedback helps');
  const one = setupKnowledge([run('setup', 22)], 84), two = setupKnowledge([run('setup', 22), run('setup', 22)], 84), three = setupKnowledge([run('setup', 22), run('setup', 22), run('setup', 22)], 84);
  assert.ok(one > 0.35 && one < 0.65, `about half after one session: ${one}`);
  assert.ok(two > one && three > two && three > 0.85, 'clearer every session');
  const wide = knownZone(60, 0.1, () => 0.5), narrow = knownZone(60, 0.9, () => 0.5);
  assert.ok(narrow.to - narrow.from < wide.to - wide.from);
  const ideal = [60, 40, 55, 50];
  assert.ok(setupSeconds(setupScore(ideal, ideal, 1)) > 0);
  assert.ok(setupSeconds(setupScore([20, 80, 20, 90], ideal, 1)) < 0);
});

test('the setup finder: the engineer sets up after Friday, the player can change it until qualifying', () => {
  const game = newCareer('Williams', 27, 2026);
  toRaceWeek(game);
  const driver = game.setupFinderDriver();
  assert.equal(game.setupZonesFor(driver), null, 'no green zone before practice');
  game.setPracticeProgramme(0, 'setup');
  game.runFridayPractice();
  const zones = game.setupZonesFor(driver);
  assert.equal(zones.length, 4);
  assert.deepEqual(game.setupValuesFor(driver), zones.map(zone => zone.centre), "the engineer's setup sits in the zones");
  assert.ok(game.setupRows(driver).every(row => row.status === 'In the window'));
  const good = game.setupSecondsFor(driver);
  game.setSetupValue(driver, 1, 100);
  assert.ok(game.setupSecondsFor(driver) < good, 'a setup outside the window costs time');
  assert.notEqual(game.setupRows(driver)[1].status, 'In the window');
  game.applyEngineerSetup(driver);
  assert.equal(game.setupSecondsFor(driver), good);
  for (let session = 0; game.qualifyingRound !== game.nextRound && session < 6; session++) game.runQualifying();
  game.setSetupValue(driver, 1, 100);
  assert.equal(game.setupSecondsFor(driver), good, 'parc fermé after qualifying');
});

test('practice times: the whole field, your cars in it, and fuel loads in the times', () => {
  const game = newCareer('Williams', 28, 2026);
  toRaceWeek(game);
  game.runFridayPractice();
  const times = game.fridayPracticeView().times;
  assert.equal(times.length, game.constructors.reduce((sum, team) => sum + (team.name === 'Williams' ? 0 : team.drivers.length), 0) + game.fantasyDriverAssets.length);
  assert.ok(times.every((row, i) => i === 0 || row.lap >= times[i - 1].lap));
  assert.equal(times.filter(row => row.own).length, game.fantasyDriverAssets.length);
  const shown = game.practiceTimesShown();
  assert.ok(shown.filter(row => row.own).length === game.fantasyDriverAssets.length, 'your cars always show');
  assert.ok(carSetup.PRACTICE_FUEL_SECONDS.longRuns > carSetup.PRACTICE_FUEL_SECONDS.qualifying);
});

test('the drivers say how each setting feels: plain when it is far off, only a hint when it is close', () => {
  const { settingFeedback } = carSetup;
  assert.equal(settingFeedback('rideHeight', 50, 52, 84), 'Feels right');
  assert.match(settingFeedback('rideHeight', 90, 50, 84), /^Way off: too high/);
  assert.match(settingFeedback('rideHeight', 30, 50, 84), /^Too low/);
  assert.match(settingFeedback('rideHeight', 58, 50, 84), /^A touch: too high/);
  assert.equal(settingFeedback('rideHeight', 58, 50, 70), 'Feels right', 'a driver with poor feedback does not feel a small miss');
});

test('before FP1 the cars are set up blind from what the track needs, and every session narrows the window', () => {
  const game = newCareer('Williams', 29, 2026);
  toRaceWeek(game);
  const driver = game.setupFinderDriver();
  const rows = game.setupRows(driver);
  assert.ok(rows.every(row => row.status === 'Blind' && row.needs.length > 0 && !row.feedback), 'blind, with what the track needs');
  const widths = [];
  for (const label of ['Practice 1', 'Practice 2', 'Practice 3']) {
    assert.equal(game.nextPracticeSession().label, label);
    assert.equal(game.raceHeroTitle().title, label);
    game.setPracticeProgramme(0, 'setup');
    game.runPracticeSession();
    widths.push(game.setupZonesFor(driver).reduce((sum, zone) => sum + zone.to - zone.from, 0));
    assert.ok(game.setupRows(driver).every(row => row.feedback.length > 0), 'the driver says how each setting feels');
  }
  assert.ok(widths[0] > widths[1] && widths[1] > widths[2], `zones narrow: ${widths.join(', ')}`);
  assert.deepEqual(game.setupValuesFor(driver), game.fridayPracticeView().log[2].cars[0].setup, 'the car stays on the setup it ran: the player moves it');
  assert.equal(game.fridayPracticeView().ran, true);
  assert.equal(game.canRunFridayPractice(), false);
});

test('qualifying waits for practice, and runs one session at a time or all at once', () => {
  const game = newCareer('Williams', 30, 2026);
  startNextRace(game, true);
  if (game.liveRaceActive) game.finishRace();
  toRaceWeek(game);
  for (const asset of game.fantasyDriverAssets) if (game.powerUnitState(asset).engineBroken) game.replaceEngine(asset);
  game.runQualifyingSession();
  assert.equal(game.qualifyingStage, 0, 'practice comes first');
  game.runHeroAction('engineer');
  assert.equal(game.dockNextStep().key, 'q-session');
  game.runQualifyingSession();
  assert.equal(game.qualifyingStage, 2, 'only Q1 ran');
  assert.equal(game.heroSideKind(), 'circuit-track', 'qualifying shows the track in the header too');
  const shown = game.qualifyingRowsShown();
  assert.ok(shown.length <= 10 + game.fantasyDriverAssets.length && shown.filter(row => row.own).length === game.fantasyDriverAssets.length, 'top ten and your cars');
  game.qualifyingShowAll = true;
  assert.equal(game.qualifyingRowsShown().length, game.currentQualifyingSessionResults.length);
  assert.equal(game.setupLocked(), true, 'parc fermé once qualifying has started');
  assert.notEqual(game.qualifyingRound, game.nextRound);
  game.runFullQualifying();
  assert.equal(game.qualifyingRound, game.nextRound, 'the rest at once');
});

test('ask the engineer: before practice he guesses from the track and the driver, after it he uses the data', () => {
  const game = newCareer('Williams', 31, 2026);
  toRaceWeek(game);
  const driver = game.setupFinderDriver();
  game.setSetupValue(driver, 0, 0);
  game.askEngineerSetups();
  const guess = game.setupValuesFor(driver);
  assert.notEqual(guess[0], 0);
  game.runPracticeSession();
  game.askEngineerSetups();
  assert.deepEqual(game.setupValuesFor(driver), game.setupZonesFor(driver).map(zone => zone.centre));
});

test('a failed engine stops the weekend: no practice until a new one is in, and the weekend shows only that', () => {
  const game = newCareer('Williams', 32, 2026);
  toRaceWeek(game);
  game.activeTab = 'race';
  const asset = game.fantasyDriverAssets[0];
  game.powerUnitState(asset).engineBroken = true;
  assert.equal(game.failedEngineCars().length, 1);
  assert.equal(game.dockNextStep().key, 'engine');
  game.runPracticeSession();
  game.runFridayPractice(true);
  assert.equal(game.practiceSessionsRun(), 0, 'no practice on a failed engine');
  assert.ok(!game.heroActions().some(action => action.key === 'engineer'));
  game.replaceEngine(asset);
  assert.equal(game.failedEngineCars().length, 0);
  game.runPracticeSession();
  assert.equal(game.practiceSessionsRun(), 1);
});

test('weekend mode: from race week until the results the game stays on the race weekend, casual careers never enter it', () => {
  const game = newCareer('Williams', 33, 2026);
  assert.equal(game.weekendMode(), false, 'the career starts two weeks before race week');
  onRaceDay(game);
  assert.equal(game.weekendMode(), true);
  assert.equal(game.dockNextStep().key, 'file-briefings', 'briefings are read on the weekend screen');
  game.navigateDock('team', 'contracts');
  game.holdWeekendScreen();
  assert.equal(game.activeTab, 'race', 'other pages wait until after the race');
  game.openCommandPalette();
  assert.equal(game.commandPaletteOpen, false, 'no search during the weekend');
  startNextRace(game, true);
  if (game.liveRaceActive) { assert.equal(game.weekendMode(), true); game.finishRace(); }
  game.showRaceSummary = false;
  assert.ok(game.calendarDaysUntilRaceWeekend > 0);
  assert.equal(game.weekendMode(), false, 'the weekend is over once the results are seen');
  game.navigateDock('team', 'contracts');
  game.holdWeekendScreen();
  assert.equal(game.activeTab, 'team');
  game.gameMode = 'casual';
  toRaceWeek(game);
  assert.equal(game.weekendMode(), false, 'casual careers simulate the weekend in one go');
});

test('each session is wet or dry from the real weather, and the forecast firms up through the weekend', () => {
  const game = newCareer('Williams', 31, 2026);
  toRaceWeek(game);
  const truth = game.trueWeekendForecast.map(day => day.rainChance);
  // On Friday, Saturday and Sunday are still estimates; the day itself is known.
  assert.equal(game.weekendDayNow(), 0);
  assert.equal(game.weekendForecast[0].rainChance, truth[0]);
  for (const index of [1, 2]) assert.ok(Math.abs(game.weekendForecast[index].rainChance - truth[index]) <= index * 9 + 1);
  // A session's weather never changes once rolled.
  for (const session of ['fp1', 'fp2', 'fp3', 'q']) assert.equal(game.sessionWet(session), game.sessionWet(session));
  // Wet running is always offered on a wet track, and the engineer runs it then.
  game.sessionWet = session => session === 'fp1';
  assert.ok(game.practiceProgrammeOptions().some(item => item.id === 'wet'));
  assert.equal(game.engineerPracticeProgramme(0), 'wet');
  assert.match(game.practiceSessionWeather(), /wet track/);
  const dryBase = game.practiceLapTimes(1, [])[0].lap;
  const wetBase = game.practiceLapTimes(0, [])[0].lap;
  assert.ok(wetBase > dryBase + 2, 'a wet session is seconds slower');
});

test('laps on a wet track teach little about the dry setup', () => {
  const setup = loadTs('src/app/domain/car-setup.ts');
  const dry = setup.setupKnowledge([{ laps: 22, programme: 'setup' }], 84);
  const wet = setup.setupKnowledge([{ laps: 22, programme: 'setup', wet: true }], 84);
  assert.ok(wet < dry / 2);
});

test('after Q3 the final order shows before the grid, with pole on top', () => {
  const game = newCareer('Williams', 32, 2026);
  toRaceWeek(game);
  for (const asset of game.fantasyDriverAssets) if (game.powerUnitState(asset).engineBroken) game.replaceEngine(asset);
  game.runHeroAction('engineer');
  game.runFullQualifying();
  for (const asset of game.fantasyDriverAssets) if (game.powerUnitState(asset).engineBroken) { game.replaceEngine(asset); game.runFullQualifying(); }
  assert.equal(game.qualifyingRound, game.nextRound);
  assert.equal(game.raceStage(), 'qualifying', 'the result screen comes first');
  assert.equal(game.dockNextStep().key, 'to-grid');
  const rows = game.qualifyingFinalRows();
  assert.equal(rows[0].position, 1);
  assert.equal(rows[0].gap, 'Pole');
  assert.ok(!game.heroActions().some(action => action.key === 'q-all'));
  game.showGridAfterQualifying();
  assert.equal(game.raceStage(), 'grid');
});

test('the Safety Car flag goes once the track is clear', () => {
  const game = newCareer('Williams', 33, 2026);
  // Snapshots repeat recent events: the deployment is still listed after the restart.
  const snapshot = { events: ['SAFETY CAR deployed on lap 10 after a crash.', 'Track clear on lap 14; racing resumes.'], entries: [] };
  game.pendingRace = { raceEvents: [], liveSnapshots: Array.from({ length: 20 }, () => snapshot) };
  game.liveRaceLap = 12;
  assert.equal(game.liveTrackFlag()?.kind, 'sc');
  game.liveRaceLap = 15;
  assert.equal(game.liveTrackFlag(), null);
});
