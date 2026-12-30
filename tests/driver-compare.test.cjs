const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { newCareer } = require('./helpers/real-game.cjs');
const { loadTs } = require('./helpers/load-ts.cjs');

const compare = loadTs('src/app/domain/driver-compare.ts');
const money = amount => `€${(amount / 1_000_000).toFixed(1)}M`;
const column = (name, extra = {}) => ({
  name, team: 'Team', own: false, exact: true, rating: 80, age: 25, potential: '85', type: 'All-rounder', skills: [80, 80, 80],
  points: 10, wins: 0, podiums: 1, averageFinish: 8, titles: 0, careerWins: 0, seasons: 2, salary: 2_000_000, salaryLabel: 'Salary', contractUntil: 'End of 2028', ...extra,
});

test('only a clearly better value is marked, and a tie marks nobody', () => {
  assert.deepEqual(compare.bestColumns([80, 84, 82], 'higher'), [1]);
  assert.deepEqual(compare.bestColumns([84, 84, 82], 'higher'), []);
  assert.deepEqual(compare.bestColumns([6, 9, null], 'lower'), [0]);
  assert.deepEqual(compare.bestColumns([85, 82], 'higher', 5), [], 'an estimate needs a gap of five');
  assert.deepEqual(compare.bestColumns([31, 25], 'none'), [], 'age is neither better nor worse');
});

test('the table marks the better driver and shows estimates as estimates', () => {
  const groups = compare.compareGroups([column('Scouted', { exact: false, skills: [85, 75, 80] }), column('Mine', { own: true, skills: [80, 80, 70] })], ['Pace', 'Racecraft', 'Tyres'], money);
  const skills = groups.find(group => group.title === 'Skills').rows;
  assert.deepEqual(skills.map(row => row.values[0]), ['≈85', '≈75', '≈80']);
  assert.deepEqual(skills.map(row => row.best), [[0], [1], [0]]);
  const contract = groups.find(group => group.title === 'Contract').rows;
  assert.equal(contract[0].values[0], '€2.0M');
});

test('the verdict says rating, skills and money in one sentence per driver of yours', () => {
  const [line] = compare.compareVerdicts(column('Scouted', { rating: 84, skills: [90, 80, 70], salary: 5_000_000, salaryLabel: 'Asking' }), [column('Mine', { skills: [80, 80, 80] })], money);
  assert.equal(line, 'Rated 4 higher than Mine, better at 1 of 3 skills and worse at 1. Asks €3.0M a year more.');
  const [ahead] = compare.compareVerdicts(column('Scouted', { skills: [90, 80, 80] }), [column('Mine')], money);
  assert.equal(ahead, 'Rated the same as Mine, better at 1 of 3 skills and worse at none.');
});

test('the Compare tab puts a rival next to both your drivers, and your driver next to his teammate', () => {
  const game = newCareer('Williams', 7, 2027);
  const mine = game.fantasyDriverAssets.map(asset => asset.displayName || asset.name);
  const rival = game.constructors.find(team => team.name !== 'Williams').drivers[0].name;
  const view = game.driverCompareView(rival);
  assert.deepEqual(view.columns.map(item => item.name), [rival, ...mine]);
  assert.equal(view.verdicts.length, mine.length);
  assert.equal(view.groups.find(group => group.title === 'Skills').rows.length, game.driverAttributeDefinitions.length);
  assert.equal(view.columns[1].exact, true, 'your own drivers are measured exactly');
  const pair = game.driverCompareView(rival, mine[1]);
  assert.deepEqual(pair.columns.map(item => item.name), [rival, mine[1]], 'one of your drivers at a time');
  assert.equal(pair.verdicts.length, 1);
  const teammate = game.driverCompareView(mine[0]);
  assert.deepEqual(teammate.columns.map(item => item.name), [mine[0], ...mine.slice(1)]);
  assert.ok(teammate.columns[0].salary > 0);
});

test('the profile has a Compare tab drawn by its own component', () => {
  const html = appTemplate();
  assert.match(html, /driverProfileTab = 'compare'">Compare<\/button>/);
  assert.match(html, /<gpd-driver-compare \*ngIf="driverProfileTab === 'compare'" \[g\]="this" \[name\]="profile.name"><\/gpd-driver-compare>/);
});
