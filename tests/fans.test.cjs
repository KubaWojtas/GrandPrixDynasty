const test = require('node:test');
const assert = require('node:assert/strict');
const fans = require('./helpers/load-ts.cjs').loadTs('src/app/domain/fans.ts');
const { newCareer, newLeagueCareer, startNextRace, saveForReal, reopen } = require('./helpers/real-game.cjs');

const career = () => { const game = newCareer('Williams', 7); game.checkFans(); return game; };
const nameOf = asset => asset.displayName || asset.name;
const favourite = game => game.fantasyDriverAssets.find(asset => nameOf(asset) === game.fanFavourite());
const race = (game, position, points) => {
  const round = game.completedRaces.length + 1, name = nameOf(game.fantasyDriverAssets[0]);
  const done = { round, name: 'Austrian Grand Prix', fantasyPoints: points, results: [], fantasyResults: [{ name, team: 'Williams', position, points, status: 'FINISHED' }] };
  game.completedRaces = [...game.completedRaces, done];
  game.fansAfterRace(done);
};

test('gains get smaller as the score rises', () => {
  assert.equal(fans.gainAt(50, 8), 8);
  assert.equal(fans.gainAt(75, 8), 4);
  assert.equal(fans.gainAt(99, 4), 1);
  assert.equal(fans.gainAt(100, 8), 0);
  assert.equal(fans.gainAt(50, 0), 0);
});

test('a result counts for less when the car should finish there', () => {
  assert.deepEqual([fans.resultGain(1, 9), fans.resultGain(3, 9), fans.resultGain(1, 1), fans.resultGain(2, 3), fans.resultGain(4, 9)], [4, 3, 2, 1, 0]);
});

test('shares add up to 100, and a better driver with results has more', () => {
  const { drivers, team } = fans.fanShares([{ name: 'A', rating: 90, places: [1, 2], renewals: 1 }, { name: 'B', rating: 80, places: [12], renewals: 0 }], 60);
  assert.equal(drivers.A + drivers.B + team, 100);
  assert.ok(drivers.A > drivers.B && team > 0);
});

test('the example of the design: 62 fans, 46% for him, 51 left', () => assert.equal(62 - fans.departureLoss(62, 46), 51));

test('50 fans change nothing for a sponsor offer, 30 more give about 6% on top of the appeal', () => {
  assert.equal(fans.fanSponsorFactor(50), 1);
  assert.ok(Math.abs(fans.fanSponsorFactor(80) - 1.06) < 1e-9);
});

test('a podium brings fans and three races without points cost them', () => {
  const game = career(), start = game.commercialFanPopularity;
  race(game, 3, 15);
  assert.ok(game.commercialFanPopularity > start);
  assert.match(game.fanSeason().moves[0].title, /on the podium$/);
  assert.equal(game.fanSeason().moves[0].detail, 'Austria');
  const top = game.commercialFanPopularity;
  race(game, 14, 0); race(game, 15, 0);
  assert.equal(game.commercialFanPopularity, top);
  race(game, 16, 0);
  assert.equal(game.commercialFanPopularity, top - 3);
  race(game, 16, 0);
  assert.equal(game.commercialFanPopularity, top - 3);
});

test('releasing the favourite does what the page said, once', () => {
  const game = career(), asset = favourite(game), said = game.fanGoodbye();
  game.careerBudget = 1e9;
  const sponsors = game.sponsorContracts.map(deal => game.sponsorSatisfaction(deal)), money = game.projectedNextRaceMerchandiseRevenue;
  game.releaseDriverContract(asset);
  assert.ok(said.after < said.before);
  assert.equal(game.commercialFanPopularity, said.after);
  assert.equal(money - game.projectedNextRaceMerchandiseRevenue, said.money);
  assert.deepEqual(game.sponsorContracts.map(deal => deal.satisfaction), sponsors.map(value => value - 5));
  assert.equal(game.careerMail.filter(mail => mail.sender === 'Fan club').length, 1);
  game.checkFans();
  assert.equal(game.commercialFanPopularity, said.after);
});

test('letting a contract end costs nothing until he is gone', () => {
  const game = career(), asset = favourite(game), name = nameOf(asset), share = game.fanState.drivers[name].share;
  game.toggleDriverDeparture(asset); game.checkFans();
  assert.equal(game.commercialFanPopularity, 50);
  game.toggleDriverDeparture(asset); game.checkFans();
  assert.equal(game.commercialFanPopularity, 50);
  Object.assign(asset, { name: 'New Driver', displayName: 'New Driver', rating: 70 });
  game.checkFans();
  assert.equal(game.commercialFanPopularity, 50 - fans.departureLoss(50, share));
  assert.ok(game.fanState.drivers['New Driver'] && !game.fanState.drivers[name]);
});

test('a driver taken by a rival costs half, without a letter', () => {
  const game = career(), asset = favourite(game), name = nameOf(asset), share = game.fanState.drivers[name].share;
  game.leavesAtSeasonEnd(asset);
  game.agentTalks.rivalDeals = [{ driver: name, team: 'Ferrari', year: game.seasonYear + 1 }];
  game.checkFans();
  assert.equal(game.commercialFanPopularity, 50 - fans.departureLoss(50, share, 0.5));
  assert.ok(!game.careerMail.some(mail => mail.sender === 'Fan club'));
});

test('a longer contract counts once a season', () => {
  const game = career(), asset = favourite(game);
  game.extendOwnContract(asset); game.checkFans();
  assert.equal(game.commercialFanPopularity, 53);
  game.extendOwnContract(asset); game.checkFans();
  assert.equal(game.commercialFanPopularity, 53);
});

test('a stand-in for one race is not a departure', () => {
  const game = career(), original = { ...game.fantasyDriverAssets[0] };
  game.raceDaySubstitution = { year: game.seasonYear, round: 1, seat: 0, originalAsset: original };
  Object.assign(game.fantasyDriverAssets[0], { name: 'Reserve', displayName: 'Reserve' });
  game.checkFans();
  assert.equal(game.commercialFanPopularity, 50);
  assert.deepEqual(game.fanSeason().moves, []);
});

test('a new season starts a new list, another team starts at 50', () => {
  const game = career();
  game.gainFans(8, 'Fan campaign');
  game.seasonYear += 1; game.checkFans();
  assert.deepEqual(game.fanSeason(), { start: 58, moves: [] });
  game.selectedCareerConstructorName = 'Ferrari'; game.checkFans();
  assert.equal(game.commercialFanPopularity, 50);
});

test('the lower leagues do not take part', () => {
  const game = newLeagueCareer('Prema Racing', 3);
  game.checkFans();
  assert.equal(game.fanState.team, '');
});

test('the list is saved, and an older save keeps its score with an empty list', () => {
  const game = newCareer('Williams', 7);
  game.checkFans(); game.gainFans(8, 'Fan campaign');
  saveForReal(game);
  const back = reopen(game);
  assert.equal(back.commercialFanPopularity, 58);
  assert.deepEqual(back.fanState, game.fanState);
  assert.deepEqual(fans.restoreFanState(undefined), fans.noFanState());
  game.commercialFanPopularity = 72; game.fanState = fans.noFanState(); game.checkFans();
  assert.equal(game.commercialFanPopularity, 72);
  assert.deepEqual(game.fanSeason().moves, []);
});

test('a real race and a season change leave the score in range and the list right', () => {
  const game = career();
  startNextRace(game, true);
  const { start, moves } = game.fanSeason();
  assert.equal(start + moves.reduce((sum, move) => sum + move.change, 0), game.commercialFanPopularity);
});

test('Fans is a page under Finances', () => {
  const game = career();
  game.navigateDock('business', 'fans');
  assert.equal(game.careerHqTab, 'fans');
  assert.ok(game.buildDockSubPages('business').some(page => page.tab === 'fans' && page.active));
  assert.equal(game.fanShareRows().reduce((sum, row) => sum + row.share, 0), 100);
});
