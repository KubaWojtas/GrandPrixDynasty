const test = require('node:test');
const assert = require('node:assert/strict');
const { newCareer, saveForReal, reopen, startNextRace } = require('./helpers/real-game.cjs');
const { loadTs } = require('./helpers/load-ts.cjs');

// Friday practice (GPD-38): one programme per car for the whole Friday, told in words; rivals run programmes too.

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
  assert.ok(game.practiceGainFor(first, 'qualifying') > 0);
  assert.equal(game.practiceGainFor(first, 'race'), 0);
  assert.ok(game.practiceGainFor(second, 'race') > 0);
  assert.equal(game.practiceTyreRead(), true);
  assert.equal(game.tyreReadError(), 1, 'long runs give the real tyre wear');
  assert.equal(game.canRunFridayPractice(), false, 'one Friday a weekend');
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
    assert.equal(game.rivalPracticeGain(team.name, 'qualifying'), gains.qualifyingGain);
    assert.equal(game.rivalPracticeGain(team.name, 'race'), gains.raceGain);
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
  assert.equal(game.raceHeroTitle().title, 'Practice');
  assert.equal(game.dockNextStep().key, 'practice');
  assert.ok(game.heroActions().some(action => action.key === 'engineer'));
  game.runHeroAction('engineer');
  assert.equal(game.fridayPracticeView().engineerChose, true);
  assert.equal(game.raceStage(), 'qualifying');
  assert.equal(game.weekendFlow()[1].state, 'done');
});
