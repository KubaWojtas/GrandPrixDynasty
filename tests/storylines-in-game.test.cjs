const test = require('node:test');
const assert = require('node:assert/strict');
const { newCareer, startNextRace, saveForReal, reopen } = require('./helpers/real-game.cjs');

const plain = value => JSON.parse(JSON.stringify(value));
const nameOf = asset => asset.displayName || asset.name;
function race(game) { startNextRace(game, true); if (game.liveRaceActive) game.finishRace(); }
/** Makes the contract of this driver end with the season and gives him a reason to leave. */
function lastYear(game, name, extra = {}) {
  Object.assign(game.driverContracts[name], { racesRemaining: game.racesLeftThisSeason(), contractEndYear: game.seasonYear, annualSalary: 1_000_000 }, extra);
}

const base = newCareer('Williams', 11, 2027);
for (const asset of base.fantasyDriverAssets) base.contractState(asset).racesRemaining = 200;
for (let round = 0; round < 8; round++) race(base);
base.storylines.running = []; base.storylines.past = []; base.storylines.lastStart = null;
delete base.save;
saveForReal(base);
/** The same career after eight races, fresh for every test. */
function career() {
  const game = reopen(base);
  game.save = () => {};
  for (const mail of game.careerMail) if (mail.action) mail.action.resolved = true;
  const [name, mate] = game.fantasyDriverAssets.map(nameOf);
  lastYear(game, name);
  return { game, name, mate };
}
const mailOf = (game, name) => game.careerMail.find(mail => mail.id === game.storylines.running.find(story => story.person === name)?.mailId);
const wait = (game, days = 5) => { for (let i = 0; i < days; i++) { const date = new Date(`${game.careerCalendarDateIso}T12:00:00Z`); date.setUTCDate(date.getUTCDate() + 1); game.simulateCalendarDaysTo(date.toISOString().slice(0, 10)); } };
/** Forces the dice for the last answer. */
function finish(game, name, answers, roll) {
  assert.ok(game.startStory(name));
  for (const answer of answers) { game.storyRoll = () => roll; game.answerStory(mailOf(game, name).id, answer); wait(game); }
  return game.storylines.past.find(story => story.person === name);
}

test('a driver with a reason and an ending contract writes to you after a race', () => {
  const { game, name, mate } = career();
  assert.ok(!game.startStory(mate), 'his contract runs on');
  assert.ok(game.startStory(name));
  const mail = mailOf(game, name);
  assert.equal(mail.sender, name);
  assert.equal(mail.action.kind, 'story');
  assert.equal(mail.action.options.length, 4);
  assert.ok(game.inboxMail.includes(mail), 'it is in the inbox, not in the news');
  assert.ok(!game.startStory(name), 'one story per person');
});

test('without a reason, outside the window or with a settled seat there is no story', () => {
  const calm = career();
  calm.game.driverRelation(calm.name).loyalty = 80; calm.game.driverRelation(calm.name).ambition = 'stability'; calm.game.driverMorale[calm.name] = 80;
  calm.game.driverContracts[calm.name].annualSalary = 90_000_000; calm.game.driverContracts[calm.name].role = 'number-one';
  assert.ok(!calm.game.startStory(calm.name));
  const early = career(); early.game.completedRaces = early.game.completedRaces.slice(0, 7); lastYear(early.game, early.name);
  assert.ok(!early.game.startStory(early.name), 'too early');
  const late = career(); late.game.completedRaces = [...late.game.completedRaces, ...late.game.completedRaces, late.game.completedRaces[0]]; lastYear(late.game, late.name);
  assert.equal(late.game.racesLeftThisSeason(), 7);
  assert.ok(!late.game.startStory(late.name), 'too late');
  const settled = career(); settled.game.driverContracts[settled.name].departureAcceptedYear = settled.game.seasonYear;
  assert.ok(!settled.game.startStory(settled.name));
  const asked = career(); asked.game.addCareerActionMail('old-request', 'Driver representative', 'x', 'y', { kind: 'driver-demand', targetId: asked.name, label: 'z' });
  assert.ok(!asked.game.startStory(asked.name), 'an open contract mail comes first');
});

test('the reply comes after two to four days, Continue stops for it and shows the earlier messages', () => {
  const { game, name } = career();
  game.startStory(name);
  const first = mailOf(game, name), start = game.careerCalendarDateIso;
  game.answerStory(first.id, 'ask');
  assert.equal(first.action.resolved, true);
  assert.match(first.action.result, /Ask what would change his mind/);
  // Only the story happens in these days.
  for (const task of ['processAgentReplies', 'processTransferRules', 'maybeGenerateDepartmentDispute']) game[task] = () => {};
  if (game.pendingDepartmentDispute) game.resolveDepartmentDispute('balanced');
  assert.ok(game.calendarCanAdvance, JSON.stringify([game.careerCalendarDateIso, game.nextRound, game.activeCalendarDecisionEvent, game.qualifyingRound, !!game.pendingRace, game.liveRaceActive]));
  for (let i = 0; i < 6 && mailOf(game, name).id === first.id; i++) game.advanceCareerDays(1, true);
  const reply = mailOf(game, name);
  const days = (Date.parse(game.careerCalendarDateIso) - Date.parse(start)) / 86400000;
  assert.ok(days >= 2 && days <= 4, `${days} days`);
  assert.deepEqual(plain(game.calendarStop), { kind: 'mail', mailId: reply.id });
  assert.deepEqual(plain(reply.thread.map(line => line.from)), ['them', 'you']);
  assert.equal(reply.thread[0].text, first.body);
  game.answerStory(reply.id, 'commit');
  game.calendarStop = null;
  for (let i = 0; i < 6 && !game.calendarStop; i++) game.advanceCareerDays(1, true);
  assert.equal(game.calendarStop.kind, 'mail', 'it also stops for his decision');
  assert.equal(game.careerMail.find(mail => mail.id === game.calendarStop.mailId).sender, name);
  assert.equal(game.storylines.running.length, 0);
  assert.equal(game.storylines.past.length, 1);
});

test('open on one condition: talks open and the promise is tracked', () => {
  const { game, name } = career();
  const story = finish(game, name, ['ask', 'commit'], 0);
  assert.equal(story.ending, 'condition');
  assert.equal(game.storyTalkBlock(name), '');
  assert.deepEqual(game.storyPromisesFor(name).map(promise => promise.status), ['open']);
});

test('when he leaves, it is final for this season', () => {
  const { game, name } = career();
  assert.equal(finish(game, name, ['accept'], 0).ending, 'good');
  const driver = game.fantasyDriverAssets.find(asset => nameOf(asset) === name);
  assert.equal(game.departureAccepted(driver), true);
  game.toggleDriverDeparture(driver);
  assert.equal(game.departureAccepted(driver), true, 'you cannot undo his decision');
  game.beginDriverContractNegotiation(driver, true);
  assert.equal(game.negotiationFlow, null);
  const pay = game.driverContracts[name].annualSalary;
  game.renewDriverContract(driver);
  assert.equal(game.driverContracts[name].annualSalary, pay);
  assert.match(game.agentTalkBlock(name), /leave/);
});

test('an angry exit costs morale and reaches the news', () => {
  const { game, name } = career();
  game.driverMorale[name] = 60;
  game.startStory(name);
  for (let turn = 0; turn < 2; turn++) { game.storyRoll = () => 99; const mail = mailOf(game, name); mail.respondByRound = game.nextRound; game.expireOverdueCareerDecisions(game.nextRound); assert.equal(mail.action.expired, true); wait(game); }
  assert.equal(game.storylines.past[0].ending, 'angry');
  assert.deepEqual(plain(game.storylines.past[0].answers), ['silence', 'silence']);
  assert.ok(game.driverMoraleValue(name) < 60);
  assert.ok(game.careerMail.some(mail => mail.subject.includes(name) && mail.sender === 'The Paddock Insider' && !game.inboxMail.includes(mail)), 'the press has it');
});

test('while the story runs he does not discuss a contract and sends no standard contract mail', () => {
  const { game, name } = career();
  game.driverRelation(name).loyalty = 20;
  game.startStory(name);
  const driver = game.fantasyDriverAssets.find(asset => nameOf(asset) === name);
  game.beginDriverContractNegotiation(driver, true);
  assert.equal(game.negotiationFlow, null);
  assert.match(game.toast, /mail/);
  const before = new Set(game.careerMail.map(mail => mail.id));
  for (const round of [8, 12, 16, 20]) { game.generateDynamicDriverDemands(round); game.generateManagementInboxEvents(); }
  const kinds = game.careerMail.filter(mail => !before.has(mail.id) && mail.action?.targetId === name).map(mail => mail.action.kind);
  assert.ok(!kinds.some(kind => ['driver-demand', 'star-retention-choice', 'rival-driver-offer', 'rival-driver-approach'].includes(kind)), kinds.join());
});

test('a new part keeps the upgrade promise, eight races without one break it', () => {
  const setup = () => { const { game, name } = career(); game.storylines.races = 20; game.addStoryPromise(name, 'upgrade', 'A new part', 0); game.driverRelation(name).loyalty = 50; return { game, name }; };
  const kept = setup();
  kept.game.fitDevelopmentPart({ id: 'x', packageId: kept.game.developmentPackages.find(item => item.category === 'aero').id, category: 'aero', stages: [1, 1, 1], duration: 3, progress: 3, failedTests: 0, qualityEstimate: 1 }, 8);
  assert.equal(kept.game.storyPromisesFor(kept.name)[0].status, 'kept');
  assert.ok(kept.game.driverRelation(kept.name).loyalty > 50);
  const broken = setup();
  for (let i = 0; i < 7; i++) broken.game.updateStoriesAfterRace();
  assert.equal(broken.game.storyPromisesFor(broken.name)[0].status, 'open');
  broken.game.updateStoriesAfterRace();
  assert.equal(broken.game.storyPromisesFor(broken.name)[0].status, 'broken');
  assert.ok(broken.game.driverRelation(broken.name).loyalty < 50);
  assert.ok(broken.game.driverLoyaltyMemoriesFor(broken.name).some(memory => memory.kind === 'promise-broken'));
});

test('pay and number one promises are checked in the contract you sign', () => {
  for (const [type, amount, terms, status] of [['pay', 9_000_000, { salary: 9_000_000 }, 'kept'], ['pay', 9_000_000, { salary: 8_900_000 }, 'broken'], ['number-one', 0, { role: 'number-one' }, 'kept'], ['number-one', 0, { role: 'equal' }, 'broken']]) {
    const { game, name } = career();
    game.careerBudget = 500_000_000;
    game.addStoryPromise(name, type, 'Promise', amount);
    assert.match(game.storyPromiseNote(name), /You promised him/);
    game.negotiationFlow = { kind: 'driver-contract', phase: 'opening', target: name };
    game.marketNegotiationRole = terms.role ?? 'equal';
    game.finishContractNegotiation({ salary: terms.salary ?? 5_000_000, years: 2 });
    assert.equal(game.storyPromisesFor(name)[0].status, status, `${type} ${JSON.stringify(terms)}`);
    assert.equal(game.storyPromiseNote(name), '');
  }
});

test('the story survives saving halfway', () => {
  const { game, name } = career();
  game.startStory(name); game.answerStory(mailOf(game, name).id, 'ask');
  delete game.save; saveForReal(game);
  const back = reopen(game); back.save = () => {};
  assert.deepEqual(plain(back.storylines), plain(game.storylines));
  wait(back);
  assert.equal(mailOf(back, name).thread.length, 2);
  assert.equal(mailOf(back, name).action.options.length, 4);
  // Put the shared career back for the other tests.
  saveForReal(base);
});

test('an open mail still has its answers after loading the game', () => {
  const { game, name } = career();
  game.startStory(name);
  delete game.save; saveForReal(game);
  const back = reopen(game); back.save = () => {};
  saveForReal(base);
  const mail = mailOf(back, name);
  assert.equal(mail.category, 'drivers');
  assert.deepEqual(plain(mail.action.options), plain(mailOf(game, name).action.options));
  back.answerStory(mail.id, 'ask');
  assert.equal(back.storylines.running[0].waitingFor, 'them');
});

test('a story ends quietly when he is no longer yours, and a stand-in does not end it', () => {
  const { game, name } = career();
  game.startStory(name);
  const mail = mailOf(game, name), seat = game.fantasyDriverAssets.findIndex(asset => nameOf(asset) === name);
  const own = game.fantasyDriverAssets[seat], other = { ...own, name: 'Stand In', displayName: 'Stand In' };
  game.fantasyRoster = game.fantasyRoster.map(asset => asset === own ? other : asset);
  game.raceDaySubstitution = { seat, reserveName: 'Stand In', originalAsset: own };
  game.updateStoriesAfterRace();
  assert.equal(game.storylines.running.length, 1, 'he is only injured');
  game.raceDaySubstitution = null;
  game.updateStoriesAfterRace();
  assert.equal(game.storylines.running.length, 0);
  assert.equal(mail.action.resolved, true);
});

test('a new job ends stories and promises but keeps the memory', () => {
  const { game, name } = career();
  game.startStory(name); game.addStoryPromise(name, 'upgrade', 'A new part', 0);
  game.storylines.past.push({ kind: 'no-renewal', person: 'Someone', cause: 'car', year: 2020, answers: [], ending: 'good' });
  game.endAllStories();
  assert.equal(game.storylines.running.length, 0);
  assert.equal(game.storylines.promises.length, 0);
  assert.ok(game.storylines.past.some(story => story.person === 'Someone'));
  assert.match(require('node:fs').readFileSync('src/app/features/board-and-ownership.feature.ts', 'utf8'), /this\.endAllStories\(\)/);
});

test('the pages show the answers, the earlier messages, the promises and the finished stories', () => {
  const read = file => require('node:fs').readFileSync(file, 'utf8');
  const inbox = read('src/app/pages/inbox-page.component.html');
  assert.match(inbox, /mail\.action\.kind === 'story' && !mail\.action\.resolved/);
  assert.match(inbox, /\*ngFor="let option of mail\.action\.options; let first = first"/);
  assert.match(inbox, /g\.answerStory\(mail\.id,option\.key\)/);
  assert.match(inbox, /\*ngFor="let line of mail\.thread"/);
  const page = read('src/app/pages/drivers-page.component.html');
  assert.match(page, /g\.storyPromisesFor\(name\)/);
  assert.match(page, /g\.finishedStoriesFor\(name\)/);
  assert.match(read('src/app/pages/negotiation.component.html'), /g\.storyPromiseNote\(flow\.target\) as note/);
});

test('the story ends quietly as soon as his seat is settled in another way', () => {
  const settle = {
    departure: (game, driver) => game.toggleDriverDeparture(driver),
    release: (game, driver) => game.releaseDriverContract(driver),
    'pre-contract': game => { game.hasPreContractForSeat = seat => seat === 0; game.updateStoriesAfterRace(); },
    academy: game => { game.academySuccessorForSeat = seat => seat === 0 ? { name: 'Junior' } : undefined; game.updateStoriesAfterRace(); },
    'longer contract': (game, driver) => { game.contractState(driver).racesRemaining += 24; game.updateStoriesAfterRace(); },
  };
  for (const [how, act] of Object.entries(settle)) {
    const { game, name } = career();
    game.startStory(name);
    const mail = mailOf(game, name);
    act(game, game.fantasyDriverAssets.find(asset => nameOf(asset) === name));
    assert.deepEqual([how, game.storylines.running.length, mail.action.resolved], [how, 0, true]);
    assert.equal(game.storylines.past[0].ending, 'cut-short');
  }
});

test('a contract with an option starts no story', () => {
  const { game, name } = career();
  game.driverContracts[name].contractOption = 'team';
  assert.ok(!game.startStory(name));
});

test('a press rumour does not get round the story, and its new contract is checked against your promise', () => {
  const rumour = game => { game.careerMediaPrompts = [{ id: 'r', round: 8, context: '', rumourDriver: nameOf(game.fantasyDriverAssets[0]), rumourInvestigated: true, resolved: false }]; game.resolveCareerRumourRetention('r', 'renew'); };
  const busy = career(); busy.game.careerBudget = 100_000_000; busy.game.startStory(busy.name);
  rumour(busy.game);
  assert.equal(busy.game.driverContracts[busy.name].annualSalary, 1_000_000);
  assert.equal(busy.game.careerMediaPrompts[0].resolved, false);
  const free = career(); free.game.careerBudget = 100_000_000; free.game.addStoryPromise(free.name, 'pay', 'Promise', 9_000_000);
  rumour(free.game);
  assert.equal(free.game.storyPromisesFor(free.name)[0].status, 'broken');
});

test("the mail about a rival's offer says what you promised him", () => {
  const { game, name } = career();
  game.addStoryPromise(name, 'pay', 'A contract of at least €9m a year', 9_000_000);
  game.offerToMatch(game.fantasyDriverAssets[0], 'Ferrari', 'match-test');
  assert.match(game.careerMail.find(mail => /Ferrari offer a contract/.test(mail.subject)).body, /You promised him: a contract of at least €9m a year/);
  const talks = require('node:fs').readFileSync('src/app/pages/negotiation.component.html', 'utf8');
  assert.match(talks.slice(talks.indexOf("flow.phase === 'response'")), /g\.storyPromiseNote\(flow\.target\)/);
});

test('he writes when you break a promise', () => {
  const { game, name } = career();
  game.addStoryPromise(name, 'upgrade', 'A new part on the car within eight races', 0);
  game.settleStoryPromise(game.storyPromisesFor(name)[0], false);
  assert.equal(game.inboxMail[0].sender, name);
  assert.match(game.inboxMail[0].body, /a new part on the car within eight races/);
});

test('talks do not point to a mail that is still on its way', () => {
  const { game, name } = career();
  game.startStory(name);
  assert.match(game.storyTalkBlock(name), /Answer his mail/);
  mailOf(game, name).arrivesIso = '2099-01-01';
  assert.doesNotMatch(game.storyTalkBlock(name), /mail/);
});
