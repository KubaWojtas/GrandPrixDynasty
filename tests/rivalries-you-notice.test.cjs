const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer, saveForReal, reopen } = require('./helpers/real-game.cjs');
const mindset = loadTs('src/app/domain/driver-mindset.ts');

const names = game => game.fantasyDriverAssets.map(asset => asset.displayName || asset.name);
/** One of your drivers and a rival with this much tension between them. */
function rivals(tension, seed = 5) {
  const game = newCareer('Haas', seed), [driver, mate] = names(game), team = game.constructors.find(row => row.name === 'Ferrari'), rival = team.drivers[0].name;
  game.paddockDriverRelationships = {};
  const pair = game.paddockPair({ name: driver, team: 'Haas' }, { name: rival, team: 'Ferrari' });
  pair.tension = tension;
  return { game, driver, mate, rival, pair };
}
const row = (name, team, position, status = 'Finished') => ({ name, team, position, status, points: 0 });

test('finishing ahead of a real rival lifts morale a little, behind him costs a little, for both of them', () => {
  const { game, driver, rival, pair } = rivals(60);
  const race = (own, other, status) => ({ results: [row(rival, 'Ferrari', other)], fantasyResults: [row(driver, 'Haas', own, status)] });
  assert.equal(game.rivalMorale(race(5, 9), driver), 2);
  assert.equal(game.rivalMorale(race(5, 9), rival), -2);
  assert.equal(game.rivalMorale(race(9, 5), driver), -2);
  assert.equal(game.rivalMorale(race(18, 5, 'DNF'), driver), 0, 'a retirement says nothing about the two of them');
  pair.tension = 40;
  assert.equal(game.rivalMorale(race(5, 9), driver), 0, 'one touch is no rivalry');
});

test('the press asks about the strongest rivalry, and your answer changes his mood and the tension', () => {
  for (const [choice, mood, tension] of [['back-driver', 4, 10], ['calm-rivalry', -3, -10]]) {
    const { game, driver, rival, pair } = rivals(60), before = game.driverMoraleValue(driver);
    game.holdPreRacePressConference();
    const prompt = game.activeCareerMediaPrompt;
    assert.equal(prompt.headline, `Press conference · ${driver} against ${rival}`);
    assert.ok(game.careerPressConferenceUsedThisRound);
    game.answerRivalryQuestion(prompt.id, choice);
    game.answerRivalryQuestion(prompt.id, choice);
    assert.equal(game.driverMoraleValue(driver) - before, mood, 'one answer counts once');
    assert.equal(pair.tension, 60 + tension);
    saveForReal(game);
    const saved = reopen(game).careerMediaPrompts[0];
    assert.deepEqual([saved.response, saved.rivalryDriver, saved.rivalryWith, saved.resolved], [choice, driver, rival, true]);
  }
});

test('without a real rivalry, or with a driver who left the grid, the press asks its other questions', () => {
  const calm = rivals(40).game;
  calm.holdPreRacePressConference();
  assert.match(calm.activeCareerMediaPrompt.headline, /under scrutiny/);
  const { game, pair } = rivals(90);
  Object.assign(pair, { driverA: names(game)[0], driverB: 'Somebody Retired' });
  assert.equal(game.pressRivalry(), undefined);
});

test('in a tense garage an order costs more morale and is ignored more often', () => {
  assert.equal(mindset.defiesOrder('The Hothead', 50), false);
  assert.equal(mindset.defiesOrder('The Hothead', 55), true);
  assert.equal(mindset.defiesOrder('The Veteran', 60), false);
  assert.equal(mindset.defiesOrder('The Veteran', 75), true);
  assert.equal(mindset.defiesOrder('The Team Player', 100), false);
  const lost = friction => {
    const { game, mate } = rivals(18), before = game.driverMoraleValue(mate);
    game.teammateRelationship().friction = friction;
    game.setTeamOrderPolicy('driver1-priority');
    return before - game.driverMoraleValue(mate);
  };
  assert.deepEqual([lost(30), lost(70)], [2, 5]);
});

test('the page shows the friction that decides, says when he will ignore the order, and your decisions change it', () => {
  const { game, mate } = rivals(18), fs = require('node:fs');
  for (const file of ['src/app/pages/drivers-page.component.html', 'src/app/pit-wall/pit-wall-panels.component.html']) assert.ok(!fs.readFileSync(file, 'utf8').includes('g.driverRivalry'), file);
  game.driverPersonality = () => 'The Hothead';
  game.setTeamOrderPolicy('driver1-priority');
  game.teammateRelationship().friction = 40;
  assert.match(game.teamOrderNote(), new RegExp(`${mate} may resent giving way`));
  game.teammateRelationship().friction = 60;
  assert.match(game.teamOrderNote(), new RegExp(`${mate} will ignore the order on track`));
  game.shiftGarageFriction(-15);
  assert.equal(game.garageFriction(...names(game)), 45);
});

test('friction between your own drivers calms down between races, as it does at the other teams', () => {
  assert.equal(mindset.frictionFades(100, 30), 96);
  assert.equal(mindset.frictionFades(30, 30), 30);
  assert.ok(mindset.frictionFades(10, 30) > 10);
});
