// The eight staff jobs: what each one brings, that an empty job changes nothing, and that careers from before the new jobs still work.
const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer, saveForReal, reopen } = require('./helpers/real-game.cjs');

const jobs = loadTs('src/app/domain/staff-roles.ts');
const NEW_JOBS = ['headOfAero', 'chiefDesigner', 'headOfPowerUnit', 'factoryManager', 'headOfStrategy'];
const html = appTemplate();
const start = html.indexOf('<section class="staff-page staff-management-panel"');
const page = html.slice(start, html.indexOf('\n        </section>', start));
/** Gives a job to somebody with exactly this rating. */
const fill = (game, role, rating = 90) => {
  game.staffRoster[role] = { id: `test-${role}`, name: `Test ${role}`, role, rating, annualSalary: 1_500_000, racesRemaining: 40, renewals: 0 };
  game.staffRelationships[role] = { trust: 60, confidence: 60, friction: 0, lastActionYear: 0, lastActionRound: 0 };
  game.staffEffectiveRating = (key => role === key ? rating : Object.getPrototypeOf(game).staffEffectiveRating.call(game, key));
};
const promise = (game, part, forReliability = false) => game.partPromise({ part, risk: 'normal', forReliability });

test('there are eight jobs in two groups, and a new career starts with three people', () => {
  const game = newCareer('Williams', 5);
  assert.equal(game.staffRoleCards.length, 8);
  assert.deepEqual(['car', 'factory'].map(group => game.staffRoleCards.filter(role => role.group === group).length), [4, 4]);
  assert.equal(game.staffFilledSlots, 3);
  for (const role of NEW_JOBS) { assert.equal(game.staffRoster[role], undefined, role); assert.equal(game.staffEffectiveRating(role), 60, role); assert.equal(game.staffOfferCount(role), 2, role); }
});

test('a rating of 60 changes nothing', () => {
  assert.equal(jobs.partGain('floor', () => 60, false), 1);
  assert.equal(jobs.tunnelHelp(60), 1); assert.equal(jobs.nextCarHelp(60), 1); assert.equal(jobs.powerUnitReliability(60), 0);
  assert.equal(jobs.factoryWeeksSaved(60), 0); assert.equal(jobs.pitStopHelp(60), 1); assert.equal(jobs.trafficHelp(60), 1);
});

test('each technical head improves the parts of their own area', () => {
  const own = { headOfAero: ['floor', 'rearWing'], chiefDesigner: ['suspension', 'brakes'], headOfPowerUnit: ['gearbox'] };
  for (const [role, parts] of Object.entries(own)) {
    const game = newCareer('Ferrari', 5), all = ['floor', 'rearWing', 'suspension', 'brakes', 'gearbox'], before = all.map(part => promise(game, part).seconds);
    fill(game, role);
    all.forEach((part, index) => {
      const after = promise(game, part).seconds;
      if (parts.includes(part)) assert.ok(Math.abs(after / before[index] - 1.15) < 0.01, `${role} ${part}`); else assert.equal(after, before[index], `${role} ${part}`);
    });
  }
});

test('a team that buys its engine gets no faster engine parts, but better gearboxes and fewer breakdowns', () => {
  for (const [team, helps] of [['Ferrari', true], ['Williams', false]]) {
    const game = newCareer(team, 5), engine = promise(game, 'combustion').seconds, gearbox = promise(game, 'gearbox').seconds, reliability = game.managedTeamReliability(70);
    fill(game, 'headOfPowerUnit');
    assert.equal(promise(game, 'combustion').seconds > engine, helps, team);
    assert.ok(promise(game, 'gearbox').seconds > gearbox, team);
    assert.ok(Math.abs(game.managedTeamReliability(70) - reliability - 3) < 1e-9, team);
  }
});

test('the head of aerodynamics gets more tunnel runs, and the chief designer more work on next year\'s car', () => {
  const day = new Date('2027-03-10T12:00:00Z');
  const workOf = role => { const game = newCareer('Williams', 5); if (role) fill(game, role); const runs = game.tunnelRunsLeft(); game.workPlan.work = {}; game.workOnNextCars(day); return { runs, own: game.workPlan.work.Williams, rival: game.workPlan.work.Ferrari }; };
  const none = workOf(''), aero = workOf('headOfAero'), designer = workOf('chiefDesigner');
  assert.equal(aero.runs, Math.round(none.runs * 1.12));
  assert.ok(aero.own > none.own && designer.own > none.own); assert.equal(designer.runs, none.runs);
  assert.equal(designer.rival, none.rival);
});

test('the factory manager lowers the chance of a failed test, and from 80 saves a week in the factory', () => {
  const choice = { part: 'floor', risk: 'normal', forReliability: false };
  const game = newCareer('Williams', 5), chance = game.partFailurePercent({ risk: 'normal', tested: false, failedTests: 0 }), weeks = game.partPlan(choice)[1];
  fill(game, 'factoryManager', 79); assert.equal(game.partPlan(choice)[1], weeks);
  fill(game, 'factoryManager', 90); assert.equal(game.partPlan(choice)[1], weeks - 1);
  assert.ok(game.partFailurePercent({ risk: 'normal', tested: false, failedTests: 0 }) < chance);
});

test('the head of strategy makes pit stops shorter', () => {
  const game = newCareer('Williams', 5), before = game.pitStopSeconds({ damage: [] }, '');
  fill(game, 'headOfStrategy');
  assert.ok(Math.abs(game.pitStopSeconds({ damage: [] }, '') / before - 0.955) < 0.001);
});

test('somebody can be hired for each new job, is paid, and is still there after a reload', () => {
  const game = newCareer('Williams', 5);
  game.careerBudget = 60_000_000;
  for (const role of NEW_JOBS) game.hireStaff(game.staffOffers.find(offer => offer.role === role));
  assert.equal(game.staffFilledSlots, 8);
  const names = NEW_JOBS.map(role => game.staffRoster[role].name);
  assert.equal(game.staffProteges.length, 8);
  saveForReal(game);
  const again = reopen(game);
  assert.deepEqual(NEW_JOBS.map(role => again.staffRoster[role]?.name), names);
  assert.equal(again.staffProteges.length, 8);
  assert.deepEqual(NEW_JOBS.map(role => again.staffOfferCount(role)), [2, 2, 2, 2, 2]);
});

test('a career from before the new jobs opens with them empty and with people to hire', () => {
  const game = newCareer('Williams', 5);
  game.staffOffers = game.staffOffers.filter(offer => !NEW_JOBS.includes(offer.role));
  saveForReal(game);
  const again = reopen(game);
  assert.equal(again.staffFilledSlots, 3);
  for (const role of NEW_JOBS) assert.equal(again.staffOfferCount(role), 2, role);
});

test('every job has its own words and nobody is called a sporting director by mistake', () => {
  const game = newCareer('Williams', 5);
  for (const role of NEW_JOBS) {
    fill(game, role);
    const title = jobs.staffJob(role).title;
    assert.equal(game.staffRoleLabel(role), title);
    for (const text of [game.staffEffect(role), game.staffAmbitionTitle(role), game.staffAmbitionDescription(role), game.staffSpecialism(role)]) assert.ok(text.length > 8, role);
    assert.notEqual(game.staffAmbitionTitle(role), game.staffAmbitionTitle('sportingDirector'), role);
    assert.notEqual(game.staffSpecialism(role), game.staffSpecialism('sportingDirector'), role);
    game.resolveStaffPolitics(role, 'back');
    assert.doesNotMatch(game.toast, /sporting/i, role);
  }
});

test('the headline counts the empty jobs', () => {
  const game = newCareer('Williams', 5);
  game.navigateDock('team', 'staff');
  assert.equal(game.staffHeadline().title, 'Five jobs are empty');
  for (const role of NEW_JOBS.slice(1)) fill(game, role);
  assert.equal(game.staffHeadline().title, 'One job is empty');
  assert.match(game.staffHeadline().sub, /head of aerodynamics/);
  fill(game, 'headOfAero');
  assert.equal(game.staffHeadline().title, 'Every job is filled');
});

test('the page shows both groups, and Find one opens the people for that job', () => {
  assert.match(page, /aria-label="Staff views"/);
  assert.match(page, /\*ngFor="let group of staffGroups"/);
  assert.match(page, /\(click\)="findStaffFor\(role\.key\)"/);
  assert.match(page, /An empty job counts as a rating of 60/);
  const game = newCareer('Williams', 5);
  game.findStaffFor('headOfAero');
  assert.equal(game.staffTab, 'hire');
  assert.ok(game.filteredStaffOffers.length && game.filteredStaffOffers.every(offer => offer.role === 'headOfAero'));
});
