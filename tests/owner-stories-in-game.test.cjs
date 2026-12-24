const test = require('node:test');
const assert = require('node:assert/strict');
const { newCareer, startNextRace, saveForReal, reopen } = require('./helpers/real-game.cjs');

const nameOf = asset => asset.displayName || asset.name;
const base = newCareer('Williams', 11, 2027);
for (const asset of base.fantasyDriverAssets) base.contractState(asset).racesRemaining = 200;
for (let round = 0; round < 8; round++) startNextRace(base, true);
Object.assign(base.storylines, { running: [], past: [], promises: [], effects: [], lastStart: null });
delete base.save;
saveForReal(base);

/** The same career after eight races, level with its season objective, and an owner without worries. */
function career() {
  const game = reopen(base);
  game.save = () => {};
  Object.assign(game, { careerBudget: 40_000_000, costCapSpent: 0, developmentProjects: [], developmentQueue: [], boardConfidence: 60, investorPressure: 35, boardSeasonGoal: 'top6', ownershipStartYear: 2027, careerSeasonHistory: [] });
  for (const mail of game.careerMail) if (mail.action) mail.action.resolved = true;
  game.departmentDisputes = []; game.maybeGenerateDepartmentDispute = () => {}; game.ownerBadYear = () => false;
  place(game, 6);
  return game;
}
const place = (game, position) => Object.defineProperty(game, 'finalFantasyStanding', { value: { position, points: 10 }, configurable: true });
const running = (game, kind) => game.storylines.running.find(story => story.kind === kind);
const mailOf = (game, kind) => game.careerMail.find(mail => mail.id === running(game, kind)?.mailId);
const ended = (game, kind) => game.storylines.past.find(story => story.kind === kind)?.ending;
const day = game => { const date = new Date(`${game.careerCalendarDateIso}T12:00:00Z`); date.setUTCDate(date.getUTCDate() + 1); game.simulateCalendarDaysTo(date.toISOString().slice(0, 10)); };
const wait = (game, days = 5) => { for (let i = 0; i < days; i++) day(game); };
function finish(game, kind, answers, roll = 0) {
  assert.ok(game.startStory('', kind), `${kind} starts`);
  game.storyRoll = () => roll;
  for (const answer of answers) { game.answerStory(mailOf(game, kind).id, answer); wait(game); }
  return ended(game, kind);
}
const endSeason = game => { while (game.completedRaces.length < game.seasonRaceCount) game.completedRaces.push({ ...game.completedRaces.at(-1), round: game.completedRaces.length + 1 }); game.updateStoriesAfterRace(); };
const nextSeason = game => { game.seasonYear++; game.completedRaces = game.completedRaces.slice(0, 8); };
const KINDS = ['owner-money', 'owner-sale', 'owner-driver', 'owner-cut', 'owner-plan'];
const lastMail = (game, text) => game.careerMail.find(mail => text.test(`${mail.subject} ${mail.body}`));

test('nothing is wrong, so the owner writes nothing', () => { const game = career(); for (const kind of KINDS) assert.ok(!game.startStory('', kind), kind); });

test('money: the target is met or missed at the end of the season', () => {
  for (const [final, change] of [[6, 0], [9, -2_000_000]]) {
    const game = career(); place(game, 7); const budget = game.careerBudget;
    assert.equal(finish(game, 'owner-money', ['accept']), 'deal');
    assert.equal(game.careerBudget, budget + 4_000_000);
    assert.equal(game.ownerAgreementLines().length, 1); assert.match(game.ownerAgreementLines()[0].text, /P6/);
    const confidence = game.boardConfidence, before = game.careerBudget; place(game, final); endSeason(game);
    assert.equal(game.careerBudget, before + change); assert.ok(change ? game.boardConfidence < confidence : game.boardConfidence > confidence);
    assert.equal(game.storylines.agreements.length, 0);
  }
});

test('money: easier terms, the last word, and never below zero', () => {
  const soft = career(); place(soft, 7); soft.ownerSoftens = () => true;
  assert.equal(finish(soft, 'owner-money', ['easier', 'accept-easy']), 'easy-deal'); assert.equal(soft.storylines.agreements[0].position, 7); assert.equal(soft.storylines.agreements[0].amount, 2_400_000);
  const hard = career(); place(hard, 7); hard.ownerSoftens = () => false; hard.startStory('', 'owner-money'); hard.answerStory(mailOf(hard, 'owner-money').id, 'easier'); wait(hard);
  assert.deepEqual(mailOf(hard, 'owner-money').action.options.map(item => item.key), ['accept', 'decline']);
  const broke = career(); place(broke, 7); finish(broke, 'owner-money', ['accept']); broke.careerBudget = 500_000; place(broke, 10); endSeason(broke); assert.equal(broke.careerBudget, 0);
  const last = career(); last.careerBudget = 2_000_000; place(last, last.championshipStandings.length); last.startStory('', 'owner-money'); last.ownerSoftens = () => true;
  assert.ok(!mailOf(last, 'owner-money').action.options.some(item => item.key === 'easier'), 'the last place is no target');
});

test('sale: the owner decides, once, and an offer blocks the other stories', () => {
  const old = () => { const game = career(); game.ownershipStartYear = 2021; return game; };
  const game = old(); assert.equal(finish(game, 'owner-sale', ['help']), 'offer');
  game.decideOwnershipSale = Object.getPrototypeOf(game).decideOwnershipSale;
  for (let i = 0; i < 90 && game.ownershipSaleStatus === 'pending'; i++) day(game);
  assert.ok(['completed', 'rejected'].includes(game.ownershipSaleStatus));
  const stays = old(); assert.equal(finish(stays, 'owner-sale', ['stay'], 0), 'stays');
  stays.seasonYear++; stays.completedRaces = []; stays.investorPressure = 100; stays.ownershipStartYear = 2015; stays.boardConfidence = 80; stays.holdInvestorBriefing(); assert.notEqual(stays.ownershipSaleStatus, 'pending');
  for (const field of ['ownershipSaleStatus', 'investorOfferStatus']) { const busy = old(); place(busy, 7); busy[field] = 'pending'; for (const kind of KINDS) assert.ok(!busy.startStory('', kind), kind); }
});

test('sale: a sale that was still open in an old save gets its outcome', () => {
  const game = career(); Object.assign(game, { ownershipSaleStatus: 'pending', ownershipSaleYear: 2026, ownershipBuyerName: 'Northstar Racing Partners', ownershipSaleOffer: 20_000_000 });
  for (let i = 0; i < 90 && game.ownershipSaleStatus === 'pending'; i++) day(game);
  assert.notEqual(game.ownershipSaleStatus, 'pending');
});

test('sale: the new owner drops the agreements and says so', () => {
  const game = career(); place(game, 7); finish(game, 'owner-money', ['accept']);
  Object.assign(game, { ownershipSaleStatus: 'pending', ownershipSaleYear: game.seasonYear, ownershipBuyerName: 'Northstar Racing Partners', ownershipSaleOffer: 20_000_000 });
  game.resolveOwnershipSale('accept'); assert.equal(game.storylines.agreements.length, 0); assert.ok(lastMail(game, /agree/));
});

/** One seat is free next season, and a star is on the market. */
function freeSeat() {
  const game = career(), seat = game.fantasyDriverAssets[1];
  game.contractState(seat).racesRemaining = game.racesLeftThisSeason(); game.contractState(seat).contractOption = 'none';
  const star = { ...game.careerDriverMarket[0], id: 'star', name: 'Star Example', rating: 99, currentTeam: 'Free Agent', racesRemaining: 0, annualSalary: 9_000_000 };
  game.careerDriverMarket = [star]; game.marketDriverRefusal = () => '';
  return { game, star };
}
test('driver: a promise counts when he drives for you next season', () => {
  for (const signs of [true, false]) {
    const { game, star } = freeSeat(); assert.equal(finish(game, 'owner-driver', ['sign']), 'sign');
    const confidence = game.boardConfidence; if (signs) game.fantasyDriverAssets[1].name = game.fantasyDriverAssets[1].displayName = star.name;
    game.seasonYear++; game.settleOwnerWishes(); assert.ok(signs ? game.boardConfidence > confidence : game.boardConfidence < confidence); assert.equal(game.storylines.agreements.length, 0);
  }
  const { game } = freeSeat(); finish(game, 'owner-driver', ['sign']); game.driverCareerProfile('Star Example').retired = true; const confidence = game.boardConfidence; game.settleOwnerWishes(); assert.equal(game.boardConfidence, confidence);
});
test('driver: talking is enough when you promised a talk', () => {
  const { game, star } = freeSeat(); assert.equal(finish(game, 'owner-driver', ['talk']), 'talk');
  game.pendingRace = null; game.startMarketNegotiation(star); assert.equal(game.marketNegotiationDriverId, 'star'); assert.equal(game.storylines.agreements[0].met, 1);
  const confidence = game.boardConfidence; game.settleOwnerWishes(); assert.ok(game.boardConfidence > confidence);
});

test('cut: an amount leaves the budget, never what is promised to parts', () => {
  const game = career(); place(game, 9); const budget = game.careerBudget; assert.equal(finish(game, 'owner-cut', ['accept']), 'cut'); assert.equal(game.careerBudget, budget - 4_000_000);
  const queued = career(); place(queued, 9); Object.defineProperty(queued, 'queuedDevelopmentCommitment', { value: 39_500_000 }); assert.ok(!queued.startStory('', 'owner-cut'));
  const spent = career(); place(spent, 9); spent.startStory('', 'owner-cut'); spent.answerStory(mailOf(spent, 'owner-cut').id, 'accept'); spent.careerBudget = 1_000_000; wait(spent); assert.equal(spent.careerBudget, 0);
});
test('cut: saving on the car lowers the limit until the winter', () => {
  const game = career(); place(game, 9); const left = game.costCapLeft, budget = game.careerBudget;
  assert.equal(finish(game, 'owner-cut', ['save']), 'saving'); assert.equal(game.careerBudget, budget); assert.equal(game.costCapLeft, left - 4_000_000); assert.match(game.carLimitNote(), /4\.0m/);
  game.seasonYear++; assert.equal(game.costCapLeft, left); assert.equal(game.carLimitNote(), '');
});

test('plan: a building or a reward, and two top three places in three seasons', () => {
  const won = () => { const game = career(); game.managerEmployerStartYear = 2026; game.careerSeasonHistory = [{ year: 2026, finalPosition: 1, driverStandings: [] }]; return game; };
  const moved = won(); moved.managerEmployerStartYear = 2027; assert.ok(!moved.startStory('', 'owner-plan'), 'a title before you came does not count');
  const game = won(); assert.equal(finish(game, 'owner-plan', ['building']), 'building'); assert.equal(Object.keys(game.facilityConstruction).length, 1); assert.equal(game.careerBudget, 40_000_000);
  for (const [places, mail] of [[[2, 5, 3], /two/i], [[5, 2, 6], /./]]) {
    const run = won(); finish(run, 'owner-plan', ['staff']); const plan = run.storylines.agreements[0]; let confidence = 0;
    for (const [index, position] of places.entries()) { if (index) nextSeason(run); confidence = run.boardConfidence = 60; place(run, position); endSeason(run); assert.equal(run.storylines.agreements.length, index < 2 ? 1 : 0); }
    assert.equal(plan.met >= 2, places[2] === 3); assert.ok(places[2] === 3 ? run.boardConfidence > confidence : run.boardConfidence < confidence); assert.ok(lastMail(run, mail));
  }
  const none = won(); assert.equal(finish(none, 'owner-plan', ['none']), 'none'); assert.equal(none.storylines.agreements.length, 0);
});

test('an owner story never puts your job in danger by itself', () => {
  const game = career(); game.boardConfidence = 37; game.ownerMood(-10, 5); assert.equal(game.boardConfidence, 36); game.boardConfidence = 20; game.ownerMood(-10, 5); assert.equal(game.boardConfidence, 20);
});

test('the mail is from the owner, says what silence does, and a new employer ends the agreements', () => {
  const game = career(); place(game, 9); game.startStory('', 'owner-cut'); const mail = mailOf(game, 'owner-cut');
  assert.equal(mail.sender, 'Office of the Owner'); assert.equal(game.inboxCategoryOf ? game.inboxCategoryOf(mail) : 'board', 'board'); assert.match(game.careerMailIgnoreOutcome(mail), /budget/); assert.doesNotMatch(game.careerMailIgnoreOutcome(mail), /\bHe\b/);
  game.storylines.agreements.push({ type: 'plan', year: 2027, untilYear: 2029, position: 3, amount: 0, met: 0, person: '' });
  game.endAllStories(); assert.equal(game.storylines.agreements.length, 0);
});

test('an agreement is still there after reloading', () => {
  const game = career(); place(game, 7); finish(game, 'owner-money', ['accept']); delete game.save; saveForReal(game);
  const back = reopen(game); assert.equal(back.storylines.agreements.length, 1); assert.equal(back.ownerAgreementLines().length, 1);
});
