// The numbers behind the Finances pages: what the next race brings and costs, and every payment grouped by race.
const test = require('node:test');
const assert = require('node:assert/strict');
const { newCareer, startNextRace, saveForReal, reopen } = require('./helpers/real-game.cjs');
const { loadTs } = require('./helpers/load-ts.cjs');
const ledger = loadTs('src/app/domain/ledger.ts');
const sum = rows => rows.reduce((total, row) => total + row.amount, 0);

test('the parts of the next race add up to the estimate', () => {
  for (const team of ['Haas', 'Ferrari']) {
    const game = newCareer(team, 5, 2027), money = game.nextRaceMoney();
    assert.equal(sum(money.income), game.projectedNextRaceKnownIncome, team);
    assert.equal(sum(money.costs), game.projectedNextRaceKnownCosts, team);
    assert.deepEqual(money.costs.map(row => row.label), ['Running the race', 'Drivers', 'Factory staff', 'Key staff', 'Buildings']);
    assert.ok([...money.income, ...money.costs].every(row => row.percent >= 0 && row.percent <= 100));
  }
});

test('a real race becomes one group with the salaries put together', () => {
  const game = newCareer('Williams', 5, 2027);
  startNextRace(game, true);
  const [round] = game.ledgerView();
  assert.equal(round.title, 'Bahrain, round 1');
  assert.equal(round.net, game.seasonIncome - game.seasonExpenses);
  const drivers = round.expense.find(row => row.label === 'Drivers');
  assert.equal(drivers.amount, 625000);
  assert.match(drivers.detail, /Albon €270,833, Sainz €354,167/);
  assert.match(round.expense.find(row => row.label === 'Key staff').detail, /Holm/);
  assert.ok(round.income.some(row => row.label === 'Titan Materials' && row.amount === 1250000));
  assert.equal(new Set(round.expense.map(row => row.label)).size, round.expense.length);
});

test('the filter leaves only money in or money out', () => {
  const game = newCareer('Williams', 5, 2027);
  startNextRace(game, true);
  game.ledgerFilter = 'income';
  assert.ok(game.ledgerView().every(round => round.income.length && !round.expense.length));
  game.ledgerFilter = 'expense';
  assert.ok(game.ledgerView().every(round => round.expense.length && !round.income.length));
});

test('a race that has partly dropped off the list is not shown with a wrong total', () => {
  const pay = (round, label) => ({ round, label, amount: 1, type: 'expense' });
  const rows = [pay(3, 'a'), pay(3, 'b'), pay(2, 'c'), pay(1, 'd')];
  assert.deepEqual(ledger.ledgerRounds(rows, 4).map(group => group.round), [3, 2]);
  assert.deepEqual(ledger.ledgerRounds(rows, 5).map(group => group.round), [3, 2, 1]);
  assert.deepEqual(ledger.ledgerRounds([pay(3, 'a')], 1).map(group => group.round), [3], 'the only group always stays');
});

test('older payments with a doubled race name still read well', () => {
  const [group] = ledger.ledgerRounds([{ round: 1, label: 'Bahrain Grand Prix Grand Prix prize money', amount: 5, type: 'income' }], 80);
  assert.equal(group.race, 'Bahrain');
  assert.equal(group.income[0].label, 'Prize money');
});

test('a sponsor close to leaving is something to watch, and so is a low bank balance', () => {
  const game = newCareer('Williams', 5, 2027);
  assert.ok(!game.financeWatch().some(item => /leaves/.test(item.title)));
  game.sponsorContracts = [{ ...game.sponsorContracts[0], remainingRaces: 3 }];
  assert.equal(game.financeWatch()[0].title, 'Your last sponsor leaves in three races');
  game.careerBudget = 1000000;
  assert.ok(game.financeWatch().some(item => /reserve/.test(item.text)));
});

test('the four sponsor places are one title sponsor and three partners', () => {
  const game = newCareer('Williams', 5, 2027);
  const places = game.sponsorPlaces();
  assert.deepEqual(places.map(place => place.tier), ['title', 'secondary', 'secondary', 'secondary']);
  assert.equal(places.filter(place => place.deal).length, game.sponsorContracts.length);
  assert.match(game.sponsorHeadline().title, /^One free spot$/);
  game.sponsorContracts = game.sponsorContracts.map((deal, i) => ({ ...deal, satisfaction: i === 1 ? 20 : 90 }));
  assert.equal(game.chosenSponsor().id, game.sponsorContracts[1].id, 'the least happy sponsor is shown first');
  game.sponsorChoice = game.sponsorContracts[0].id;
  assert.equal(game.chosenSponsor().id, game.sponsorContracts[0].id);
});

test('a game saved on a page that is gone opens on the overview', () => {
  for (const page of ['cashFlow', 'commitments']) {
    const game = newCareer('Williams', 5, 2027);
    game.activeTab = 'history'; game.activeDockSection = 'business'; game.careerHqTab = page;
    saveForReal(game);
    assert.equal(reopen(game).careerHqTab, 'finances');
  }
});

test('the features mixed into the game hold only methods, because fields are not mixed in', () => {
  const source = require('node:fs').readFileSync('src/app/features/finances-page.feature.ts', 'utf8');
  assert.doesNotMatch(source, /^ {2}(readonly )?\w+ = /m);
});
