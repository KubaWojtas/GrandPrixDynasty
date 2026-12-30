const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer, saveForReal, reopen, browserStore } = require('./helpers/real-game.cjs');
const rules = loadTs('src/app/domain/next-car.ts');

const choice = part => ({ part, risk: 'normal', forReliability: false });
const major = (area, year) => ({ id: 'test', year, title: 'Test rules', description: 'Test.', category: area, efficiency: 1, adaptationCost: 0, adapted: true, major: true });
const day = (game, iso) => { game.careerCalendarDateIso = iso; game.workOnNextCars(new Date(`${iso}T12:00:00Z`)); };
const points = (game, team) => { const { engine, aero, chassis } = game.carDesignOf(team); return engine * 0.3 + aero * 0.42 + chassis * 0.28; };

test('a new choice starts on the first day of the next month and stays until you change it', () => {
  const game = newCareer('Haas', 3);
  game.setWorkSplit('engineers', 90); game.setWorkSplit('tunnel', 34);
  assert.deepEqual(game.workPlan.coming, { engineers: 90, tunnel: 30 }, 'steps of ten percent');
  assert.deepEqual(game.workPlan.now, { engineers: 60, tunnel: 60 });
  day(game, '2027-03-31'); assert.equal(game.workPlan.now.engineers, 60);
  day(game, '2027-04-01'); assert.deepEqual(game.workPlan.now, { engineers: 90, tunnel: 30 });
  day(game, '2027-05-01'); assert.deepEqual(game.workPlan.now, { engineers: 90, tunnel: 30 });
});

test('aero parts use tunnel runs, and new runs come every month', () => {
  const game = newCareer('Haas', 3);
  game.careerBudget = 90_000_000;
  const total = game.tunnelRunsLeft();
  assert.ok(total >= 60);
  game.startPart(choice('floor'));
  assert.equal(game.tunnelRunsLeft(), total - 60);
  assert.match(game.partProblem(choice('frontWing')), total - 60 < 40 ? /needs 40 tunnel runs/i : /^$/);
  game.workPlan.runsUsed = total;
  assert.match(game.partProblem(choice('sidepods')), /Needs 30 tunnel runs\. You have 0 left this month\./);
  assert.equal(game.partProblem(choice('suspension')), '');
  day(game, '2027-04-01');
  assert.equal(game.tunnelRunsLeft(), total);
});

test('without engineers no part can start, and with few of them the analysis takes longer', () => {
  const game = newCareer('Haas', 3), normal = game.partPlan(choice('floor'))[0];
  game.workPlan.now = { engineers: 30, tunnel: 60 };
  assert.ok(game.partPlan(choice('floor'))[0] > normal);
  game.workPlan.now = { engineers: 0, tunnel: 60 };
  assert.match(game.partProblem(choice('brakes')), /No engineers/);
});

test('the lower half of the grid gets more tunnel time, counted again on 1 July', () => {
  const game = newCareer('Haas', 3), teams = game.constructors.map(team => team.name);
  assert.ok(game.tunnelPlace('Mercedes') < game.tunnelPlace('Haas'));
  const last = teams.find(name => game.tunnelPlace(name) === teams.length);
  Object.defineProperty(game, 'championshipStandings', { value: [last, ...teams.filter(name => name !== last)].map(name => ({ name, points: 0 })) });
  day(game, '2027-06-01'); assert.equal(game.tunnelPlace(last), teams.length);
  day(game, '2027-07-01'); assert.equal(game.tunnelPlace(last), 1);
});

test('the work goes into the new car over the winter, and every team starts again', () => {
  const build = work => { const game = newCareer('Haas', 4); game.workPlan.work = work; game.buildCarsForNewSeason(2027); return game; };
  const none = build({}), some = build({ Haas: 0.5, Ferrari: 0.5 });
  for (const team of ['Haas', 'Ferrari']) assert.ok(points(some, team) > points(none, team) + 1, team);
  assert.ok(Math.abs(points(some, 'Audi') - points(none, 'Audi')) < 1e-9);
  assert.deepEqual(some.workPlan.work, {});
  assert.ok(some.careerMail.some(mail => /Our new car/.test(mail.subject)));
});

test('early work on the area with new rules counts one and a half times', () => {
  const build = rule => { const game = newCareer('Haas', 4); game.seasonYear = 2027; game.workPlan.work = { Haas: 0.5 }; if (rule) game.currentRegulation = rule; const before = game.carDesignOf('Haas'); game.buildCarsForNewSeason(2027); return { before, game }; };
  const plain = build(null).game.carDesigns.Haas, changed = build(major('aero', 2027)).game.carDesigns.Haas;
  assert.ok(changed.aero + changed.lost > plain.aero + 0.5);
  assert.ok(Math.abs(changed.engine - plain.engine) < 1e-9);
});

test('there is no rebuild any more: a major change is never something to pay for', () => {
  const game = newCareer('Haas', 4);
  game.seasonYear = 2027; game.currentRegulation = major('engine', 2027); game.careerBudget = 90_000_000;
  assert.equal(game.canAdaptCurrentRegulation, false);
  game.developRivalsForNewSeason(2027);
  assert.ok(Object.values(game.rivalTeamProfiles).every(profile => profile.plan.every(step => step.part)));
  assert.ok(game.rivalPaddockCards.every(card => card.regulationStatus === 'Adapted'));
});

test('rivals divide their work by character, and earlier before a big change', () => {
  const game = newCareer('Haas', 4), names = game.constructors.map(team => team.name).filter(name => name !== 'Haas');
  const before = names.map(name => game.workSplitOf(name).engineers);
  assert.ok(before.every(percent => percent >= 30 && percent <= 70));
  game.upcomingRegulation = major('aero', 2028);
  names.forEach((name, index) => assert.ok(game.workSplitOf(name).engineers < before[index], name));
});

test('the numbers on the page fit the rules', () => {
  const game = newCareer('Haas', 4);
  day(game, '2027-06-20'); game.workPlan.work = { Haas: 0.12 };
  game.setWorkSplit('tunnel', 40);
  const view = game.workView();
  assert.equal(view.month, 'July');
  assert.equal(view.runs, rules.tunnelRuns(game.tunnelPlace('Haas')));
  assert.equal(view.runsThis + view.runsNext, view.runs);
  assert.equal(view.found, '−0.10 s');
  assert.ok(view.forecastSeconds > 0.1);
  assert.match(view.tunnelNote, new RegExp(`P${game.tunnelPlace('Haas')}.*${rules.tunnelPercent(game.tunnelPlace('Haas'))}%`));
});

test('the plan survives saving, and an older save gets half of an unfinished rebuild for free', () => {
  const game = newCareer('Alpine', 5);
  game.setWorkSplit('engineers', 40); game.workPlan.work = { Alpine: 0.2, Ferrari: 0.1 }; game.workPlan.runsUsed = 30;
  saveForReal(game);
  assert.deepEqual(reopen(game).workPlan, game.workPlan);
  for (const [key, text] of [...browserStore]) {
    if (!text.includes('"workPlan"')) continue;
    const save = JSON.parse(text);
    delete save.workPlan;
    save.currentRegulation = { ...major('aero', save.seasonYear), adapted: false };
    save.carDesigns = { Alpine: { engine: 80, aero: 78, chassis: 80, lost: 10 } };
    Object.values(save.rivalTeamProfiles)[0].plan.unshift('rebuild');
    browserStore.set(key, JSON.stringify(save));
  }
  const old = reopen(game);
  assert.deepEqual(old.workPlan.now, { engineers: 60, tunnel: 60 });
  assert.equal(old.carDesigns.Alpine.aero, 83);
  assert.equal(old.currentRegulation.adapted, true);
  assert.ok(Object.values(old.rivalTeamProfiles).every(profile => profile.plan.every(step => step.part)));
  saveForReal(old);
  assert.equal(reopen(old).carDesigns.Alpine.aero, 83, 'only once');
});

test('days on the calendar add up to work on every next car', () => {
  const game = newCareer('Haas', 6), date = new Date(`${game.careerCalendarDateIso}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 40);
  game.simulateCalendarDaysTo(date.toISOString().slice(0, 10));
  for (const team of game.constructors) assert.ok(game.workPlan.work[team.name] > 0.02, team.name);
});

test('a new career starts with a clean plan', () => {
  const game = newCareer('Haas', 6);
  game.setWorkSplit('engineers', 0); game.workPlan.work = { Haas: 1 }; game.workPlan.runsUsed = 90; game.workPlan.order = ['Haas'];
  game.startCareer(game.constructors.find(team => team.name === 'Alpine'));
  assert.deepEqual(game.workPlan, rules.newWorkPlan());
});
