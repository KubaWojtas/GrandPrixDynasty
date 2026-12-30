const test = require('node:test');
const assert = require('node:assert/strict');
const { newLeagueCareer, loadDomain } = require('./helpers/real-game.cjs');

const leagues = loadDomain('leagues');
const seasons = loadDomain('league-seasons');
const moves = loadDomain('league-moves');
const { startSeason } = loadDomain('start-seasons');

const names = list => list.map(item => item.name);
const unique = list => new Set(list).size === list.length;
const everybody = state => state.drivers.filter(driver => driver.team);

test('F2 has eleven teams with two drivers each, and fourteen rounds of the F1 calendar', () => {
  const f2 = leagues.LEAGUES.F2, races = startSeason(2027).races;
  assert.equal(f2.teams.length, 11);
  const drivers = f2.teams.flatMap(team => names(team.drivers));
  assert.equal(drivers.length, 22);
  assert.ok(unique(drivers));
  assert.equal(f2.rounds.length, 14);
  for (const round of f2.rounds) assert.ok(races.some(race => race.name === round), `${round} is not in the 2027 calendar`);
  const f1 = startSeason(2027).teams.flatMap(team => names(team.drivers));
  assert.deepEqual(drivers.filter(name => f1.includes(name)), [], 'nobody has a seat in both leagues');
});

test('the first ten of qualifying start the sprint race in reverse, the rest stays', () => {
  const order = Array.from({ length: 22 }, (_, i) => i + 1);
  assert.deepEqual(leagues.reversedTopTen(order).slice(0, 12), [10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 11, 12]);
  assert.equal(order[0], 1, 'the qualifying result itself does not change');
});

test('the goal follows the place the team should reach on paper', () => {
  assert.equal(seasons.goalPlace(1), 3);
  assert.equal(seasons.goalPlace(8), 6);
  assert.equal(seasons.goalPlace(11), 9);
});

test('a fast driver costs money and a slower one pays for his seat', () => {
  assert.ok(seasons.seatPrice(76, 0, 'F2') > 0);
  assert.ok(seasons.seatPrice(64, 0, 'F2') < 0);
});

test('a winter keeps every seat filled, sends the champion away and gives nobody two seats', () => {
  const state = seasons.newLeagueState('F2', 'DAMS', 2027, 'seed');
  for (let year = 2027; year < 2037; year++) {
    const table = rows => [...rows].sort((a, b) => b.rating - a.rating).map((row, i) => ({ name: row.name, points: 100 - i }));
    const drivers = table(everybody(state)), champion = drivers[0].name;
    moves.winter(state, { year, seed: 'seed', teams: table(state.teams), drivers });
    const seated = everybody(state);
    assert.equal(seated.length, 22, `${year + 1}: ${seated.length} drivers`);
    for (const team of state.teams) assert.equal(seated.filter(driver => driver.team === team.name).length, 2, `${year + 1}: ${team.name}`);
    assert.ok(unique(names(state.drivers)), `${year + 1}: a name twice`);
    assert.ok(!names(state.drivers).includes(champion), `${year + 1}: the champion is still in F2`);
    const f1 = state.f1.teams.flatMap(team => names(team.drivers));
    assert.equal(f1.length, 22);
    assert.ok(unique([...f1, ...names(state.drivers)]), `${year + 1}: somebody races in F1 and F2`);
    assert.ok(seated.every(driver => driver.rating >= 55 && driver.rating <= 88));
    assert.ok(state.drivers.filter(driver => !driver.team).length >= 3, 'there are drivers without a seat to choose from');
  }
});

test('F1 is worked out as quick results and stays the same when it is asked twice', () => {
  const state = seasons.newLeagueState('F2', 'DAMS', 2027, 'seed');
  seasons.playF1Until(state, 2027, '2027-04-04', 'seed');
  assert.equal(state.f1.races.length, 3);
  const before = JSON.stringify(state.f1);
  seasons.playF1Until(state, 2027, '2027-04-04', 'seed');
  assert.equal(JSON.stringify(state.f1), before);
  const race = state.f1.races[0];
  assert.equal(race.quali.length, 22);
  assert.equal(race.results.length, 22);
  assert.equal(race.results.reduce((sum, row) => sum + row.points, 0), 101);
  assert.equal(seasons.f1Table(state).teams.reduce((sum, row) => sum + row.points, 0), 303);
});

test('a saved league comes back the same, and a save without one opens in F1', () => {
  const state = seasons.newLeagueState('F2', 'DAMS', 2027, 'seed');
  seasons.playF1Until(state, 2027, '2027-06-06', 'seed');
  assert.deepEqual(seasons.restoreLeague(JSON.parse(JSON.stringify(state))), state);
  assert.equal(seasons.restoreLeague(undefined), null);
  assert.equal(seasons.restoreLeague({ id: 'F9' }), null);
});

test('a weekend in F2: one qualifying, a sprint race with the top ten reversed, then the feature race', () => {
  const game = newLeagueCareer('DAMS', 7);
  assert.equal(game.constructors.length, 11);
  assert.equal(game.seasonRaceCount, 14);
  game.simulateCalendarDaysTo(game.calendarDateIsoForRound(1));
  game.runQualifying();
  assert.equal(game.qualifyingRound, 1, 'one session sets the grid');
  const grid = game.qualifyingDisplayResults.map(row => row.name);
  assert.equal(grid.length, 22);
  game.simulateRace(false);
  const start = [...game.pendingRace.liveSnapshots[0].entries].sort((a, b) => a.startingGridPosition - b.startingGridPosition).map(entry => entry.name);
  assert.deepEqual(start, leagues.reversedTopTen(grid));
  assert.equal(game.pendingRace.totalLaps, Math.ceil(120 / 5.412));
  game.finishRace();
  const sprint = game.sprintWeekend.results;
  assert.deepEqual(sprint.filter(row => row.points).map(row => row.points), [10, 8, 6, 5, 4, 3, 2, 1]);
  assert.equal(game.qualifyingRound, 1, 'the grid for Sunday stays');
  assert.deepEqual(game.qualifyingDisplayResults.map(row => row.name), grid);
  game.simulateRace(true);
  assert.equal(game.completedRaces.length, 1);
  const race = game.completedRaces[0], all = [...race.results, ...race.fantasyResults];
  assert.equal(race.totalLaps, Math.ceil(170 / 5.412));
  const pole = all.find(row => row.name === grid[0]);
  assert.ok(pole.bonusPoints >= 2, 'pole gives two points');
  const bonus = all.reduce((sum, row) => sum + (row.bonusPoints ?? 0), 0);
  assert.ok(bonus === 2 || bonus === 3);
  assert.equal(all.reduce((sum, row) => sum + row.points, 0), 101 + 39 + bonus);
  const saved = game.normalizeSavedRace(JSON.parse(JSON.stringify(race)));
  assert.equal([...saved.results, ...saved.fantasyResults].reduce((sum, row) => sum + row.points, 0), 101 + 39 + bonus);
});

test('a lower league has no F1 work: no parts, engines to count, staff bills or F1 mails', () => {
  const game = newLeagueCareer('Trident', 11);
  game.simulateFullSeason();
  assert.equal(game.completedRaces.length, 14, game.toast);
  assert.deepEqual(game.carParts, {});
  assert.deepEqual(game.sponsorContracts, []);
  assert.ok(Object.values(game.powerUnitStates).every(unit => !unit.engineReplacements && !unit.gridPenaltyNextRace));
  assert.ok(game.careerMail.every(mail => !/academy|wind tunnel|cost cap|staff salary/i.test(`${mail.subject} ${mail.body}`)), game.careerMail.map(mail => mail.subject).join(' | '));
  assert.ok(game.seasonExpenses < 5_000_000, `spent ${game.seasonExpenses}`);
  assert.equal(game.leagueState.f1.races.length, 24);
});

test('a career in F2 is saved and opens again in F2', () => {
  const { saveForReal, reopen } = require('./helpers/real-game.cjs');
  const game = newLeagueCareer('Hitech', 5);
  game.simulateCalendarDaysTo(game.calendarDateIsoForRound(1));
  game.runQualifying();
  game.simulateRace(true);
  game.simulateRace(true);
  assert.equal(game.completedRaces.length, 1);
  saveForReal(game);
  const again = reopen(game);
  assert.equal(again.lowerLeague, true);
  assert.deepEqual(again.constructors.map(team => team.name), game.constructors.map(team => team.name));
  assert.equal(again.seasonRaceCount, 14);
  assert.deepEqual(again.championshipStandings, game.championshipStandings);
  assert.deepEqual(again.leagueState, game.leagueState);
});

test('every answer to every story does something and says so', () => {
  const { LEAGUE_STORIES } = loadDomain('league-stories');
  for (const kind of Object.keys(LEAGUE_STORIES)) {
    const count = LEAGUE_STORIES[kind].options({ ...storyFacts }).length;
    for (let answer = 0; answer < count; answer++) {
      const game = newLeagueCareer('DAMS', 9);
      for (const driver of game.leagueState.drivers.filter(item => item.team === 'DAMS')) { driver.pay = -300000; driver.junior = 'Haas'; driver.rating = 76; }
      assert.ok(game.startLeagueStory(kind), `${kind} does not start`);
      const mail = game.careerMail.find(item => item.action?.kind === 'story' && !item.action.resolved);
      const before = JSON.stringify([game.careerBudget, game.driverMorale, game.leagueState]);
      game.answerStory(mail.id, mail.action.options[answer].key);
      assert.equal(mail.action.resolved, true);
      assert.ok(mail.action.result.length > 20, `${kind} ${answer}`);
      assert.notEqual(JSON.stringify([game.careerBudget, game.driverMorale, game.leagueState]), before, `${kind} ${answer} changes nothing`);
      assert.equal(game.fantasyDriverAssets.length, 2);
      assert.ok(!/undefined|NaN/.test(`${mail.subject}${mail.body}${mail.action.result}`), mail.body + mail.action.result);
    }
  }
});
const storyFacts = { driver: 'A B', mate: 'C D', f1Team: 'Haas', sponsor: 'X', money: 100000 };

test('the driver you choose for next season has the seat after the winter', () => {
  const game = newLeagueCareer('DAMS', 21);
  for (const driver of game.leagueState.drivers.filter(item => item.team === 'DAMS')) driver.until = 2027;
  game.simulateFullSeason();
  const option = game.leagueCandidates(0).find(row => row.team === '' );
  game.chooseLeagueDriver(0, option.name);
  assert.equal(game.leagueState.wanted[0], option.name);
  game.beginCareerOffseason();
  game.advanceCareerDays(60);
  assert.ok(game.fantasyDriverAssets.some(asset => asset.name === option.name));
});

test('an F1 career has no league state', () => {
  const { newCareer } = require('./helpers/real-game.cjs');
  const game = newCareer('Haas', 3, 2027);
  assert.equal(game.lowerLeague, false);
  assert.equal(game.leagueState, null);
  assert.equal(game.constructors.length, 11);
});

test('the F1 teams come back when you leave the F2 list or open an F1 save', () => {
  const { newCareer, saveForReal, reopen } = require('./helpers/real-game.cjs');
  const f1 = newCareer('Williams', 4), names = f1.constructors.map(team => team.name);
  assert.equal(names.length, 11);
  const game = newLeagueCareer('DAMS', 3);
  assert.notDeepEqual(game.constructors.map(team => team.name), names);
  game.showF1Grid();
  assert.deepEqual(game.constructors.map(team => team.name), names);
  saveForReal(f1);
  const again = reopen(f1);
  assert.equal(again.lowerLeague, false);
  assert.deepEqual(again.constructors.map(team => team.name), names);
});

test('the profile of an F2 driver shows the age and talent the league gave him', () => {
  const game = newLeagueCareer('DAMS', 3);
  for (const driver of game.leagueState.drivers.filter(item => item.team === 'DAMS')) {
    const profile = game.driverProfileFor(driver.name);
    assert.equal(profile.age, driver.age);
    assert.equal(profile.potential, String(driver.potential));
  }
});

test('a driver who gets better over the winter is also quicker on track', () => {
  const game = newLeagueCareer('DAMS', 3);
  const skill = driver => game.driverOverallFromAttributes(game.driverAttributeProfile(driver.name).attributes);
  game.simulateFullSeason();
  game.beginCareerOffseason();
  game.advanceCareerDays(60);
  for (const driver of game.leagueState.drivers.filter(item => item.team)) assert.ok(Math.abs(skill(driver) - driver.rating) <= 1, `${driver.name}: skills ${skill(driver)}, rating ${driver.rating}`);
  for (const asset of game.fantasyDriverAssets) assert.equal(asset.rating, game.leagueState.drivers.find(driver => driver.name === asset.name).rating);
});

test('choosing one new driver does not cost you the other one', () => {
  for (const wanted of ['somebody else', 'a driver who is gone']) {
    const game = newLeagueCareer('Campos Racing', 5), state = game.leagueState, year = game.seasonYear;
    const [first, second] = seasons.seatsOf(state);
    for (const driver of [first, second]) Object.assign(driver, { until: year, pay: -100_000, age: 19, rating: 70 });
    const other = state.drivers.find(driver => !driver.team);
    state.wanted = [wanted === 'somebody else' ? other.name : 'Nobody Here', ''];
    const table = rows => rows.map(row => ({ name: row.name, points: 0 }));
    moves.winter(state, { year, seed: 'seed', teams: table(state.teams), drivers: table(everybody(state).filter(driver => driver !== first && driver !== second)) });
    const now = names(seasons.seatsOf(state));
    assert.ok(now.includes(second.name), `${wanted}: ${now.join()}`);
    assert.equal(now.includes(first.name), wanted !== 'somebody else', `${wanted}: ${now.join()}`);
  }
});

test('a failure in practice cannot stop an F2 team without money from qualifying', () => {
  let failures = 0;
  // Every kind of day, from the unluckiest roll to the luckiest one.
  for (let roll = 0; roll < 1; roll += 0.04) {
    const game = newLeagueCareer('LN4 Fusion', 1), hashRandom = game.hashRandom;
    game.careerBudget = 0;
    game.advanceCareerDays(14);
    game.hashRandom = key => key.startsWith('practice-engine') ? () => 0 : key.startsWith('friday-practice') ? () => roll : hashRandom.call(game, key);
    game.runPracticeSession();
    failures += game.fridayPracticeNow().log[0].cars.filter(car => car.incident === 'failure').length;
    assert.equal(game.failedEngineCars().length, 0);
    game.runFullQualifying();
    assert.equal(game.qualifyingRound, game.nextRound, game.toast);
  }
  assert.ok(failures > 0, 'no failure happened, so this proves nothing');
});

test('a driver does not leave for F1 in the middle of a race weekend', () => {
  const game = newLeagueCareer('DAMS', 3);
  game.leagueState.drivers.find(driver => driver.team === 'DAMS').rating = 80;
  game.leagueState.story = null;
  assert.ok(game.startLeagueStory('f1-wants-driver'));
  const { mailId, facts } = game.leagueState.story;
  game.advanceCareerDays(14);
  game.runFullQualifying();
  while (game.canRunFridayPractice()) game.runFridayPractice();
  game.runFullQualifying();
  assert.equal(game.qualifyingRound, game.nextRound);
  game.answerLeagueStory(mailId, 'go');
  assert.ok(game.fantasyDriverAssets.some(asset => asset.name === facts.driver));
  assert.equal(game.leagueState.story?.mailId, mailId, 'the letter stays open');
  game.answerLeagueStory(mailId, 'stay');
  assert.equal(game.leagueState.story, null);
});
