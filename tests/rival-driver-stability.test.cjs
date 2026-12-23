const test = require('node:test');
const assert = require('node:assert/strict');
const { newCareer, startNextRace } = require('./helpers/real-game.cjs');

// Real F1: two or three drivers change team in a winter (none before 2024, many before 2025),
// and the driver a top team is built around stays for years (Verstappen, Leclerc, Norris).

test('rival leaders sign long contracts, second drivers short ones', () => {
  const game = newCareer('Williams', 51, 2027);
  const top = [...game.constructors].filter(team => team.name !== 'Williams').sort((a, b) => b.rating - a.rating)[0];
  const leader = game.rivalTeamLeader(top), second = top.drivers.find(driver => driver.name !== leader).name;
  assert.equal(game.isProtectedLeader(leader), true);
  assert.equal(game.isProtectedLeader(second), false);
  game.driverCareerProfile(leader).age = 27; game.driverCareerProfile(second).age = 27;
  for (let i = 0; i < 6; i++) {
    const lead = game.rivalContractYears(top, leader, `k${i}`), other = game.rivalContractYears(top, second, `k${i}`);
    assert.ok(lead >= 3 && lead <= 5, `leader ${lead}`);
    assert.ok(other >= 1 && other <= 2, `second driver ${other}`);
  }
  const budgets = Array.from({ length: 40 }, (_, i) => game.rivalMoveBudget(2030 + i));
  assert.ok(budgets.includes(0), 'a calm winter now and then');
  assert.ok(Math.max(...budgets) >= 4, 'a busy one sometimes');
});

test('a rival deal does not hand the replaced driver the seat that was left behind', () => {
  const game = newCareer('Williams', 52, 2027);
  const [from, to] = game.constructors.filter(team => team.name !== 'Williams').sort((a, b) => a.rating - b.rating);
  const mover = from.drivers[0].name;
  const replaced = [...to.drivers].sort((a, b) => a.rating - b.rating)[0].name;
  game.careerDriverMarket.find(driver => driver.name === mover).rating = 99;
  game.agentTalks.rivalDeals = [{ driver: mover, team: to.name, year: 2028 }];
  game.applyRivalDriverDeals(2028);
  assert.ok(to.drivers.some(driver => driver.name === mover));
  assert.ok(!from.drivers.some(driver => driver.name === replaced), `${replaced} is not moved into ${from.name}'s seat`);
  assert.equal(game.careerDriverMarket.find(driver => driver.name === replaced)?.currentTeam, 'Free Agent');
});

test('five seasons: a calm rival grid, with top leaders staying put', () => {
  const game = newCareer('Williams', 11, 2026);
  for (const contract of Object.values(game.driverContracts)) { contract.racesRemaining = 200; contract.termYears = 5; contract.contractEndYear = 2035; }
  const where = () => Object.fromEntries(game.constructors.filter(team => team.name !== 'Williams').flatMap(team => team.drivers.map(driver => [driver.name, team.name])));
  const leaders = Object.fromEntries(game.constructors.filter(team => team.name !== 'Williams').map(team => [game.rivalTeamLeader(team), team.name]));
  let before = where(), moved = 0;
  for (let season = 0; season < 5; season++) {
    for (let guard = 0; !game.seasonComplete && guard < 40; guard++) { try { startNextRace(game, true); if (game.liveRaceActive) game.finishRace(); } catch { game.acknowledgeAllRequiredBriefings(); } }
    game.beginCareerOffseason();
    const year = game.seasonYear;
    for (let guard = 0; game.seasonYear === year && guard < 60; guard++) { if (game.pendingDepartmentDispute) game.resolveDepartmentDispute('balanced'); game.advanceToNextCalendarEvent(); }
    const after = where();
    moved += Object.keys(after).filter(name => before[name] && before[name] !== after[name]).length;
    before = after;
  }
  const leadersMoved = Object.entries(leaders).filter(([name, team]) => before[name] && before[name] !== team).length;
  assert.ok(moved / 5 <= 4, `${moved / 5} drivers change team a winter on average`);
  assert.ok(leadersMoved <= 4, `${leadersMoved} of 10 team leaders changed team in five years`);
});
