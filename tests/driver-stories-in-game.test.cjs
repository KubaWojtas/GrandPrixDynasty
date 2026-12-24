const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { newCareer, startNextRace, saveForReal, reopen } = require('./helpers/real-game.cjs');

const plain = value => JSON.parse(JSON.stringify(value));
const nameOf = asset => asset.displayName || asset.name;
const base = newCareer('Williams', 11, 2027);
for (const asset of base.fantasyDriverAssets) base.contractState(asset).racesRemaining = 200;
for (let round = 0; round < 8; round++) { startNextRace(base, true); if (base.liveRaceActive) base.finishRace(); }
base.storylines.running = []; base.storylines.past = []; base.storylines.promises = []; base.storylines.lastStart = null;
delete base.save;
saveForReal(base);
/** The same career after eight races, with two calm drivers whose contracts run on. */
function career() {
  const game = reopen(base);
  game.save = () => {};
  for (const mail of game.careerMail) if (mail.action) mail.action.resolved = true;
  const [name, mate] = game.fantasyDriverAssets.map(nameOf);
  for (const person of [name, mate]) {
    Object.assign(game.driverRelation(person), { loyalty: 50, motivation: 60, ambition: 'stability' });
    game.driverMorale[person] = 60; game.driverCareerProfile(person).age = 27;
    Object.assign(game.driverContracts[person], { role: 'equal', racesRemaining: 200 });
  }
  for (const race of game.completedRaces) { race.raceEvents = []; for (const result of race.fantasyResults) { result.points = 0; result.status = 'Finished'; result.position = result.name === name ? 5 : 15; } }
  // They finish ahead of each other in turn.
  game.completedRaces.forEach((race, index) => { if (index % 2) for (const result of race.fantasyResults) result.position = 20 - result.position; });
  Object.assign(game.teammateRelationship(), { friction: 20 });
  game.driverContractPolitics = null;
  const level = { engine: 80, aero: 80, chassis: 80, lost: 0 };
  game.carDesigns[game.selectedCareerConstructorName] = level;
  Object.assign(game.careerUpgrades, { engine: 0, aero: 0, chassis: 0 });
  return { game, name, mate };
}
const mailOf = (game, name) => game.careerMail.find(mail => mail.id === game.storylines.running.find(story => story.person === name)?.mailId);
const wait = (game, days = 5) => { for (let i = 0; i < days; i++) { const date = new Date(`${game.careerCalendarDateIso}T12:00:00Z`); date.setUTCDate(date.getUTCDate() + 1); game.simulateCalendarDaysTo(date.toISOString().slice(0, 10)); } };
function finish(game, name, kind, answers, roll = 0) {
  assert.ok(game.startStory(name, kind), `${kind} starts`);
  for (const answer of answers) { game.storyRoll = () => roll; game.answerStory(mailOf(game, name).id, answer); wait(game); }
  return game.storylines.past.find(story => story.person === name && story.kind === kind)?.ending;
}
const ahead = (game, name, points = 20) => { game.completedRaces[0].fantasyResults.find(result => result.name === name).points = points; };
const crash = (game, name, index, how = 'after a driver incident') => { const race = game.completedRaces.at(index); race.fantasyResults.find(result => result.name === name).status = 'DNF'; race.raceEvents = [`${name} retires on lap 9 ${how}.`]; };
const quarrel = game => { game.teammateRelationship().friction = 60; const { driverA, driverB } = game.teammateRelationship(); game.completedRaces.at(-2).raceEvents = [`TEAMMATE CONTACT: ${driverA} and ${driverB} touch on lap 4 while fighting for position.`]; };
const senior = (game, name) => { game.driverCareerProfile(name).age = 36; while (game.completedRaces.length < Math.ceil(game.seasonRaceCount / 2)) game.completedRaces.push({ ...game.completedRaces[0], round: game.completedRaces.length + 1, raceEvents: [] }); };
const loyal = (game, name) => { game.driverRelation(name).loyalty = 60; game.managerEmployerStartYear = 2026; game.careerSeasonHistory = [{ year: 2026, driverLineup: [name] }]; game.carDesigns[game.selectedCareerConstructorName].aero = 70; };
/** Someone who drove here last year, without a seat now, while one of your seats comes free. */
function former(game, seatOwner) {
  const person = game.careerDriverMarket.filter(driver => driver.currentTeam === 'Free Agent').sort((a, b) => a.rating - b.rating)[0];
  game.managerEmployerStartYear = 2026; game.careerSeasonHistory = [{ year: 2026, driverLineup: [person.name] }];
  game.driverContracts[seatOwner].racesRemaining = game.racesLeftThisSeason();
  return person;
}

test('nothing happened, so no story starts', () => {
  const { game, name } = career();
  for (const kind of ['number-one', 'confidence', 'fallout', 'veteran', 'car-say', 'comeback']) assert.ok(!game.startStory(name, kind), kind);
});

test('number one: twenty points ahead starts it, nineteen does not', () => {
  const { game, name } = career();
  ahead(game, name, 19); assert.ok(!game.startStory(name, 'number-one'));
  ahead(game, name, 20); game.driverContracts[name].role = 'number-one'; assert.ok(!game.startStory(name, 'number-one'), 'he already is');
  game.driverContracts[name].role = 'equal'; game.driverContracts[name].racesRemaining = game.racesLeftThisSeason(); assert.ok(!game.startStory(name, 'number-one'), 'his contract ends');
  game.driverContracts[name].racesRemaining = 200; assert.ok(game.startStory(name, 'number-one'));
  assert.equal(mailOf(game, name).action.options.length, 4);
});

test('number one: without points the finishing order counts, from 70 percent of the races', () => {
  const { game, name, mate } = career();
  const inFront = count => game.completedRaces.forEach((race, index) => { for (const result of race.fantasyResults) result.position = (result.name === name) === (index < count) ? 5 : 15; });
  inFront(5); assert.ok(!game.startStory(name, 'number-one'), '5 of 8');
  inFront(6); ahead(game, mate, 1); assert.ok(!game.startStory(name, 'number-one'), 'his teammate has more points');
  ahead(game, mate, 0); assert.ok(game.startStory(name, 'number-one'));
  assert.match(mailOf(game, name).body, /6 of (the|our) 8/);
  assert.ok(game.storyIsAhead(name)); assert.ok(!game.storyIsAhead(mate));
});

test('number one: giving the status changes the contract and hurts his teammate', () => {
  const { game, name, mate } = career();
  ahead(game, name); game.driverContracts[mate].role = 'number-one';
  assert.equal(finish(game, name, 'number-one', ['now']), 'status');
  assert.equal(game.driverContracts[name].role, 'number-one');
  assert.equal(game.driverContracts[mate].role, 'equal');
  assert.ok(game.driverMoraleValue(mate) < 60);
});

test('number one: a refusal can make him angry, and rival teams hear about it', () => {
  const { game, name } = career();
  ahead(game, name); const interest = game.driverAgentProfile(name).rivalInterest;
  assert.equal(finish(game, name, 'number-one', ['no'], 99), 'angry');
  assert.ok(game.driverAgentProfile(name).rivalInterest > interest);
  assert.ok(game.driverMoraleValue(name) < 60);
});

test('number one promise: after six races the points decide, and then you have one race', () => {
  const promised = () => { const item = career(); ahead(item.game, item.name); assert.equal(finish(item.game, item.name, 'number-one', ['promise']), 'promise'); const [promise] = item.game.storyPromisesFor(item.name); assert.equal(promise.type, 'lead'); item.game.hash = () => 1; return { ...item, promise }; };
  const races = (game, count) => { for (let i = 0; i < count; i++) game.updateStoriesAfterRace(); };
  const broken = promised();
  races(broken.game, 5); const before = broken.game.careerMail.length;
  races(broken.game, 1); assert.equal(broken.promise.status, 'open'); assert.equal(broken.game.careerMail.length, before + 1, 'he reminds you');
  assert.match(broken.game.careerMail[0].body, /driver page/);
  races(broken.game, 1); assert.equal(broken.promise.status, 'broken');
  const kept = promised();
  races(kept.game, 6); kept.game.giveNumberOne(kept.name);
  assert.equal(kept.promise.status, 'kept'); assert.equal(kept.game.driverContracts[kept.name].role, 'number-one');
  const lapsed = promised();
  ahead(lapsed.game, lapsed.name, 0); ahead(lapsed.game, lapsed.mate, 5);
  races(lapsed.game, 6); assert.equal(lapsed.game.storyPromisesFor(lapsed.name).length, 0, 'he is no longer ahead');
  assert.equal(lapsed.game.careerMail[0].sender, lapsed.name);
});

test('confidence: a crash in the last four races and low morale start it, engine failures do not', () => {
  const { game, name } = career();
  game.driverMorale[name] = 49; crash(game, name, -5); assert.ok(!game.startStory(name, 'confidence'), 'too long ago');
  crash(game, name, -2, 'with an engine failure'); assert.ok(!game.startStory(name, 'confidence'), 'not his crash');
  crash(game, name, -4); game.driverMorale[name] = 50; assert.ok(!game.startStory(name, 'confidence'), 'he is fine');
  game.driverMorale[name] = 49; assert.ok(game.startStory(name, 'confidence'));
});

test('confidence: the endings move his morale and the simulator costs money', () => {
  const play = (answer, roll) => { const { game, name } = career(); game.careerBudget = 50_000_000; game.driverMorale[name] = 40; crash(game, name, -1); crash(game, name, -2); const ending = finish(game, name, 'confidence', [answer], roll); return { ending, morale: game.driverMoraleValue(name), spent: 50_000_000 - game.careerBudget }; };
  const back = play('simulator', 0), worse = play('time', 99);
  assert.equal(back.ending, 'back'); assert.ok(back.morale >= 50); assert.equal(back.spent, 250_000);
  assert.equal(worse.ending, 'worse'); assert.ok(worse.morale < 40); assert.equal(worse.spent, 0);
});

test('fallout: friction and contact start it, and the endings move the friction', () => {
  const calm = career(); calm.game.teammateRelationship().friction = 90; assert.ok(!calm.game.startStory(calm.name, 'fallout'), 'nothing happened on track');
  const low = career(); quarrel(low.game); low.game.teammateRelationship().friction = 59; assert.ok(!low.game.startStory(low.name, 'fallout'));
  const play = roll => { const { game, name, mate } = career(); quarrel(game); const loyalty = game.driverRelation(mate).loyalty; const ending = finish(game, name, 'fallout', ['together'], roll); return { ending, friction: game.teammateRelationship().friction, trust: game.driverRelation(mate).loyalty - loyalty }; };
  assert.deepEqual([play(0).ending, play(99).ending], ['peace', 'worse']);
  assert.ok(play(0).friction <= 30); assert.ok(play(99).friction > 60); assert.ok(play(99).trust < 0);
});

test('veteran: only an older driver in the second half of the season', () => {
  const { game, name } = career();
  game.driverCareerProfile(name).age = 36; assert.ok(!game.startStory(name, 'veteran'), 'too early in the season');
  senior(game, name); game.driverCareerProfile(name).age = 35; assert.ok(!game.startStory(name, 'veteran'));
  game.driverRelation(name).motivation = 40; assert.ok(game.startStory(name, 'veteran'), 'younger, but tired of it');
});

test('veteran: his last season frees the seat, and he retires in the winter', () => {
  const { game, name } = career();
  senior(game, name);
  assert.equal(finish(game, name, 'veteran', ['decide'], 99), 'last');
  const driver = game.fantasyDriverAssets.find(asset => nameOf(asset) === name);
  assert.ok(game.departureAccepted(driver)); assert.equal(game.contractState(driver).racesRemaining, game.racesLeftThisSeason());
  assert.match(game.storyTalkBlock(name), /end his career/);
  game.toggleDriverDeparture(driver); assert.ok(game.departureAccepted(driver), 'it is final');
  // A free agent you signed for the seat must not be used up as the emergency replacement.
  const best = game.careerDriverMarket.filter(item => item.currentTeam === 'Free Agent').sort((a, b) => b.rating - a.rating)[0];
  game.preContractAgreements = [{ status: 'pending', driverName: best.name, driverId: best.id, seat: game.fantasyDriverAssets.indexOf(driver), effectiveYear: game.seasonYear + 1 }];
  game.processDriverCareerYear();
  assert.ok(game.driverCareerProfile(name).retired);
  assert.ok(!game.fantasyDriverAssets.some(asset => [name, best.name].includes(nameOf(asset))));
});

test('veteran: when he goes on he does not retire this winter, whatever the dice say', () => {
  const { game, name } = career();
  senior(game, name);
  assert.equal(finish(game, name, 'veteran', ['stay'], 0), 'stays');
  game.driverCareerProfile(name).age = 60;
  const hash = game.hash; game.hash = text => /career-choice|career-ending-injury/.test(text) && text.includes(name) ? 0 : hash.call(game, text);
  game.processDriverCareerYear();
  assert.ok(!game.driverCareerProfile(name).retired);
});

test('a say in the car: a loyal driver, a full season and one weak area', () => {
  const { game, name } = career();
  loyal(game, name); game.driverRelation(name).loyalty = 59; assert.ok(!game.startStory(name, 'car-say'));
  loyal(game, name); game.careerSeasonHistory = []; assert.ok(!game.startStory(name, 'car-say'), 'he is new');
  loyal(game, name); game.careerUpgrades.aero = 5; assert.ok(!game.startStory(name, 'car-say'), 'no upgrade is left there');
  game.careerUpgrades.aero = 0;
  assert.equal(finish(game, name, 'car-say', ['promise']), 'promise');
  const [promise] = game.storyPromisesFor(name);
  assert.equal(promise.area, 'aero');
  game.storyPartFitted('engine'); assert.equal(promise.status, 'open', 'not the part he asked for');
  game.storyPartFitted('aero'); assert.equal(promise.status, 'kept');
});

test('a say in the car: heard or not moves his motivation', () => {
  const play = roll => { const { game, name } = career(); loyal(game, name); finish(game, name, 'car-say', ['work'], roll); return game.driverRelation(name).motivation; };
  assert.ok(play(0) > 60); assert.ok(play(99) < 60);
});

test('comeback: a former driver without a seat writes when you have one', () => {
  const full = career(), away = former(full.game, full.name); full.game.driverContracts[full.name].racesRemaining = 200;
  assert.ok(!full.game.startStory(away.name, 'comeback'), 'no seat comes free');
  const angry = career(), bitter = former(angry.game, angry.name);
  angry.game.storylines.past.push({ kind: 'no-renewal', person: bitter.name, cause: 'car', year: 2026, answers: [], ending: 'angry' });
  assert.ok(!angry.game.startStory(bitter.name, 'comeback'), 'he left angry');
  const { game, name } = career(), person = former(game, name), price = person.annualSalary;
  assert.ok(game.formerDrivers().includes(person.name));
  assert.equal(finish(game, person.name, 'comeback', ['ask', 'invite']), 'open');
  assert.ok(person.annualSalary < price);
  assert.equal(game.storyTalkBlock(person.name), '');
  assert.equal(game.marketDriverRefusal(person, 0), '');
  assert.ok(!game.fantasyDriverAssets.some(asset => nameOf(asset) === person.name), 'you still make the offer');
});

test('comeback: he asks less when you kept your promises, and stops waiting after silence', () => {
  const price = kept => { const { game, name } = career(), person = former(game, name), before = person.annualSalary; if (kept) game.recordDriverMemory(person.name, 'promise-kept', 'You kept your promise.', 'positive'); finish(game, person.name, 'comeback', ['invite']); return person.annualSalary / before; };
  assert.ok(price(true) < price(false));
  const { game, name } = career(), person = former(game, name);
  assert.equal(finish(game, person.name, 'comeback', ['wait'], 99), 'elsewhere');
  assert.match(game.agentTalkBlock(person.name), /another direction/);
});

test('a story ends quietly when its reason is gone', () => {
  const ends = (setup, change) => { const item = career(); const person = setup(item); assert.ok(item.game.startStory(person, item.kind)); change(item, person); item.game.closeStaleStories(); assert.equal(item.game.storylines.running.length, 0, item.kind); };
  ends(item => { item.kind = 'number-one'; ahead(item.game, item.name); return item.name; }, item => { item.game.driverContracts[item.name].role = 'number-one'; });
  ends(item => { item.kind = 'fallout'; quarrel(item.game); return item.name; }, item => { const other = item.game.fantasyDriverAssets.find(asset => nameOf(asset) === item.mate); other.name = other.displayName = 'Somebody Else'; });
  ends(item => { item.kind = 'comeback'; return former(item.game, item.name).name; }, item => { item.game.driverContracts[item.name].racesRemaining = 200; });
});

test('only contract stories stop contract talks', () => {
  const { game, name } = career();
  ahead(game, name); game.startStory(name, 'number-one');
  assert.equal(game.storyTalkBlock(name), '');
});

test('after a race the story that was used least goes first', () => {
  const { game, name } = career();
  ahead(game, name); quarrel(game);
  game.storylines.races = 100; game.storylines.past = [{ kind: 'number-one', person: 'Somebody', cause: 'points', year: 2010, answers: [], ending: 'accepts' }];
  game.startCarStory = () => false; game.ownerBadYear = () => false;
  const hash = game.hash; game.hash = text => text.endsWith('|start') ? 0 : hash.call(game, text);
  game.updateStoriesAfterRace();
  assert.equal(game.storylines.running[0].kind, 'fallout');
});

test('the stories survive saving, with the teammate and the part they are about', () => {
  const { game, name, mate } = career();
  quarrel(game); game.startStory(name, 'fallout');
  game.storylines.promises.push({ person: name, type: 'lead', text: 'x', year: 2027, dueRace: 14, amount: 0, status: 'open' }, { person: name, type: 'upgrade', area: 'aero', text: 'y', year: 2027, dueRace: 14, amount: 0, status: 'open' });
  const before = plain(game.storylines);
  delete game.save; saveForReal(game);
  const again = reopen(game);
  saveForReal(base);
  assert.deepEqual(plain(again.storylines), before);
  assert.equal(again.storylines.running[0].other, mate);
});

test('the driver page names every finished story and has a button for number one status', () => {
  const { game, name } = career();
  ahead(game, name); finish(game, name, 'number-one', ['equal'], 0);
  const [story] = game.finishedStoriesFor(name);
  assert.equal(story.title, 'He accepted that he is not the number one');
  assert.equal(story.reason, 'He asked for number one status.');
  assert.match(fs.readFileSync('src/app/pages/drivers-page.component.html', 'utf8'), /\*ngIf="promise\.type === 'lead' && promise\.status === 'open'" \(click\)="g\.giveNumberOne\(name\)"/);
});

const lastSeason = item => { senior(item.game, item.name); assert.equal(finish(item.game, item.name, 'veteran', ['decide'], 99), 'last'); return item.game.fantasyDriverAssets.find(asset => nameOf(asset) === item.name); };

test('a junior you planned for the seat of a retiring veteran really gets it', () => {
  const item = career(), { game, name } = item, driver = lastSeason(item), seat = game.fantasyDriverAssets.indexOf(driver);
  const junior = { ...game.academyProspects[0], id: 'junior', name: 'Junior Example', age: 19, rating: 75, potential: 85, academySeasons: 2, recruitedYear: game.seasonYear, promotionPlan: { seat, effectiveYear: game.seasonYear + 1 } };
  game.academyRoster = [junior]; game.academyPathwayReadiness = () => 90;
  while (game.completedRaces.length < game.seasonRaceCount) game.completedRaces.push({ ...game.completedRaces[0], round: game.completedRaces.length + 1 });
  game.careerBudget = 200_000_000; game.boardConfidence = 80; game.pendingDepartmentDispute = null;
  const year = game.seasonYear;
  if (!game.offseasonActive) game.beginCareerOffseason();
  game.startNewYear();
  assert.equal(game.seasonYear, year + 1, game.toast);
  const seats = game.fantasyDriverAssets.map(nameOf);
  assert.ok(seats.includes('Junior Example'), seats.join());
  assert.ok(!seats.includes(name));
  assert.ok(!game.careerDriverMarket.some(entry => entry.name === name), 'he is not on the market');
});

test('a veteran does not think about stopping while his contract is on the table', () => {
  const open = [
    game => game.agentTalks.pending.push({ id: 'x', kind: 'contract', target: 'NAME', status: 'waiting', replyIso: '2027-12-01' }),
    game => game.addCareerActionMail('star', 'Sporting director', 'x', 'y', { kind: 'star-retention-choice', targetId: 'NAME', label: 'z' }),
    game => game.transferRules.choices.push({ id: 'c', kind: 'team-option', driver: 'NAME', subject: 'x', dueIso: '2027-12-01', options: [] }),
  ];
  for (const add of open) {
    const { game, name } = career(); senior(game, name);
    add(game); for (const talk of game.agentTalks.pending) talk.target = name; for (const choice of game.transferRules.choices) choice.driver = name; for (const mail of game.careerMail) if (mail.action?.targetId === 'NAME') mail.action.targetId = name;
    assert.ok(!game.startStory(name, 'veteran'));
  }
});

test('his last season closes everything about his contract and stops rival offers', () => {
  const item = career(), { game, name } = item;
  senior(game, name); game.startStory(name, 'veteran');
  game.addCareerActionMail('star', 'Sporting director', 'x', 'y', { kind: 'star-retention-choice', targetId: name, label: 'z' });
  const mail = game.careerMail[0]; game.addStoryPromise(name, 'pay', 'A contract of at least €9m a year', 9_000_000);
  game.driverContracts[name].contractOption = 'team';
  game.storyRoll = () => 99; game.answerStory(mailOf(game, name).id, 'decide'); wait(game);
  assert.equal(game.veteranDecision(name), 'last');
  assert.ok(mail.action.resolved); assert.equal(game.driverContracts[name].contractOption, 'none');
  assert.equal(game.storyPromisesFor(name).filter(promise => promise.status === 'open').length, 0);
  let offers = 0; game.offerToMatch = () => offers++; game.driversLeavingAfterSeason = () => game.fantasyDriverAssets.filter(asset => nameOf(asset) === name); game.departureAccepted = () => false; game.hash = () => 0;
  game.checkRivalOffersForYourDrivers();
  assert.equal(offers, 0);
});

test('number one status that you take back counts as a broken promise', () => {
  for (const how of ['now', 'promise']) {
    const { game, name } = career();
    ahead(game, name); finish(game, name, 'number-one', [how]); if (how === 'promise') game.giveNumberOne(name);
    const trust = game.driverRelation(name).loyalty;
    assert.equal(game.driverContractPolitics.favouredDriver, name);
    game.resolveDriverContractPolitics('equalise');
    assert.equal(game.driverContracts[name].role, 'equal');
    assert.equal(game.storyPromisesFor(name)[0].status, 'broken', how);
    assert.ok(game.driverRelation(name).loyalty <= trust - 10);
    assert.equal(game.careerMail.filter(mail => mail.sender === name && /promise|word|agreement/i.test(mail.body)).length > 0, true);
  }
});

test('a politics conflict about his teammate does not outlive the new number one', () => {
  const { game, name, mate } = career();
  game.driverContracts[mate].role = 'number-one'; game.triggerDriverContractPolitics(mate);
  assert.equal(game.driverContractPolitics.favouredDriver, mate);
  game.giveNumberOne(name);
  assert.equal(game.driverContractPolitics.favouredDriver, name);
});

test('the lead counts the whole championship, also points a new teammate scored elsewhere', () => {
  const { game, name, mate } = career();
  ahead(game, name, 20);
  const points = game.ownDriverPoints; game.ownDriverPoints = person => person === mate ? 135 : points.call(game, person);
  assert.ok(!game.startStory(name, 'number-one')); assert.ok(!game.storyIsAhead(name));
});

test('an injured driver does not write about his confidence', () => {
  const { game, name } = career();
  game.driverMorale[name] = 40; crash(game, name, -1);
  game.driverHealthStatuses[name] = { severity: 'major', roundsRemaining: 4 };
  assert.ok(!game.startStory(name, 'confidence'));
});

test('comeback ends or stays away when he has other business', () => {
  const start = () => { const { game, name } = career(), person = former(game, name); return { game, name, person }; };
  const deal = start(); assert.ok(deal.game.startStory(deal.person.name, 'comeback'));
  deal.game.agentTalks.rivalDeals.push({ driver: deal.person.name, team: 'Ferrari', year: deal.game.seasonYear + 1 });
  deal.game.closeStaleStories(); assert.equal(deal.game.storylines.running.length, 0, 'he signed with a rival');
  const signed = start(); signed.game.startStory(signed.person.name, 'comeback');
  signed.game.preContractAgreements.push({ status: 'pending', driverName: signed.person.name, seat: 1, effectiveYear: signed.game.seasonYear + 1 });
  signed.game.closeStaleStories(); assert.equal(signed.game.storylines.running.length, 0, 'he signed with you');
  const talking = start(); talking.game.marketNegotiationDriverId = talking.person.id; assert.ok(!talking.game.startStory(talking.person.name, 'comeback'), 'you are already talking');
  const recent = start(); recent.game.completedRaces[0].fantasyResults.push({ name: recent.person.name, position: 9, points: 0, status: 'Finished' }); assert.ok(!recent.game.startStory(recent.person.name, 'comeback'), 'he raced for you this season');
  const cold = start(); cold.game.driverRelation(cold.person.name).loyalty = 34; assert.ok(!cold.game.startStory(cold.person.name, 'comeback'), 'he does not trust you');
});

test('a part fitted while he reads your promise counts', () => {
  const { game, name } = career();
  loyal(game, name); game.startStory(name, 'car-say'); game.answerStory(mailOf(game, name).id, 'promise');
  game.storyPartFitted('aero'); wait(game);
  assert.equal(game.storyPromisesFor(name)[0].status, 'kept');
});
