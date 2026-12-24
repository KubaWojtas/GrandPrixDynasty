const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const { appTemplate } = require('./helpers/app-template.cjs');
const { newCareer, startNextRace } = require('./helpers/real-game.cjs');
const complaints = loadTs('src/app/domain/driver-complaints.ts');

const nameOf = asset => asset.displayName || asset.name;
function playRace(game) { startNextRace(game, true); if (game.liveRaceActive) game.finishRace(); return game.latestRace; }

test('a race sends no report to the inbox; its results page opens and has the debrief', () => {
  const game = newCareer('Williams', 11);
  startNextRace(game, false);
  game.finishRace();
  const race = game.latestRace;
  assert.ok(!game.careerMail.some(mail => mail.reportText || mail.sender === 'Race engineering'));
  assert.equal(game.showRaceSummary, true);
  assert.equal(game.activeTab, 'standings');
  assert.equal(game.selectedHistoryRace.round, race.round);
  const lines = game.raceDebriefLines(race);
  assert.ok(lines.some(line => line.startsWith(`${race.fantasyResults[0].name}: `)));
  assert.ok(!lines.some(line => /inbox/i.test(line)));
});

test('the debrief of an earlier race keeps the season total of that moment', () => {
  const game = newCareer('Williams', 11);
  const first = playRace(game);
  const before = game.raceDebriefLines(first);
  first.fantasyPoints = 3; game.completedRaces[0].fantasyPoints = 3;
  const line = game.raceDebriefLines(game.completedRaces[0]).find(item => item.startsWith('Team score'));
  game.completedRaces.push({ ...game.completedRaces[0], round: 2, name: 'Later', fantasyPoints: 40 });
  assert.equal(game.raceDebriefLines(game.completedRaces[0]).find(item => item.startsWith('Team score')), line);
  assert.match(line, /3 points\. Season total after this round: 3\./);
  assert.ok(before.length > 5);
});

test('the results page offers the lesson of the race, also after the podium is closed', () => {
  const html = appTemplate();
  assert.match(html, /raceDebriefLines\(selectedHistoryRace\)|raceDebriefLines\(race\)/);
  assert.match(html, /applyCareerDebriefChoice\(race,'reliability'\)/);
  assert.match(html, /\(click\)="openRaceResults\(\)">See the full results</);
  assert.doesNotMatch(html, /Read the report in your inbox|filed in your Inbox automatically/);
});

test('your own clicks give a short message on screen and no mail', () => {
  const game = newCareer('Williams', 11);
  game.careerBudget = 90_000_000;
  const name = nameOf(game.fantasyDriverAssets[0]);
  const clicks = {
    objective: () => game.setBoardSeasonGoal(game.boardSeasonGoal === 'top6' ? 'top10' : 'top6'),
    training: () => game.trainDriver(name, 'conditioning'),
    talk: () => game.talkToDriver(name, 'support'),
    promise: () => game.createDriverCommitment(name, 'contract'),
  };
  for (const [label, click] of Object.entries(clicks)) {
    game.toast = '';
    const mails = game.careerMail.length;
    click();
    assert.equal(game.careerMail.length, mails, `${label} sends no mail`);
    if (label !== 'promise') assert.ok(game.toast, `${label} shows a message`);
  }
  assert.equal(game.driverPromisesFor(name).length, 1);
});

test('a complaint needs a reason from the race', () => {
  const race = (mine, other = {}, extra = {}) => ({
    results: [{ name: 'A', position: 8, status: 'Finished', points: 4, ...mine }, { name: 'B', position: 9, status: 'Finished', points: 2, ...other }],
    grid: { A: 8, B: 9 }, events: [], ...extra });
  assert.deepEqual(complaints.complaintReasons('A', 'B', race({})), []);
  assert.deepEqual(complaints.complaintReasons('A', 'B', race({}, {}, { events: ['TEAMMATE CONTACT: A and B touch on lap 3 while racing; A damages the front wing and loses time.'] })), ['contact']);
  assert.deepEqual(complaints.complaintReasons('A', 'B', race({ status: 'DNF', position: 0, points: 0 }, {}, { events: ['A retires on lap 9 with a gearbox failure.'] })), ['failure']);
  assert.deepEqual(complaints.complaintReasons('A', 'B', race({ status: 'DNF', position: 0, points: 0 }, {}, { events: ['A retires on lap 9 after a driver incident.'] })), []);
  assert.deepEqual(complaints.complaintReasons('A', 'B', race({}, {}, { events: ['A suffers a puncture on lap 9 from critically worn tyres and makes an unscheduled stop.'] })), ['tyres']);
  assert.deepEqual(complaints.complaintReasons('A', 'B', race({ position: 16, points: 0 }, { position: 6, points: 8 })), ['places', 'teammate']);
});

test('every reason has its own texts, and they name the race', () => {
  const texts = new Set();
  for (const reason of complaints.COMPLAINT_REASONS) for (const pick of [0, 1]) {
    const mail = complaints.complaintMail(reason, { driver: 'A', teammate: 'B', race: 'Monaco Grand Prix' }, pick);
    assert.ok(mail.subject.includes('A') && mail.body.includes('Monaco Grand Prix'), reason);
    texts.add(mail.subject).add(mail.body);
  }
  assert.equal(texts.size, complaints.COMPLAINT_REASONS.length * 4);
});

test('a driver never tells the same story twice in a row, and rests between complaints', () => {
  const game = newCareer('Williams', 11);
  const [mine, other] = game.fantasyDriverAssets.map(nameOf);
  const pair = game.teammateRelationship();
  game.hash = () => 0;
  game.careerMail = [];
  const race = (round, events) => ({ round, name: 'Test', raceEvents: events, fantasyQualifying: [], fantasyResults: [{ name: mine, position: 8, status: 'Finished', points: 4 }, { name: other, position: 9, status: 'Finished', points: 2 }] });
  const worn = [`${mine} suffers a puncture on lap 9 from critically worn tyres and makes an unscheduled stop.`];
  const touch = [`TEAMMATE CONTACT: ${mine} and ${other} touch on lap 3 while racing; ${mine} damages the front wing and loses time.`];
  const send = (round, events) => { pair.friction = 90; game.driverMorale[mine] = 10; game.driverMorale[other] = 90; game.processGarageMediaAfterRace(race(round, events)); return game.careerMail.filter(mail => mail.action?.kind === 'driver-media-response').length; };
  assert.equal(send(1, []), 0, 'nothing happened');
  assert.equal(send(2, worn), 1);
  assert.equal(send(3, touch), 1, 'too soon');
  assert.equal(send(7, worn), 1, 'same story');
  assert.equal(send(8, touch), 2);
  assert.equal(send(13, worn), 3, 'another story came in between');
});
