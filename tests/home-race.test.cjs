const test = require('node:test');
const assert = require('node:assert/strict');
const { newCareer, startNextRace, saveForReal, reopen } = require('./helpers/real-game.cjs');
const { loadTs } = require('./helpers/load-ts.cjs');
const crowd = loadTs('src/app/domain/home-crowd.ts');
const mindset = loadTs('src/app/domain/driver-mindset.ts');

const near = (a, b, text) => assert.ok(Math.abs(a - b) < 1e-9, text ?? `${a} is not ${b}`);
const at = (personality, composure, more = {}) => ({ personality, composure, style: mindset.drivingStyle(personality), title: 0, form: 0, expected: false, ...more });
const before = (team, race, year = 2026) => {
  const game = newCareer(team, 5, year), index = game.calendar.findIndex(item => item.name === race);
  game.calendar = [game.calendar[index], ...game.calendar.filter((_, other) => other !== index)];
  return game;
};

test('keeping him quiet halves the crowd, good or bad, also in a title fight', () => {
  for (const situation of [at('The Hothead', 70, { form: -1, expected: true }), at('The Future Champion', 92, { form: 1 }), at('The Hothead', 70, { title: 0.8 })]) {
    const normal = crowd.crowdEffect(situation), quiet = crowd.crowdEffect({ ...situation, choice: 'quiet' });
    near(quiet.pressure, normal.pressure / 2); near(quiet.direct.pace, normal.direct.pace / 2); near(quiet.direct.mistakes, normal.direct.mistakes / 2);
  }
});

test('enjoying it makes him faster with more mistakes, and the whole effect stays small', () => {
  const plain = crowd.crowdTotal(at('The Team Player', 84)), enjoy = crowd.crowdTotal(at('The Team Player', 84, { choice: 'enjoy' }));
  assert.ok(enjoy.pace < plain.pace && enjoy.mistakes > plain.mistakes);
  for (const personality of mindset.PERSONALITIES) for (const composure of [60, 84, 99]) for (const form of [-1, 0, 1]) for (const expected of [true, false]) for (const choice of [undefined, 'enjoy', 'quiet']) {
    const total = crowd.crowdTotal(at(personality, composure, { form, expected, choice })), scale = crowd.scaleAt(total);
    assert.ok(Math.abs(total.pace) < 0.08 && Math.abs(total.mistakes) < 0.6, JSON.stringify({ personality, composure, total }));
    assert.ok(scale >= 0 && scale <= 100);
  }
});

test('the numbers on the page are the numbers of the race', () => {
  const situation = at('The Hothead', 75, { title: 0.3, form: 1, expected: true, choice: 'enjoy' }), { pressure, direct } = crowd.crowdEffect(situation), total = crowd.crowdTotal(situation);
  const mind = { personality: 'The Hothead', morale: 60, pressure: 0.3 };
  near(mindset.mistakeFactor({ ...mind, home: pressure, homeMistakes: direct.mistakes }) / mindset.mistakeFactor(mind) - 1, total.mistakes);
  near(mindset.pressurePace('The Hothead', 75, 0.3 + pressure) + direct.pace - mindset.pressurePace('The Hothead', 75, 0.3), total.pace);
  assert.equal(crowd.crowdNumbers({ pace: -0.021, mistakes: 0.084 }), '0.02 s a lap faster, 8% more mistakes');
  assert.equal(crowd.crowdNumbers({ pace: 0.001, mistakes: 0 }), 'No time won or lost, no more mistakes than usual');
});

test('form compares his finishes with his car, and a retirement does not count', () => {
  assert.deepEqual([crowd.formFrom([-3, -2, -1]), crowd.formFrom([2, 2]), crowd.formFrom([1, -1]), crowd.formFrom([])], [1, -1, 0, 0]);
  const game = before('Williams', 'Madrid'), expected = game.teamExpectedFinish('Williams');
  const race = (position, status = 'Finished') => ({ round: 1, name: 'R', results: [], fantasyResults: [{ name: 'Carlos Sainz', team: 'Your Team', position, points: 0, status }] });
  game.completedRaces = [race(1), race(expected + 3), race(expected + 3), race(1, 'DNF'), race(expected + 3)];
  assert.deepEqual({ ...game.recentForm('Carlos Sainz') }, { races: 3, form: -1 });
});

test('the choice is for this race only, can be taken back, is saved and closes with qualifying', () => {
  const game = before('Williams', 'Madrid'), name = 'Carlos Sainz', normal = game.driverPressurePace(name);
  game.openHomeRace();
  assert.equal(game.pageHero().title, 'His home race');
  assert.equal(game.homeRaceCards().length, 1);
  assert.equal(game.homeRaceCards(), game.homeRaceCards(), 'the same content keeps the same cards');
  game.chooseHomeRace('Alex Albon', 'enjoy');
  assert.equal(game.homeRaceChoice('Alex Albon'), undefined, 'he is not at home');
  game.chooseHomeRace(name, 'enjoy');
  near(game.driverPressurePace(name), normal - 0.015);
  game.chooseHomeRace(name, 'enjoy');
  near(game.driverPressurePace(name), normal);
  game.chooseHomeRace(name, 'quiet');
  near(game.driverPressurePace(name), normal / 2);
  saveForReal(game);
  assert.equal(reopen(game).homeRaceChoices.drivers[name], 'quiet');
  game.qualifyingStage = 1;
  game.chooseHomeRace(name, 'enjoy');
  assert.equal(game.homeRaceChoice(name), 'quiet');
  game.qualifyingStage = 0;
  startNextRace(game, true);
  assert.equal(game.homeRaceChoice(name), undefined);
  assert.equal(game.careerHqTab, 'overview');
  for (const broken of [null, 4, {}, { race: 'x' }, { race: 'x', drivers: { A: 'sing' } }]) assert.deepEqual(Object.keys(crowd.restoreHomeChoices(broken).drivers), []);
});

test('the page can be opened during the weekend until qualifying starts', () => {
  const game = before('Williams', 'Madrid');
  game.weekendMode = () => true;
  game.openHomeRace(); game.holdWeekendScreen();
  assert.ok(game.homeRaceOpen());
  game.qualifyingStage = 1; game.holdWeekendScreen();
  assert.equal(game.activeTab, 'race');
});
