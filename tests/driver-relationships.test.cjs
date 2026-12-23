const test = require('node:test');
const assert = require('node:assert/strict');
const { newCareer } = require('./helpers/real-game.cjs');
const { loadTs } = require('./helpers/load-ts.cjs');
const relations = loadTs('src/app/domain/driver-relationships.ts');
const market = loadTs('src/app/domain/driver-market.ts');

const nameOf = asset => asset.displayName || asset.name;
const paddockPair = (game, a, b, values) => {
  const key = game.paddockRelationshipKey(a, b);
  game.paddockDriverRelationships[key] = { key, driverA: a, driverB: b, teamA: '', teamB: '', respect: 48, warmth: 42, tension: 18, battles: 3, events: 3, lastProcessedKey: '', latestStory: '', history: [], ...values };
};
/** A driver the game would otherwise let you sign, and the teammate they would get. */
const candidate = game => {
  game.marketNegotiationSeat = game.suggestedDriverSuccessionSeat();
  const mate = game.teammateInSeat('', game.marketNegotiationSeat);
  const driver = game.careerDriverMarket.find(item => item.annualSalary >= 5_000_000 && item.currentTeam !== game.selectedCareerConstructorName && !game.marketDriverRefusal(item, game.marketNegotiationSeat))
    ?? game.careerDriverMarket.filter(item => item.currentTeam !== game.selectedCareerConstructorName && !game.marketDriverRefusal(item, game.marketNegotiationSeat)).sort((a, b) => b.annualSalary - a.annualSalary)[0];
  return { driver, mate };
};

test('tension, trust and friendship decide the bond, and trouble weighs more than friendship', () => {
  const paddock = values => relations.paddockBond({ respect: 48, warmth: 42, tension: 18, battles: 3, ...values }).level;
  assert.deepEqual([paddock({}), paddock({ tension: 52 }), paddock({ tension: 75, warmth: 30 }), paddock({ warmth: 70 }), paddock({ respect: 70 })], ['neutral', 'tense', 'hostile', 'close', 'good']);
  const mates = values => relations.teammateBond({ respect: 52, trust: 50, friction: 30, incidents: 0, sharedPodiums: 0, ...values });
  assert.deepEqual([mates({}).level, mates({ friction: 60 }).level, mates({ friction: 75, trust: 30 }).level, mates({ trust: 75, friction: 20 }).level], ['neutral', 'tense', 'hostile', 'close']);
  assert.equal(mates({ incidents: 2, sharedPodiums: 1 }).reason, 'As teammates they hit each other 2 times and shared 1 podium.');
  assert.equal(relations.strongestBond([relations.paddockBond({ respect: 48, warmth: 70, tension: 18, battles: 1 }), mates({ friction: 60 })]).level, 'tense');
  assert.equal(relations.strongestBond([]), null);
});

test('an expectation from personalities is shown but never changes the price', () => {
  const bond = relations.expectedBond('The Hothead', 'The Ambitious Star');
  assert.equal(bond.known, false);
  assert.equal(relations.bondTitle(bond, 'Ana'), 'Could clash with Ana');
  assert.equal(relations.teammateSalaryShift(bond), 0);
  assert.equal(relations.bondInTalks(bond, 'Ana'), '');
});

test('a feud is a refusal for every team, after the car', () => {
  assert.equal(market.transferRefusal({ driverRating: 82, carGap: 0, teammateRating: 80, feud: true }), 'feud');
  assert.equal(market.transferRefusal({ driverRating: 98, carGap: 10, teammateRating: 80, feud: true }), 'car');
  assert.equal(market.transferRefusal({ driverRating: 82, carGap: 0, teammateRating: 80, feud: false }), null);
});

test('a friend in the garage makes a driver cheaper, tension makes them more expensive, a feud ends it', () => {
  const game = newCareer('Haas', 3), { driver, mate } = candidate(game);
  const demand = () => game.marketDemandEstimate(driver);
  const normal = demand();
  assert.equal(game.talksTeammateNote(driver.name, game.marketNegotiationSeat), '');
  paddockPair(game, driver.name, mate, { warmth: 75 });
  const friend = demand();
  paddockPair(game, driver.name, mate, { tension: 60 });
  const tense = demand();
  assert.ok(friend <= normal && normal <= tense && friend < tense, `${friend} ${normal} ${tense}`);
  assert.match(game.talksTeammateNote(driver.name, game.marketNegotiationSeat), /^Tense with .* Asks for about 6% more salary/);
  assert.equal(game.marketDriverRefusal(driver, game.marketNegotiationSeat), '');
  paddockPair(game, driver.name, mate, { tension: 80, warmth: 20 });
  assert.match(game.marketDriverRefusal(driver, game.marketNegotiationSeat), /cannot stand/);
  assert.equal(game.marketDriverRefusal(driver, game.marketNegotiationSeat === 0 ? 1 : 0), '', 'the other seat is next to someone else');
});

test('your own driver asks for more to stay next to a teammate they cannot stand, but does not refuse', () => {
  const game = newCareer('Haas', 3), [a, b] = game.fantasyDriverAssets.map(nameOf);
  const before = game.driverRenewalDemandFor(a), pair = game.teammateRelationship();
  Object.assign(pair, { friction: 90, trust: 20 });
  assert.ok(game.driverRenewalDemandFor(a) > before);
  const view = game.driverRelationshipsView(a);
  assert.deepEqual(view.team.map(bond => [bond.name, bond.level]), [[b, 'hostile']]);
  assert.equal(view.team[0].talks, `Asks for about 12% more salary with ${b} as teammate.`);
});

test('the profile shows your drivers, the race engineer and the rest of the grid, and changes nothing', () => {
  const game = newCareer('Haas', 3), own = game.fantasyDriverAssets.map(nameOf);
  paddockPair(game, 'Lando Norris', 'George Russell', { tension: 60, battles: 14 });
  const stored = () => JSON.stringify([game.teammateRelationships, game.paddockDriverRelationships, game.driverStaffChemistry]);
  const before = stored(), view = game.driverRelationshipsView('Lando Norris');
  assert.equal(stored(), before);
  assert.deepEqual(view.team.map(bond => bond.name), own);
  assert.equal(view.others[0].title, 'Tense with George Russell');
  assert.match(view.others[0].reason, /^They fought for points 14 times\./);
  assert.ok(view.others.some(bond => bond.name === 'Oscar Piastri'), 'the current teammate is listed');
  assert.ok(view.others.every(bond => !own.includes(bond.name) && bond.name !== 'Lando Norris'));
  assert.match(view.others.find(bond => bond.name === 'Carlos Sainz').reason, /Both drove for McLaren in 2019 and 2020\./);
});

test('the fit with the race engineer is an estimate until a full scout report', () => {
  const game = newCareer('Haas', 3), target = game.careerDriverMarket.find(driver => driver.currentTeam !== 'Haas');
  game.staffRoster.raceEngineer ??= { id: 'engineer-test', name: 'Robin Costa', role: 'raceEngineer', rating: 80, annualSalary: 1_000_000, racesRemaining: 24, renewals: 0 };
  assert.equal(game.driverEngineerFit(target.name, false).certain, false);
  game.driverScoutReports[target.id] = { level: 'full' };
  assert.equal(game.driverEngineerFit(target.name, false).certain, true);
  game.staffRoster.raceEngineer = undefined;
  assert.equal(game.driverEngineerFit(target.name, false), null);
  assert.deepEqual([8, 0, -5].map(relations.staffFit), ['good', 'neutral', 'difficult']);
  assert.equal(relations.estimatedFit('good', 4), 'neutral');
  assert.equal(relations.estimatedFit('good', 5), 'good');
});

test('contact makes enemies, clean racing builds respect, and it all fades after the season', () => {
  const start = { ...relations.NEW_PADDOCK_PAIR, battles: 0, contacts: 0 };
  const after = (pair, races) => races.reduce((now, race) => relations.paddockAfterRace(now, race), pair);
  const contact = { close: false, contact: true }, clean = { close: true, contact: false };
  assert.equal(relations.paddockBond(after(start, [contact])).level, 'neutral');
  const enemies = after(start, [contact, contact]);
  assert.equal(relations.paddockBond(enemies).level, 'tense');
  assert.equal(relations.paddockBond(enemies).reason, 'They touched on track 2 times.');
  assert.equal(relations.paddockBond(after(enemies, [contact])).level, 'hostile');
  assert.equal(relations.paddockBond(after(start, Array(7).fill(clean))).level, 'good');
  assert.equal(relations.paddockBond(after(start, Array(26).fill(clean))).level, 'close');
  assert.equal(relations.paddockBond(relations.fadedAfterSeason(enemies)).level, 'neutral', 'two touches are forgotten a season later');
});

test('only fights for points and contact make a pair, and a close finish is not a headline', () => {
  const game = newCareer('Haas', 3), [mine] = game.fantasyDriverAssets.map(nameOf);
  const row = (name, team, position) => ({ name, team, position, points: 0, status: 'Finished' });
  const race = { round: 1, name: 'Test GP', results: [row('Lando Norris', 'McLaren', 1), row('Oliver Bearman', 'Mercedes', 2), row('Max Verstappen', 'Red Bull Racing', 9), row('Lance Stroll', 'Aston Martin', 14), row('Franco Colapinto', 'Alpine', 15)], fantasyResults: [row(mine, 'Haas', 3)],
    raceEvents: [`CONTACT: Max Verstappen and ${mine} touch on lap 4 while fighting for position.`] };
  game.paddockDriverRelationships = {};
  const headlines = game.paddockDramaNews.length;
  game.processPaddockRelationshipsAfterRace(race);
  game.processPaddockRelationshipsAfterRace(race);
  const pair = (a, b) => game.paddockDriverRelationships[game.paddockRelationshipKey(a, b)];
  assert.equal(pair('Lando Norris', 'Oliver Bearman').battles, 1, 'the same race counts once');
  assert.equal(pair('Oliver Bearman', mine).battles, 1);
  assert.equal(pair('Max Verstappen', mine).contacts, 1);
  assert.equal(pair('Lando Norris', 'Max Verstappen'), undefined);
  assert.equal(pair('Lance Stroll', 'Franco Colapinto'), undefined, 'a close finish outside the points is not a fight');
  assert.equal(game.paddockDramaNews.length, headlines + 1);
  assert.match(game.paddockDramaNews[0], /^Contact on track: .* touched at the Test GP\./);
  assert.deepEqual(game.paddockDriverRivalries, [], 'one touch is a racing incident, not a rivalry');
  const others = game.driverRelationshipsView('Lando Norris').others.map(bond => bond.name);
  assert.ok(!others.includes('Oliver Bearman'), 'one close finish does not show on the profile');
});

test('four fights for points in one season earn respect, and a second touch makes it tense', () => {
  const game = newCareer('Haas', 3);
  game.paddockDriverRelationships = {};
  const row = (name, team, position) => ({ name, team, position, points: 0, status: 'Finished' });
  const race = (round, events = []) => ({ round, name: 'Test GP', results: [row('Lando Norris', 'McLaren', 4), row('George Russell', 'Mercedes', 5)], fantasyResults: [], raceEvents: events });
  for (let round = 1; round <= 3; round++) game.processPaddockRelationshipsAfterRace(race(round));
  assert.equal(game.driverBond('Lando Norris', 'George Russell').level, 'neutral');
  game.processPaddockRelationshipsAfterRace(race(4));
  assert.equal(game.driverBond('Lando Norris', 'George Russell').level, 'good');
  assert.match(game.paddockDramaNews[0], /A season of hard, clean fights/);
  assert.ok(game.driverRelationshipsView('Lando Norris').others.some(bond => bond.name === 'George Russell'));
  const contact = ['CONTACT: Lando Norris and George Russell touch on lap 2.'];
  game.processPaddockRelationshipsAfterRace(race(5, contact));
  game.processPaddockRelationshipsAfterRace(race(6, contact));
  assert.equal(game.driverBond('Lando Norris', 'George Russell').level, 'tense');
});

test('a title fight late in the season makes it personal, once a season', () => {
  const game = newCareer('Haas', 3);
  game.paddockDriverRelationships = {};
  Object.defineProperty(game, 'driverStandings', { configurable: true, get: () => [{ name: 'Lando Norris', team: 'McLaren', points: 300 }, { name: 'George Russell', team: 'Mercedes', points: 290 }, { name: 'Oscar Piastri', team: 'McLaren', points: 280 }, { name: 'Max Verstappen', team: 'Red Bull Racing', points: 100 }] });
  game.processTitleFight({ round: 3 });
  assert.deepEqual(game.paddockDriverRelationships, {}, 'too early in the season');
  const late = Math.ceil(game.seasonRaceCount * 0.9);
  game.processTitleFight({ round: late });
  game.processTitleFight({ round: late + 1 });
  const pairs = Object.values(game.paddockDriverRelationships);
  assert.deepEqual(pairs.map(pair => [pair.driverA, pair.driverB].sort().join('/')).sort(), ['George Russell/Lando Norris', 'George Russell/Oscar Piastri']);
  assert.equal(game.driverBond('Lando Norris', 'George Russell').level, 'tense');
  assert.equal(pairs[0].history.filter(item => item.title === 'A title fight').length, 1);
});

test('a career starts with the real friendships and rivalries, and they fade over a few seasons', () => {
  const game = newCareer('Haas', 3, 2027);
  const tie = (a, b) => game.paddockDriverRelationships[game.paddockRelationshipKey(a, b)];
  assert.equal(game.driverBond('Max Verstappen', 'Lewis Hamilton').level, 'tense');
  assert.match(game.driverBond('Max Verstappen', 'Lewis Hamilton').reason, /^Fought a bitter title fight in 2021\./);
  assert.equal(game.driverBond('Lando Norris', 'Alex Albon').level, 'close');
  assert.ok(game.driverRelationshipsView('Max Verstappen').others.some(bond => bond.name === 'Lewis Hamilton'));
  const levels = [];
  for (let season = 0; season < 3; season++) { game.fadePaddockRelationshipsAfterSeason(); levels.push(game.driverBond('Max Verstappen', 'Lewis Hamilton').level); }
  assert.equal(levels[0], 'tense', 'one season later it is still there');
  assert.equal(levels.at(-1), 'neutral', 'a few seasons later it has faded');
  assert.ok(tie('Max Verstappen', 'Lewis Hamilton'), 'the pair is kept, so the start list does not bring it back');
  const relations = loadTs('src/app/domain/driver-relationships.ts');
  assert.deepEqual(relations.fadedAfterSeason({ respect: 48, warmth: 42, tension: 18 }), { respect: 48, warmth: 42, tension: 18 });
});
