const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer, onRaceDay, startNextRace } = require('./helpers/real-game.cjs');
const commentary = loadTs('src/app/domain/race-commentary.ts');
const total = rows => rows.reduce((sum, row) => sum + row.points, 0);
const nameOf = asset => asset.displayName || asset.name;
const play = (game, races) => { for (let race = 0; race < races; race++) startNextRace(game, true); };

test('a driver keeps all points while a stand-in has the seat and after changing teams', () => {
  const game = newCareer('Williams', 1);
  play(game, 2);
  const leader = game.driverStandings[0], from = game.constructors.find(team => team.name === leader.team), seat = from.drivers.findIndex(driver => driver.name === leader.name), driver = from.drivers[seat];
  assert.ok(leader.points > 0);
  from.drivers = from.drivers.map((item, index) => index === seat ? { name: 'Stand In', rating: 75, team: from.name } : item);
  const injured = game.driverStandings;
  assert.deepEqual(injured.filter(row => row.name === leader.name).map(row => [row.points, row.team]), [[leader.points, from.name]]);
  assert.equal(total(injured), total(game.championshipStandings));
  assert.equal(new Set(injured.map(row => row.name)).size, injured.length);
  const to = game.constructors.find(team => team.name === 'Audi');
  to.drivers = [{ ...driver, team: to.name }, to.drivers[1]];
  const moved = game.driverStandings.find(row => row.name === leader.name);
  assert.deepEqual([moved.points, moved.team], [leader.points, 'Audi']);
  assert.equal(total(game.driverStandings), total(game.championshipStandings));
});

test('points, wins and podiums come along when a driver joins your team', () => {
  const game = newCareer('Williams', 1);
  play(game, 1);
  const winner = game.completedRaces[0].results.find(result => result.position === 1);
  assert.ok(winner, 'a rival won');
  Object.assign(game.fantasyDriverAssets[0], { name: winner.name, displayName: winner.name });
  const row = game.driverStandings.filter(item => item.name === winner.name);
  assert.deepEqual(row.map(item => [item.points, item.fantasy]), [[winner.points, true]]);
  assert.equal(game.driverWins(winner.name, true), 1);
  assert.equal(game.driverPodiums(winner.name, true), 1);
});

test('qualifying waits for race week, and asking for it early moves the calendar', () => {
  const game = newCareer('Williams', 1);
  play(game, 1);
  // A broken engine has to be replaced first, and that is another test.
  for (const asset of game.fantasyDriverAssets) game.powerUnitState(asset).engineBroken = false;
  const before = game.careerCalendarDateIso;
  assert.ok(game.calendarDaysUntilRaceWeekend > 0);
  game.runFullQualifying();
  assert.notEqual(game.qualifyingRound, game.nextRound);
  for (let tries = 0; game.calendarDaysUntilRaceWeekend > 0 && tries < 20; tries++) {
    const decision = game.activeCalendarDecisionEvent;
    if (decision && !decision.resolved) game.resolveCalendarDecision(decision.choiceB);
    if (game.pendingDepartmentDispute) game.resolveDepartmentDispute('balanced');
    game.runFullQualifying();
  }
  assert.ok(game.careerCalendarDateIso > before);
  assert.equal(game.careerCalendarDateIso, game.nextCalendarRaceStartIso);
  game.runFullQualifying();
  assert.notEqual(game.qualifyingRound, game.nextRound, 'practice comes first');
  game.runFridayPractice(true);
  game.runFullQualifying();
  assert.equal(game.qualifyingRound, game.nextRound);
});

test('a casual weekend lives through the days before the race', () => {
  const game = newCareer('Williams', 1);
  play(game, 1);
  game.gameMode = 'casual';
  const raceWeek = game.nextCalendarRaceStartIso;
  game.playCasualRace();
  assert.ok(game.careerCalendarDateIso >= raceWeek);
});

test('the message about a failed engine names the real grid penalty', () => {
  const game = onRaceDay(newCareer('Williams', 1));
  const asset = game.fantasyDriverAssets[0], state = game.powerUnitState(asset);
  state.engineBroken = true;
  game.runFullQualifying();
  assert.equal(game.enginePenaltyLabel(asset), 'NO PENALTY');
  assert.match(game.toast, /no grid penalty/);
  state.engineReplacements = 3;
  game.runFullQualifying();
  assert.match(game.toast, /5-place grid penalty/);
  assert.notEqual(game.qualifyingRound, game.nextRound);
});

test('the pit wall gives no pit advice in the last laps or after the flag', () => {
  const game = newCareer('Williams', 1);
  startNextRace(game, false);
  const laps = game.pendingRace.totalLaps;
  game.pendingRaceDecision = null;
  game.liveRaceLap = laps;
  assert.equal(game.livePitWallBrief.title, 'Chequered flag');
  for (const left of [1, 2, 3]) { game.liveRaceLap = laps - left; assert.doesNotMatch(game.livePitWallBrief.title, /Pit now|undercut|overcut/); }
});

test('a driver sounds like their personality on the radio', () => {
  assert.equal(commentary.personaFor('The Team Player', 'Alex Albon'), 'upbeat');
  assert.equal(commentary.personaFor('The Hothead', 'Alex Albon'), 'fiery');
  assert.equal(commentary.personaFor('Unknown', 'Alex Albon'), commentary.driverPersona('Alex Albon'));
  const game = newCareer('Williams', 1);
  for (const asset of game.fantasyDriverAssets) assert.equal(game.driverVoice(nameOf(asset)), commentary.personaFor(game.driverPersonality(nameOf(asset)), nameOf(asset)));
});

test('the next-step button never sends you back and forth between contracts and car wear', () => {
  const game = newCareer('Williams', 1);
  play(game, 1);
  game.departmentDisputes = [];
  Object.defineProperty(game, 'activeCalendarDecisionEvent', { value: null });
  // Expiring contracts are only raised near the end of the season: two races left here.
  game.calendar = game.calendar.slice(0, 3);
  for (const asset of game.fantasyDriverAssets) { game.contractState(asset).racesRemaining = 1; Object.assign(game.powerUnitState(asset), { engineBroken: false, engineWearPercent: 0, gearboxWearPercent: 100, gearboxReplacements: 0 }); }
  game.activeTab = 'career';
  const visited = [];
  for (let press = 0; press < 5; press++) {
    const key = game.dockNextStep().key;
    visited.push(key);
    if (key === 'travel') break;
    if (key === 'driver-contracts') game.navigateDock('team', 'contracts');
    else if (key === 'service') game.openCarParts();
    else break;
  }
  assert.deepEqual(visited, ['driver-contracts', 'service', 'travel']);
});
