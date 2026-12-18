const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer, saveForReal, reopen } = require('./helpers/real-game.cjs');
const character = loadTs('src/app/domain/driver-character.ts');
const ageing = loadTs('src/app/domain/driver-ageing.ts');
const scores = change => ({ professionalism: 12, ambition: 12, pressure: 12, temperament: 12, teamwork: 12, ...change });
let state = 7;
const random = () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return (state ^ (state >>> 15)) >>> 0; };

test('every personality and every hidden trait occurs, and no personality takes over', () => {
  const personalities = {}, traits = {};
  for (let index = 0; index < 6000; index++) {
    const person = character.hiddenScores('Invented Name', random(), random());
    assert.ok(Object.values(person).every(score => Number.isInteger(score) && score >= 1 && score <= 20));
    const main = character.personalityMix(person, 33)[0].personality, trait = character.leadingTrait(person);
    personalities[main] = (personalities[main] ?? 0) + 1; traits[trait] = (traits[trait] ?? 0) + 1;
  }
  assert.equal(Object.keys(personalities).length, 6);
  assert.ok(Object.values(personalities).every(times => times > 700 && times < 1300), JSON.stringify(personalities));
  assert.equal(Object.keys(traits).length, 10, JSON.stringify(traits));
  assert.ok(Object.values(traits).every(times => times > 120 && times < 1500), JSON.stringify(traits));
});

test('a driver is a mix, adds up to one person and is no veteran before thirty', () => {
  const calm = scores({ professionalism: 15, ambition: 7, pressure: 16, temperament: 17, teamwork: 11 });
  assert.equal(character.personalityMix(calm, 35)[0].personality, 'The Veteran');
  assert.ok(character.personalityMix(calm, 24).every(item => item.personality !== 'The Veteran'));
  assert.ok(Math.abs(character.personalityMix(calm, 35).reduce((sum, item) => sum + item.share, 0) - 1) < 1e-9);
  const hothead = change => character.mixedStyle(scores({ professionalism: 9, ambition: 13, pressure: 7, temperament: 4, teamwork: 8, ...change }));
  assert.ok(hothead({ temperament: 8, teamwork: 11 }).contact < hothead({}).contact, 'a calmer hothead hits fewer cars');
});

test('a professional driver gets more out of the same talent', () => {
  const grown = professionalism => ageing.winterGrowth({ age: 21, rating: 70, potential: 95, raced: true, luck: 0.5 }) * (1 - character.wastedTalent(scores({ professionalism })) / 100);
  assert.ok(grown(18) > grown(12) && grown(12) > grown(6));
});

test('scouts mention what stands out and never a number', () => {
  assert.equal(character.scoutNote(scores({})), '');
  assert.match(character.scoutNote(scores({ professionalism: 18, temperament: 4 })), /is very professional and loses their temper quickly\.$/);
  assert.doesNotMatch(character.scoutNote(scores({ ambition: 20, pressure: 1, teamwork: 19 })), /\d/);
});

test('known drivers keep their personality in nearly every career', () => {
  let same = 0;
  for (let index = 0; index < 1000; index++) same += character.personalityMix(character.hiddenScores('Alex Albon', 0, random()), 31)[0].personality === 'The Team Player' ? 1 : 0;
  assert.ok(same > 950, `${same} of 1000`);
});

test('what mentoring changed, and the hidden trait, survive saving and reopening', () => {
  const game = newCareer('Haas', 1), name = game.fantasyDriverAssets[0].displayName || game.fantasyDriverAssets[0].name;
  const profile = game.ensureHiddenDriverProfile(name), before = game.driverHiddenScores(name);
  profile.characterShift = character.mentoredShift(undefined, true);
  const after = game.driverHiddenScores(name);
  assert.equal(after.professionalism, Math.min(20, before.professionalism + 2));
  profile.hiddenTrait = 'resilient'; profile.potentialRealisationRisk = 7; profile.careerForm = 33;
  saveForReal(game);
  const again = reopen(game);
  assert.deepEqual(again.driverHiddenScores(name), after);
  assert.equal(again.driverCareerProfiles[name].hiddenTrait, 'resilient');
  assert.equal(again.driverCareerProfiles[name].potentialRealisationRisk, 7);
  assert.equal(again.driverCareerProfiles[name].careerForm, 33);
  assert.deepEqual(character.cleanShift({ professionalism: 99, pressure: 'x', hacked: 3 }), { professionalism: 4 });
});
