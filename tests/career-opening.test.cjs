const test = require('node:test');
const assert = require('node:assert/strict');
const { newCareer, startNextRace, saveForReal, reopen } = require('./helpers/real-game.cjs');
const partMails = game => game.careerMail.filter(mail => mail.eventKey?.startsWith('car-part-'));

test('a new career opens two weeks before the first race week', () => {
  for (const year of [2026, 2027]) {
    const game = newCareer('Williams', 1, year);
    assert.equal(game.calendarDaysUntilRaceWeekend, 14);
    assert.equal(game.weekendMode(), false);
    assert.equal(game.dockNextStep().key, 'travel');
  }
});

test('every team starts with a title sponsor and two partners, and one place is still free', () => {
  for (const { name, rating } of newCareer('Williams', 1).constructors) {
    const game = newCareer(name, 3);
    assert.deepEqual(game.sponsorContracts.map(deal => deal.tier), ['title', 'secondary', 'secondary'], name);
    const names = [...game.sponsorContracts, ...game.sponsorOffers].map(deal => deal.name);
    assert.equal(new Set(names).size, names.length, `${name}: ${names}`);
    if (rating < 82) assert.ok(game.sponsorContracts.every(deal => deal.target === 'points'));
    assert.ok(game.sponsorOffers.some(offer => game.canSignSponsor(offer)));
  }
});

test('opening a decision lowers the counter, but it can still be answered', () => {
  const game = newCareer('Williams', 1);
  const before = game.actionableMailCount;
  const mail = game.inboxMail.find(item => item.action);
  game.openCareerMail(mail.id);
  assert.equal(mail.read, true);
  assert.equal(game.actionableMailCount, before - 1);
  assert.ok(game.inboxDecisionMail.includes(mail));
});

test('a new career opens with mails that explain each part of the game, to read or skip', () => {
  const game = newCareer('Williams', 1);
  const guide = game.unreadGuideMails();
  assert.deepEqual(game.inboxMail.slice(0, 6), guide);
  assert.deepEqual(guide.map(mail => mail.guide.label), ['Home', 'Inbox', 'Team', 'Car', 'Finances', 'Season']);
  assert.ok(guide.every(mail => !mail.action), 'they ask for nothing');
  assert.equal(game.dockNextStep().key, 'travel', 'they do not hold Continue');
  game.openCareerMail(guide[0].id);
  assert.equal(game.unreadGuideMails().length, 5);
  for (const { guide: place } of guide) { game.openGuidePlace(place); assert.equal(game.activeDockSection, place.section); }
  saveForReal(game);
  const again = reopen(game);
  assert.deepEqual(again.unreadGuideMails().map(mail => mail.guide), guide.slice(1).map(mail => mail.guide), 'they survive a reload');
  game.skipGuideMails();
  assert.equal(game.unreadGuideMails().length, 0);
});

test('an older save loses the briefings that had to be filed', () => {
  const game = newCareer('Williams', 1);
  game.careerMail[0].action = { kind: 'required-briefing', label: 'File', resolved: false };
  saveForReal(game);
  const again = reopen(game);
  assert.equal(again.careerMail.length, game.careerMail.length - 1);
});

test('an answer from a driver that you opened and left alone no longer holds Continue', () => {
  const game = newCareer('Williams', 1);
  game.addCareerActionMail('answer', 'Agent', 'An answer', 'Text', { kind: 'agent-reply', targetId: 'x', label: 'Answer' });
  game.agentAnswerWaiting = () => ({ mailId: 'event-answer', target: 'Someone', kind: 'driver' });
  assert.equal(game.dockNextStep().key, 'agent-answer');
  game.openCareerMail('event-answer');
  assert.equal(game.dockNextStep().key, 'travel');
});

test('a worn or failed engine sends one mail each, and is changed on the car page', () => {
  const game = newCareer('Williams', 1);
  startNextRace(game, true);
  if (game.pendingRace) game.finishRace();
  game.departmentDisputes = [];
  Object.defineProperty(game, 'activeCalendarDecisionEvent', { value: null });
  game.careerMail = game.careerMail.filter(mail => !partMails(game).includes(mail));
  const [first] = game.fantasyDriverAssets, state = game.powerUnitState(first);
  for (const asset of game.fantasyDriverAssets) Object.assign(game.powerUnitState(asset), { engineWearPercent: 5, gearboxWearPercent: 5, engineBroken: false });
  state.engineWearPercent = 90;
  game.sendCarPartMail(); game.sendCarPartMail();
  assert.equal(partMails(game).length, 1);
  assert.match(partMails(game)[0].body, /10% health.*no grid penalty/);

  game.activeTab = 'career';
  assert.equal(game.dockNextStep().key, 'service');
  game.runDockNextStep();
  assert.deepEqual([game.activeDockSection, game.activeTab, game.carViewTab], ['car', 'development', 'spec']);
  game.activeTab = 'career';
  game.openCareerMail(partMails(game)[0].id);
  assert.notEqual(game.dockNextStep().key, 'service', 'carrying on with a worn engine is allowed');

  state.engineBroken = true;
  game.sendCarPartMail();
  assert.match(partMails(game)[0].subject, /has failed/);
  assert.equal(game.dockNextStep().key, 'engine');
  assert.equal(game.canReplaceEngine(first), true);
  game.replaceEngine(first);
  assert.equal(state.engineBroken, false);
});

test('engines and gearboxes are on the car page and no longer on the race page', () => {
  const page = name => require('node:fs').readFileSync(require('node:path').join(__dirname, `../src/app/pages/${name}.component.html`), 'utf8');
  for (const call of ['replaceEngine(asset)', 'replaceGearbox(asset)']) { assert.ok(page('car-page').includes(call), call); assert.ok(!page('race-week').includes(call), call); }
});
