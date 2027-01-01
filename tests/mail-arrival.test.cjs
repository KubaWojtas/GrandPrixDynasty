const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer, startNextRace, saveForReal, reopen } = require('./helpers/real-game.cjs');
const inbox = loadTs('src/app/domain/career-inbox.ts');

const nextDay = iso => { const date = new Date(`${iso}T12:00:00Z`); date.setUTCDate(date.getUTCDate() + 1); return date.toISOString().slice(0, 10); };
const playRace = game => { startNextRace(game, true); if (game.liveRaceActive) game.finishRace(); };
const waiting = game => game.careerMail.filter(mail => mail.arrivesIso);
const hold = (game, id, arrivesIso, extra = {}) => { const mail = { id, seasonYear: game.seasonYear, round: 1, dateLabel: 'x', category: 'staff', sender: 'Sporting director', subject: `Subject ${id}`, body: '', read: false, arrivesIso, ...extra }; game.careerMail = [mail, ...game.careerMail]; return mail; };

test('two a day, or shared evenly when the gap is short', () => {
  assert.deepEqual(inbox.spreadArrivalDays(5, 10), [1, 1, 2, 2, 3]);
  assert.deepEqual(inbox.spreadArrivalDays(6, 2), [1, 1, 1, 2, 2, 2]);
  assert.deepEqual(inbox.spreadArrivalDays(3, 0), [0, 0, 0]);
  assert.deepEqual(inbox.spreadArrivalDays(0, 5), []);
});

test('a whole season: race mail is spread, arrives before race week and never comes twice', () => {
  const game = newCareer('Williams', 11, 2027);
  // A story about the car can change a race, and this test compares the races.
  game.startCarStory = () => false;
  // The principals of the other teams change races too. With average ones the races are the old ones.
  game.principalOf = () => ({ name: 'Average', style: 'allrounder', stats: new Proxy({}, { get: () => 5 }) });
  // Problems with the cars change races as well.
  game.rollRaceTroubles = () => {};
  game.badStopSeconds = () => 0;
  game.raceControlAfterLap = () => ({});
  game.watchPitStop = () => {};
  // The start, lapped cars and the character of a circuit too.
  game.rollTheStart = () => {};
  game.rollLappedCars = () => {};
  game.circuitMoments = () => [];
  // And what drivers have learned.
  game.traitEdge = () => 0;
  // And the rain stops that leave the plan after a stop you ordered.
  game.dropHiddenStops = () => {};
  // And the mood after a race against a rival.
  game.rivalMorale = () => 0;
  // And the crowd in a driver's home race.
  game.driverHomePressure = () => 0;
  game.homeMorale = () => 0;
  // So does the yellow flag, which stops passes near a car that ran wide.
  const holdPositions = game.holdPositionsInDirtyAir;
  game.holdPositionsInDirtyAir = (updated, previous, overtaking, seedKey, live) => holdPositions.call(game, updated, previous, overtaking, seedKey, live && { ...live, ranWide: new Map() });
  let spread = 0;
  for (let guard = 0; !game.seasonComplete && guard < 40; guard++) {
    const round = game.nextRound;
    playRace(game);
    assert.ok(!game.careerMail.some(mail => mail.reportText), 'a race sends no report');
    const held = waiting(game);
    spread += held.length;
    for (const mail of held) {
      assert.ok(!['race', 'medical'].includes(mail.category), mail.subject);
      assert.ok(!['agent-reply', 'transfer-choice'].includes(mail.action?.kind), mail.subject);
    }
    if (game.seasonComplete) break;
    const days = Math.round((Date.parse(game.nextCalendarRaceStartIso) - Date.parse(game.calendarDateIsoForRound(round))) / 86400000) - 1;
    const perDay = Object.values(held.reduce((all, mail) => ({ ...all, [mail.arrivesIso]: (all[mail.arrivesIso] ?? 0) + 1 }), {}));
    assert.ok(Math.max(0, ...perDay) <= Math.max(2, Math.ceil(held.length / days)), `round ${round}: ${perDay}`);
    const open = held.map(mail => !!mail.action && !mail.action.resolved);
    const order = held.map((mail, index) => ({ iso: mail.arrivesIso, open: open[index] })).sort((a, b) => a.iso.localeCompare(b.iso));
    const lastOpen = order.filter(item => item.open).at(-1), firstPlain = order.find(item => !item.open);
    if (lastOpen && firstPlain) assert.ok(lastOpen.iso <= firstPlain.iso, 'decisions come first');
    for (let day = 0; game.calendarDaysUntilRaceWeekend > 1 && day < 60; day++) game.simulateCalendarDaysTo(nextDay(game.careerCalendarDateIso));
    assert.equal(waiting(game).length, 0, `everything from round ${round} arrived before race week`);
  }
  assert.ok(spread > 10, `${spread} mails were spread`);
  assert.equal(new Set(game.careerMail.map(mail => mail.id)).size, game.careerMail.length);
  // The same races as before mail was spread: showing mail later changes nothing on track.
  // Six and six drop out in qualifying now, where it was seven and five; with the old numbers the winners are the old ones.
  const [A, V, N, R, L] = ['Kimi Antonelli', 'Max Verstappen', 'Lando Norris', 'George Russell', 'Charles Leclerc'];
  assert.deepEqual(game.completedRaces.map(race => race.winner), [A, V, R, V, R, R, V, V, N, N, V, V, A, A, R, R, V, L, V, A, V, R, V, V]);
  // The last race: the rest arrives in the winter.
  hold(game, 'winter', nextDay(nextDay(game.calendarDateIsoForRound(game.seasonRaceCount))));
  game.beginCareerOffseason();
  for (let day = 0; day < 27; day++) game.simulateCalendarDaysTo(nextDay(game.careerCalendarDateIso));
  assert.equal(waiting(game).length, 0);
});

test('waiting mail is hidden everywhere and arrives unread, on top, with its own date', () => {
  const game = newCareer('Williams', 11);
  const before = { unread: game.unreadMailCount, open: game.actionableMailCount };
  const tomorrow = nextDay(game.careerCalendarDateIso);
  hold(game, 'held', tomorrow, { action: { kind: 'sponsor-sign', targetId: game.sponsorOffers[0].id, label: 'Sign', resolved: false } });
  assert.deepEqual({ unread: game.unreadMailCount, open: game.actionableMailCount }, before);
  for (const list of [game.inboxMail, game.filteredCareerMail, game.inboxDesk()]) assert.ok(!list.some(mail => mail.id === 'held'));
  assert.ok(!game.notificationCenterItems.some(item => item.mailId === 'held'));
  game.markInboxRead();
  game.simulateCalendarDaysTo(tomorrow);
  assert.equal(game.inboxMail[0].id, 'held');
  assert.equal(game.inboxMail[0].read, false, 'mark all read does not touch mail on its way');
  assert.equal(game.inboxMail[0].dateLabel, game.careerMailDateLabelNow());
});

test('waiting mail survives a reload and arrives once; a broken date counts as arrived', () => {
  const game = newCareer('Williams', 11);
  const tomorrow = nextDay(game.careerCalendarDateIso);
  hold(game, 'held', tomorrow); hold(game, 'broken', 'soon');
  saveForReal(game);
  const again = reopen(game);
  assert.ok(!again.inboxMail.some(mail => mail.id === 'held'));
  assert.ok(again.inboxMail.some(mail => mail.id === 'broken'));
  again.simulateCalendarDaysTo(tomorrow);
  assert.equal(again.inboxMail.filter(mail => mail.id === 'held').length, 1);
});

test('answers that run on their own days are not held back', () => {
  const game = newCareer('Williams', 11);
  const old = new Set(game.careerMail.map(mail => mail.id));
  for (const kind of ['agent-reply', 'transfer-choice', 'driver-demand']) { hold(game, kind, undefined, { action: { kind, label: 'x' } }); delete game.careerMail[0].arrivesIso; }
  // A week before race week, so there are days to spread over.
  game.careerCalendarDateIso = '2026-02-20';
  game.spreadNewMail(old, 0);
  assert.deepEqual(waiting(game).map(mail => mail.id), ['driver-demand']);
});

test('the new season does not open with a pile of mail', () => {
  const game = newCareer('Williams', 11);
  for (const contract of Object.values(game.driverContracts)) { contract.racesRemaining = 200; contract.termYears = 5; contract.contractEndYear = 2035; }
  while (!game.seasonComplete) playRace(game);
  game.beginCareerOffseason();
  const year = game.seasonYear;
  for (let press = 0; press < 60 && game.seasonYear === year; press++) { if (game.pendingDepartmentDispute) game.resolveDepartmentDispute('balanced'); game.advanceCareerDays(28); }
  assert.equal(game.seasonYear, year + 1);
  const own = game.inboxMail.filter(mail => mail.seasonYear === year + 1 && mail.dateLabel === game.careerMailDateLabelNow());
  assert.ok(own.length <= 4, `${own.length} mails on the first day: ${own.map(mail => mail.subject).join('; ')}`);
  assert.ok(waiting(game).length > 3);
  while (game.calendarDaysUntilRaceWeekend > 1) game.simulateCalendarDaysTo(nextDay(game.careerCalendarDateIso));
  assert.equal(waiting(game).length, 0);
});

test('an answer in the inbox does not send you a mail with your own answer', () => {
  const game = newCareer('Williams', 11);
  const name = game.fantasyDriverAssets[0].displayName || game.fantasyDriverAssets[0].name;
  const answers = {
    'driver-demand': id => game.respondToDriverDemand(id, 'defer'),
    'driver-media-response': id => game.respondToDriverMedia(id, 'back'),
    'driver-discipline': id => game.resolveDriverDiscipline(id, 'private'),
    'driver-release-request': id => game.resolveDriverReleaseRequest(id, 'reject'),
    'star-retention-choice': id => game.resolveStarRetentionChoice(id, 'car'),
    'paddock-action': id => game.executeCareerMailAction(id),
    'academy-development': id => game.executeCareerMailAction(id),
  };
  game.careerBudget = 50_000_000;
  game.academyRoster = [{ ...game.academyProspects[0], id: 'junior', name: 'Junior', rating: 50, potential: 80, trainingFocus: 'pace', trainingProgress: 0 }];
  for (const [kind, answer] of Object.entries(answers)) {
    game.careerMail = [];
    hold(game, kind, undefined, { action: { kind, label: 'x', targetId: kind === 'paddock-action' ? 'talent-summit' : kind === 'academy-development' ? 'junior' : name, resolved: false } });
    answer(kind);
    assert.equal(game.careerMail.find(mail => mail.id === kind).action.resolved, true, `${kind} is answered`);
    assert.ok(game.careerMail.find(mail => mail.id === kind).action.result, `${kind} shows its result`);
    assert.deepEqual(game.careerMail.map(mail => mail.id), [kind]);
  }
});
