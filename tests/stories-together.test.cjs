const test = require('node:test');
const assert = require('node:assert/strict');
const { newCareer, startNextRace, saveForReal, reopen } = require('./helpers/real-game.cjs');

// What goes wrong between stories, contracts and saving, rather than inside one story.
const STARTS = ['startStory', 'startCarStory', 'startOwnerStory', 'startStaffStory', 'startSponsorStory', 'startAcademyStory', 'startRareStory'];
const base = newCareer('Williams', 11, 2027);
for (const asset of base.fantasyDriverAssets) base.contractState(asset).racesRemaining = 100;
base.careerBudget = 100_000_000;
for (const key of STARTS) base[key] = () => false;
for (let round = 0; round < 6; round++) startNextRace(base, true);
for (const key of [...STARTS, 'save']) delete base[key];
Object.assign(base.storylines, { running: [], past: [], promises: [], effects: [], agreements: [], lastStart: null });

function career() {
  saveForReal(base);
  const game = reopen(base);
  game.save = () => {};
  Object.assign(game, { careerBudget: 60_000_000, boardConfidence: 80, facilities: { ...game.facilities, simulator: 0, windTunnel: 0, pitCrew: 0 }, facilityConstruction: {}, facilityProposals: {}, investorOfferStatus: 'none', ownershipSaleStatus: 'none', careerSeasonHistory: [{ year: 2026, finalPosition: 1, driverStandings: [] }], managerEmployerStartYear: 2025 });
  for (const mail of game.careerMail) if (mail.action) mail.action.resolved = true;
  return game;
}
const nameOf = asset => asset.displayName || asset.name;
const mailOf = (game, kind) => game.careerMail.find(mail => mail.id === game.storylines.running.find(story => story.kind === kind)?.mailId);
const past = (game, kind, person, ending) => game.storylines.past.push({ kind, person, cause: 'x', year: game.seasonYear, answers: [], ending });
const rival = game => game.careerDriverMarket.filter(driver => !['Free Agent', 'Retired', game.selectedCareerConstructorName].includes(driver.currentTeam)).sort((a, b) => b.rating - a.rating)[0];
/** The contract of the first driver ends, and a star from another team is free. */
function starCareer() {
  const game = career(), left = game.racesLeftThisSeason(), [seat] = game.storyDrivers(), star = rival(game);
  game.contractState(seat).racesRemaining = left;
  star.racesRemaining = left; star.rating = 97;
  game.marketDriverRefusal = () => '';
  return { game, star, seat };
}

test('the bonus and the special terms of an early signing survive a reload', () => {
  const { game, star } = starCareer(); assert.ok(game.startStory('', 'rare-star')); game.answerStory(mailOf(game, 'rare-star').id, 'sign');
  Object.assign(game.preContractAgreements[0], { raceStartGuarantee: 'full-season', upgradePriority: 'first-call', numberOnePath: 'performance-review', numberOnePathDueYear: 2029 });
  saveForReal(game); const deal = reopen(game).preContractAgreements.find(item => item.driverName === star.name);
  assert.equal(deal.bonusPaid, true); assert.deepEqual([deal.raceStartGuarantee, deal.upgradePriority, deal.numberOnePath, deal.numberOnePathDueYear], ['full-season', 'first-call', 'performance-review', 2029]);
});

test('a long contract stays long after a reload', () => {
  const game = career(), driver = rival(game), role = Object.keys(game.staffRoster)[0];
  driver.racesRemaining = 93; game.staffRoster[role].racesRemaining = 69;
  saveForReal(game); const again = reopen(game);
  assert.equal(again.careerDriverMarket.find(item => item.id === driver.id).racesRemaining, 93); assert.equal(again.staffRoster[role].racesRemaining, 69);
});

test('a driver whose contract ended does not come back in the other car', () => {
  const game = career(), names = game.fantasyDriverAssets.map(nameOf);
  for (const asset of game.fantasyDriverAssets) { asset.rating = 99; game.contractState(asset).racesRemaining = 0; }
  game.resolveExpiredManagedContracts();
  for (const asset of game.fantasyDriverAssets) assert.ok(!names.includes(nameOf(asset)), nameOf(asset));
});

test('the dice of a season are independent of each other', () => {
  const game = career(), patterns = new Set(), causes = {}, buildings = {}, bad = {};
  game.facilities = { ...game.facilities, simulator: 1, windTunnel: 1, pitCrew: 0 };
  let engines = 0;
  for (let id = 0; id < 1200; id++) {
    game.careerSaveId = `career-${id}`;
    patterns.add([2027, 2028, 2029, 2030, 2031].map(year => { game.seasonYear = year; return +game.rareStoryDue('rare-star'); }).join(''));
    const poor = [2027, 2028, 2029, 2030].filter(year => { game.seasonYear = year; return game.ownerBadYear(); }).length; bad[poor] = 1;
    game.seasonYear = 2027;
    if (game.rareStoryDue('rare-engine')) { engines++; const { cause } = game.rareStoryStart('rare-engine'); causes[cause] = (causes[cause] ?? 0) + 1; }
    if (game.rareStoryDue('rare-fire')) { const { about } = game.rareStoryStart('rare-fire'); buildings[about] = (buildings[about] ?? 0) + 1; }
  }
  assert.equal(patterns.size, 32); assert.ok(Object.keys(bad).length > 2, 'not one bad year in every four');
  assert.ok(engines > 150 && engines < 260, `${engines}`);
  for (const [first, second] of [[causes.focus, causes.costs], [buildings.simulator, buildings.windTunnel]]) assert.ok(first > 50 && second > 50, `${first} and ${second}`);
});

test('no standard contract mail about a driver whose story decides it', () => {
  const game = career(), [driver] = game.storyDrivers(), name = nameOf(driver);
  Object.assign(game, { nextRoundMails: 0 }); game.contractState(driver).racesRemaining = 3;
  const other = game.storyDrivers()[1]; game.contractState(other).racesRemaining = 100;
  past(game, 'veteran', name, 'last'); Object.assign(game.driverAgentProfile(name), { publicLeakRisk: 90, rivalInterest: 90 }); game.driverRelation(name).loyalty = 5;
  const hash = game.hash; game.hash = text => /rival|approach|offer/.test(text) ? 0 : hash.call(game, text);
  game.generateManagementInboxEvents();
  const about = game.careerMail.filter(mail => mail.action && !mail.action.resolved && String(mail.action.targetId).startsWith(name));
  assert.deepEqual(about.map(mail => mail.action.kind), []);
});

test('a mail about contract talks stays open when the talks do not open', () => {
  const game = career(), [driver] = game.storyDrivers(), name = nameOf(driver);
  game.contractState(driver).racesRemaining = 3; past(game, 'no-renewal', name, 'good');
  for (const [kind, answer] of [['rival-driver-approach', id => game.respondToRivalDriverApproach(id, true)], ['driver-demand', id => game.respondToDriverDemand(id, 'talks')], ['driver-release-request', id => game.resolveDriverReleaseRequest(id, 'retain')], ['driver-contract-counteroffer', id => game.executeCareerMailAction(id)]]) {
    game.addCareerActionMail(`test-${kind}`, 'x', kind, 'x', { kind, targetId: name, label: 'x' });
    const mail = game.careerMail.find(item => item.eventKey === `test-${kind}`); answer(mail.id);
    assert.ok(!mail.action.resolved, kind); assert.equal(mail.action.result, undefined, kind); assert.match(game.toast, /has decided to leave/, kind);
  }
  game.driverRelationsNews = []; game.handleDriverRetentionChoice(name, 'talks'); assert.deepEqual(game.driverRelationsNews, []);
});

test('making room for the new driver does not withdraw the offer', () => {
  const { game, seat, star } = starCareer(); assert.ok(game.startStory('', 'rare-star'));
  game.toggleDriverDeparture(seat); assert.ok(mailOf(game, 'rare-star'), 'the star');
  const wish = starCareer(); assert.ok(wish.game.startStory('', 'owner-driver')); const story = wish.game.storylines.running[0];
  wish.game.toggleDriverDeparture(wish.seat); assert.ok(mailOf(wish.game, 'owner-driver'), 'the wish of the owner');
  wish.game.agentTalks.pending.push({ id: 'talk', kind: 'market', target: story.about, status: 'waiting', replyIso: '2099-01-01' });
  wish.game.closeStaleStories(); assert.ok(mailOf(wish.game, 'owner-driver'), 'you already asked him');
  wish.game.applyOwnerStory(story, 'sign', wish.game.ownerStoryFacts(story)); assert.equal(wish.game.storylines.agreements[0].met, 1, 'and that counts');
  assert.ok(star);
});

test('asking a driver who just signed with a rival counts as trying', () => {
  const game = career(), driver = rival(game);
  game.storylines.agreements.push({ type: 'sign', year: game.seasonYear, untilYear: game.seasonYear, position: 0, amount: 0, met: 0, person: driver.name });
  game.agentTalks.rivalDeals.push({ driver: driver.name, team: 'Ferrari', year: game.seasonYear + 1 });
  game.startMarketNegotiation(driver); assert.match(game.toast, /agreed to join Ferrari/); assert.equal(game.storylines.agreements[0].met, 1);
});

test('a partner who may leave does not sign a new contract', () => {
  const game = career(), deal = { ...game.sponsorContracts[0] ?? game.sponsorOffers[0], remainingRaces: 3, renewalOption: true };
  game.sponsorContracts = [deal]; game.storylines.promises.push({ person: deal.name, type: 'sponsor-result', text: 'x', year: game.seasonYear, dueRace: 99, amount: 0, status: 'open', place: 1 });
  game.toast = ''; game.resolveSponsorRenewal(deal, 'guaranteed'); assert.equal(game.sponsorContracts[0].remainingRaces, 3); assert.match(game.toast, /new contract/);
  game.negotiationFlow = null; game.beginSponsorRenewal(deal); assert.equal(game.negotiationFlow, null);
  game.addCareerActionMail('test-renewal', 'x', 'x', 'x', { kind: 'sponsor-renewal', targetId: deal.id, label: 'x' }); const mail = game.careerMail.find(item => item.eventKey === 'test-renewal');
  game.executeCareerMailAction(mail.id); assert.equal(mail.action.result, undefined);
  game.resolveSponsorRenewal(deal, 'walk-away'); assert.equal(game.sponsorContracts.length, 0, 'you may still say goodbye');
});

test('the farewell of a veteran closes the question about his option', () => {
  const game = career(), [driver] = game.storyDrivers(), name = nameOf(driver);
  game.transferChoice({ kind: 'team-option', driver: name, subject: 'Take up the option?', dueIso: '2099-01-01', options: [{ key: 'take', label: 'x' }, { key: 'lapse', label: 'y' }] }, 'x');
  const id = game.transferRules.choices[0].mailId;
  game.applyDriverStory({ id: 'x', kind: 'veteran', person: name, cause: 'age', answers: ['decide'], year: game.seasonYear, thread: [], amount: 0 }, 'last');
  assert.equal(game.transferRules.choices.length, 0); assert.ok(game.careerMail.find(mail => mail.id === id).action.resolved);
});

test('you read what a talk with your own driver really did', () => {
  const game = career(), name = nameOf(game.storyDrivers()[0]);
  game.negotiationFlow = { kind: 'driver-talk', phase: 'closing', target: name, topic: 'pressure', choice: 'listen' }; game.finishDriverTalk('reassure'); assert.match(game.toast, /damaged trust/);
  game.toast = ''; game.handleDriverRetentionChoice(name, 'defer'); assert.match(game.toast, /Rival interest/);
  game.toast = ''; game.handleDriverRetentionChoice(name, 'promise'); assert.match(game.toast, /promised/);
});

test('mail from the owner and about the team is filed under the board', () => {
  const game = career(); game.facilities.windTunnel = 2; assert.ok(game.startStory('', 'rare-fire')); assert.equal(mailOf(game, 'rare-fire').category, 'board');
  const { game: other } = starCareer(); assert.ok(other.startStory('', 'owner-driver')); assert.equal(mailOf(other, 'owner-driver').category, 'board');
});

test('the button to sign the star names the bonus that you pay now', () => {
  const { game } = starCareer(); assert.ok(game.startStory('', 'rare-star')); const option = mailOf(game, 'rare-star').action.options[0], budget = game.careerBudget;
  game.answerStory(mailOf(game, 'rare-star').id, 'sign'); const paid = budget - game.careerBudget;
  assert.ok(paid > 0); assert.ok(option.label.includes(`€${(paid / 1e6).toFixed(2)}m`), option.label);
});

test('signings and building work stay with the team you leave', () => {
  const { game, star } = starCareer(); assert.ok(game.startStory('', 'rare-star')); game.answerStory(mailOf(game, 'rare-star').id, 'sign');
  game.facilityConstruction = { simulator: { targetLevel: 1, daysRemaining: 20, startedOn: game.careerCalendarDateIso } };
  game.applyManagerTakeover({ team: 'McLaren', annualSalary: 1_000_000, years: 2, objective: 'points', previousTeam: 'Williams', acceptedYear: game.seasonYear, wasDismissed: false });
  assert.ok(!game.preContractAgreements.some(item => item.driverName === star.name && item.status === 'pending')); assert.deepEqual(Object.keys(game.facilityConstruction), []);
});

test('you cannot sign a driver for a seat with a stand-in in it', () => {
  const game = career(), free = game.careerDriverMarket.find(driver => driver.currentTeam === 'Free Agent' && game.canSignMarketDriver(driver, 0)); assert.ok(free);
  game.raceDaySubstitution = { seat: 0, originalAsset: game.fantasyDriverAssets[0] }; assert.ok(!game.canSignMarketDriver(free, 0));
});

test('a seat you promised to a junior for next season is taken', () => {
  const game = career(); game.academySuccessorForSeat = seat => seat === 0 ? { name: 'Junior Test' } : undefined;
  assert.equal(game.seatSignedForNextSeason(0), 'Junior Test'); assert.equal(game.seatSignedForNextSeason(1), '');
});
