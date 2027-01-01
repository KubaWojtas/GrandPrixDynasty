const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { newCareer, onRaceDay, saveForReal, reopen } = require('./helpers/real-game.cjs');
const { loadTs } = require('./helpers/load-ts.cjs');

const talks = loadTs('src/app/domain/agent-talks.ts');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

/** A free agent you can talk to, who does not refuse your car. */
const freeAgent = (game, skip = []) => {
  const seat = game.suggestedDriverSuccessionSeat();
  return game.careerDriverMarket.find(item => item.currentTeam === 'Free Agent' && !skip.includes(item.name) && !game.marketDriverRefusal(item, seat) && !game.driverCareerProfile(item.name).retired);
};
const sendGenerous = (game, driver, factor = 1.3) => {
  game.startMarketNegotiation(driver);
  assert.equal(game.marketNegotiationDriverId, driver.id, game.toast);
  game.marketNegotiationOfferAnnual = Math.round(game.marketAgentAsk(driver) * factor);
  game.sendMarketOffer();
};
/** Moves day by day until the talk is answered (or a few weeks pass). */
const waitForAnswer = (game, name, days = 21) => {
  for (let day = 0; day < days; day++) {
    const talk = game.pendingTalkFor(name);
    if (!talk || talk.status !== 'waiting') return talk;
    game.simulateCalendarDaysTo(talks.addDays(game.careerCalendarDateIso, 1));
  }
  return game.pendingTalkFor(name);
};
const answerMail = (game, talk) => game.careerMail.find(mail => mail.id === talk.mailId);

test('an offer to a driver is not answered on the spot: the agent comes back by mail', () => {
  const game = newCareer('Williams', 3, 2027);
  const driver = freeAgent(game);
  sendGenerous(game, driver);
  const talk = game.pendingTalkFor(driver.name);
  assert.ok(talk, game.toast);
  assert.equal(talk.status, 'waiting');
  assert.equal(game.marketNegotiationStep, null, 'the panel is free again');
  assert.match(game.toast, /will come back to you/);
  assert.ok(talk.replyIso > game.careerCalendarDateIso);
  // You cannot make a second offer to the same driver while you wait.
  game.startMarketNegotiation(driver);
  assert.equal(game.marketNegotiationDriverId, '');
  assert.match(game.toast, /waiting for/);
  const answered = waitForAnswer(game, driver.name);
  assert.ok(answered && ['ready', 'counter'].includes(answered.status), JSON.stringify(answered));
  const mail = answerMail(game, answered);
  assert.equal(mail.action.kind, 'agent-reply');
  assert.match(mail.subject, new RegExp(driver.name));
});

test('you can talk to several drivers at once, and accepting the answer signs the driver', () => {
  const game = newCareer('Williams', 4, 2027);
  const first = freeAgent(game), second = freeAgent(game, [first.name]);
  sendGenerous(game, first);
  sendGenerous(game, second);
  assert.equal(game.agentTalks.pending.length, 2);
  const talk = waitForAnswer(game, first.name);
  assert.ok(talk, 'first answer');
  game.careerBudget = 500_000_000;
  game.acceptAgentReply(talk.mailId);
  const mail = game.careerMail.find(item => item.id === talk.mailId);
  assert.ok(mail.action.resolved, game.toast);
  assert.ok(game.fantasyDriverAssets.some(asset => (asset.displayName || asset.name) === first.name) || game.preContractAgreements.some(item => item.driverName === first.name) || /chose/.test(mail.action.result), mail.action.result);
  assert.ok(!game.pendingTalkFor(first.name));
});

test('asking him to wait a week costs patience and a rival can move in; otherwise the offer comes back', () => {
  const game = newCareer('Williams', 5, 2027);
  const driver = freeAgent(game);
  sendGenerous(game, driver, 1.5);
  let talk = waitForAnswer(game, driver.name);
  assert.equal(talk.status, 'ready', JSON.stringify(talk));
  game.askAgentToWait(talk.mailId);
  talk = game.pendingTalkFor(driver.name);
  assert.equal(talk.status, 'waiting-week');
  assert.equal(talks.daysBetween(game.careerCalendarDateIso, talk.replyIso), 7);
  game.simulateCalendarDaysTo(talk.replyIso);
  const after = game.pendingTalkFor(driver.name);
  if (after) {
    assert.equal(after.status, 'ready');
    assert.ok(after.waitedWeek, 'only one week can be asked');
    assert.match(answerMail(game, after).subject, /wants your answer/);
  } else assert.ok(game.careerMail.some(mail => new RegExp(`${driver.name} chose|no longer available`).test(mail.subject)));
});

test('push for an answer gets it tomorrow, withdraw ends the talk', () => {
  const game = newCareer('Haas', 6, 2027);
  const driver = freeAgent(game);
  sendGenerous(game, driver, 0.95);
  const talk = game.pendingTalkFor(driver.name);
  game.pushAgentTalk(talk.id);
  assert.ok(talk.pushed);
  assert.equal(talk.replyIso, talks.addDays(game.careerCalendarDateIso, 1));
  game.withdrawAgentTalk(talk.id);
  assert.ok(!game.pendingTalkFor(driver.name));
  game.startMarketNegotiation(driver);
  assert.equal(game.marketNegotiationDriverId, driver.id, 'talks can open again');
});

test('the answer-by clause caps the wait, and a driver waiting for a bigger team signs there when its offer is better', () => {
  assert.equal(talks.answerByDays('3days'), 3);
  assert.equal(talks.rushPremium('3days', true), 0.03);
  assert.equal(talks.rushPremium('none', true), 0);
  const game = newCareer('Williams', 7, 2027);
  const driver = freeAgent(game);
  game.startMarketNegotiation(driver);
  game.talkAnswerBy = '3days';
  game.marketNegotiationOfferAnnual = Math.round(game.marketAgentAsk(driver) * 0.9);
  game.sendMarketOffer();
  const talk = game.pendingTalkFor(driver.name);
  assert.equal(talk.answerBy, '3days');
  assert.ok(talks.daysBetween(talk.sentIso, talk.replyIso) <= 3);
  assert.equal(talk.waitingFor, undefined, 'with a date he cannot wait for another team');

  // A real rumour without a date: a driver with a team waits, and signs there when its package is far better.
  const other = newCareer('Williams', 8, 2027);
  const target = other.careerDriverMarket.find(item => !['Free Agent', 'Retired', 'Williams', 'Ferrari'].includes(item.currentTeam) && !other.marketDriverRefusal(item, other.suggestedDriverSuccessionSeat()) && !other.agentTalkBlock(item.name));
  other.startMarketNegotiation(target);
  other.marketNegotiationOfferAnnual = Math.round(other.marketAgentAsk(target) * 0.9);
  other.marketNegotiationCompetingOffers = [{ team: 'Ferrari', annualSalary: target.annualSalary * 3, years: 3, role: 'number-one', bonusPct: 20, teamRating: 99, source: 'rival-bid', loyaltyBonus: 0 }];
  other.sendMarketOffer();
  const waiting = other.pendingTalkFor(target.name);
  assert.deepEqual(waiting.rumour, { team: 'Ferrari', real: true });
  assert.equal(waiting.waitingFor, 'Ferrari');
  assert.ok(talks.daysBetween(waiting.sentIso, waiting.replyIso) >= 5);
  other.simulateCalendarDaysTo(waiting.replyIso);
  assert.ok(!other.pendingTalkFor(target.name));
  assert.ok(other.careerMail.some(mail => mail.subject === `${target.name} chose Ferrari`));
  assert.deepEqual(other.agentTalks.rivalDeals.map(deal => [deal.driver, deal.team]), [[target.name, 'Ferrari']]);
  other.startMarketNegotiation(target);
  assert.match(other.toast, /agreed to join Ferrari/);
});

test('a rival deal puts the driver in that team for the new season, and every team keeps two drivers', () => {
  const game = newCareer('Williams', 9, 2027);
  const driver = freeAgent(game);
  game.agentTalks.rivalDeals = [{ driver: driver.name, team: 'Ferrari', year: 2028 }];
  game.applyRivalDriverDeals(2028);
  const ferrari = game.constructors.find(team => team.name === 'Ferrari');
  assert.ok(ferrari.drivers.some(item => item.name === driver.name));
  assert.equal(ferrari.drivers.length, 2);
  assert.equal(driver.currentTeam, 'Ferrari');
  assert.equal(game.agentTalks.rivalDeals.length, 0);
});

test('staff take a day or two to answer a job offer, by mail', () => {
  const game = newCareer('Haas', 10, 2027);
  game.careerBudget = 500_000_000;
  const candidate = game.staffOffers.find(offer => game.canHireStaff(offer));
  assert.ok(candidate, 'a staff candidate');
  game.negotiateStaffHire(candidate);
  assert.equal(game.negotiationFlow.kind, 'staff-contract');
  game.contractTalk.offerSalary = Math.round(game.contractAskFor(game.contractTalk.offerYears) * 1.2);
  game.sendContractOffer();
  assert.equal(game.negotiationFlow, null, 'the modal closes');
  const talk = game.pendingTalkFor(candidate.name);
  assert.equal(talk.kind, 'staff');
  assert.equal(talks.daysBetween(talk.sentIso, talk.replyIso), 1);
  game.simulateCalendarDaysTo(talk.replyIso);
  const answered = game.pendingTalkFor(candidate.name);
  if (answered) {
    assert.equal(answered.status, 'ready');
    game.acceptAgentReply(answered.mailId);
    assert.ok(Object.values(game.staffRoster).some(person => person && person.name === candidate.name), game.toast);
  } else assert.ok(game.careerMail.some(mail => mail.subject.startsWith(candidate.name)), 'a rival took him, and you hear about it');
});

test('open talks survive saving and loading', () => {
  const game = newCareer('Williams', 11, 2027);
  sendGenerous(game, freeAgent(game));
  saveForReal(game);
  const back = reopen(game);
  const plain = value => JSON.parse(JSON.stringify(value));
  assert.deepEqual(plain(back.agentTalks), plain(game.agentTalks));
  assert.equal(back.agentTalks.pending.length, 1);
  // The answer mail keeps its buttons after loading.
  const talk = waitForAnswer(back, back.agentTalks.pending[0].target);
  saveForReal(back);
  const again = reopen(back);
  assert.equal(again.careerMail.find(mail => mail.id === talk.mailId).action.kind, 'agent-reply');
  assert.ok(again.talkForMail(talk.mailId));
  assert.deepEqual(talks.restoreAgentTalks({ pending: [{ kind: 'nope' }], rivalDeals: 'x' }), talks.emptyAgentTalks());
});

test('young drivers can have an idol or a dream team that pulls them towards a team', () => {
  const idol = talks.driverWish({ name: 'Young Driver', age: 19, seed: 5, idolsOnGrid: ['Max Verstappen'], teams: ['Ferrari'] });
  assert.deepEqual(idol, { kind: 'idol', name: 'Max Verstappen' });
  assert.equal(talks.wishBonus(idol, 'Red Bull Racing', ['Max Verstappen', 'Someone']), talks.WISH_BONUS);
  assert.equal(talks.wishBonus(idol, 'Ferrari', ['Charles Leclerc']), 0);
  assert.equal(talks.driverWish({ name: 'Old', age: 33, seed: 99, idolsOnGrid: ['Max Verstappen'], teams: ['Ferrari'] }), null);
  assert.match(talks.wishLine('Young Driver', idol), /looked up to Max Verstappen/);
  // In the game the wish stays hidden until you make an offer.
  const game = newCareer('Williams', 12, 2027);
  const driver = freeAgent(game);
  assert.equal(game.driverWishText(driver.name), '');
  sendGenerous(game, driver);
  assert.notEqual(game.driverWishText(driver.name), '');
});

test('a teammate promise breaks when the idol leaves your team', () => {
  const game = newCareer('Red Bull Racing', 13, 2027);
  const names = game.fantasyDriverAssets.map(asset => asset.displayName || asset.name);
  game.agentTalks.promises = [{ driver: names[1], idol: 'Max Verstappen', startYear: game.seasonYear, untilYear: game.seasonYear + 1 }];
  game.checkTeammatePromises();
  assert.equal(game.agentTalks.promises.length, names.includes('Max Verstappen') ? 1 : 0);
  game.agentTalks.promises = [{ driver: names[1], idol: 'Somebody Gone', startYear: game.seasonYear, untilYear: game.seasonYear + 1 }];
  const broken = game.driverAgentProfile(names[1]).brokenPromises;
  game.checkTeammatePromises();
  assert.equal(game.agentTalks.promises.length, 0);
  assert.equal(game.driverAgentProfile(names[1]).brokenPromises, broken + 1);
  assert.ok(game.careerMail.some(mail => mail.subject === `${names[1]}: a promise broken`));
});

test('the screens send offers and show the answers', () => {
  const html = appTemplate();
  assert.match(html, /\(click\)="sendMarketOffer\(\)"/);
  assert.match(html, /sendContractOffer\(\)/);
  assert.match(html, /<gpd-agent-talks view="list"/);
  assert.match(html, /<gpd-agent-talks view="terms"/);
  assert.match(html, /view="reply"/);
  const talksHtml = read('src/app/talks/agent-talks.component.html');
  for (const call of ['acceptAgentReply(mailId)', 'askAgentToWait(mailId)', 'declineAgentReply(mailId)', 'reviseAgentReply(mailId)', 'pushAgentTalk(talk.id)', 'withdrawAgentTalk(talk.id)', 'setTalkAnswerBy($event)']) assert.ok(talksHtml.includes(call), call);
});

test('a rival offers one of your drivers a contract: match it and he stays, or let him go', () => {
  assert.ok(talks.rivalMatchChance({ rating: 90, loyalty: 40 }) > talks.rivalMatchChance({ rating: 70, loyalty: 80 }));
  const game = newCareer('Williams', 14, 2027);
  game.careerBudget = 500_000_000;
  const [first, second] = game.fantasyDriverAssets;
  const firstName = first.displayName || first.name, secondName = second.displayName || second.name;
  game.offerToMatch(first, 'Ferrari', 'test-1');
  const talk = game.pendingTalkFor(firstName);
  assert.equal(talk.kind, 'match');
  assert.equal(talks.daysBetween(talk.sentIso, talk.replyIso), 7);
  assert.match(answerMail(game, talk).subject, /Ferrari offer a contract/);
  const offered = talk.snapshot.contractTalk.agreed;
  game.acceptAgentReply(talk.mailId);
  assert.ok(!game.pendingTalkFor(firstName), game.toast);
  assert.equal(game.contractState(first).annualSalary, offered.salary);
  assert.equal(game.contractState(first).contractEndYear, game.seasonYear + offered.years - 1);

  game.offerToMatch(second, 'Mercedes', 'test-2');
  const other = game.pendingTalkFor(secondName);
  game.simulateCalendarDaysTo(other.replyIso);
  assert.ok(!game.pendingTalkFor(secondName));
  assert.ok(game.departureAccepted(second), 'he leaves at the end of the season');
  assert.deepEqual(game.agentTalks.rivalDeals.map(deal => [deal.driver, deal.team]), [[secondName, 'Mercedes']]);
  assert.ok(game.careerMail.some(mail => mail.subject === `${secondName} signs with Mercedes`));
});

test('talks with a replacement can leak, and the driver whose seat it is takes it badly', () => {
  assert.equal(talks.leakChance({ leakRisk: 200, answerBy: 'none' }), 60);
  assert.ok(talks.leakChance({ leakRisk: 40, answerBy: '3days' }) < talks.leakChance({ leakRisk: 40, answerBy: 'none' }));
  const game = newCareer('Williams', 15, 2027);
  const seatDriver = game.fantasyDriverAssets[0], seatName = seatDriver.displayName || seatDriver.name;
  const morale = game.driverMoraleValue(seatName);
  let leaked = null;
  for (const driver of game.careerDriverMarket.filter(item => item.currentTeam === 'Free Agent').slice(0, 20)) {
    game.driverAgentProfile(driver.name).publicLeakRisk = 200;
    game.maybeLeakTalks(driver, 0, 'none');
    leaked = game.careerMail.find(mail => mail.subject === `Talks with ${driver.name} leak to the press`);
    if (leaked) break;
  }
  assert.ok(leaked, 'one of twenty talks leaks');
  assert.ok(game.driverMoraleValue(seatName) < morale);
  assert.match(leaked.body, new RegExp(seatName));
});

test('answers show in the calendar and as the next step on Home', () => {
  const game = newCareer('Williams', 16, 2027);
  const driver = freeAgent(game);
  sendGenerous(game, driver);
  const talk = game.pendingTalkFor(driver.name);
  assert.ok(game.agentTalkCalendarEvents().some(event => event.date === talk.replyIso && event.title === `Answer from ${driver.name}`));
  assert.ok(game.importantCalendarEvents.some(event => event.title === `Answer from ${driver.name}`));
  waitForAnswer(game, driver.name);
  assert.equal(game.agentAnswerWaiting().target, driver.name);
  onRaceDay(game);
  // During a race weekend the answer waits until after the race; outside it, it is the next step.
  assert.equal(game.weekendMode(), true);
  assert.notEqual(game.buildDockNextStep().key, 'agent-answer');
  game.gameMode = 'casual';
  const step = game.buildDockNextStep();
  assert.equal(step.key, 'agent-answer', JSON.stringify(step));
});
