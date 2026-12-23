const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { newCareer, saveForReal, reopen } = require('./helpers/real-game.cjs');
const { loadTs } = require('./helpers/load-ts.cjs');

const rules = loadTs('src/app/domain/transfer-rules.ts');
const talks = loadTs('src/app/domain/agent-talks.ts');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const nameOf = asset => asset.displayName || asset.name;
const choiceMail = (game, subject) => game.careerMail.find(mail => mail.subject === subject && mail.action?.kind === 'transfer-choice');

const rivalTarget = (game, overrides = {}) => ({
  id: 'rival-staff-test', name: 'Petra Lang', role: 'technicalDirector', rating: 92, annualSalary: 3_000_000,
  team: 'Ferrari', experienceYears: 12, contractYears: 2, reputation: 80, availableYear: game.seasonYear, ...overrides,
});

test('the rules: gardening leave, options, clauses and the rest', () => {
  assert.ok(rules.gardeningLeaveDays('technicalDirector', 95) > rules.gardeningLeaveDays('technicalDirector', 70));
  assert.ok(rules.gardeningLeaveDays('technicalDirector', 80) > rules.gardeningLeaveDays('raceEngineer', 80));
  assert.equal(rules.gardeningLeaveDays('raceEngineer', 60), 60);
  assert.ok(rules.earlyReleaseFee(3_000_000, 200) > rules.earlyReleaseFee(3_000_000, 20));
  assert.ok(rules.optionPackageShift('driver') > 0 && rules.optionPackageShift('team') < 0);
  assert.equal(rules.targetMet('points', { driverPoints: 1, constructorPosition: 9 }), true);
  assert.equal(rules.targetMet('podium', { driverPoints: 100, constructorPosition: 4 }), false);
  assert.equal(rules.performanceClauseTriggered({ driverPoints: 9, teammatePoints: 20 }), true);
  assert.equal(rules.performanceClauseTriggered({ driverPoints: 2, teammatePoints: 10 }), false, 'too early to judge');
  assert.ok(rules.meetingLeakShift('motorhome') > rules.meetingLeakShift('private'));
  assert.equal(rules.rookieSessionsMissing([2, 1]), 1);
  assert.equal(rules.rookieSessionsMissing([5, 0]), 2);
  assert.ok(rules.crbWinChance(4) > rules.crbWinChance(0));
  assert.equal(rules.personalSponsor({ rating: 90, seed: 1 }), 0, 'stars do not bring money');
  assert.equal(rules.agentCommissionPct('hard-bargain'), 10);
  assert.deepEqual(rules.restoreTransferRules({ choices: [{ kind: 'nonsense' }], staffArrivals: [{ role: 'boss' }] }).choices, []);
});

test('staff signed from a rival sit out gardening leave, and you can pay to start them early', () => {
  const game = newCareer('Williams', 21, 2027);
  game.careerBudget = 500_000_000;
  const before = game.staffRoster.technicalDirector.name;
  const target = rivalTarget(game);
  game.rivalStaffTargets = [target];
  game.completeRivalStaffSigning(target, 3_200_000, 400_000, 3);
  assert.equal(game.staffRoster.technicalDirector.name, before, 'the old technical director stays for now');
  const arrival = game.transferRules.staffArrivals[0];
  assert.equal(arrival.name, 'Petra Lang');
  assert.ok(talks.daysBetween(arrival.signedIso, arrival.startIso) >= 180);
  assert.ok(game.careerMail.some(mail => mail.subject === 'Petra Lang signs, after gardening leave'));
  assert.ok(game.staffEarlyReleaseFee(arrival) > 0);
  game.buyOutGardeningLeave(arrival.id);
  assert.equal(game.staffRoster.technicalDirector.name, 'Petra Lang');
  assert.equal(game.staffLongTermContracts.technicalDirector.yearsRemaining, 3);
  assert.equal(game.transferRules.staffArrivals.length, 0);

  const engineer = rivalTarget(game, { id: 'rival-eng', name: 'Ola Berg', role: 'raceEngineer', rating: 70 });
  game.rivalStaffTargets = [engineer];
  game.completeRivalStaffSigning(engineer, 1_500_000, 100_000, 2);
  const leave = game.transferRules.staffArrivals[0];
  game.simulateCalendarDaysTo(leave.startIso);
  assert.equal(game.staffRoster.raceEngineer.name, 'Ola Berg', 'he starts when the leave ends');
});

test('a team option comes to you by mail; a driver option and an automatic extension decide themselves', () => {
  const game = newCareer('Williams', 22, 2027);
  const [first, second] = game.fantasyDriverAssets;
  for (const asset of [first, second]) {
    const contract = game.contractState(asset);
    contract.racesRemaining = 2; contract.contractEndYear = game.seasonYear;
  }
  game.contractState(first).contractOption = 'team';
  game.contractState(second).contractOption = 'auto';
  game.contractState(second).performanceTarget = 'points';
  game.ownDriverPoints = name => (name === nameOf(second) ? 4 : 0);
  game.resolveContractOptions();
  const mail = choiceMail(game, `${nameOf(first)}: take up the option?`);
  assert.ok(mail, 'a mail asks about the team option');
  assert.equal(game.contractState(second).racesRemaining, 2 + game.seasonRaceCount, 'he met his target, so it extends');
  game.answerTransferChoice(mail.action.targetId, 'take');
  assert.equal(game.contractState(first).contractEndYear, game.seasonYear + 1);
  assert.ok(mail.action.resolved);
});

test('a performance clause can let a driver go, and a rival can pay his buyout', () => {
  const game = newCareer('Williams', 23, 2027);
  const [first, second] = game.fantasyDriverAssets;
  game.contractState(first).performanceClause = true;
  game.ownDriverPoints = name => (name === nameOf(first) ? 4 : 30);
  game.reviewPerformanceClauses();
  const mail = choiceMail(game, `${nameOf(first)}: use the performance clause?`);
  assert.ok(mail);
  game.answerTransferChoice(mail.action.targetId, 'use');
  assert.ok(game.departureAccepted(first));

  const contract = game.contractState(second);
  contract.buyoutPrice = 9_000_000; contract.racesRemaining = game.seasonRaceCount * 2;
  second.rating = 90;
  const budget = game.careerBudget;
  game.maybeRivalBuyout();
  assert.ok(!game.departureAccepted(second), 'most weekends nobody pays');
  game.transferRoll = () => 0;
  game.maybeRivalBuyout();
  assert.ok(game.departureAccepted(second), 'a rival pays');
  assert.equal(game.careerBudget, budget + 9_000_000);
  assert.ok(game.agentTalks.rivalDeals.some(deal => deal.driver === nameOf(second)));
});

test('a driver who never raced needs a super licence for a race seat', () => {
  const game = newCareer('Williams', 24, 2027);
  const rookie = { id: 'rk', name: 'Test Rookie', rating: 50, potential: 70, currentTeam: 'Free Agent', annualSalary: 500_000, signingBonus: 50_000, racesRemaining: 0 };
  game.careerDriverMarket.push(rookie);
  game.driverCareerProfile(rookie.name).seasons = 0;
  game.driverCareerProfile(rookie.name).age = 19;
  assert.match(game.marketLicenceBlock(rookie), /super licence points/);
  game.driverCareerProfile(rookie.name).age = 17;
  assert.match(game.marketLicenceBlock(rookie), /minimum age is 18/);
  game.careerBudget = 500_000_000;
  game.signMarketDriver(rookie, 0);
  assert.ok(!game.fantasyDriverAssets.some(asset => nameOf(asset) === rookie.name), 'the quick signing checks the licence too');
  assert.match(game.toast, /minimum age/);
  const veteran = game.careerDriverMarket.find(driver => !game.isMarketRookie(driver.name));
  assert.equal(game.marketLicenceBlock(veteran), '');
});

test('a junior without a registered contract can be taken: register him, go to a hearing, or let him go', () => {
  const game = newCareer('Williams', 25, 2027);
  game.careerBudget = 500_000_000;
  const junior = { id: 'jr-1', name: 'Kai Young', age: 17, rating: 60, potential: 88, pace: 60, consistency: 60, racecraft: 60, wetWeather: 60, scoutingCost: 0, trainingFocus: 'pace', trainingProgress: 0, academySeasons: 1, recruitedYear: game.seasonYear - 1, role: 'academy' };
  game.academyRoster = [junior];
  game.transferRoll = () => 0;
  game.maybeJuniorDispute();
  const mail = game.careerMail.find(item => item.action?.kind === 'transfer-choice');
  assert.ok(mail, 'a rival comes for him');
  assert.match(mail.body, /Contract Recognition Board/);
  game.answerTransferChoice(mail.action.targetId, 'release');
  assert.equal(game.academyRoster.length, 0);
});

test('announcing a signing for next season: now, at the summer break, or wait and risk a leak', () => {
  const game = newCareer('Williams', 26, 2027);
  const seatName = nameOf(game.fantasyDriverAssets[0]);
  game.preContractAgreements = [{ id: 'pc', driverId: 'x', driverName: 'Next Star', sourceTeam: 'Free Agent', seat: 0, annualSalary: 1, years: 2, role: 'equal', bonusPct: 0, target: 'points', exitClause: 'none', signingBonus: 0, agreedYear: game.seasonYear, effectiveYear: game.seasonYear + 1, status: 'pending' }];
  game.createAnnouncementChoices();
  const mail = choiceMail(game, 'When to announce Next Star?');
  assert.ok(mail);
  assert.equal(game.nextSeasonGrid()[0].seats[0].note, `Signed, not announced · replaces ${seatName}`);
  const morale = game.driverMoraleValue(seatName);
  game.transferRoll = () => 0;
  game.maybeLeakAnnouncement();
  assert.ok(game.transferRules.announcements[0].leaked);
  assert.ok(game.driverMoraleValue(seatName) < morale);
  game.answerTransferChoice(mail.action.targetId, 'now');
  assert.ok(game.transferRules.announcements[0].announced);
  assert.match(game.nextSeasonGrid()[0].seats[0].note, /^Announced/);
});

test('journalists write rumours, some true and some not, and are judged at the end of the season', () => {
  const game = newCareer('Williams', 27, 2027);
  let roll = 0;
  game.transferRoll = key => key.endsWith('|gossip') ? 99 : (roll++ * 7) % 50;
  for (let round = 1; round <= 10; round++) { game.writePaddockRumour(); game.transferRules.rumours[0].id += `-${round}`; }
  assert.ok(game.transferRules.rumours.length > 5);
  assert.ok(game.transferRules.rumours.every(item => item.real === false), 'nothing is happening, so every story is made up');
  game.transferRulesNewSeason();
  assert.ok(game.transferRules.rumours.every(item => item.outcome));
  assert.match(game.journalistRecord(game.transferRules.rumours[0].journalist), /of \d+ right/);
});

test('with nothing real to report, a careful journalist keeps quiet and a gossip prints anyway', () => {
  const game = newCareer('Williams', 32, 2027);
  game.agentTalks.pending = []; game.agentTalks.rivalDeals = []; game.preContractAgreements = [];
  const printed = journalist => {
    game.transferRules.rumours = [];
    game.transferRoll = key => key.endsWith('|any') ? 0 : key.endsWith('|who') ? journalist : key.endsWith('|gossip') ? 50 : 3;
    game.writePaddockRumour();
    return game.transferRules.rumours.length;
  };
  assert.equal(printed(0), 0, 'Ellen Marsh (85) does not print gossip on this roll');
  assert.equal(printed(2), 1, 'Rico Vance (40) does');
});

test('the press asks about the same driver once a season, and never about your own driver', () => {
  const game = newCareer('Williams', 33, 2027);
  game.transferRoll = () => 0;
  const own = nameOf(game.fantasyDriverAssets[0]);
  const rumour = driver => ({ id: `r-${driver}`, date: game.careerCalendarDateIso, journalist: 0, driver, team: game.selectedCareerConstructorName, text: '', real: true });
  game.transferRules.rumours = [rumour(own)];
  game.maybePressQuestion();
  assert.equal(game.transferRules.choices.length, 0, 'no question about a driver already in the team');
  game.transferRules.rumours = [rumour('Some Driver')];
  game.maybePressQuestion();
  assert.equal(game.transferRules.choices.length, 1);
  game.answerPress('Some Driver', 'dodge');
  game.transferRules.choices = [];
  game.maybePressQuestion();
  assert.equal(game.transferRules.choices.length, 0, 'not asked again this season');
});

test('a driver who has agreed to join next season cannot be offered a second contract', () => {
  const game = newCareer('Williams', 34, 2027);
  game.preContractAgreements = [{ id: 'pc', driverId: 'x', driverName: 'Next Star', sourceTeam: 'Alpine', seat: 0, annualSalary: 1, years: 2, role: 'equal', bonusPct: 0, target: 'points', exitClause: 'none', signingBonus: 0, agreedYear: 2027, effectiveYear: 2028, status: 'pending' }];
  assert.match(game.agentTalkBlock('Next Star'), /already agreed to join you/);
});

test('a seat already signed for next season is not offered again: the other seat is suggested instead', () => {
  const game = newCareer('Mercedes', 36, 2027);
  for (const asset of game.fantasyDriverAssets) game.contractState(asset).racesRemaining = 5;
  const first = game.suggestedDriverSuccessionSeat();
  game.preContractAgreements = [{ id: 'pc', driverId: 'x', driverName: 'Next Star', sourceTeam: 'Alpine', seat: first, annualSalary: 1, years: 2, role: 'equal', bonusPct: 0, target: 'points', exitClause: 'none', signingBonus: 0, agreedYear: 2027, effectiveYear: 2028, status: 'pending' }];
  assert.equal(game.seatSignedForNextSeason(first), 'Next Star');
  assert.equal(game.seatSignedForNextSeason(first, 'Next Star'), '');
  assert.equal(game.suggestedDriverSuccessionSeat(), first === 0 ? 1 : 0);
});

test('a new career starts with fresh transfer state, so the rookie rule counts from the first race', () => {
  const game = newCareer('Williams', 35, 2027);
  assert.equal(game.transferRules.rookieOutings.year, game.seasonYear);
  assert.equal(game.agentTalks.pending.length, 0);
});

test('the press asks about a driver: deny it and sign him, and you are caught out', () => {
  const game = newCareer('Williams', 28, 2027);
  game.answerPress('Some Driver', 'deny');
  assert.deepEqual(game.transferRules.denied, ['Some Driver']);
  const mate = nameOf(game.fantasyDriverAssets[1]);
  const morale = game.driverMoraleValue(mate);
  const budget = game.careerBudget;
  game.afterMarketSigning({ target: 'Some Driver', snapshot: { marketNegotiationOfferAnnual: 2_000_000, marketNegotiationYears: 2 } });
  assert.ok(game.careerMail.some(mail => mail.subject === 'Caught out over Some Driver'));
  assert.ok(game.driverMoraleValue(mate) < morale);
  assert.ok(game.careerBudget < budget, "the agent's commission is paid");
});

test('clauses chosen in the offer go into the contract, and change how the driver sees the package', () => {
  const game = newCareer('Williams', 29, 2027);
  const asset = game.fantasyDriverAssets[0];
  game.afterMarketSigning({ target: nameOf(asset), snapshot: { marketNegotiationOfferAnnual: 5_000_000, marketNegotiationYears: 2, talkOption: 'team', talkPerformanceClause: true, talkBuyout: true } });
  const contract = game.contractState(asset);
  assert.equal(contract.contractOption, 'team');
  assert.equal(contract.performanceClause, true);
  assert.equal(contract.buyoutPrice, rules.buyoutPrice(5_000_000, 2));
  game.talkMeeting = 'private';
  game.talkOption = 'driver';
  assert.equal(game.talkTermsPull(), rules.optionPackageShift('driver') + rules.meetingPackageShift('private'));
  game.resetTalkTerms();
  assert.equal(game.talkOption, 'none');
});

test('after a counter-offer, the commission and buyout price follow the salary signed, not the first offer', () => {
  const game = newCareer('Williams', 31, 2027);
  const asset = game.fantasyDriverAssets[0];
  const name = nameOf(asset);
  const budget = game.careerBudget;
  game.afterMarketSigning({ target: name, snapshot: { marketNegotiationOfferAnnual: 5_000_000, marketNegotiationYears: 2, talkBuyout: true } }, { annual: 9_000_000, years: 3 });
  assert.equal(game.contractState(asset).buyoutPrice, rules.buyoutPrice(9_000_000, 3));
  const commission = Math.round(9_000_000 * game.agentCommissionPct(name) / 100);
  const sponsor = game.driverPersonalSponsor(name);
  assert.equal(game.careerBudget, budget - commission + sponsor);
});

test('the rookie rule: Friday practice counted per car, a fine for what is missing', () => {
  const game = newCareer('Williams', 30, 2027);
  game.transferRules.rookieOutings = { year: 0, seats: [0, 0] };
  game.transferRulesSeasonEnd();
  assert.ok(!game.careerMail.some(mail => mail.subject === 'Fine for rookie practice'), 'no fine for a save from before the rule');
  game.transferRules.rookieOutings = { year: game.seasonYear, seats: [0, 0] };
  game.recordRookieOuting(0); game.recordRookieOuting(0); game.recordRookieOuting(1);
  assert.match(game.rookieOutingsLine(), /2\/2 · .* 1\/2/);
  const budget = game.careerBudget;
  game.transferRulesSeasonEnd();
  assert.equal(game.careerBudget, budget - rules.ROOKIE_SESSION_FINE);
});

test('the grid board shows every team, and choices and gardening leave survive saving', () => {
  const game = newCareer('Williams', 31, 2027);
  game.careerBudget = 500_000_000;
  const grid = game.nextSeasonGrid();
  assert.equal(grid.length, game.constructors.length);
  assert.ok(grid[0].own);
  game.completeRivalStaffSigning(rivalTarget(game), 3_000_000, 300_000, 2);
  game.answerPress('X', 'deny');
  game.transferChoice({ kind: 'press', driver: 'Y', subject: 'Press conference: "Are you talking to Y?"', options: [{ key: 'deny', label: 'No' }] }, 'Body');
  const mailId = game.transferRules.choices[0].mailId;
  saveForReal(game);
  const loaded = reopen(game);
  assert.equal(loaded.transferRules.staffArrivals[0].name, 'Petra Lang');
  assert.ok(loaded.choiceForMail(mailId), 'the mail keeps its choice');
  assert.deepEqual(loaded.transferRules.denied, ['X']);
});

test('the screens show the board, the choices and the new terms', () => {
  const html = read('src/app/app.component.html');
  assert.match(html, /<gpd-agent-talks \*ngIf="mail\.action && !mail\.action\.resolved" view="reply"/);
  const terms = read('src/app/talks/agent-talks.component.html');
  assert.match(terms, /<gpd-transfer-board \*ngIf="view === 'list'" view="board"/);
  assert.match(terms, /<gpd-transfer-board \*ngIf="view === 'reply'" view="choice"/);
  for (const field of ['talkOption', 'talkMeeting', 'talkPerformanceClause', 'talkBuyout', 'marketLicenceLine', 'agentCommissionPct']) assert.match(terms, new RegExp(field));
  const board = read('src/app/talks/transfer-board.component.html');
  for (const text of ['grid', 'Paddock rumours', 'On gardening leave', 'Signings to announce', 'rookieOutingsLine']) assert.match(board, new RegExp(text));
});
