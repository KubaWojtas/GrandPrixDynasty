const test = require('node:test');
const assert = require('node:assert/strict');
const { newCareer, startNextRace, saveForReal, reopen } = require('./helpers/real-game.cjs');

const base = newCareer('Williams', 11, 2027);
for (const asset of base.fantasyDriverAssets) base.contractState(asset).racesRemaining = 200;
base.startStaffStory = () => false;
for (let round = 0; round < 6; round++) startNextRace(base, true);
Object.assign(base.storylines, { running: [], past: [], promises: [], effects: [], lastStart: null });
delete base.save; delete base.startStaffStory;
saveForReal(base);

const ROLES = ['technicalDirector', 'raceEngineer', 'sportingDirector'];
/** The same career after six races, with staff who are content and work well together. */
function career() {
  const game = reopen(base);
  game.save = () => {};
  Object.assign(game, { careerBudget: 60_000_000, boardConfidence: 80, boardSeasonGoal: 'top10', careerSeasonHistory: [], managerEmployerStartYear: game.seasonYear, staffCareerMoves: [], staffCareerMoveHistory: [] });
  for (const mail of game.careerMail) if (mail.action) mail.action.resolved = true;
  game.departmentDisputes = []; game.maybeGenerateDepartmentDispute = () => {};
  for (const role of ROLES) {
    Object.assign(game.staffRelationship(role), { trust: 70, confidence: 65, friction: 10 });
    Object.assign(game.staffLongTermState(role), { yearsAtTeam: 0, loyalty: 60 });
    Object.assign(game.staffProteges.find(item => item.role === role), { rating: 58, trainingYear: undefined, since: game.seasonYear });
  }
  for (const pair of game.staffPairChemistrySummary()) Object.assign(pair, { cooperation: 80, friction: 5 });
  return game;
}
const running = (game, kind) => game.storylines.running.find(story => story.kind === kind);
const mailOf = (game, kind) => game.careerMail.find(mail => mail.id === running(game, kind)?.mailId);
const ended = (game, kind) => game.storylines.past.find(story => story.kind === kind)?.ending;
const options = (game, kind) => mailOf(game, kind).action.options.map(item => item.key);
const day = game => { const date = new Date(`${game.careerCalendarDateIso}T12:00:00Z`); date.setUTCDate(date.getUTCDate() + 1); game.simulateCalendarDaysTo(date.toISOString().slice(0, 10)); };
const wait = (game, days = 5) => { for (let i = 0; i < days; i++) day(game); };
const answer = (game, kind, key) => game.answerStory(mailOf(game, kind).id, key);
/** Counts races without driving them. */
const races = (game, count) => { for (let i = 0; i < count; i++) { game.completedRaces.push({ ...game.completedRaces.at(-1), round: game.completedRaces.length + 1 }); game.storylines.races++; } game.storylines.effects = game.activeStoryEffects(); };
function finish(game, kind, answers, roll = 0) {
  assert.ok(game.startStory('', kind), `${kind} starts`);
  game.storyRoll = () => roll;
  for (const key of answers) { answer(game, kind, key); wait(game); }
  return ended(game, kind);
}
const KINDS = ['staff-offer', 'staff-clash', 'staff-talent', 'staff-burnout'];
const td = game => game.staffRoster.technicalDirector;
const trust = (game, role) => game.staffRelationship(role).trust;
const assistant = (game, role) => game.staffProteges.find(item => item.role === role);

const wanted = () => { const game = career(); game.staffLongTermState('technicalDirector').yearsAtTeam = 3; return game; };
const clash = () => { const game = career(); Object.assign(game.staffPairRelationship('technicalDirector', 'raceEngineer'), { cooperation: 30, friction: 40 }); return game; };
const talent = () => { const game = career(); assistant(game, 'raceEngineer').rating = game.staffRoster.raceEngineer.rating - 4; return game; };
const tired = () => { const game = career(); game.staffLongTermState('raceEngineer').yearsAtTeam = 1; game.staffRelationship('raceEngineer').friction = 55; return game; };

test('nothing is wrong, so the staff write nothing', () => { const game = career(); for (const kind of KINDS) assert.ok(!game.startStory('', kind), kind); });

test('offer: matching costs a bonus and a higher salary', () => {
  const game = wanted(), person = td(game), salary = person.annualSalary, budget = game.careerBudget;
  assert.ok(game.startStory('', 'staff-offer')); assert.equal(running(game, 'staff-offer').person, person.name); assert.equal(mailOf(game, 'staff-offer').category, 'staff');
  answer(game, 'staff-offer', 'match'); assert.ok(game.careerBudget < budget); wait(game);
  assert.equal(ended(game, 'staff-offer'), 'matched'); assert.ok(td(game).annualSalary > salary);
  const poor = wanted(); poor.startStory('', 'staff-offer'); poor.careerBudget = 0; answer(poor, 'staff-offer', 'match'); assert.equal(running(poor, 'staff-offer').waitingFor, 'you'); assert.ok(poor.toast);
});

test('offer: letting go, or silence, makes the job vacant and names the rival', () => {
  for (const key of ['release', 'silence']) {
    const game = wanted(), person = td(game); game.startStory('', 'staff-offer'); const rival = running(game, 'staff-offer').other;
    if (key === 'silence') game.storyIgnored(mailOf(game, 'staff-offer')); else answer(game, 'staff-offer', key);
    wait(game); assert.equal(ended(game, 'staff-offer'), 'leaves'); assert.equal(td(game), undefined);
    assert.equal(game.staffCareerRecords.find(item => item.id === person.id).team, rival); assert.ok(assistant(game, 'technicalDirector'));
  }
});

test('offer: asking brings the real wish, and a promise that can be kept or broken', () => {
  for (const kept of [true, false]) {
    const game = wanted(); game.staffRelationship('technicalDirector').trust = 50; const name = td(game).name;
    game.startStory('', 'staff-offer'); assert.equal(running(game, 'staff-offer').cause, 'trust'); game.storyRoll = () => 0;
    answer(game, 'staff-offer', 'ask'); wait(game); assert.deepEqual(options(game, 'staff-offer'), ['promise-say', 'match', 'refuse']);
    answer(game, 'staff-offer', 'promise-say'); wait(game); assert.equal(ended(game, 'staff-offer'), 'promised');
    const promise = game.storylines.promises[0]; assert.equal(promise.person, name); assert.equal(promise.type, 'say'); assert.equal(game.openStaffPromises(name).length, 1);
    game.closeStaleStories(); assert.equal(game.storylines.promises.length, 1, 'a promise to staff stays');
    const before = trust(game, 'technicalDirector');
    if (kept) game.resolveStaffPolitics('technicalDirector', 'back'); else { game.storylines.races = promise.dueRace; game.updateStoriesAfterRace(); }
    assert.equal(promise.status, kept ? 'kept' : 'broken'); assert.ok(kept ? trust(game, 'technicalDirector') > before : trust(game, 'technicalDirector') < before);
  }
});

test('offer: a broken promise makes the next offer more expensive', () => {
  const game = wanted(), cost = () => game.staffStoryFacts({ kind: 'staff-offer', person: td(game).name, about: 'technicalDirector', other: 'X', amount: 3_000_000, answers: [] }).bonus, before = cost();
  game.storylines.promises.push({ person: td(game).name, type: 'say', text: 'x', year: 2027, dueRace: 1, amount: 0, status: 'broken' }); assert.ok(cost() > before);
});

test('offer: the game never shows the same offer twice', () => {
  const game = career(); game.staffRoster.raceEngineer.rating = 95; game.hash = () => 0;
  game.evaluateStaffOutsideInterest(6); assert.ok(running(game, 'staff-offer')); assert.equal(game.staffCareerMoves.length, 0);
  game.evaluateStaffOutsideInterest(7); assert.equal(game.staffCareerMoves.length, 0);
  const busy = career(); busy.staffRoster.raceEngineer.rating = 95; busy.hash = () => 0; busy.storylines.lastStart = busy.storylines.races;
  busy.evaluateStaffOutsideInterest(6); assert.equal(busy.staffCareerMoves.length, 1, 'without a story it works as before'); busy.storylines.lastStart = null;
  busy.staffLongTermState('raceEngineer').yearsAtTeam = 3; assert.ok(!busy.startStory('', 'staff-offer'));
});

test('clash: every answer changes who trusts you and how they work together', () => {
  const play = (key, roll) => {
    const game = clash(); game.startStory('', 'staff-clash'); const story = running(game, 'staff-clash'), other = ROLES.find(role => role !== story.about && game.staffRoster[role].name === story.other), pair = game.staffPairRelationship(story.about, other), old = pair.cooperation;
    game.storyRoll = () => roll; answer(game, 'staff-clash', key); wait(game);
    return { ending: ended(game, 'staff-clash'), mine: trust(game, story.about), other: trust(game, other), cooperation: pair.cooperation, old };
  };
  const support = play('support', 0); assert.equal(support.ending, 'backed'); assert.ok(support.mine > 70 && support.other < 70);
  const other = play('other', 0); assert.equal(other.ending, 'betrayed'); assert.ok(other.mine < 70 && other.other > 70);
  const peace = play('table', 0); assert.equal(peace.ending, 'peace'); assert.ok(peace.cooperation >= 60);
  const cold = play('table', 99); assert.equal(cold.ending, 'cold'); assert.ok(cold.cooperation < cold.old && cold.mine < 70);
  assert.equal(play('leave', 99).ending, 'cold');
});
test('clash: not while a department dispute is open', () => { const game = clash(); game.departmentDisputes = [{ id: 'x', resolved: false }]; assert.ok(!game.startStory('', 'staff-clash')); });

test('talent: promoted at once, with the costs of a promotion', () => {
  const game = talent(), young = assistant(game, 'raceEngineer'), budget = game.careerBudget;
  assert.equal(finish(game, 'staff-talent', ['promote']), 'promoted'); assert.equal(game.staffRoster.raceEngineer.name, young.name); assert.ok(game.careerBudget < budget);
  assert.ok(assistant(game, 'raceEngineer') && assistant(game, 'raceEngineer').id !== young.id, 'somebody new learns the job');
});

test('talent: a trial of five races, a report, and your choice', () => {
  for (const [key, ending] of [['keep', 'promoted'], ['back', 'back']]) {
    const game = talent(), young = assistant(game, 'raceEngineer'), boss = game.staffRoster.raceEngineer, before = trust(game, 'raceEngineer');
    game.startStory('', 'staff-talent'); answer(game, 'staff-talent', 'trial');
    assert.equal(game.staffEffectiveRating('raceEngineer'), Math.max(60, young.rating)); assert.ok(trust(game, 'raceEngineer') < before); assert.match(game.staffStoryNotes('raceEngineer').join(), /5 more races/);
    wait(game); assert.equal(running(game, 'staff-talent').waitingFor, 'them', 'no report before the trial is over');
    races(game, 5); assert.equal(game.staffStandIn('raceEngineer'), null); wait(game, 2);
    assert.deepEqual(options(game, 'staff-talent'), ['keep', 'back']); answer(game, 'staff-talent', key); wait(game);
    assert.equal(ended(game, 'staff-talent'), ending); assert.equal(game.staffRoster.raceEngineer.name, key === 'keep' ? young.name : boss.name);
  }
});

test('talent: a training promise is kept by training, and breaking it costs you the assistant', () => {
  for (const kept of [true, false]) {
    const game = talent(), young = assistant(game, 'raceEngineer'); assert.equal(finish(game, 'staff-talent', ['training']), 'learning');
    const promise = game.storylines.promises[0]; assert.equal(promise.type, 'training');
    if (kept) game.trainStaffProtege(young.id); else { game.storylines.races = promise.dueRace; game.updateStoriesAfterRace(); }
    assert.equal(promise.status, kept ? 'kept' : 'broken'); assert.equal(game.staffProteges.some(item => item.name === young.name), kept);
  }
  const early = talent(); early.startStory('', 'staff-talent'); answer(early, 'staff-talent', 'training'); early.trainStaffProtege(assistant(early, 'raceEngineer').id); wait(early); assert.equal(early.storylines.promises[0].status, 'kept');
  const trained = talent(); assistant(trained, 'raceEngineer').trainingYear = trained.seasonYear; trained.startStory('', 'staff-talent'); assert.ok(!options(trained, 'staff-talent').includes('training'));
});

test('talent: who gets nothing may leave, and does not come back after a reload', () => {
  const game = talent(), young = assistant(game, 'raceEngineer'); assert.equal(finish(game, 'staff-talent', ['patience'], 0), 'gone');
  assert.ok(!game.staffProteges.some(item => item.name === young.name)); assert.ok(assistant(game, 'raceEngineer'));
  delete game.save; saveForReal(game); const again = reopen(game); saveForReal(base); assert.ok(!again.staffProteges.some(item => item.name === young.name));
  assert.equal(finish(talent(), 'staff-talent', ['patience'], 99), 'waits');
});

test('talent: two seasons without training is a reason too', () => { const game = career(); assistant(game, 'raceEngineer').since = game.seasonYear - 2; assert.ok(game.startStory('', 'staff-talent')); assert.equal(running(game, 'staff-talent').cause, 'waiting'); });

test('burnout: rest, help, or going on', () => {
  const rest = tired(); rest.startStory('', 'staff-burnout'); assert.equal(running(rest, 'staff-burnout').about, 'raceEngineer'); answer(rest, 'staff-burnout', 'rest');
  assert.ok(rest.staffStandIn('raceEngineer')); wait(rest); assert.ok(running(rest, 'staff-burnout')); races(rest, 6); const before = trust(rest, 'raceEngineer'); wait(rest, 2);
  assert.equal(ended(rest, 'staff-burnout'), 'rested'); assert.ok(trust(rest, 'raceEngineer') > before);
  const help = tired(), budget = help.careerBudget; assert.equal(finish(help, 'staff-burnout', ['help']), 'helped'); assert.ok(help.careerBudget < budget);
  const collapse = tired(); collapse.staffRoster.raceEngineer.rating = 80; const strong = collapse.staffEffectiveRating('raceEngineer');
  assert.equal(finish(collapse, 'staff-burnout', ['go-on'], 0), 'collapse'); assert.ok(collapse.staffEffectiveRating('raceEngineer') <= strong - 4); assert.match(collapse.staffStoryNotes('raceEngineer').join(), /rest of the season/);
  collapse.seasonYear++; assert.equal(collapse.staffStoryNotes('raceEngineer').length, 0);
  assert.equal(finish(tired(), 'staff-burnout', ['go-on'], 99), 'holds');
});

test('burnout: a season below the objective, or a big fall, is hard', () => {
  for (const [places, starts] of [[[8, 11], true], [[4, 8], true], [[8, 10], false]]) {
    const game = career(); game.managerEmployerStartYear = game.seasonYear - 2; game.staffLongTermState('raceEngineer').yearsAtTeam = 1;
    game.boardPoorSeasons = places.at(-1) > 10 ? 1 : 0; game.careerSeasonHistory = places.map((finalPosition, index) => ({ year: game.seasonYear - 2 + index, finalPosition }));
    assert.equal(game.startStory('', 'staff-burnout'), starts, places.join());
  }
});

test('burnout: a colleague writes when the person does not trust you', () => {
  const game = tired(); game.staffRelationship('raceEngineer').trust = 30; game.startStory('', 'staff-burnout');
  const story = running(game, 'staff-burnout'), mail = mailOf(game, 'staff-burnout'); assert.notEqual(mail.sender, story.person); assert.ok(mail.body.includes(story.person));
});

test('somebody who is replaced in the middle ends the story and the trial', () => {
  const game = talent(); game.startStory('', 'staff-talent'); answer(game, 'staff-talent', 'trial');
  game.staffRoster.raceEngineer = { ...game.staffRoster.raceEngineer, id: 'new', name: 'New Person', rating: 90 }; day(game);
  assert.equal(ended(game, 'staff-talent'), 'cut-short'); assert.ok(game.staffEffectiveRating('raceEngineer') > 80);
});

test('nothing changes hands during a race weekend', () => {
  const game = talent(); game.startStory('', 'staff-talent'); game.qualifyingRound = game.nextRound; answer(game, 'staff-talent', 'trial');
  assert.equal(game.staffStandIn('raceEngineer'), null); assert.equal(running(game, 'staff-talent').waitingFor, 'you'); assert.ok(game.toast);
});

test('a trial and a promise survive a reload', () => {
  const game = talent(); game.startStory('', 'staff-talent'); answer(game, 'staff-talent', 'trial'); game.addStoryPromise(td(game).name, 'say', 'More say', 0);
  delete game.save; saveForReal(game); const again = reopen(game); saveForReal(base);
  assert.equal(again.staffStandIn('raceEngineer')?.name, assistant(game, 'raceEngineer').name); assert.equal(again.storylines.promises[0].type, 'say'); assert.equal(assistant(again, 'raceEngineer').since, assistant(game, 'raceEngineer').since);
});

test('the winter ends a trial and a lower rating', () => {
  const game = talent(); game.startStory('', 'staff-talent'); answer(game, 'staff-talent', 'trial'); game.seasonYear++; game.closeStaleStories();
  assert.equal(game.staffStandIn('raceEngineer'), null); assert.equal(ended(game, 'staff-talent'), 'cut-short');
});

/** Somebody else gets the job, through the game's own hiring. */
const hire = (game, role, rating = 90) => { const offer = { ...game.staffOffers.find(item => item.role === role), id: `hire-${role}`, name: 'New Person', rating }; game.staffOffers.push(offer); game.hireStaff(offer); assert.equal(game.staffRoster[role].name, 'New Person'); };

test('clash: it is over when the other person is replaced', () => {
  const game = clash(); game.startStory('', 'staff-clash'); const other = ROLES.find(role => role !== running(game, 'staff-clash').about && role !== 'sportingDirector');
  hire(game, other); assert.equal(ended(game, 'staff-clash'), 'cut-short'); assert.equal(trust(game, other), 65);
});
test('talent: it is over when the boss is replaced, so nobody else loses the job', () => { const game = talent(); game.startStory('', 'staff-talent'); hire(game, 'raceEngineer'); assert.equal(ended(game, 'staff-talent'), 'cut-short'); });
test('talent: no training promise for somebody who cannot learn more', () => { const game = talent(), young = assistant(game, 'raceEngineer'); young.potential = young.rating; game.startStory('', 'staff-talent'); assert.ok(!options(game, 'staff-talent').includes('training')); });

test('offer: a new contract settles it', () => {
  const game = wanted(), person = td(game); game.startStory('', 'staff-offer'); const mail = mailOf(game, 'staff-offer');
  game.completeStaffContract({ kind: 'staff-contract', phase: 'opening', target: person.name, staffRole: 'technicalDirector', isRenewal: true }, { salary: 5_000_000, years: 4 });
  assert.equal(ended(game, 'staff-offer'), 'matched'); assert.ok(mail.action.resolved); assert.equal(td(game).annualSalary, 5_000_000);
});
test('offer: not while you owe this person something', () => { const game = wanted(); game.addStoryPromise(td(game).name, 'say', 'x', 0); assert.ok(!game.startStory('', 'staff-offer')); });

test('a hired person starts at once, also during a rest', () => {
  const game = tired(); game.startStory('', 'staff-burnout'); answer(game, 'staff-burnout', 'rest'); hire(game, 'raceEngineer');
  assert.equal(game.staffStandIn('raceEngineer'), null); assert.ok(game.staffEffectiveRating('raceEngineer') > 80);
});

test('no story about a job for which a replacement has signed, and paid help comes back', () => {
  const arrival = game => ({ id: 'a', staffId: 's', name: 'Next Person', role: 'raceEngineer', rating: 88, annualSalary: 3_000_000, years: 2, fromTeam: 'Ferrari' });
  const game = tired(); game.transferRules.staffArrivals.push(arrival(game)); assert.ok(!game.startStory('', 'staff-burnout'));
  const paid = tired(), budget = paid.careerBudget; paid.startStory('', 'staff-burnout'); answer(paid, 'staff-burnout', 'help'); assert.ok(paid.careerBudget < budget);
  const fee = Math.round(paid.staffRoster.raceEngineer.annualSalary * 0.1); paid.installArrivedStaff(arrival(paid)); assert.equal(paid.careerBudget, budget - fee); assert.equal(ended(paid, 'staff-burnout'), 'cut-short');
});

test('burnout: a new objective does not change how last season went', () => {
  const game = career(); game.managerEmployerStartYear = game.seasonYear - 1; game.staffLongTermState('raceEngineer').yearsAtTeam = 1; game.careerSeasonHistory = [{ year: game.seasonYear - 1, finalPosition: 5 }];
  game.boardPoorSeasons = 0; game.boardSeasonGoal = 'top3'; assert.ok(!game.startStory('', 'staff-burnout')); game.boardPoorSeasons = 1; assert.ok(game.startStory('', 'staff-burnout'));
});

test('a stand-in changes no yearly review and does not leave halfway', () => {
  const game = tired(), young = assistant(game, 'raceEngineer'); game.addStoryPromise(young.name, 'training', 'x', 0); game.startStory('', 'staff-burnout'); answer(game, 'staff-burnout', 'rest');
  assert.ok(!game.canReviewStaff('raceEngineer')); game.storylines.promises[0].dueRace = game.storylines.races + 1; game.updateStoriesAfterRace();
  assert.equal(game.storylines.promises[0].status, 'open'); assert.equal(game.staffStandIn('raceEngineer')?.name, young.name);
});

test('the reasons are true', () => {
  const game = career(); game.hash = () => 0; Object.assign(game.staffRelationship('raceEngineer'), { trust: 90, friction: 70 }); game.evaluateStaffOutsideInterest(6); assert.equal(running(game, 'staff-offer').cause, 'money');
  const trained = career(), young = assistant(trained, 'raceEngineer'); young.since = trained.seasonYear - 5; young.trainingYear = trained.seasonYear - 2; assert.ok(!trained.startStory('', 'staff-talent')); young.trainingYear--; assert.ok(trained.startStory('', 'staff-talent'));
});
