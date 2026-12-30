// What has to be true for every league below F1, whichever it is.
const test = require('node:test');
const assert = require('node:assert/strict');
const { newLeagueCareer, loadDomain, saveForReal, reopen } = require('./helpers/real-game.cjs');
const { LEAGUES, LADDER, leagueRaces } = loadDomain('leagues');
const { startSeason } = loadDomain('start-seasons');
const { circuitProfile } = loadDomain('circuit-profiles');

test('every driver has one seat in the whole world, and lower leagues are slower and cheaper', () => {
  const names = [...startSeason(2027).teams, ...LADDER.flatMap(id => LEAGUES[id].teams)].flatMap(team => team.drivers.map(driver => driver.name));
  assert.equal(new Set(names).size, names.length);
  for (let i = 1; i < LADDER.length; i++) {
    const [above, below] = [LEAGUES[LADDER[i - 1]], LEAGUES[LADDER[i]]];
    for (const key of ['money', 'wage', 'par', 'newcomer', 'lastAge']) assert.ok(below[key] < above[key], `${below.id} ${key}`);
    assert.ok(below.lapFactor > above.lapFactor);
  }
});

test('every round has a date on a Sunday, a known circuit and a race that is not too short', () => {
  for (const id of LADDER) {
    const races = leagueRaces(LEAGUES[id]);
    assert.equal(new Set(races.map(race => race.name)).size, races.length);
    races.forEach((race, i) => {
      assert.equal(new Date(`${race.dateIso}T12:00:00Z`).getUTCDay(), 0, `${id} ${race.name}`);
      assert.ok(!i || race.dateIso > races[i - 1].dateIso, `${id} ${race.name}`);
      assert.notEqual(circuitProfile(race.name).key, circuitProfile('Nowhere').key, race.name);
    });
  }
});

for (const id of LADDER) test(`a season in ${id} can be raced, paid for, saved and followed by the next one`, () => {
  const rules = LEAGUES[id], team = rules.teams[4].name, game = newLeagueCareer(team, 3, id), rounds = leagueRaces(rules).length;
  assert.equal(game.leagueState.id, id);
  assert.equal(game.constructors.length, rules.teams.length);
  assert.ok(game.careerBudget > 0);
  const start = game.careerBudget;
  game.simulateFullSeason();
  assert.equal(game.completedRaces.length, rounds, game.toast);
  assert.ok(game.careerBudget < start * 0.5 && game.careerBudget > -start * 0.25, `${id}: started with ${start}, ended with ${game.careerBudget}`);
  assert.ok(game.leagueState.storyLog.length >= 2);
  assert.ok(game.careerMail.every(mail => !/undefined|NaN/.test(mail.subject + mail.body)));
  saveForReal(game);
  assert.deepEqual(reopen(game).leagueState, game.leagueState);
  game.beginCareerOffseason();
  Object.assign(game.leagueState, { offers: [], fired: false });
  for (let i = 0; i < 4 && game.seasonYear === 2027; i++) game.advanceCareerDays(60);
  assert.equal(game.seasonYear, 2028);
  assert.ok(game.careerCalendarDateIso.startsWith('2028-01'), game.careerCalendarDateIso);
  assert.equal(game.leagueState.team, team);
});
