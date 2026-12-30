#!/usr/bin/env node
'use strict';

// Plays many complete careers with the real game code and reports how they turn out.
//   node scripts/career-giant-test.cjs --careers 1000 --seasons 10 --workers 6 --out <folder>
//   node scripts/career-giant-test.cjs --report --out <folder>
// Careers start in 2026; `--start 2027` plays the newest grid.
// Results are written career by career, so a stopped run continues where it left off.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { fork } = require('node:child_process');

const option = (name, fallback) => { const at = process.argv.indexOf(`--${name}`); return at < 0 ? fallback : process.argv[at + 1]; };
const TEAMS = ['McLaren', 'Mercedes', 'Red Bull Racing', 'Ferrari', 'Williams', 'Racing Bulls', 'Aston Martin', 'Haas', 'Audi', 'Alpine', 'Cadillac'];
/**
 * Three kinds of player. A builder spends everything that helps, a steady one signs sponsors and buys at most two
 * improvements a season, and a hands-off one only does what the game forces.
 */
const STYLES = ['builder', 'steady', 'hands-off'];
const round = (value, digits = 2) => Number(Number(value).toFixed(digits));

// ---------------------------------------------------------------- one career
const nameOf = asset => asset.displayName || asset.name;

/** Asks for exactly what the other side wants, and takes their counter-offer if they still make one. */
function closeDeal(game) {
  const talk = game.contractTalk;
  if (!talk || !game.negotiationFlow) return;
  if (game.negotiationFlow.kind !== 'sponsor') talk.offerSalary = game.contractAskFor(talk.offerYears);
  else talk.offerSalary = talk.demand;
  game.submitContractOffer();
  if (game.contractTalk?.agreed) game.signContractTalk();
  else if (game.contractTalk?.counter) game.acceptContractCounter();
  if (game.negotiationFlow) game.closeNegotiation();
}

/** Talks to a driver who is under contract elsewhere: meets the agent's demands and signs when they agree. */
function negotiateTransfer(game, driver, seat) {
  const agreed = game.preContractAgreements.length, names = () => game.fantasyDriverAssets.map(nameOf).join();
  const before = names();
  game.startMarketNegotiation(driver);
  if (game.marketNegotiationDriverId !== driver.id) return false;
  game.marketNegotiationSeat = seat;
  game.marketNegotiationRole = 'number-one';
  for (let round = 0; round < 4 && game.marketNegotiationStep && game.marketNegotiationStep !== 'ready'; round++) {
    if (game.marketNegotiationStep === 'counter') game.acceptMarketCounteroffer();
    else { game.marketNegotiationOfferAnnual = game.marketAgentAsk(driver); game.submitMarketNegotiationOffer(); }
  }
  if (game.marketNegotiationStep === 'ready') game.completeMarketNegotiation();
  if (game.marketNegotiationStep) game.cancelMarketNegotiation();
  return names() !== before || game.preContractAgreements.length > agreed;
}

/** What the manager does between two race weekends. */
function manage(game, style, log) {
  if (!game.canManageTeamOrders) return;
  for (const driver of game.undecidedDriverContracts()) { game.beginDriverContractNegotiation(driver); closeDeal(game); }
  if (style === 'hands-off') return;
  const reserve = 5_000_000, maySpend = () => style === 'builder' || log.spent < 2;
  if (game.canAdaptCurrentRegulation && game.careerBudget > game.regulationAdaptationCost + 2_000_000) game.adaptToCurrentRegulation();
  for (const offer of [...game.sponsorOffers]) if (game.canSignSponsor(offer)) { if (offer.negotiated) game.signSponsor(offer); else { game.negotiateSponsor(offer); closeDeal(game); } }
  const tried = [['floor'], ['combustion'], ['brakes'], ['gearbox', true], ['sidepods'], ['frontWing'], ['suspension'], ['weight'], ['battery'], ['rearWing']];
  for (const [part, forReliability = false] of tried) {
    const choice = { part, risk: 'normal', forReliability }, before = game.developmentProjects.length;
    if (!maySpend() || game.careerBudget < 10_000_000 + reserve || game.partProblem(choice)) continue;
    game.startPart(choice);
    if (game.developmentProjects.length > before) log.spent++;
  }
  if (style !== 'builder') return;
  // As the rivals do, more people move to next year's car when big new rules come.
  for (const key of ['engineers', 'tunnel']) game.setWorkSplit(key, game.upcomingRegulation.major ? 50 : 60);
  for (const role of ['technicalDirector', 'chiefDesigner', 'headOfAero']) {
    const best = game.staffOffers.filter(offer => offer.role === role && offer.rating > game.staffEffectiveRating(role) + 3 && game.careerBudget > game.staffHiringCost(offer) + offer.annualSalary + 2 * reserve).sort((a, b) => b.rating - a.rating)[0];
    if (best) game.hireStaff(best);
  }
  for (const key of ['pitCrew', 'simulator', 'windTunnel']) if (game.facilities[key] < 3 && game.careerBudget > game.facilityCost(key) + 2 * reserve && !game.facilityTalkProblem(key)) {
    game.upgradeFacility(key);
    game.presentFacilityCase({ growth: 'performance', profitability: 'finance', rebuild: 'future' }[game.investorMandate]);
    game.closeFacilityTalk();
  }
  const seat = game.fantasyDriverAssets[0].rating <= game.fantasyDriverAssets[1].rating ? 0 : 1;
  const better = game.careerDriverMarket.filter(driver => driver.rating >= game.fantasyDriverAssets[seat].rating + 2 && game.careerBudget > game.driverMarketTotalCost(driver) + 2 * reserve && game.canSignMarketDriver(driver, seat)).sort((a, b) => b.rating - a.rating)[0];
  if (better && better.currentTeam === 'Free Agent') { game.signMarketDriver(better, seat); log.signings++; }
  else if (better && negotiateTransfer(game, better, seat)) log.signings++;
}

/** Clears what stopped the season simulation with the actions a player has. Returns false when there is none. */
function clearBlocker(game) {
  const out = game.fantasyDriverAssets.findIndex(asset => game.isDriverMedicallyUnavailable(nameOf(asset)));
  if (out >= 0) {
    game.selectedReserveSubstitutionSeat = out; game.driverUnavailableConfirmed = true; game.selectedReserveSubstitutionId = '';
    game.substituteReserveForRace();
    return !!game.raceDaySubstitution && !game.isDriverMedicallyUnavailable(nameOf(game.fantasyDriverAssets[out]));
  }
  const undecided = game.undecidedDriverContracts();
  for (const driver of undecided) game.toggleDriverDeparture(driver);
  return undecided.length > 0;
}

/** Checks one finished race for states that should never happen, and adds it to the season's totals. */
function addRace(totals, race, problem, stories, game) {
  const results = [...race.results, ...race.fantasyResults].sort((a, b) => a.position - b.position);
  const first = race.liveSnapshots[0], last = race.liveSnapshots.at(-1);
  const points = results.reduce((sum, result) => sum + result.points, 0);
  if (results.length !== 22) problem(`race has ${results.length} cars`);
  const twice = results.find((result, index) => results.findIndex(other => other.name === result.name) !== index);
  if (twice) problem('a driver appears twice in a race', { name: twice.name, cars: results.filter(result => result.name === twice.name).map(result => result.team), covers: game.rivalEmergencyCoverLog.filter(cover => [cover.unavailableDriverName, cover.replacementName].includes(twice.name)).slice(0, 3).map(cover => [cover.year, cover.round, cover.team, cover.unavailableDriverName, cover.replacementName, cover.source, cover.roundsRemaining]), transfers: game.driverTransferHistory.filter(move => move.driver === twice.name).slice(0, 3) });
  stories.race(race, results);
  if (results.some((result, index) => result.position !== index + 1)) problem('finishing positions are not 1 to 22');
  if (points !== 101 && results.filter(result => result.status !== 'DNF').length >= 10) problem(`race paid ${points} points instead of 101`);
  if (last.entries.some(entry => entry.status !== 'DNF' && !Number.isFinite(entry.elapsedSeconds))) problem('a car has no race time');
  if (results.some(result => result.pitStops > 6)) problem('a car made more than six stops');
  const grid = new Map(first.entries.map(entry => [entry.name, entry.startingGridPosition]));
  if (new Set(grid.values()).size !== grid.size) problem('two cars share a grid place');
  const winner = results[0], running = first.entries.filter(entry => entry.status !== 'DNF');
  totals.races++;
  totals.poleLeads += running.some(entry => entry.position === 1 && entry.startingGridPosition === 1) ? 1 : 0;
  totals.lapOneMoves += running.reduce((sum, entry) => sum + Math.abs(entry.position - entry.startingGridPosition), 0) / running.length;
  const from = grid.get(winner.name);
  totals.wonFrom[from] = (totals.wonFrom[from] ?? 0) + 1;
  totals.retired += results.filter(result => result.status === 'DNF').length;
  totals.safetyCar += race.raceEvents.some(event => /^(VIRTUAL )?SAFETY CAR deployed/.test(event)) ? 1 : 0;
  totals.wet += /rain|wet/i.test(race.weather ?? '') ? 1 : 0;
  totals.passes += race.overtakes ?? 0;
  totals.stops += results.reduce((sum, result) => sum + result.pitStops, 0) / results.length;
  totals.margin += Math.min(60, parseFloat(String(results[1].gap).slice(1)) || 0);
  totals.winners[winner.name] = (totals.winners[winner.name] ?? 0) + 1;
  totals.teamWins[winner.team] = (totals.teamWins[winner.team] ?? 0) + 1;
}

/** Follows every driver through one career: results, teams, injuries, the last day. The report picks the stories out of it. */
function keepStories(game) {
  const people = {}, races = [], injuries = [], firstYear = game.seasonYear;
  const person = name => people[name] ??= { since: game.seasonYear, newcomer: game.seasonYear > firstYear, path: game.driverCareerPath(name), professionalism: game.driverHiddenScores(name).professionalism, age: game.driverCareerProfiles[name]?.age ?? null, rating: 0, best: 0, races: 0, wins: 0, podiums: 0, titles: [], teams: [] };
  const health = game.processDriverHealthAfterRace, yearEnd = game.processDriverCareerYear;
  game.processDriverHealthAfterRace = function (race) {
    const before = new Set(Object.keys(this.driverHealthStatuses));
    health.call(this, race);
    for (const [name, status] of Object.entries(this.driverHealthStatuses)) if (!before.has(name)) injuries.push([this.seasonYear, race.round, name, status.severity, status.condition]);
  };
  game.processDriverCareerYear = function () {
    const active = Object.values(this.driverCareerProfiles).filter(profile => !profile.retired).map(profile => profile.name);
    const seats = this.raceSeats();
    yearEnd.call(this);
    for (const name of active) {
      const profile = this.driverCareerProfiles[name];
      if (profile?.retired) person(name).retired = { year: this.seasonYear, age: profile.age, team: seats.get(name) ?? '', reason: profile.retirementReason };
    }
  };
  return {
    people, races, injuries,
    season(drivers) { for (const [name, rating] of drivers) { const who = person(name); who.rating ||= rating; who.best = Math.max(who.best, rating); } },
    race(race, results) {
      const ratings = new Map([...game.constructors.flatMap(team => team.drivers), ...game.fantasyDriverAssets.map(asset => ({ name: nameOf(asset), rating: asset.rating }))].map(driver => [driver.name, driver.rating]));
      const grid = new Map(race.liveSnapshots[0].entries.map(entry => [entry.name, entry.startingGridPosition]));
      for (const result of results) {
        const who = person(result.name), rating = ratings.get(result.name) ?? 0;
        who.rating ||= rating; who.best = Math.max(who.best, rating); who.races++;
        who.age ??= game.driverCareerProfiles[result.name] ? game.driverCareerProfiles[result.name].age - (game.seasonYear - who.since) : null;
        if (result.position === 1) { who.wins++; who.firstWin ??= [game.seasonYear, race.round, result.team, grid.get(result.name)]; }
        if (result.position <= 3 && result.status !== 'DNF') who.podiums++;
        if (who.teams.at(-1) !== result.team) who.teams.push(result.team);
      }
      const from = grid.get(results[0].name), margin = parseFloat(String(results[1].gap).slice(1));
      if (from > 12 || margin < 0.02) races.push([game.seasonYear, race.round, race.name, results[0].name, results[0].team, from, margin, race.weather ?? '']);
    },
    champion(name) { person(name).titles.push(game.seasonYear); },
  };
}

function playCareer(index, seasons) {
  const { newCareer, saveForReal, reopen } = require('../tests/helpers/real-game.cjs');
  const team = TEAMS[index % TEAMS.length], style = STYLES[Math.floor(index / TEAMS.length) % STYLES.length], seed = 1000 + index;
  let state = (seed * 2654435761) >>> 0;
  Math.random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  const game = newCareer(team, seed, Number(option('start', 2026)));
  const career = { index, team, style, seasons: [], problems: {}, blockers: {}, forced: 0, ended: '' };
  const problem = (text, details) => {
    career.problems[text] = (career.problems[text] ?? 0) + 1;
    if (details && (career.details ??= []).length < 8) career.details.push({ text, year: game.seasonYear, round: game.nextRound, ...details });
  };
  const log = { spent: 0, signings: 0 }, stories = keepStories(game);
  career.stories = { people: stories.people, races: stories.races, injuries: stories.injuries };
  let totals;
  const commit = game.commitRace, days = game.simulateCalendarDaysTo;
  game.commitRace = function (race) { const snapshots = race.liveSnapshots; commit.call(this, race); addRace(totals, { ...race, liveSnapshots: race.liveSnapshots ?? snapshots }, problem, stories, this); };
  game.simulateCalendarDaysTo = function (date) { manage(this, style, log); days.call(this, date); };
  try {
    for (let played = 0; played < seasons && !career.ended; played++) {
      totals = { races: 0, poleLeads: 0, lapOneMoves: 0, wonFrom: {}, retired: 0, safetyCar: 0, wet: 0, passes: 0, stops: 0, margin: 0, winners: {}, teamWins: {} };
      log.spent = log.signings = 0;
      const own = game.selectedCareerConstructorName;
      const carRatings = () => Object.fromEntries(game.constructors.map(item => [item.name, round(item.name === own ? game.managedTeamRating(item.rating) : game.rivalRating(item.name, item.rating))]));
      const cars = carRatings();
      const drivers = game.constructors.flatMap(item => item.name === own ? game.fantasyDriverAssets.map(asset => [nameOf(asset), asset.rating, item.name]) : item.drivers.map(driver => [driver.name, driver.rating, item.name]));
      stories.season(drivers);
      if (new Set(drivers.map(driver => driver[0])).size !== drivers.length) problem('a driver has two seats');
      for (const driver of drivers) if (game.driverCareerProfiles[driver[0]]?.retired) problem('a retired driver has a seat');
      const startBudget = game.careerBudget;
      for (let tries = 0; !game.seasonComplete; tries++) {
        const before = game.completedRaces.length;
        game.simulateFullSeason();
        if (game.seasonComplete) break;
        const reason = (game.toast.split(' · ').at(-1) || 'unknown').replace(/^.* is medically/, 'A driver is medically').replace(/release .*\.$/, 'release drivers.');
        career.blockers[reason] = (career.blockers[reason] ?? 0) + 1;
        if (clearBlocker(game)) continue;
        // No action helped: a player would be stuck here. Count it, force a way out and play on.
        career.forced++;
        problem(`player is stuck: ${reason}`, {
          drivers: game.fantasyDriverAssets.map(asset => [nameOf(asset), game.driverHealthStatuses[nameOf(asset)]?.severity ?? 'fit', game.driverHealthStatuses[nameOf(asset)]?.roundsRemaining ?? 0]),
          cover: game.raceDaySubstitution && [game.raceDaySubstitution.round, game.raceDaySubstitution.unavailableDriverName, game.raceDaySubstitution.reserveName],
          freeAgents: game.careerDriverMarket.filter(driver => driver.currentTeam === 'Free Agent').map(driver => [driver.name, driver.rating, game.driverCareerProfiles[driver.name]?.age]), budget: Math.round(game.careerBudget),
        });
        for (const asset of game.fantasyDriverAssets) delete game.driverHealthStatuses[nameOf(asset)];
        if (tries > 80 && game.completedRaces.length === before) { career.ended = `stuck: ${reason}`; break; }
      }
      if (career.ended) break;
      const table = game.championshipStandings, place = game.finalFantasyStanding.position;
      stories.champion(game.driverStandings[0].name);
      if (!Number.isFinite(game.careerBudget) || game.careerBudget < 0) problem('the budget is not a valid amount');
      const ages = drivers.map(driver => game.driverCareerProfiles[driver[0]]?.age).filter(Number.isFinite);
      for (const key of ['poleLeads', 'lapOneMoves', 'passes', 'stops', 'margin']) totals[key] = round(totals[key]);
      career.seasons.push({
        year: game.seasonYear, own, place, goal: game.boardSeasonGoal, points: table.find(row => row.fantasy).points,
        table: table.map(row => [row.fantasy ? own : row.name, row.points]), champion: game.driverStandings.slice(0, 2).map(row => [row.name, row.team, row.points]),
        cars, carsAtFinish: carRatings(), newRules: game.currentRegulation.major ? game.currentRegulation.category : '', capSpent: Math.round(game.costCapSpent), drivers: drivers.map(driver => [driver[0], round(driver[1], 1), driver[2]]), age: round(ages.reduce((sum, age) => sum + age, 0) / Math.max(1, ages.length), 1),
        budget: [Math.round(startBudget), Math.round(game.careerBudget)], income: Math.round(game.seasonIncome), costs: Math.round(game.seasonExpenses), parts: game.carPartsOf(own).map(item => [item.part, item.seconds, item.reliability]), ...log,
        rivalBudgets: Object.fromEntries(Object.entries(game.rivalTeamProfiles).map(([name, profile]) => [name, Math.round(profile.budget)])),
        confidence: game.boardConfidence, totals,
      });
      const saved = saveForReal(game);
      career.saveSize = Math.max(career.saveSize ?? 0, saved);
      if (game.saveFailing) problem('saving failed');
      if (played === seasons - 1) {
        const again = reopen(game);
        if (again.seasonYear !== game.seasonYear || again.completedRaces.length !== game.completedRaces.length || again.fantasyTotal !== game.fantasyTotal || Math.round(again.careerBudget) !== Math.round(game.careerBudget)) problem('a reopened career differs from the saved one');
        break;
      }
      const year = game.seasonYear;
      // The winter is played day by day, as a player does: that is when rivals change drivers and promote juniors.
      game.continueAfterSeasonAwards();
      for (let days = 0; game.offseasonActive && days < 60; days++) {
        if (game.pendingDepartmentDispute) game.resolveDepartmentDispute('balanced');
        const decision = game.activeCalendarDecisionEvent;
        if (decision && !decision.resolved) game.resolveCalendarDecision(decision.choiceB);
        game.advanceCareerDays(1);
      }
      if (game.offseasonActive) problem('the winter does not end', { notice: game.calendarAdvanceNotice, days: game.offseasonDaysRemaining, qualifying: [game.qualifyingRound, game.nextRound], decision: game.activeCalendarDecisionEvent?.type ?? '' });
      if (game.seasonYear === year && !game.careerDismissed) game.startNewYear();
      if (game.seasonYear === year && game.careerDismissed) {
        career.seasons.at(-1).sacked = true;
        if (!game.managerJobOffers.length) { career.ended = 'sacked without a job offer'; break; }
        game.acceptManagerJobOffer(game.managerJobOffers[0].id);
      }
      if (game.seasonYear !== year + 1) career.ended = `the new season did not start: ${game.toast}`;
    }
  } catch (error) { career.ended = `crash: ${String(error.stack).split('\n').slice(0, 4).join(' | ')}`; }
  return career;
}

// ---------------------------------------------------------------- many careers
function resultsFile(out) { return path.join(out, 'careers.jsonl'); }
function readResults(out) {
  if (!fs.existsSync(resultsFile(out))) return [];
  return fs.readFileSync(resultsFile(out), 'utf8').split('\n').filter(Boolean).flatMap(line => { try { return [JSON.parse(line)]; } catch { return []; } });
}

function runAll() {
  const careers = Number(option('careers', 1000)), seasons = Number(option('seasons', 10)), out = path.resolve(option('out', path.join(os.tmpdir(), 'grand-prix-dynasty-giant-test')));
  const workers = Number(option('workers', Math.max(1, Math.floor(os.cpus().length / 2))));
  fs.mkdirSync(out, { recursive: true });
  const done = new Set(readResults(out).map(career => career.index));
  const queue = Array.from({ length: careers }, (_, index) => index).filter(index => !done.has(index));
  const total = queue.length, started = Date.now();
  let finished = 0, active = 0;
  console.log(`${careers} careers of ${seasons} seasons: ${done.size} already done, ${total} to play with ${workers} workers. Results: ${out}`);
  const startWorker = () => {
    if (!queue.length) return;
    const child = fork(__filename, ['--worker', '--seasons', String(seasons), '--start', option('start', '2026')], { execArgv: ['--max-old-space-size=1500'] });
    let current = -1;
    const next = () => { if (queue.length) { current = queue.shift(); child.send(current); } else { current = -1; child.disconnect(); } };
    active++;
    child.on('message', career => {
      fs.appendFileSync(resultsFile(out), `${JSON.stringify(career)}\n`);
      finished++;
      if (finished % Math.max(1, Math.round(total / 20)) === 0 || finished === total) {
        const minutes = (Date.now() - started) / 60000;
        console.log(`${finished}/${total} careers · ${minutes.toFixed(1)} min · about ${(minutes / finished * (total - finished)).toFixed(0)} min left`);
      }
      next();
    });
    child.on('exit', code => {
      active--;
      if (current >= 0) { fs.appendFileSync(resultsFile(out), `${JSON.stringify({ index: current, team: TEAMS[current % TEAMS.length], style: '?', seasons: [], problems: {}, blockers: {}, forced: 0, ended: `worker stopped with code ${code}` })}\n`); finished++; startWorker(); }
      if (!active && !queue.length) report(out);
    });
    next();
  };
  for (let index = 0; index < workers; index++) startWorker();
}

// ---------------------------------------------------------------- the report
const mean = values => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : NaN;
const median = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const percent = (part, whole) => whole ? `${(100 * part / whole).toFixed(1)}%` : '-';
const count = values => values.reduce((tally, value) => { tally[value] = (tally[value] ?? 0) + 1; return tally; }, {});
const ranked = tally => Object.entries(tally).sort((a, b) => b[1] - a[1]);
const millions = value => `€${(value / 1e6).toFixed(1)}M`;

/** The careers worth telling: newcomers who made it, careers cut short, upsets and close finishes. */
function tellStories(careers, say) {
  const people = careers.filter(career => career.stories).flatMap(career => Object.entries(career.stories.people).map(([name, who]) => ({ ...who, name, career, ageIn: year => who.age === null ? null : who.age + year - who.since })));
  if (!people.length) return;
  const races = careers.flatMap(career => (career.stories?.races ?? []).map(race => ({ race, career })));
  const raced = people.filter(who => who.races), newcomers = raced.filter(who => who.newcomer), retired = people.filter(who => who.retired);
  const top = (rows, value, times = 6) => [...rows].sort((a, b) => value(b) - value(a)).slice(0, times);
  const tell = (title, rows, text) => { say(` ${title}`); for (const row of rows) say(`   career ${row.career.index}: ${text(row)}`); if (!rows.length) say('   none'); };
  const titles = who => who.titles.length ? `${who.titles.length} title${who.titles.length > 1 ? 's' : ''} (${who.titles.join(', ')})` : 'no title';
  const life = who => `${who.name}, ${who.races} races, ${who.wins} wins, ${titles(who)}, best rating ${who.best}, ${who.teams.join(' → ')}`;
  const hurt = retired.filter(who => /injury/.test(who.retired.reason));
  say('\nSTORIES');
  say(` newcomers (no seat in season 1): ${newcomers.length} raced, ${newcomers.filter(who => who.podiums).length} reached a podium, ${newcomers.filter(who => who.wins).length} won a race, ${newcomers.filter(who => who.titles.length).length} became champion`);
  say(` best rating a newcomer reached: ${Object.entries(count(newcomers.map(who => who.best >= 90 ? '90+' : who.best >= 85 ? '85-89' : who.best >= 80 ? '80-84' : 'under 80'))).map(([range, times]) => `${range} ${percent(times, newcomers.length)}`).join(', ')}`);
  say(` retirements: ${retired.length}, of which ${hurt.length} after a career-ending injury (${hurt.filter(who => who.races && who.retired.age <= 25).length} race drivers aged 25 or younger)`);
  for (const path of ['early-peaker', 'normal', 'late-bloomer']) { const group = raced.filter(who => who.path === path), champions = group.filter(who => who.titles.length); if (group.length) say(` ${path}: ${group.length} raced, best rating ${mean(group.map(who => who.best)).toFixed(1)} on average, ${champions.length} became champion (${percent(champions.length, group.length)})`); }
  for (const [label, low, high] of [['unprofessional (1-8)', 1, 8], ['average (9-15)', 9, 15], ['professional (16-20)', 16, 20]]) { const group = newcomers.filter(who => who.professionalism >= low && who.professionalism <= high); if (group.length) say(` ${label} newcomers: ${group.length} raced, best rating ${mean(group.map(who => who.best)).toFixed(1)} on average, ${percent(group.filter(who => who.titles.length).length, group.length)} became champion`); }
  tell('late bloomers who became champion', top(raced.filter(who => who.path === 'late-bloomer' && who.titles.length), who => who.titles.length * 1000 + who.wins), who => `${life(who)}, first title at ${who.ageIn(who.titles[0])}`);
  tell('newcomers who became champion', top(newcomers.filter(who => who.titles.length), who => who.titles.length * 1000 + who.wins, 10), who => `${life(who)}, arrived in ${who.since} aged ${who.age}`);
  tell('newcomers with the most wins', top(newcomers.filter(who => who.wins), who => who.wins), who => `${life(who)}, arrived in ${who.since} aged ${who.age}`);
  tell('young race drivers whose career ended with an injury', top(hurt.filter(who => who.races), who => -who.retired.age), who => `${life(who)}, stopped at ${who.retired.age} in ${who.retired.year}`);
  tell('stars whose career ended with an injury', top(hurt.filter(who => who.races), who => who.titles.length * 1000 + who.wins), who => `${life(who)}, stopped at ${who.retired.age} in ${who.retired.year}`);
  tell('stopped as reigning champion', top(retired.filter(who => who.titles.includes(who.retired.year)), who => who.titles.length), who => `${life(who)}, stopped at ${who.retired.age}: ${who.retired.reason}`);
  tell('most titles', top(raced, who => who.titles.length), life);
  tell('oldest champions', top(raced.filter(who => who.titles.length && who.age !== null), who => who.ageIn(who.titles.at(-1)), 4), who => `${who.name}, champion at ${who.ageIn(who.titles.at(-1))} in ${who.titles.at(-1)}`);
  tell('youngest champions', top(raced.filter(who => who.titles.length && who.age !== null), who => -who.ageIn(who.titles[0]), 4), who => `${who.name}, champion at ${who.ageIn(who.titles[0])} in ${who.titles[0]}`);
  tell('most wins without a title', top(raced.filter(who => !who.titles.length), who => who.wins, 4), life);
  const finishes = careers.flatMap(career => career.seasons.map(season => ({ career, season, gap: season.champion[0][2] - (season.champion[1]?.[2] ?? 0) })));
  tell('closest title fights', top(finishes, row => -row.gap, 5), ({ season, gap }) => `${season.year}: ${season.champion[0][0]} (${season.champion[0][1]}) beat ${season.champion[1][0]} (${season.champion[1][1]}) by ${gap} points`);
  say(` title decided by 10 points or fewer: ${percent(finishes.filter(row => row.gap <= 10).length, finishes.length)} of seasons`);
  tell('wins from furthest back', top(races, ({ race }) => race[5], 5), ({ race }) => `${race[0]} ${race[2]}: ${race[3]} (${race[4]}) from P${race[5]}, ${race[7]}`);
  tell('closest finishes', top(races, ({ race }) => -race[6], 4), ({ race }) => `${race[0]} ${race[2]}: ${race[3]} (${race[4]}) by ${race[6].toFixed(3)} s`);
  const climbs = careers.flatMap(career => career.seasons.slice(1).flatMap((season, index) => season.table.map((row, place) => ({ career, year: season.year, team: row[0], from: career.seasons[index].table.findIndex(old => old[0] === row[0]) + 1, to: place + 1, mine: row[0] === season.own }))));
  tell('biggest climbs in one winter', top(climbs, row => row.from - row.to, 4), row => `${row.team} from P${row.from} to P${row.to} in ${row.year}${row.mine ? ' (the player)' : ''}`);
  tell('biggest falls in one winter', top(climbs, row => row.to - row.from, 4), row => `${row.team} from P${row.from} to P${row.to} in ${row.year}${row.mine ? ' (the player)' : ''}`);
}

function report(out) {
  const careers = readResults(out), seasons = careers.flatMap(career => career.seasons.map((season, number) => ({ ...season, number, style: career.style, startTeam: career.team, career: career.index })));
  const all = key => seasons.reduce((sum, season) => sum + season.totals[key], 0), races = all('races');
  const lines = [], say = (...text) => lines.push(text.join(' '));
  say(`${careers.length} careers, ${seasons.length} seasons, ${races} races`);
  const problems = {}, blockers = {};
  for (const career of careers) {
    for (const [text, times] of Object.entries(career.problems)) { problems[text] ??= { times: 0, careers: 0 }; problems[text].times += times; problems[text].careers++; }
    for (const [text, times] of Object.entries(career.blockers)) blockers[text] = (blockers[text] ?? 0) + times;
  }
  say('\nPROBLEMS'); for (const [text, found] of Object.entries(problems).sort((a, b) => b[1].careers - a[1].careers)) say(` ${text}: ${found.times} times in ${found.careers} careers`); if (!Object.keys(problems).length) say(' none');
  say('careers that ended early:', JSON.stringify(count(careers.filter(career => career.ended).map(career => career.ended.slice(0, 260)))));
  say('season simulation paused for:', JSON.stringify(blockers));
  say(`largest save: ${(Math.max(...careers.map(career => career.saveSize ?? 0)) / 1e6).toFixed(2)} million characters (browsers allow about 5.2)`);
  const wonFrom = {}; for (const season of seasons) for (const [grid, wins] of Object.entries(season.totals.wonFrom)) wonFrom[grid] = (wonFrom[grid] ?? 0) + wins;
  say('\nRACES');
  say(` pole leads lap 1 ${percent(all('poleLeads'), races)} · places moved on lap 1 ${(all('lapOneMoves') / seasons.length / (races / seasons.length)).toFixed(2)} · won from pole ${percent(wonFrom[1] ?? 0, races)}, top three ${percent([1, 2, 3].reduce((sum, grid) => sum + (wonFrom[grid] ?? 0), 0), races)}, outside top ten ${percent(Object.entries(wonFrom).filter(([grid]) => grid > 10).reduce((sum, [, wins]) => sum + wins, 0), races)}`);
  say(` per race: retirements ${(all('retired') / races).toFixed(2)} · overtakes ${(all('passes') / races).toFixed(1)} · stops per car ${(all('stops') / races).toFixed(2)} · winning margin ${(all('margin') / races).toFixed(1)} s · Safety Car or VSC ${percent(all('safetyCar'), races)} · wet ${percent(all('wet'), races)}`);
  say('\nCHAMPIONS');
  for (const style of STYLES) { const rows = seasons.filter(season => season.style === style); say(` with a ${style} player: you ${percent(rows.filter(season => season.place === 1).length, rows.length)}, rivals ${ranked(count(rows.filter(season => season.place > 1).map(season => season.table[0][0]))).map(([team, wins]) => `${team} ${percent(wins, rows.length)}`).join(', ') || 'none'}`); }
  say('BY SEASON');
  for (let number = 0; number < 30; number++) {
    const year = seasons.filter(season => season.number === number);
    if (!year.length) break;
    const carsOf = season => Object.values(season.cars);
    say(` ${number + 1}: title ${ranked(count(year.map(season => season.table[0][0]))).slice(0, 4).map(([team, wins]) => `${team} ${(100 * wins / year.length).toFixed(0)}%`).join(', ')} | race winners ${mean(year.map(season => Object.keys(season.totals.winners).length)).toFixed(1)} drivers, ${mean(year.map(season => Object.keys(season.totals.teamWins).length)).toFixed(1)} teams | champions' points share ${(100 * mean(year.map(season => season.table[0][1] / season.table.reduce((sum, row) => sum + row[1], 0)))).toFixed(0)}% | lead over P2 ${mean(year.map(season => season.table[0][1] - season.table[1][1])).toFixed(0)} pts | car rating best ${mean(year.map(season => Math.max(...carsOf(season)))).toFixed(1)} worst ${mean(year.map(season => Math.min(...carsOf(season)))).toFixed(1)} | driver rating avg ${mean(year.flatMap(season => season.drivers.map(driver => driver[1]))).toFixed(1)} best ${mean(year.map(season => Math.max(...season.drivers.map(driver => driver[1])))).toFixed(1)} | age ${mean(year.map(season => season.age)).toFixed(1)} | rival money median ${millions(median(year.flatMap(season => Object.values(season.rivalBudgets))))}`);
  }
  const repeats = careers.map(career => ranked(count(career.seasons.map(season => season.table[0][0])))[0]?.[1] ?? 0);
  say(`most titles by one team in a career: average ${mean(repeats).toFixed(1)}; different champions per career ${mean(careers.map(career => new Set(career.seasons.map(season => season.table[0][0])).size)).toFixed(1)}; ${percent(repeats.filter(times => times >= 8).length, careers.length)} of careers have one team winning 8 or more`);
  say('drivers with most titles:', ranked(count(seasons.map(season => season.champion[0][0]))).slice(0, 10).map(([name, wins]) => `${name} ${percent(wins, seasons.length)}`).join(', '));
  say('average finish by team:', TEAMS.map(team => { const rows = seasons.filter(season => season.own !== team); return `${team} ${mean(rows.map(season => season.table.findIndex(row => row[0] === team) + 1)).toFixed(1)} (season 1 ${mean(rows.filter(season => season.number === 0).map(season => season.table.findIndex(row => row[0] === team) + 1)).toFixed(1)}, last ${mean(rows.filter(season => season.number === 9).map(season => season.table.findIndex(row => row[0] === team) + 1)).toFixed(1)})`; }).join(', '));
  const shakes = { normal: [], major: [] };
  for (const career of careers) career.seasons.slice(1).forEach((season, index) => {
    const before = career.seasons[index].table.map(row => row[0]), after = season.table.map(row => row[0]);
    shakes[season.newRules ? 'major' : 'normal'].push({ moved: mean(after.map((team, place) => Math.abs(place - before.indexOf(team)))), champion: after[0] !== before[0], biggest: Math.max(...after.map((team, place) => Math.abs(place - before.indexOf(team)))) });
  });
  for (const [kind, rows] of Object.entries(shakes)) if (rows.length) say(`${kind === 'major' ? 'after a major rule change' : 'in a normal winter'}: ${rows.length} seasons, places moved per team ${mean(rows.map(row => row.moved)).toFixed(2)}, biggest move ${mean(rows.map(row => row.biggest)).toFixed(1)}, new champions ${percent(rows.filter(row => row.champion).length, rows.length)}`);
  say('\nYOUR CAREER');
  for (const style of STYLES) {
    const mine = careers.filter(career => career.style === style), rows = seasons.filter(season => season.style === style);
    if (!rows.length) continue;
    say(` ${style}: average finish season 1 ${mean(rows.filter(season => season.number === 0).map(season => season.place)).toFixed(1)}, season 5 ${mean(rows.filter(season => season.number === 4).map(season => season.place)).toFixed(1)}, season 10 ${mean(rows.filter(season => season.number === 9).map(season => season.place)).toFixed(1)} | titles per career ${(rows.filter(season => season.place === 1).length / mine.length).toFixed(2)} | sacked at least once ${percent(mine.filter(career => career.seasons.some(season => season.sacked)).length, mine.length)} | money at season end: median ${millions(median(rows.map(season => season.budget[1])))}, empty ${percent(rows.filter(season => season.budget[1] <= 0).length, rows.length)} | income ${millions(mean(rows.map(season => season.income)))} costs ${millions(mean(rows.map(season => season.costs)))} | car development ${millions(mean(rows.map(season => season.capSpent ?? 0)))} a season`);
    for (const team of TEAMS) {
      const set = rows.filter(season => season.startTeam === team && season.own === team), at = number => set.filter(season => season.number === number);
      if (set.length) say(`   ${team.padEnd(16)} finish ${[0, 2, 4, 6, 9].map(number => at(number).length ? mean(at(number).map(season => season.place)).toFixed(1) : '-').join(' → ')} | car ${at(0).length ? mean(at(0).map(season => season.cars[team])).toFixed(1) : '-'} → ${at(9).length ? mean(at(9).map(season => season.cars[team])).toFixed(1) : '-'} | money ${[0, 4, 9].map(number => at(number).length ? millions(median(at(number).map(season => season.budget[1]))) : '-').join(' → ')}`);
    }
  }
  tellStories(careers, say);
  const text = lines.join('\n');
  fs.writeFileSync(path.join(out, 'report.txt'), `${text}\n`);
  console.log(text);
}

if (process.argv.includes('--worker')) {
  try { os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* Only there to keep the computer responsive. */ }
  process.on('message', index => process.send(playCareer(index, Number(option('seasons', 10)))));
} else if (process.argv.includes('--report')) report(path.resolve(option('out', path.join(os.tmpdir(), 'grand-prix-dynasty-giant-test'))));
else if (require.main === module) runAll();

module.exports = { playCareer };
