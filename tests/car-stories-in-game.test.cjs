const test = require('node:test');
const assert = require('node:assert/strict');
const { newCareer, startNextRace, saveForReal, reopen } = require('./helpers/real-game.cjs');

const nameOf = asset => asset.displayName || asset.name;
const base = newCareer('Williams', 11, 2027);
for (const asset of base.fantasyDriverAssets) base.contractState(asset).racesRemaining = 200;
for (let round = 0; round < 8; round++) startNextRace(base, true);
const clean = { running: [], past: [], promises: [], effects: [], lastStart: null };
Object.assign(base.storylines, clean);
base.developmentProjects = [];
delete base.save;
saveForReal(base);
const OWN = 'Williams';
/** The same career after eight races: money, no open mail, no failures, equal areas out of the top three. */
function career() {
  const game = reopen(base);
  game.save = () => {};
  Object.assign(game, { careerBudget: 100_000_000, costCapSpent: 0, developmentProjects: [], developmentQueue: [] });
  for (const mail of game.careerMail) if (mail.action) mail.action.resolved = true;
  for (const race of game.completedRaces) { race.raceEvents = []; race.fantasyPoints = 0; for (const result of race.fantasyResults) { result.points = 0; result.status = 'Finished'; } for (const result of race.results) result.points = result.team === 'Ferrari' ? 25 : result.team === 'Haas' ? 5 : result.team === 'Alpine' ? 0 : 12; }
  game.carDesigns[OWN] = { engine: 60, aero: 70, chassis: 78, lost: 0 };
  Object.assign(game.careerUpgrades, { engine: 0, aero: 0, chassis: 0, reliability: 0 });
  Object.assign(game.careerPackages, { engine: '', aero: '', chassis: '', reliability: '' });
  game.departmentDisputes = []; game.maybeGenerateDepartmentDispute = () => {};
  const [name, mate] = game.fantasyDriverAssets.map(nameOf);
  return { game, name, mate };
}
const running = (game, kind) => game.storylines.running.find(story => story.kind === kind);
const mailOf = (game, kind) => game.careerMail.find(mail => mail.id === running(game, kind)?.mailId);
const ended = (game, kind) => game.storylines.past.find(story => story.kind === kind)?.ending;
const day = game => { const date = new Date(`${game.careerCalendarDateIso}T12:00:00Z`); date.setUTCDate(date.getUTCDate() + 1); game.simulateCalendarDaysTo(date.toISOString().slice(0, 10)); };
const wait = (game, days = 5) => { for (let i = 0; i < days; i++) day(game); };
function finish(game, kind, answers, roll = 0) {
  assert.ok(game.startStory('', kind), `${kind} starts`);
  for (const answer of answers) { game.storyRoll = () => roll; game.answerStory(mailOf(game, kind).id, answer); wait(game); }
  return ended(game, kind);
}
const fail = (game, index, part = 'gearbox') => { const race = game.completedRaces.at(index), result = race.fantasyResults[0]; result.status = 'DNF'; race.raceEvents = [`${result.name} retires on lap 9 with a ${part} failure.`]; };
const packageOf = (game, id) => game.developmentPackages.find(item => item.id === id);
/** A part with `left` weeks to go. */
function part(game, left, id = 'high-downforce') {
  game.launchDevelopmentProject(packageOf(game, id));
  const project = game.developmentProjects.at(-1);
  project.progress = project.duration - left;
  return project;
}
/** The part passes its test today, ten days before the race weekend. */
function passes(game) {
  const project = part(game, 1);
  game.partFailurePercent = () => 0;
  Object.defineProperty(game, 'calendarDaysUntilRaceWeekend', { value: 10, configurable: true });
  game.advanceDevelopmentProjects(game.nextRound);
  return project;
}
const race = game => { delete game.calendarDaysUntilRaceWeekend; startNextRace(game, true); };

test('nothing happened, so no car story starts', () => {
  const { game } = career();
  for (const kind of ['new-part', 'directions', 'flaw', 'shortcut', 'copycat', 'fia']) assert.ok(!game.startStory('', kind), kind);
});

test('the mail comes from the technical director, or from the department when there is none', () => {
  const { game } = career();
  fail(game, -1); fail(game, -2);
  assert.ok(game.startStory('', 'flaw'));
  assert.equal(mailOf(game, 'flaw').sender, game.staffRoster.technicalDirector.name);
  assert.equal(mailOf(game, 'flaw').category, 'technical');
  assert.doesNotMatch(game.careerMailIgnoreOutcome(mailOf(game, 'flaw')), /\bHe\b/);
  const other = career().game; delete other.staffRoster.technicalDirector; fail(other, -1); fail(other, -2);
  assert.ok(other.startStory('', 'flaw')); assert.equal(mailOf(other, 'flaw').sender, 'Technical department');
});

test('new part: one car has it for one race, and then both', () => {
  const { game, name, mate } = career(), before = game.effectiveConstructorRating;
  const project = passes(game);
  assert.ok(running(game, 'new-part'), 'the story starts when the part passes');
  assert.equal(game.careerPackages.aero, '', 'it is not on both cars yet');
  assert.equal(game.developmentProjects.length, 1); assert.ok(!game.canStartUpgrade('aero'), 'the same area cannot start another part');
  const own = game.driverLapTimeAdjustment(name), other = game.driverLapTimeAdjustment(mate);
  const morale = game.driverMoraleValue(mate);
  game.answerStory(mailOf(game, 'new-part').id, `give:${name}`);
  assert.ok(game.driverLapTimeAdjustment(name) < own); assert.ok(game.driverLapTimeAdjustment(name) > own - 0.1, 'only a little');
  assert.ok(game.driverMoraleValue(mate) < morale); assert.ok(game.driverLapTimeAdjustment(mate) >= other);
  game.advanceDevelopmentProjects(game.nextRound); assert.equal(game.developmentProjects[0].id, project.id, 'it does not test again');
  race(game);
  assert.equal(game.careerPackages.aero, 'high-downforce'); assert.ok(game.effectiveConstructorRating > before);
  assert.equal(game.developmentProjects.length, 0);
  assert.ok(['ahead', 'behind', 'stopped'].includes(ended(game, 'new-part')));
});

test('new part: it keeps its place in a saved game', () => {
  const { game, name } = career();
  passes(game); game.answerStory(mailOf(game, 'new-part').id, `give:${name}`);
  delete game.save; saveForReal(game);
  const back = reopen(game); back.save = () => {};
  assert.equal(back.developmentProjects[0].onlyOne.driver, name);
  assert.equal(back.driverLapTimeAdjustment(name), game.driverLapTimeAdjustment(name));
  race(back); assert.equal(back.careerPackages.aero, 'high-downforce');
  saveForReal(base);
});

test('new part: waiting or no answer gives it to nobody until after the race', () => {
  for (const answer of ['wait', '']) {
    const { game, name } = career(), own = game.driverLapTimeAdjustment(name);
    passes(game);
    if (answer) game.answerStory(mailOf(game, 'new-part').id, answer);
    assert.equal(game.driverLapTimeAdjustment(name), own);
    race(game);
    assert.equal(ended(game, 'new-part'), 'waited'); assert.equal(game.careerPackages.aero, 'high-downforce');
  }
});

test('new part: a promise that is due that race is kept', () => {
  const { game, name } = career();
  game.addStoryPromise(name, 'upgrade', 'An aerodynamics upgrade', 0, 'aero');
  game.storylines.promises[0].dueRace = game.storylines.races + 1;
  passes(game); race(game);
  assert.equal(game.storylines.promises[0].status, 'kept');
});

test('new part: no story in race week, for a reliability part or during another one', () => {
  const { game } = career();
  game.storylines.lastStart = game.storylines.races;
  passes(game); assert.equal(game.careerPackages.aero, 'high-downforce'); assert.ok(!running(game, 'new-part'));
  const late = career().game, project = part(late, 1); late.partFailurePercent = () => 0;
  Object.defineProperty(late, 'calendarDaysUntilRaceWeekend', { value: 0 });
  late.advanceDevelopmentProjects(late.nextRound); assert.ok(!late.developmentProjects.includes(project));
});

test('two directions: the chosen area gets a faster and safer next part', () => {
  const { game } = career(); game.carDesigns[OWN] = { engine: 80, aero: 70, chassis: 70, lost: 0 };
  const plain = part(game, 4), weeks = plain.duration, risk = game.partFailurePercent({ ...plain, failedTests: 0 });
  assert.ok(!game.startStory('', 'directions'), 'already working on one of them'); game.developmentProjects = [];
  assert.equal(finish(game, 'directions', ['first']), 'first');
  const area = game.storylines.effects[0].area;
  game.launchDevelopmentProject(packageOf(game, area === 'aero' ? 'high-downforce' : 'lightweight'));
  const project = game.developmentProjects[0];
  assert.equal(project.duration, weeks - 1); assert.ok(game.partFailurePercent(project) < risk);
  assert.equal(game.storylines.effects.length, 0, 'it counts once');
  const mails = game.careerMail.length; game.developmentProjects = []; game.fitDevelopmentPart(project, game.nextRound);
  assert.equal(game.careerMail.length, mails + 1, 'a follow-up says if it paid off');
});

test('flaw: two technical failures in five races start it, one does not, a crash does not count', () => {
  const { game } = career();
  fail(game, -1); assert.ok(!game.startStory('', 'flaw'));
  fail(game, -7); assert.ok(!game.startStory('', 'flaw'), 'too long ago');
  fail(game, -3); assert.ok(game.startStory('', 'flaw')); assert.match(mailOf(game, 'flaw').body, /gearbox/);
});

test('flaw: a repair costs money under the cap and helps until the winter', () => {
  const { game } = career(); fail(game, -1); fail(game, -2);
  const before = game.effectiveReliability, budget = game.careerBudget;
  assert.equal(finish(game, 'flaw', ['repair']), 'solved');
  assert.ok(game.effectiveReliability > before); assert.equal(game.costCapSpent, 3_000_000); assert.ok(game.careerBudget <= budget - 3_000_000);
  game.seasonYear++; assert.equal(game.storyReliability(), 0);
});

test('flaw: driving on makes the car less reliable, and an investigation asks once more', () => {
  const { game } = career(); fail(game, -1); fail(game, -2); const before = game.effectiveReliability;
  assert.equal(finish(game, 'flaw', ['investigate', 'drive']), 'back');
  assert.ok(game.effectiveReliability < before); assert.equal(game.storylines.past[0].answers.length, 2);
  assert.equal(game.storyReliabilityNotes().length, 1);
});

test('an answer the team cannot pay for does not go through', () => {
  const { game } = career(); fail(game, -1); fail(game, -2);
  game.startStory('', 'flaw'); game.costCapSpent = game.costCap - 1;
  game.answerStory(mailOf(game, 'flaw').id, 'repair');
  assert.equal(running(game, 'flaw').waitingFor, 'you'); assert.ok(!mailOf(game, 'flaw').action.resolved); assert.match(game.toast, /cost cap/);
});

test('shortcut: the part comes sooner, breaks or goes back, with one mail', () => {
  const start = () => { const { game } = career(); const project = part(game, 3); for (const race of game.completedRaces) for (const result of race.results) if (result.team === 'Haas') result.points = 0; return { game, project }; };
  const sooner = start(); assert.equal(finish(sooner.game, 'shortcut', ['skip'], 99), 'sooner');
  assert.equal(sooner.game.careerPackages.aero, 'high-downforce'); assert.equal(sooner.game.developmentProjects.length, 0);
  const failed = start(), mails = failed.game.careerMail.length; assert.equal(finish(failed.game, 'shortcut', ['skip'], 0), 'failed');
  assert.equal(failed.project.failedTests, 1); assert.ok(!failed.game.careerMail.slice(0, failed.game.careerMail.length - mails).some(mail => /test failed/.test(mail.subject)));
  const safe = start(); assert.equal(finish(safe.game, 'shortcut', ['tests']), 'tested'); assert.ok(safe.project.tested); assert.equal(safe.game.costCapSpent, 5_800_000 + 350_000);
});

test('shortcut: a fragile part costs reliability for three races', () => {
  const { game } = career(); part(game, 3); for (const race of game.completedRaces) for (const result of race.results) if (result.team === 'Haas') result.points = 0;
  assert.equal(finish(game, 'shortcut', ['skip'], 40), 'fragile');
  assert.ok(game.storyReliability() < 0); game.storylines.races += 2; assert.ok(game.storyReliability() < 0);
  game.storylines.races++; assert.equal(game.storyReliability(), 0);
});

test('shortcut: when the part is already on the car the question goes away', () => {
  const { game } = career(); part(game, 3); for (const race of game.completedRaces) for (const result of race.results) if (result.team === 'Haas') result.points = 0;
  assert.ok(game.startStory('', 'shortcut')); const mail = mailOf(game, 'shortcut');
  game.developmentProjects = []; game.closeStaleStories();
  assert.ok(mail.action.resolved); assert.ok(!running(game, 'shortcut'));
});

const strong = game => { game.carDesigns[OWN] = { engine: 60, aero: 99, chassis: 78, lost: 0 }; };
test('copycat: the rival gains, unless the protest wins', () => {
  const lost = career().game; strong(lost); assert.equal(finish(lost, 'copycat', ['leave']), 'copied');
  const rival = lost.storylines.past[0].other, fresh = career().game;
  assert.ok(lost.carDesignOf(rival).aero > fresh.carDesignOf(rival).aero);
  const won = career().game; strong(won); assert.equal(finish(won, 'copycat', ['protest'], 0), 'upheld');
  assert.equal(won.carDesignOf(rival).aero, fresh.carDesignOf(rival).aero); assert.equal(won.costCapSpent, 0, 'lawyers are not car development');
  const press = career().game; strong(press); const fame = press.teamReputation; finish(press, 'copycat', ['press'], 0); assert.ok(press.teamReputation > fame);
});

test('FIA: only for a package on the car of a team in the top five, and it can cost the part', () => {
  const { game } = career(); game.careerPackages.aero = 'high-downforce';
  assert.ok(!game.startStory('', 'fia'), 'nobody looks at a team at the back');
  for (const race of game.completedRaces) race.fantasyPoints = 60;
  const points = game.fantasyTotal, rating = game.effectiveConstructorRating;
  assert.equal(finish(game, 'fia', ['fight'], 99), 'removed');
  assert.equal(game.careerPackages.aero, ''); assert.ok(game.effectiveConstructorRating < rating); assert.equal(game.fantasyTotal, points);
  const soft = career().game; soft.careerPackages.aero = 'high-downforce'; for (const race of soft.completedRaces) race.fantasyPoints = 60;
  assert.equal(finish(soft, 'fia', ['change']), 'changed'); assert.ok(soft.careerPackageQuality.aero < 1); assert.equal(soft.careerPackages.aero, 'high-downforce');
});

test('a new employer leaves the effects behind', () => {
  const { game } = career(); fail(game, -1); fail(game, -2); finish(game, 'flaw', ['drive']);
  game.endAllStories(); assert.equal(game.storylines.effects.length, 0);
});
