const test = require('node:test');
const assert = require('node:assert/strict');
const { appTemplate } = require('./helpers/app-template.cjs');
const { newCareer, startNextRace } = require('./helpers/real-game.cjs');

const later = (iso, days) => { const date = new Date(`${iso}T12:00:00Z`); date.setUTCDate(date.getUTCDate() + days); return date.toISOString().slice(0, 10); };
/** A career ten days before race week, with nothing else happening. */
function quietCareer() {
  const game = newCareer('Williams', 11);
  for (const task of ['processAgentReplies', 'processTransferRules', 'maybeGenerateDepartmentDispute']) game[task] = () => {};
  game.careerCalendarDateIso = later(game.nextCalendarRaceStartIso, -10);
  return game;
}
const hold = (game, id, days, action) => { game.careerMail = [{ id, seasonYear: game.seasonYear, round: 1, dateLabel: 'x', category: 'staff', sender: 'Sporting director', subject: id, body: '', read: false, arrivesIso: later(game.careerCalendarDateIso, days), action }, ...game.careerMail]; };
/** Presses Continue until something stops it. Returns the number of presses. */
const untilStop = game => { let presses = 0; do { game.continueCareer(); presses++; } while (!game.calendarStop && presses < 60); return presses; };
const decision = () => ({ kind: 'driver-demand', label: 'Answer', resolved: false });

test('Continue stops on the day a decision arrives and opens it, once for each mail', () => {
  const game = quietCareer(), start = game.careerCalendarDateIso;
  hold(game, 'ask', 3, decision());
  untilStop(game);
  assert.equal(game.careerCalendarDateIso, later(start, 3));
  assert.deepEqual([game.activeTab, game.inboxView, game.expandedCareerMailId], ['inbox', 'inbox', 'ask']);
  assert.equal(game.selectedCareerMail.id, 'ask');
  untilStop(game);
  assert.equal(game.calendarDaysUntilRaceWeekend, 0, 'a decision may be left open');
});

test('quiet days pass together, a week at most, and leave you on the page you are on', () => {
  const game = quietCareer(), start = game.careerCalendarDateIso;
  game.navigateDock('team', 'drivers');
  game.continueCareer();
  assert.equal(game.careerCalendarDateIso, later(start, 7));
  assert.equal(game.activeTab, 'drivers');
  assert.equal(game.toast, 'A week later. Nothing needed you.');
  assert.equal(untilStop(game), 1);
  assert.equal(game.careerCalendarDateIso, game.nextCalendarRaceStartIso, 'it never goes past the start of race week');
  assert.equal(game.calendarStop.kind, 'arrived');
});

test('plain mail stops it on its day without leaving the page; news does not', () => {
  const game = quietCareer(), start = game.careerCalendarDateIso;
  game.navigateDock('team', 'drivers');
  hold(game, 'plain', 1); hold(game, 'second', 4);
  game.processFacilityOwnerDecisions = () => { if (game.careerCalendarDateIso === later(start, 2)) game.addCareerMail('management', 'Paddock desk', 'Story', ''); };
  game.continueCareer();
  assert.equal(game.careerCalendarDateIso, later(start, 1));
  assert.equal(game.toast, '1 day later. New mail: plain.');
  game.continueCareer();
  assert.equal(game.careerCalendarDateIso, later(start, 4));
  assert.equal(game.toast, '3 days later. New mail: second.');
  assert.equal(game.activeTab, 'drivers');
});

test('a dispute stops it and opens the staff page', () => {
  const game = quietCareer(), day = later(game.careerCalendarDateIso, 2);
  game.processAgentReplies = () => { if (game.careerCalendarDateIso === day) game.departmentDisputes.unshift({ id: 'd', date: day, title: 'T', summary: '', resolved: false, choice: null, outcome: '' }); };
  untilStop(game);
  assert.equal(game.careerCalendarDateIso, day);
  assert.equal(game.calendarStop.kind, 'dispute');
  assert.equal(game.activeTab, 'staff');
});

test('an answer from an agent stops it and opens that mail', () => {
  const game = quietCareer(), day = later(game.careerCalendarDateIso, 2);
  game.processAgentReplies = () => { if (game.careerCalendarDateIso === day) game.talkMail(null, 'Talks ended', 'Body'); };
  game.processFacilityOwnerDecisions = () => { if (game.careerCalendarDateIso === day) game.addCareerMail('management', 'Office of the Owner', 'Other mail', ''); };
  untilStop(game);
  assert.equal(game.careerCalendarDateIso, day);
  assert.equal(game.selectedCareerMail.subject, 'Talks ended');
});

test('an answer that came with the race does not stop the first day', () => {
  const game = quietCareer();
  game.agentReplyArrived = true;
  untilStop(game);
  assert.equal(game.calendarDaysUntilRaceWeekend, 0);
});

test('the dock button is called Continue and moves time', () => {
  const game = quietCareer();
  for (const asset of game.fantasyDriverAssets) game.contractState(asset).racesRemaining = 90;
  const step = game.dockNextStep();
  assert.deepEqual([step.key, step.label], ['travel', 'Continue']);
  assert.match(step.hint, /GP in 10 days/);
  game.runDockNextStep();
  assert.equal(game.calendarDaysUntilRaceWeekend, 3);
});

test('the winter uses the same button, and a day that stops still counts', () => {
  const game = quietCareer();
  for (const contract of Object.values(game.driverContracts)) { contract.racesRemaining = 200; contract.termYears = 5; contract.contractEndYear = 2035; }
  for (let guard = 0; !game.seasonComplete && guard < 40; guard++) { startNextRace(game, true); if (game.liveRaceActive) game.finishRace(); }
  game.beginCareerOffseason();
  const year = game.seasonYear, step = game.dockNextStep();
  assert.deepEqual([step.key, step.label, step.hint], ['offseason', 'Continue', '28 days to the new season']);
  for (const mail of game.careerMail) delete mail.arrivesIso;
  hold(game, 'winter', 4, decision());
  untilStop(game);
  assert.equal(game.offseasonDaysRemaining, 24);
  assert.equal(game.selectedCareerMail.id, 'winter');
  for (let press = 0; press < 60 && game.seasonYear === year; press++) game.continueCareer();
  assert.equal(game.seasonYear, year + 1);
});

test('in the winter an open dispute is opened again instead of doing nothing', () => {
  const game = quietCareer();
  game.departmentDisputes.unshift({ id: 'd', date: '2026-01-01', title: 'T', summary: '', resolved: false, choice: null, outcome: '' });
  const start = game.careerCalendarDateIso;
  game.activeTab = 'career';
  game.continueCareer();
  assert.equal(game.careerCalendarDateIso, start);
  assert.equal(game.activeTab, 'staff');
});

test('Go to race week goes past decisions, and all their mail is there', () => {
  const game = quietCareer();
  for (const days of [1, 4, 9]) hold(game, `ask-${days}`, days, decision());
  game.advanceToNextCalendarEvent();
  assert.equal(game.calendarDaysUntilRaceWeekend, 0);
  for (const days of [1, 4, 9]) assert.ok(game.inboxMail.some(mail => mail.id === `ask-${days}`));
});

test('the small steps are gone from Home; the long skip stays', () => {
  const html = appTemplate();
  assert.doesNotMatch(html, /\+1 day|\+1 week/);
  assert.match(html, /Go to the new season/);
  assert.match(html, /Go to race week/);
});
