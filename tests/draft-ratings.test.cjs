// How good the drivers of the draft are: a rating per season from real results, and ten skills behind it.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadDomain } = require('./helpers/real-game.cjs');
const { seasonRating } = require('../scripts/season-rating.cjs');

const { DRAFT_CATALOGUE: { drivers } } = loadDomain('draft-catalogue');
const { draftForm, draftSkills } = loadDomain('draft-skills');
const { DRIVER_SKILL_WEIGHTS, DRIVER_SKILLS } = loadDomain('driver-types');

const rate = (level, mate, grid, race, points = 0) => seasonRating({ level, duels: [{ level: mate, grid, race }], points, top: 400 });

test('a season is rated against the team-mate, with a little for the results', () => {
  assert.ok([85, 84].includes(rate(85, 85, [9, 9], [6, 6])));
  assert.ok(rate(85, 85, [15, 3], [10, 2]) >= 88, 'beating an equal');
  assert.ok(rate(85, 85, [3, 15], [2, 10]) <= 82, 'losing to an equal');
  assert.ok(rate(94, 76, [18, 0], [12, 0]) >= 94, 'more than beating a weak team-mate every time is not possible');
  assert.ok(Math.abs(rate(85, 85, [1, 0], [0, 0]) - 85) <= 1, 'one race says little');
  assert.equal(rate(85, 85, [9, 9], [6, 6], 400), 87);
  assert.equal(seasonRating({ level: 85, duels: [], points: 0, top: 400 }) >= 84, true, 'a driver without a team-mate');
});

test('a driver has good and bad seasons', () => {
  const of = (name, season) => drivers.find(card => card.name === name && card.season === season).rating;
  assert.ok(of('Felipe Massa', 2008) > of('Felipe Massa', 2012));
  assert.ok(of('Fernando Alonso', 2012) >= 95);
  const ratings = new Map();
  for (const { name, rating } of drivers) ratings.set(name, [...ratings.get(name) ?? [], rating]);
  const long = [...ratings.values()].filter(list => list.length >= 5), differs = long.filter(list => new Set(list).size >= 3).length;
  assert.ok(differs / long.length >= 0.6, `${differs} of ${long.length}`);
  assert.ok(drivers.every(({ rating, before = rating }) => rating >= 68 && rating <= 99 && Math.abs(rating - before) <= 7));
});

test('the ten skills of a card come down to its rating, and are always the same', () => {
  for (const { name, rating } of drivers) {
    const skills = draftSkills(name, rating), overall = DRIVER_SKILLS.reduce((sum, skill) => sum + skills[skill] * DRIVER_SKILL_WEIGHTS[skill], 0);
    assert.ok(Math.abs(overall - rating) < 1, `${name} ${rating}: ${overall}`);
    assert.deepEqual(draftSkills(name, rating), skills);
  }
  const trulli = draftForm('Jarno Trulli', 87);
  assert.ok(trulli.oneLap > trulli.race + 3, JSON.stringify(trulli));
});
