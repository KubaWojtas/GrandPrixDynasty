const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer, newLeagueCareer, startNextRace, tick } = require('./helpers/real-game.cjs');
const { finishFrame, crossingTimes, listedPlaces, FINISH_SECONDS } = loadTs('src/app/domain/finish-film.ts');

/** Drives the race up to the flag, with the engineer making every decision. */
function toTheFlag(seed) {
  const game = newCareer('Williams', seed, 2027);
  startNextRace(game, false);
  while (game.liveRaceLap < game.pendingRace.totalLaps || game.pendingRaceDecision) {
    if (game.pendingRaceDecision) game.letEngineerDecide(); else game.nextRaceLap();
  }
  game.stopAutoRace();
  game.films = [];
  return game;
}

test('the finish film shows the places and points of the official result', () => {
  for (const seed of [11, 12, 13, 14, 15, 16]) {
    const game = toTheFlag(seed), race = game.pendingRace;
    game.showFinish(); game.showFinish();
    assert.equal(game.films.length, 1, 'one finish per race');
    const film = game.films[0], end = finishFrame(film, FINISH_SECONDS);
    game.leaveFilm();
    assert.deepEqual([game.films.map(one => one.kind), game.pendingRace, game.showRaceSummary], [['table'], null, true], 'the championship, and then the results');
    for (const car of film.own) {
      const result = race.fantasyResults.find(row => row.name === car.name);
      assert.deepEqual([car.place ? car.official : 0, car.points], [result.status === 'DNF' ? 0 : result.position, result.points], `seed ${seed}: ${car.name}`);
      assert.ok(end.facts.some(fact => fact.value === (car.place ? `P${car.official}` : 'Out')));
    }
  }
});

test('every car crosses in order, well inside the film, and never on top of another car', () => {
  const gaps = Array.from({ length: 22 }, (_, i) => i * i * .4), times = crossingTimes(gaps);
  times.slice(1).forEach((time, i) => assert.ok(time - times[i] >= .089));
  assert.ok(times.at(-1) < FINISH_SECONDS - .5);
  assert.deepEqual(crossingTimes([]), []);
});

const film = (places, official = places) => ({ kind: 'finish', race: 'Test Grand Prix', color: '#64c4ff',
  cars: Array.from({ length: 20 }, (_, i) => ({ name: `Driver Name${i + 1}`, color: '#fff', own: places.includes(i + 1), gap: i })),
  own: places.map((place, i) => ({ name: place ? `Driver Name${place}` : `Driver Out${i}`, team: 'Team', place, official: official[i], points: 0 })) });
test('the words follow the result: a win, a penalty and two cars out', () => {
  assert.equal(finishFrame(film([1, 12]), FINISH_SECONDS).head, 'You win!');
  assert.equal(finishFrame(film([1, 12]), 0).head, 'To the line');
  const penalty = finishFrame(film([1, 12], [3, 12]), FINISH_SECONDS);
  assert.equal(penalty.head, 'P3');
  assert.match(penalty.sub, /Name1 goes from P1 to P3/);
  const out = finishFrame(film([0, 0]), FINISH_SECONDS);
  assert.equal(out.head, 'Out');
  assert.match(out.sub, /None of your cars finished/);
  assert.deepEqual(listedPlaces(film([12, 18])), [0, 1, 2, 3, 4, 5, 6, 7, 11, 17]);
});

test('names a player typed are drawn as text', () => {
  const typed = film([1, 2]);
  typed.cars[0].name = typed.own[0].name = '<img/src=x>';
  assert.doesNotMatch(finishFrame(typed, FINISH_SECONDS).art, /<img/);
});

const { stopFrame, stopSeconds } = loadTs('src/app/domain/stop-film.ts');
test('every stop of your own cars gets a film with the real tyres, cost and place', () => {
  let stops = 0;
  for (const seed of [11, 12, 13]) {
    const game = newCareer('Williams', seed, 2027);
    startNextRace(game, false);
    const race = game.pendingRace, made = () => race.liveSnapshots[game.liveRaceLap - 1]?.entries.filter(car => car.fantasy).reduce((sum, car) => sum + car.pitStops, 0) ?? 0;
    while (game.liveRaceLap < race.totalLaps) {
      if (game.pendingRaceDecision) { game.letEngineerDecide(); continue; }
      const before = made(), films = game.films.length;
      game.nextRaceLap();
      assert.equal(game.films.length - films, made() - before, `seed ${seed}, lap ${game.liveRaceLap}`);
    }
    for (const film of game.films.filter(one => one.kind === 'stop')) {
      const entry = race.liveSnapshots[film.lap - 1].entries.find(car => car.name === film.car.name), end = stopFrame(film, stopSeconds(film));
      assert.deepEqual([film.to.tyre, film.car.position], [entry.tyre, entry.position]);
      assert.equal(end.head, `${(film.seconds + (film.trouble?.seconds ?? 0)).toFixed(1)} s`);
      assert.equal(end.facts.at(-1).value, `P${entry.position}`);
      stops++;
    }
  }
  assert.ok(stops >= 6);
});

test('a stop that goes wrong takes longer and says why', () => {
  const stop = { kind: 'stop', lap: 24, color: '#64c4ff', car: { name: 'Alex Albon', position: 9 }, from: { tyre: 'Medium', color: '#e5b053' }, to: { tyre: 'Hard', color: '#d9dee7' }, seconds: 22.8, trouble: null, served: 0 };
  const slow = { ...stop, trouble: { seconds: 6.6, cause: 'a wheel gun that fails' } };
  assert.ok(stopSeconds(slow) > stopSeconds(stop) + 4);
  assert.match(stopFrame(slow, 3).art, />Wheel gun fails</);
  assert.deepEqual(stopFrame(slow, stopSeconds(slow)).facts.map(fact => fact.value), ['+6.6 s', 'P9']);
  assert.match(stopFrame(stop, 1).sub, /^Alex Albon goes from medium to hard tyres\./);
});

test('the race waits for a film and then goes on with the lap that was due', () => {
  const game = newCareer('Williams', 11, 2027);
  startNextRace(game, false);
  game.stopAutoRace();
  game.nextRaceLap(); game.pendingRaceDecision = null;
  game.autoRace(); game.pendingRaceDecision = null;
  const lap = game.liveRaceLap;
  game.films = [{ kind: 'stop' }];
  tick();
  assert.equal(game.liveRaceLap, lap);
  game.leaveFilm();
  assert.deepEqual([game.liveRaceLap, game.films.length, game.lapWaitsForFilm], [lap + 1, 0, false]);
  game.stopAutoRace();
});

const { tableFrame, TABLE_SECONDS } = loadTs('src/app/domain/table-film.ts');
test('the championship comes after the finish and before the results', () => {
  const game = toTheFlag(11);
  game.finishRace();
  const [film] = game.films, table = game.championshipStandings;
  assert.deepEqual(film.teams.map(team => [team.name, team.points]), table.map(row => [row.name, row.points]));
  assert.ok(film.teams.every(team => team.gained === team.points), 'the first race brought every point');
  assert.equal(tableFrame(film, TABLE_SECONDS).head, `P${table.findIndex(row => row.fantasy) + 1}`);
  game.leaveFilm();
  assert.deepEqual([game.films.length, game.showRaceSummary], [0, true]);
  game.dismissRaceSummary();
  assert.deepEqual([game.films.length, game.activeTab], [0, 'career'], 'once per race');
});

test('the table starts in the old order and names the change', () => {
  const team = (name, points, gained, own = false) => ({ name, color: '#fff', own, points, gained });
  const film = { kind: 'table', round: 8, rounds: 24, teams: [team('Ferrari', 50, 0), team('Williams', 36, 18, true), team('Racing Bulls', 31, 0), team('Alpine', 30, 1)] };
  const start = tableFrame(film, 0), end = tableFrame(film, TABLE_SECONDS);
  assert.deepEqual([start.head, start.facts[0].value], ['P4', '18']);
  assert.deepEqual([end.head, end.tone, end.sub, end.facts.map(fact => fact.value)], ['P2', 'good', 'Williams goes up 2 places.', ['36', '14 points ahead']]);
});

const { lapFrame, lapToShow, LAP_SECONDS } = loadTs('src/app/domain/lap-film.ts');
const row = (name, position, seconds, fantasy = false, out = false) => ({ name, position, seconds, fantasy, status: out ? 'Eliminated Q1' : 'Advanced' });
test('a qualifying lap plays for the driver closest to the cut-off, and not when both are safe or far off', () => {
  const rows = [row('A', 1, 80), row('B', 2, 80.2, true), row('C', 3, 80.3), row('D', 4, 80.35, true, true), row('E', 5, 81, false, true)];
  const lap = lapToShow(rows, false);
  assert.deepEqual([lap.own.name, lap.rival.name, lap.through], ['D', 'C', false]);
  assert.equal(lapToShow([row('A', 1, 80, true), row('C', 2, 81), row('E', 3, 82, true, true)], false), null);
  assert.deepEqual([lapToShow(rows, true).own.name, lapToShow(rows, true).rival.name], ['B', 'A'], 'the last session: your best car against pole');
  assert.equal(lapToShow([row('A', 1, 80, true), row('C', 2, 81)], true).rival.name, 'C');
  assert.equal(lapToShow([row('A', 1, 80), row('C', 2, 81)], true), null, 'none of your cars is there');
});

test('the lap film shows the real times and who goes through', () => {
  let close = 0, last = 0;
  for (const [team, seed] of [['Haas', 2], ['Haas', 9], ['Williams', 1], ['Williams', 7]]) {
    const game = newCareer(team, seed, 2027);
    game.simulateCalendarDaysTo(game.calendarDateIsoForRound(game.nextRound));
    game.ensureFridayPractice();
    while (game.qualifyingRound !== game.nextRound) {
      game.films = [];
      for (const asset of game.fantasyDriverAssets) game.powerUnitState(asset).engineBroken = false;
      const stage = game.qualifyingStage || 1;
      game.runQualifyingSession();
      const rows = game.qualifyingSessionResults, [film] = game.films;
      if (stage === 3 && rows.some(item => item.fantasy)) assert.ok(film, 'the last session always has a lap');
      if (!film) continue;
      const own = rows.find(item => item.name === film.own.name), end = lapFrame(film, LAP_SECONDS), out = own.status.startsWith('Eliminated');
      assert.equal(end.head, stage === 3 ? own.position === 1 ? 'Pole' : `P${own.position}` : out ? 'Out' : 'Through');
      assert.deepEqual([end.facts[1].value, end.facts[2].value], [own.gap, `P${own.position}`]);
      assert.doesNotMatch(end.art, /<text/, 'both cars are home');
      assert.equal(lapFrame(film, 2).facts[1].value, '–', 'the lap does not give the result away');
      assert.equal(end.facts[0].value, rows.find(item => item.name === film.rival.name).gap);
      if (stage === 3) last++; else close++;
    }
  }
  assert.ok(close && last, `${close} close, ${last} in the last session`);
});

const { carFrame, CAR_SECONDS } = loadTs('src/app/domain/car-film.ts');
const { signingFrame, SIGNING_SECONDS } = loadTs('src/app/domain/signing-film.ts');
const { buildingFrame, BUILDING_SECONDS } = loadTs('src/app/domain/building-film.ts');
test('the new car is shown once a season, when the first race week starts', () => {
  const game = newCareer('Haas', 3, 2027), shown = [];
  game.maybeGenerateDepartmentDispute = () => {};
  for (let day = 0; day < 60 && !game.flight; day++) { game.advanceCareerDays(1); shown.push(...game.films.splice(0)); }
  assert.deepEqual(shown.map(film => film.kind), ['car']);
  assert.ok(game.flight, 'the flight comes after it');
  const [film] = shown, end = carFrame(film, CAR_SECONDS), row = game.carGrid().find(car => car.own);
  assert.equal(end.facts[0].value, `P${row.place} of 11`);
  for (const area of game.carAreaLosses()) assert.ok(end.art.includes(area.text), area.label);
  assert.equal(carFrame(film, 1).facts[0].value, '–', 'nothing is told under the cover');
});

test('a driver who takes one of your race seats signs his contract on screen', () => {
  const game = newCareer('Williams', 4, 2027), before = game.seatNames();
  game.careerBudget = 500_000_000;
  const target = game.careerDriverMarket.find(driver => !game.marketLicenceBlock(driver) && game.canSignMarketDriver(driver, 1));
  assert.ok(target, 'somebody can be signed');
  game.signMarketDriver(target, 1);
  const [film, ...more] = game.films, contract = game.driverContracts[target.name];
  assert.deepEqual([film.kind, film.name, film.replaces, film.until, more.length], ['signing', target.name, before[1], contract.contractEndYear, 0]);
  const end = signingFrame(film, SIGNING_SECONDS);
  assert.deepEqual([end.head, end.facts[0].value, end.facts[1].value], ['Welcome', `Until ${contract.contractEndYear}`, game.shortMoney(contract.annualSalary)]);
  game.films = [];
  game.showSignings(game.seatNames());
  assert.equal(game.films.length, 0, 'the same drivers sign nothing');
});

test('a building is shown on the day it opens, with its real level and building time', () => {
  for (const level of [1, 3]) {
    const game = newCareer('Haas', 5, 2027);
    game.facilities.windTunnel = level - 1;
    game.facilityConstruction = { windTunnel: { targetLevel: level, daysRemaining: 2, startedOn: game.careerCalendarDateIso } };
    game.advanceCareerDays(1);
    assert.equal(game.films.length, 0);
    game.advanceCareerDays(1);
    const [film] = game.films, end = buildingFrame(film, BUILDING_SECONDS);
    assert.deepEqual([end.head, end.facts[0].value, end.facts[1].value], [level === 1 ? 'Open' : 'Level 3', '2 days', `${level} of 3`]);
    assert.ok(end.sub.includes(game.facilityEffect('windTunnel')));
  }
});

test('a typed name cannot break the drawing of a film', () => {
  const end = signingFrame({ kind: 'signing', name: 'A <b>"x"</b>', team: 'T', color: '#fff', until: 2030, salary: '', replaces: '' }, SIGNING_SECONDS);
  assert.doesNotMatch(end.art, /<b>/i);
  assert.equal(end.facts.length, 1);
});

const { reviewFrame, reviewScenes, sceneAt, standingsByRace } = loadTs('src/app/domain/review-film.ts');
const ends = film => reviewScenes(film).map(scene => reviewFrame(film, scene.to - .001));
const value = (frame, label) => frame.facts.find(fact => fact.label === label)?.value;
test('the season review tells the real year, and the next one compares with it', () => {
  const game = newCareer('Williams', 5, 2027);
  while (!game.seasonComplete) { startNextRace(game, true); game.films = []; }
  game.dismissRaceSummary(); game.openSeasonAwardsBeforeRollover();
  assert.deepEqual(game.films.map(film => film.kind), ['review'], 'once');
  const [film] = game.films, [season, weekends, duel, money, year] = ends(film), place = game.finalFantasyStanding.position;
  assert.equal(film.races.at(-1).standing, place, 'the line ends where the table ends');
  assert.equal(film.races.reduce((sum, race) => sum + race.points, 0), game.fantasyTotal);
  assert.deepEqual([value(season, 'Races'), value(season, 'Points')], [String(game.completedRaces.length), String(game.fantasyTotal)]);
  assert.ok(weekends.sub);
  const race = (points, ...places) => ({ place: `R${places}`, points, standing: 1, cars: places.map(place => ({ name: 'A B', place })) });
  assert.equal(ends({ ...film, races: [race(0, 12, 15), race(0, 0, 18), race(4, 8, 11), race(0, 14, 16)] })[1].head, 'R0,18', 'the worst of the weekends without points');
  for (const side of game.teammateDuel()) assert.equal(film.drivers.find(one => one.name === side.name).ahead, side.ahead);
  assert.equal(film.drivers.reduce((sum, side) => sum + side.points.reduce((a, b) => a + b, 0), 0), game.fantasyTotal);
  assert.equal(duel.facts.length, 2);
  assert.deepEqual([value(money, 'Came in'), value(money, 'Went out'), money.head], [game.shortMoney(game.seasonIncome), game.shortMoney(game.seasonExpenses), game.shortMoney(game.careerBudget)]);
  assert.equal(film.last, null, 'the first year has the goal instead');
  assert.match(year.sub, /asked for/);
  game.films = [];
  game.leaveAwardsEvening(); game.openSeasonAwardsBeforeRollover();
  assert.equal(game.films.length, 0, 'not after the evening');
  game.careerBudget = 200_000_000; game.boardConfidence = 90;
  const podiums = film.now.podiums, points = game.fantasyTotal;
  game.startNewYear(); startNextRace(game, true);
  assert.deepEqual(game.reviewFilm().last, { place, points, podiums });
});

test('a season in a lower league has a review too', () => {
  const game = newLeagueCareer('Trident', 3);
  while (!game.seasonComplete) { startNextRace(game, true); game.films = []; }
  game.openSeasonAwardsBeforeRollover();
  const [film] = game.films, { start, income, expenses, left } = film.money;
  assert.equal(film.races.at(-1).standing, game.leaguePlace());
  if (!game.leagueState.broke) assert.equal(start + income - expenses, left);
  for (const frame of ends(film)) assert.doesNotMatch(JSON.stringify(frame), /NaN|undefined|Infinity/);
});

test('the review copes with a title, a year without points and a typed name', () => {
  const side = name => ({ name, points: [0, 0], ahead: 1, podiums: 0, wins: 0, best: 0 });
  const film = { kind: 'review', year: 2028, team: '<b>T', color: '#fff', teams: 11, drivers: [side('<b>A'), side('B')], races: [1, 2].map(() => ({ place: 'Japan', points: 0, standing: 11, cars: [{ name: '<b>A', place: 0 }] })),
    money: { start: 0, income: 0, expenses: 0, left: 0, from: '', to: '' }, last: { place: 11, points: 0, podiums: 0 }, goal: 10, now: { place: 11, points: 0, podiums: 0 }, next: '' };
  const frames = ends(film);
  assert.doesNotMatch(frames.map(frame => frame.art).join(''), /<b>|NaN|Infinity/);
  assert.deepEqual([frames[1].sub, frames[2].head, frames[4].head], ['This year brought no points.', 'Level', 'P11 again']);
  assert.equal(ends({ ...film, now: { ...film.now, place: 1 } })[4].head, 'Champions!');
  assert.equal(ends({ ...film, last: null })[4].head, 'Goal missed');
  assert.deepEqual([0, 5, 999].map(t => sceneAt(film, t)), [0, 1, 4]);
  assert.deepEqual(standingsByRace([{ A: 1, B: 1 }, { B: 2 }, { A: 9 }], ['A', 'B'], 'B'), [2, 1, 2]);
});
