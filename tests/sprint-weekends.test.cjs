const { test } = require('node:test');
const assert = require('node:assert/strict');
const { newCareer, saveForReal, reopen, startNextRace, onRaceDay } = require('./helpers/real-game.cjs');

const SPRINT_POINTS = [8, 7, 6, 5, 4, 3, 2, 1];
/** A Williams career in 2027, whose first round (Bahrain) is a sprint weekend, on race day. */
const sprintCareer = (seed = 7) => onRaceDay(newCareer('Williams', seed, 2027, true));
const qualify = game => { for (let i = 0; i < 3; i++) game.runQualifying(); };
/** Everything up to and including the sprint. */
const pastSprint = (seed, prepare = () => {}) => { const game = sprintCareer(seed); game.runFridayPractice(true, true); prepare(game); qualify(game); game.simulateRace(true); return game; };
const own = game => game.fantasyDriverAssets.map(asset => asset.displayName || asset.name);

test('2026 has its six real sprint rounds, 2027 and later have ten', () => {
  const in2026 = newCareer('Williams', 1, 2026, true);
  assert.deepEqual(in2026.calendar.filter(race => in2026.sprintRound(race.name)).map(race => race.name), ['Chinese', 'Miami', 'Canadian', 'British', 'Dutch', 'Singapore']);
  const in2027 = sprintCareer();
  assert.deepEqual(in2027.calendar.filter(race => in2027.sprintRound(race.name)).map(race => race.name),
    ['Bahrain', 'Australian', 'Japanese', 'Canadian', 'Monaco', 'British', 'Italian', 'São Paulo', 'Qatar', 'Abu Dhabi']);
});

test('a sprint is about 100 km', () => {
  const game = sprintCareer();
  assert.equal(game.sprintLaps(), 19);
});

test('a sprint weekend has one practice session', () => {
  const game = sprintCareer();
  assert.equal(game.canRunFridayPractice(), true);
  game.runPracticeSession(true, true);
  assert.equal(game.canRunFridayPractice(), false);
  assert.equal(game.practiceSessionsRun(), 1);
});

test('sprint qualifying sets the grid of the sprint, and nothing of the Grand Prix', () => {
  const game = sprintCareer();
  game.runFridayPractice(true, true);
  qualify(game);
  assert.deepEqual([game.q1Results.length, game.q2Results.length, game.q3Results.length], [22, 16, 10]);
  const grid = game.qualifyingDisplayResults.map(row => row.name), times = game.qualifyingDisplayResults.map(row => row.gap);
  game.simulateRace(false);
  assert.equal(game.pendingRace.sprintRace, true);
  assert.equal(game.pendingRace.totalLaps, 19);
  const starts = [...game.pendingRace.liveSnapshots[0].entries].sort((a, b) => a.startingGridPosition - b.startingGridPosition).map(car => car.name);
  assert.deepEqual(starts, grid);
  game.finishRace();
  assert.equal(game.qualifyingRound === game.nextRound, false);
  assert.equal(game.completedRaces.length, 0);
  qualify(game);
  assert.notDeepEqual(game.qualifyingDisplayResults.map(row => row.gap), times);
  assert.equal(game.qualifyingResultPending(), true, 'Sunday\'s order is shown as well');
});

test('the first eight score, and the points count for both championships at once', () => {
  const game = pastSprint(7), results = game.sprintWeekend.results;
  const finishers = results.filter(row => row.status !== 'DNF');
  assert.deepEqual(finishers.slice(0, 8).map(row => row.points), SPRINT_POINTS);
  assert.ok(results.slice(8).every(row => row.points === 0));
  const table = new Map(game.driverStandings.map(row => [row.name, row.points]));
  for (const row of results) assert.equal(table.get(row.name), row.points, row.name);
  assert.equal(game.championshipStandings.reduce((sum, row) => sum + row.points, 0), 36);
});

test('after Sunday the weekend holds both results, and the sprint is no Grand Prix win', () => {
  const game = pastSprint(7), sprint = game.sprintWeekend.results.map(row => ({ ...row }));
  qualify(game);
  game.simulateRace(true);
  assert.equal(game.completedRaces.length, 1);
  const race = game.completedRaces[0], all = [...race.results, ...race.fantasyResults];
  assert.deepEqual(race.sprint.results.map(row => row.name), sprint.map(row => row.name));
  const total = all.reduce((sum, row) => sum + row.points, 0);
  assert.equal(total, 36 + 101);
  assert.equal(race.fantasyPoints, race.fantasyResults.reduce((sum, row) => sum + row.points, 0));
  assert.equal(all.find(row => row.position === 1).name, race.winner.replace(' (Your Team)', ''));
  assert.equal(game.driverStandings.reduce((sum, row) => sum + row.points, 0), 137);
  assert.equal(game.sprintPending(), false);
});

test('a dry sprint needs no pit stop', () => {
  let dry = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const game = sprintCareer(seed);
    game.runFridayPractice(true, true); qualify(game); game.simulateRace(false);
    const race = game.pendingRace;
    if (/[123]/.test(race.sky)) continue;
    dry++;
    for (const car of race.liveSnapshots.at(-1).entries) assert.equal(car.pitStops, 0, car.name);
  }
  assert.ok(dry > 0);
});

test('each car starts on the tyre and with the approach you choose', () => {
  const game = sprintCareer(7);
  game.runFridayPractice(true, true); qualify(game);
  const [one, two] = own(game);
  game.setSprintTyre(one, 'Soft'); game.setSprintApproach(one, 'attack');
  game.setSprintTyre(two, 'Hard'); game.setSprintApproach(two, 'care');
  game.simulateRace(false);
  const first = game.pendingRace.liveSnapshots[0].entries, tyre = name => first.find(car => car.name === name).tyre;
  assert.deepEqual([tyre(one), tyre(two)], ['Soft', 'Hard']);
  assert.deepEqual([game.paceModeFor(one), game.battleModeFor(one)], ['push', 'attack']);
  assert.deepEqual([game.paceModeFor(two), game.battleModeFor(two)], ['conserve', 'balanced']);
});

test('grid penalties wait for the Grand Prix', () => {
  const game = pastSprint(7, g => { g.powerUnitState(g.fantasyDriverAssets[0]).gridPenaltyNextRace = 5; });
  assert.equal(game.powerUnitState(game.fantasyDriverAssets[0]).gridPenaltyNextRace, 5);
  qualify(game);
  game.simulateRace(true);
  assert.ok(game.completedRaces[0].raceEvents.some(event => event.startsWith('GRID PENALTY')));
});

test('wear carries over, and the setup is free again until qualifying', () => {
  const game = sprintCareer(7);
  game.runFridayPractice(true, true);
  const asset = game.fantasyDriverAssets[0], name = own(game)[0], before = game.powerUnitState(asset).engineWearPercent;
  const knew = game.setupKnowledgeFor(name);
  qualify(game);
  assert.equal(game.setupLocked(), true);
  game.simulateRace(true);
  assert.ok(game.powerUnitState(asset).engineWearPercent > before);
  assert.equal(game.setupLocked(), false);
  assert.ok(game.setupKnowledgeFor(name) > knew, 'the sprint taught the team something');
  assert.equal(game.latestSessionLabel(), 'Sprint');
  game.setSetupValue(name, 0, 12);
  assert.equal(game.setupValuesFor(name)[0], 12);
});

test('damage from the sprint is repaired and paid for', () => {
  const game = sprintCareer(7), name = own(game)[0];
  game.runFridayPractice(true, true); qualify(game); game.simulateRace(false);
  game.playRestOfRace();
  const last = game.pendingRace.liveSnapshots.at(-1).entries;
  for (const car of last) if (car.fantasy) { car.damage = undefined; car.status = 'Finished'; }
  last.find(car => car.name === name).damage = [{ part: 'front-wing', severity: 'medium', secondsPerLap: 0.5, lap: 3 }];
  const budget = game.careerBudget;
  game.finishRace();
  assert.equal(game.careerBudget, budget - 80_000);
  assert.deepEqual(game.sprintWeekend.repairs, [{ name, text: 'Front wing damaged', cost: 80_000 }]);
});

test('no driver changes between the sprint and the Grand Prix', () => {
  const game = pastSprint(7);
  assert.equal(game.canManageTeamOrders, false);
  assert.equal(game.canSubstituteReserve, false);
});

test('a reload keeps the sprint and its plan', () => {
  const planned = sprintCareer(7);
  planned.runFridayPractice(true, true); qualify(planned);
  planned.setSprintTyre(own(planned)[0], 'Hard');
  saveForReal(planned);
  assert.equal(reopen(planned).sprintPlanFor(own(planned)[0]).tyre, 'Hard');
  const raced = pastSprint(7);
  saveForReal(raced);
  const again = reopen(raced);
  assert.deepEqual(again.sprintWeekend, JSON.parse(JSON.stringify(raced.sprintWeekend)));
  assert.equal(again.sprintPending(), false);
  qualify(again); again.simulateRace(true);
  const points = again.driverStandings.map(row => row.points);
  saveForReal(again);
  assert.deepEqual(reopen(again).driverStandings.map(row => row.points), points);
});

test('a career from before sprints gets them next season', () => {
  const game = newCareer('Williams', 7, 2027, true);
  delete game.sprintsFrom;
  saveForReal(game);
  const again = reopen(game);
  assert.equal(again.sprintsFrom, 2028);
  assert.equal(again.sprintRound('Bahrain'), false);
});

test('a casual career plays the sprint with the rest of the weekend', () => {
  const game = sprintCareer(7);
  game.gameMode = 'casual';
  game.playCasualRace();
  assert.equal(game.completedRaces.length, 1);
  assert.equal(game.completedRaces[0].sprint.results.length, 22);
});

test('a simulated season has ten sprints', () => {
  const game = newCareer('Williams', 11, 2027, true);
  game.simulateFullSeason();
  assert.equal(game.completedRaces.length, 24, game.toast);
  assert.equal(game.completedRaces.filter(race => race.sprint).length, 10);
  assert.equal(game.driverStandings.reduce((sum, row) => sum + row.points, 0), 24 * 101 + 360);
});

test('six drop out in Q1 and six in Q2 with 22 cars', () => {
  const game = newCareer('Williams', 3);
  let sizes;
  const { simulateRace } = game;
  game.simulateRace = function (...args) { sizes = [this.q1Results.length, this.q2Results.length, this.q3Results.length]; return simulateRace.apply(this, args); };
  startNextRace(game, true);
  assert.deepEqual(sizes, [22, 16, 10]);
  assert.deepEqual(game.qualiDropouts(), { q1: 6, q2: 6 });
});

test('the weekend shows eight steps, and the next step leads through them', () => {
  const game = sprintCareer(7), next = () => game.dockNextStep().label;
  const now = () => game.weekendFlow().find(step => step.state === 'now').label;
  assert.deepEqual(game.weekendFlow().map(step => step.label), ['Practice', 'Sprint quali', 'Sprint', 'Qualifying', 'Grid', 'Race plan', 'Race', 'Results']);
  assert.deepEqual([now(), next()], ['Practice', 'Run practice']);
  game.runFridayPractice(true, true);
  assert.deepEqual([now(), next()], ['Sprint quali', 'Start SQ1']);
  qualify(game);
  assert.deepEqual([now(), next()], ['Sprint quali', 'Go to the sprint']);
  game.showGridAfterQualifying();
  assert.deepEqual([now(), next(), game.raceStage()], ['Sprint', 'Start the sprint', 'sprint']);
  game.simulateRace(true);
  assert.deepEqual([now(), next()], ['Qualifying', 'Start Q1']);
  assert.equal(game.weekendFlow()[2].state, 'done');
});

test('looking after the car saves the engine, attacking costs it', () => {
  const worn = approach => {
    const game = sprintCareer(7), asset = game.fantasyDriverAssets[0], before = game.powerUnitState(asset).engineWearPercent;
    game.runFridayPractice(true, true); qualify(game);
    const start = game.powerUnitState(asset).engineWearPercent;
    assert.ok(start >= before);
    if (approach) game.setSprintApproach(own(game)[0], approach);
    game.simulateRace(true);
    return game.powerUnitState(asset).engineWearPercent - start;
  };
  const normal = worn('');
  assert.ok(worn('care') < normal * 0.8);
  assert.ok(worn('attack') > normal * 1.2);
});

test('the sprint qualifying screen follows your cars from session to session', () => {
  const game = sprintCareer(7);
  game.runFridayPractice(true, true);
  assert.deepEqual(game.sprintQualiSteps().map(step => step.state), ['Next', 'Later', 'Later']);
  assert.ok(game.sprintQualiCars().every(car => car.state === 'Ready for SQ1'));
  game.runQualifying();
  assert.deepEqual(game.sprintQualiSteps().map(step => step.state), ['Done', 'Next', 'Later']);
  for (const car of game.sprintQualiCars()) assert.equal(car.state, car.place <= 16 ? 'Through to SQ2' : 'Out in SQ1');
});

test('after the sprint the page header shows the teams place and points', () => {
  const game = pastSprint(7);
  game.navigateDock('season', 'race');
  assert.deepEqual(game.heroFacts().map(fact => fact.label), ['Air Sat', 'Rain Sat', 'Teams', 'Points']);
});

test('the calendar marks the sprint rounds and splits the points of the last sprint weekend', () => {
  const game = pastSprint(7);
  assert.equal(game.sprintRoundCount(), 10);
  assert.deepEqual(game.roundList()[0], { round: 1, name: 'Bahrain', sprint: true, dates: '12–14 Mar' });
  assert.equal(game.sprintWeekendPoints(), null);
  qualify(game); game.simulateRace(true);
  const { rows } = game.sprintWeekendPoints(), team = rows.pop();
  for (const key of ['sprint', 'race', 'total']) assert.equal(team[key], rows.reduce((sum, row) => sum + row[key], 0));
  assert.ok(rows.every(row => row.sprint + row.race === row.total));
  // A single race shows only the points of that race, with the winner on 25.
  assert.equal(game.latestRace.results.concat(game.latestRace.fantasyResults).filter(row => row.sprintPoints).length, 8);
  assert.equal(game.latestRaceDisplayResults[0].points, 25);
});
