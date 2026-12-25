// The Home page: what it asks of the player, where its buttons lead, and that nobody gets stuck.
const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { newCareer, onRaceDay, startNextRace } = require('./helpers/real-game.cjs');
const html = appTemplate();
const css = fs.readFileSync(path.join(__dirname, '../src/styles.css'), 'utf8');
const decision = (game, key) => game.homeDecisions().find(item => item.key === key);
const raceOnce = game => { startNextRace(game, true); if (game.liveRaceActive) game.finishRace(); };

test('a fired team principal can find and take a new job', () => {
  const game = newCareer('Williams', 5), calendar = game.calendar;
  game.calendar = calendar.slice(0, 1); raceOnce(game);
  assert.equal(game.seasonComplete, true);
  game.careerDismissed = true; game.managerJobOffers = []; game.generateManagerJobOffers(true);
  assert.equal(game.homeDecisions().length, 1, 'only the job search matters now');
  game.openHomePlace(decision(game, 'job').place);
  assert.deepEqual([game.activeTab, game.careerHqTab], ['career', 'legacy']);
  game.navigateDock('hq', 'career');
  assert.equal(game.dockNextStep().key, 'job-offers'); game.runDockNextStep();
  assert.equal(game.careerHqTab, 'legacy');
  game.navigateDock('hq', 'career'); game.continueSeasonFromCareerHq();
  assert.equal(game.careerHqTab, 'legacy');
  const offer = game.managerJobOffers[0]; game.acceptManagerJobOffer(offer.id);
  assert.deepEqual([game.selectedCareerConstructorName, game.seasonYear, game.careerDismissed], [offer.team, 2027, false]);
});

test('the board page holds the offers, and is not the hidden part of Home', () => {
  assert.ok(html.includes(`class="season board-page" *ngIf="activeTab === 'career' && careerHqTab === 'legacy'"`));
  const board = html.slice(html.indexOf('class="season board-page'));
  assert.ok(board.indexOf('aria-label="Decisions"') < board.indexOf('aria-label="The board"'), 'decisions come first');
  assert.ok(board.indexOf('board-offers') < board.indexOf('aria-label="Season plan"'), 'offers before the plan');
  const game = newCareer('Williams', 5);
  assert.ok(game.dockSubPages('season').some(page => page.tab === 'careerLegacy'));
});

test('a department dispute leads to the page with the choices', () => {
  const game = newCareer('Williams', 5);
  game.acknowledgeAllRequiredBriefings();
  game.departmentDisputes = [{ id: 'd', date: '2026-03-01', title: 'What comes first?', resolved: false }];
  game.gameMode = 'casual'; // outside a race weekend: during one the dispute waits until after the race
  assert.match(game.calendarWaitReason(), /department heads disagree/);
  game.openHomePlace(decision(game, 'dispute').place);
  assert.equal(game.activeTab, 'staff');
  game.navigateDock('hq', 'career'); game.runDockNextStep();
  assert.equal(game.activeTab, 'staff');
});

test('an injured driver is reported before qualifying, and choosing a reserve clears it', () => {
  const game = onRaceDay(newCareer('Williams', 5)); game.acknowledgeAllRequiredBriefings();
  const name = game.fantasyDriverAssets[1].displayName || game.fantasyDriverAssets[1].name;
  const healthy = game.driverHealthStatus.bind(game);
  game.driverHealthStatus = driver => driver === name ? { severity: 'major', roundsRemaining: 3 } : healthy(driver);
  assert.equal(decision(game, 'cover').urgent, true);
  assert.equal(game.dockNextStep().key, 'cover'); game.runDockNextStep();
  assert.deepEqual([game.activeTab, game.selectedReserveSubstitutionSeat], ['race', 1]);
  const agent = game.eligibleEmergencyFreeAgents[0];
  game.selectedReserveSubstitutionId = `market:${agent.id}`; game.driverUnavailableConfirmed = true; game.substituteReserveForRace();
  assert.ok(game.raceDaySubstitution, game.toast);
  assert.equal(decision(game, 'cover'), undefined);
  assert.notEqual(game.dockNextStep().key, 'cover');
});

test('blocking decisions come first, and briefings count as one', () => {
  const game = newCareer('Williams', 5);
  game.investorOfferStatus = 'pending';
  game.careerMail = [1, 2].map(id => ({ id: `b${id}`, seasonYear: 2026, round: 1, dateLabel: '', category: 'management', sender: 'Team', subject: 'Briefing', body: '', read: false, action: { kind: 'required-briefing', label: '', resolved: false } }));
  const list = game.homeDecisions();
  assert.match(list[0].title, /^2 briefings to read$/);
  assert.equal(list.filter(item => item.title === 'Briefing').length, 0);
  assert.ok(list.findIndex(item => item.key === 'investor') > 0);
  assert.equal(game.homeDecisions(), list, 'the list stays the same object while nothing changes');
});

test('the calendar says why it waits, and is quiet when it does not', () => {
  const game = onRaceDay(newCareer('Williams', 5));
  assert.match(game.calendarWaitReason(), /^It is race day/);
  raceOnce(game);
  Object.defineProperty(game, 'activeCalendarDecisionEvent', { value: null });
  assert.equal(game.calendarCanAdvance, true); assert.equal(game.calendarWaitReason(), '');
  game.qualifyingRound = game.nextRound;
  assert.equal(game.calendarWaitReason(), 'Qualifying is done. Run the race first.');
  game.qualifyingRound = 0; game.calendar = game.calendar.slice(0, 1);
  assert.match(game.calendarWaitReason(), /season awards first/);
});

test('standings show your team with its real place, and news names your results', () => {
  const game = newCareer('Williams', 5); raceOnce(game); raceOnce(game);
  const rows = game.homeTeamRows(), own = rows.find(row => row.fantasy);
  assert.equal(rows.length, 6);
  assert.equal(own.position, game.finalFantasyStanding.position);
  assert.deepEqual(rows.map(row => row.position), rows.map((_, i) => rows[0].position + i));
  const race = game.completedRaces[1], news = game.homeNews().find(item => item.key === `race-${race.round}`);
  for (const result of race.fantasyResults) assert.ok(news.title.includes(result.name.split(' ').slice(-1)[0]));
  assert.ok(news.detail.includes(race.winner));
});

test('money and dates are short, and past dates are no reminder', () => {
  const game = newCareer('Williams', 5);
  assert.deepEqual([11_480_000, 850_000, -1_250_000, 999_900, 0].map(value => game.shortMoney(value)), ['€11.5m', '€850k', '-€1.3m', '€1.0m', '€0']);
  assert.equal(game.shortDate('2026-11-22', true), '22 Nov 2026');
  assert.ok(game.homeDates().every(event => event.daysAway >= 0));
});

test('the dock stays, and text on Home is never tiny', () => {
  assert.match(html, /<nav class="icon-dock"/);
  assert.match(css, /--ui-small:13px/);
  const home = css.slice(css.indexOf('/* Shared look'), css.indexOf('/* Dock: readable labels'));
  for (const [, size] of home.matchAll(/font(?:-size)?:[^;}]*?(\d+)px/g)) assert.ok(Number(size) >= 13, `${size}px`);
});
