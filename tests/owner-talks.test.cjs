const test = require('node:test');
const assert = require('node:assert/strict');
const { newCareer } = require('./helpers/real-game.cjs');
const owner = require('./helpers/load-ts.cjs').loadTs('src/app/domain/owner-talks.ts');

const ask = change => owner.answerBuildingRequest({ building: 'windTunnel', level: 1, cost: 2_800_000, cash: 40_000_000, argument: 'future', funding: 'team', mandate: 'rebuild', confidence: 65, pressure: 20, approvedThisSeason: 0, inSeasonPlan: false, ...change }).answer;

test('the owner says yes to a good case from a trusted manager, and no without trust', () => {
  assert.equal(ask({}), 'yes');
  assert.equal(ask({ confidence: 35 }), 'no');
  assert.equal(ask({ argument: 'performance' }), 'no', 'the argument has to fit what the owner wants');
  assert.equal(ask({ cash: 4_000_000 }), 'no', 'too big a part of the cash');
  assert.equal(ask({ cash: 1_000_000, confidence: 100 }), 'no');
});

test('a second building in one season is much harder, and a third is impossible', () => {
  assert.equal(ask({ approvedThisSeason: 1 }), 'no');
  assert.equal(ask({ approvedThisSeason: 1, confidence: 95 }), 'yes');
  assert.equal(ask({ approvedThisSeason: 2, confidence: 100, inSeasonPlan: true }), 'no');
});

test('asking the owner to pay half can end in a condition', () => {
  assert.equal(ask({ funding: 'shared' }), 'counter');
  assert.equal(ask({ funding: 'shared', confidence: 95 }), 'yes');
  assert.equal(ask({ funding: 'shared', confidence: 35 }), 'no');
});

test('every plan of the owner can be convinced with the right argument', () => {
  for (const [mandate, argument] of [['growth', 'performance'], ['profitability', 'finance'], ['rebuild', 'future']]) for (const building of ['simulator', 'windTunnel', 'pitCrew'])
    assert.equal(ask({ mandate, argument, building, confidence: 70 }), 'yes', `${mandate} ${building}`);
});

/** A career with a manager the owner trusts. */
function trusted(confidence = 90) {
  const game = newCareer('Haas', 3);
  Object.assign(game, { careerBudget: 40_000_000, boardConfidence: confidence, investorPressure: 10, investorMandate: 'rebuild' });
  return game;
}

test('a building only starts after a talk in which the owner agrees', () => {
  const game = trusted();
  game.upgradeFacility('windTunnel');
  assert.equal(game.facilityConstruction.windTunnel, undefined);
  assert.equal(game.careerBudget, 40_000_000, 'asking costs nothing');
  game.presentFacilityCase('future');
  assert.equal(game.facilityTalk.answer.answer, 'yes');
  assert.equal(game.facilityConstruction.windTunnel.targetLevel, 1);
  assert.equal(game.facilities.windTunnel, 0, 'building takes time');
  assert.equal(game.careerBudget, 40_000_000 - 2_800_000);
});

test('after a no there are no talks about buildings for four weeks', () => {
  const game = trusted(30);
  game.upgradeFacility('windTunnel'); game.presentFacilityCase('future'); game.closeFacilityTalk();
  assert.equal(game.facilityConstruction.windTunnel, undefined);
  assert.equal(game.careerBudget, 40_000_000);
  game.upgradeFacility('pitCrew');
  assert.equal(game.facilityTalk, null, 'another building does not get around the no');
  assert.match(game.toast, /28 more days/);
  game.careerCalendarDateIso = new Date(Date.parse(game.careerCalendarDateIso) + 28 * 86_400_000).toISOString().slice(0, 10);
  game.upgradeFacility('pitCrew');
  assert.equal(game.facilityTalk.key, 'pitCrew');
});

test('the owner pays half, or offers a deal you can accept or refuse', () => {
  const shared = trusted(100);
  shared.upgradeFacility('windTunnel'); shared.facilityTalk.funding = 'shared'; shared.presentFacilityCase('future');
  assert.equal(shared.careerBudget, 40_000_000 - 1_400_000);
  const accept = trusted(65);
  accept.upgradeFacility('windTunnel'); accept.facilityTalk.funding = 'shared'; accept.presentFacilityCase('future');
  assert.equal(accept.facilityTalk.answer.answer, 'counter');
  assert.equal(accept.careerBudget, 40_000_000);
  accept.acceptFacilityCounter();
  assert.equal(accept.careerBudget, 40_000_000 - 2_800_000);
  assert.ok(accept.facilityConstruction.windTunnel);
  const refuse = trusted(65);
  refuse.upgradeFacility('windTunnel'); refuse.facilityTalk.funding = 'shared'; refuse.presentFacilityCase('future'); refuse.closeFacilityTalk();
  assert.equal(refuse.facilityConstruction.windTunnel, undefined);
  assert.ok(refuse.daysUntilOwnerTalks() > 0, 'walking away counts as a no for now');
});
