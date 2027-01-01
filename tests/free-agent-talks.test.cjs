const test = require('node:test');
const assert = require('node:assert/strict');
const { newCareer } = require('./helpers/real-game.cjs');
const talks = require('./helpers/load-ts.cjs').loadTs('src/app/domain/agent-talks.ts');
const { appTemplate } = require('./helpers/app-template.cjs');

const nameOf = asset => asset.displayName || asset.name;
const freeAgent = (game, seat) => game.careerDriverMarket.find(item => item.currentTeam === 'Free Agent' && !game.marketDriverRefusal(item, seat) && !game.marketLicenceBlock(item) && !game.driverCareerProfile(item.name).retired);
const sendOffer = (game, driver, factor) => {
  game.startMarketNegotiation(driver);
  assert.equal(game.marketNegotiationDriverId, driver.id, game.toast);
  game.marketNegotiationOfferAnnual = Math.round(game.marketAgentAsk(driver) * factor);
  game.sendMarketOffer();
  return game.pendingTalkFor(driver.name);
};

test('a driver without a team answers within two days, a star or a hard bargainer too', () => {
  const days = [0, 1, 2, 3, 4, 5].map(seed => talks.replyDelayDays({ kind: 'market', generous: false, hardBargain: true, star: true, unattached: true, seed }));
  assert.deepEqual([...new Set(days)].sort(), [1, 2]);
  assert.equal(talks.replyDelayDays({ kind: 'market', generous: true, hardBargain: true, star: true, unattached: true, seed: 1 }), 1);
});

test('mid-season a free agent does not wait for a bigger team', () => {
  const game = newCareer('Williams', 3, 2027);
  const driver = freeAgent(game, 0);
  game.marketNegotiationSeat = 0;
  game.marketRumour = () => ({ team: 'Ferrari', real: true });
  const talk = sendOffer(game, driver, 0.9);
  assert.equal(talk.waitingFor, undefined);
  assert.ok(talks.daysBetween(talk.sentIso, talk.replyIso) <= 2, talk.replyIso);
});

for (const seat of [0, 1]) test(`a free agent takes the seat you chose, when you accept: seat ${seat + 1}`, () => {
  const game = newCareer('Williams', 4, 2027);
  game.careerBudget = 500_000_000;
  game.suggestedDriverSuccessionSeat = () => 1 - seat;
  const before = game.fantasyDriverAssets.map(nameOf);
  const driver = freeAgent(game, seat);
  game.marketNegotiationSeat = seat;
  sendOffer(game, driver, 1.5);
  assert.deepEqual(game.fantasyDriverAssets.map(nameOf), before, 'nobody joins on the day of the offer');
  for (let day = 0; day < 2; day++) game.simulateCalendarDaysTo(talks.addDays(game.careerCalendarDateIso, 1));
  const talk = game.pendingTalkFor(driver.name);
  assert.ok(['ready', 'counter'].includes(talk.status), talk.status);
  game.marketNegotiationSeat = 1 - seat;
  // During a race weekend the deal waits, and the message says why.
  const round = game.qualifyingRound;
  game.qualifyingRound = game.nextRound;
  game.acceptAgentReply(talk.mailId);
  assert.match(game.toast, /race weekend/);
  assert.ok(game.pendingTalkFor(driver.name));
  game.qualifyingRound = round;
  game.acceptAgentReply(talk.mailId);
  assert.equal(nameOf(game.fantasyDriverAssets[seat]), driver.name, game.toast);
  assert.equal(nameOf(game.fantasyDriverAssets[1 - seat]), before[1 - seat]);
});

test('the market page has one way to a driver: talks', () => {
  assert.doesNotMatch(appTemplate(), /signMarketDriver\(/);
});
