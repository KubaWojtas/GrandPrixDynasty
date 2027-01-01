// The Transfers and Academy pages: two tabs each, talks on top of Transfers, and every action the old panels had.
const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { newCareer, saveForReal, reopen } = require('./helpers/real-game.cjs');
const html = appTemplate();
const css = fs.readFileSync(path.join(__dirname, '../src/styles.css'), 'utf8');
// Both pages, one after the other.
const page = html.slice(html.indexOf(`<ng-container *ngIf="!lowerLeague && activeTab === 'market'">`), html.indexOf(`<ng-container *ngIf="activeTab === 'race'">`));

test('seats are named after the driver in them, or by number when empty', () => {
  const game = newCareer('Williams', 5), surname = game.driverName(game.fantasyDriverAssets[1]).split(' ').slice(-1)[0];
  assert.equal(game.seatSurname(1), surname);
  assert.equal(game.seatSurname(2), 'seat 3');
});

test('a market driver says plainly where they stand', () => {
  const game = newCareer('Williams', 5);
  const free = { id: 'f', name: 'A', rating: 70, potential: 75, currentTeam: 'Free Agent', annualSalary: 1, signingBonus: 0, racesRemaining: 0 };
  assert.equal(game.marketDriverStatus(free), 'Free agent');
  assert.equal(game.marketDriverStatus({ ...free, currentTeam: 'Haas', racesRemaining: 3 }), 'Haas, contract ending');
  assert.equal(game.marketDriverStatus({ ...free, currentTeam: 'Haas', racesRemaining: game.seasonRaceCount * 2 }), 'Haas, under contract');
});

test('Transfers opens on the drivers and Academy on the juniors, and talks sit above the tabs', () => {
  const game = newCareer('Williams', 5);
  game.navigateDock('team', 'market');
  assert.equal(game.marketTab, 'drivers');
  assert.equal(game.academyTab, 'juniors');
  for (const tab of ['drivers', 'grid']) assert.ok(page.includes(`*ngIf="marketTab === '${tab}'"`), tab);
  for (const tab of ['juniors', 'scouts']) assert.ok(page.includes(`*ngIf="academyTab === '${tab}'"`), tab);
  assert.ok(page.indexOf('market-negotiation-panel') < page.indexOf('class="ui-tabs"'));
});

test('every action of the old market, academy and scouting panels is still here', () => {
  for (const call of ['openMarketTalks(driver)', "scoutDriver(driver, 'full')", 'beginDriverContractNegotiation(driver)',
    'sendMarketOffer()', 'acceptMarketCounteroffer()', 'reviseMarketOffer()', 'walkAwayMarketNegotiation()', 'completeMarketNegotiation()',
    'scoutAcademyProspects()', 'recruitAcademyProspect(prospect)', 'runAcademyTraining(junior)', 'promoteAcademyToReserve(junior)', 'planAcademyPromotion(junior,selectedAcademySeat)',
    'mentorAcademyJunior(junior)', "setAcademyCareerPlan(junior,'fast-track')", "negotiateAcademyAgent(junior,'salary')", "loanAcademyDriver(junior,'F2')", 'recallAcademyLoan(junior)',
    "resolveRivalAcademyOffer(offer.id,'decline')", 'recruitRivalAcademyProspect(prospect)', 'hireScout(candidate)', 'setScoutFocus(scout,$event)', "scoutDriver(target,'quick')"])
    assert.ok(page.includes(call), call);
});

test('text on the Transfers and Academy pages is never tiny', () => {
  const market = css.slice(css.indexOf('/* Transfers and Academy */'), css.indexOf('/* Dock: readable labels'));
  assert.ok(market.length > 100);
  for (const [, size] of market.matchAll(/font(?:-size)?:[^;}]*?(\d+)px/g)) assert.ok(Number(size) >= 13, `${size}px`);
});

test('juniors at other academies show an estimated range, not their exact potential', () => {
  const game = newCareer('Williams', 5);
  const junior = { id: 'r1', name: 'A', age: 17, rating: 60, potential: 85, team: 'Ferrari', discoveredYear: 2026, annualDevelopment: 2 };
  const [low, high] = game.academyPotentialEstimate(junior).split('–').map(Number);
  assert.ok(low <= 85 && high >= 85 && high > low);
  assert.match(page, /potential about \{\{ academyPotentialEstimate\(prospect\) \}\}/);
  assert.doesNotMatch(page, /potential \{\{ prospect\.potential \}\}/);
});

test('"Scout him" opens the scouts with that driver already chosen', () => {
  const game = newCareer('Williams', 5), driver = game.driverMarketCandidates[0];
  game.navigateDock('team', 'market'); game.openScouting(driver);
  assert.deepEqual([game.activeTab, game.activeDockSection, game.academyTab, game.selectedScoutingDriver.name], ['academy', 'team', 'scouts', driver.name]);
});

test('each page has its own headline, menu entry and badge', () => {
  const game = newCareer('Williams', 5), pages = () => Object.fromEntries(game.buildDockSubPages('team').map(page => [page.tab, page]));
  game.navigateDock('team', 'academy');
  assert.equal(game.pageHero().title, 'Academy');
  assert.deepEqual([pages().academy.active, pages().market.active], [true, false]);
  game.rivalAcademyOffers = [{ id: 'o', juniorId: 'j', juniorName: 'A', team: 'Ferrari', fee: 1, year: game.seasonYear, status: 'pending' }];
  assert.deepEqual([pages().academy.badge, pages().market.badge], [1, 0]);
  game.navigateDock('team', 'market');
  assert.equal(game.pageHero().title, 'Transfers');
});

test('a save made on the Academy page opens there again', () => {
  const game = newCareer('Williams', 5);
  game.navigateDock('team', 'academy'); saveForReal(game);
  const loaded = reopen(game);
  assert.deepEqual([loaded.activeTab, loaded.activeDockSection], ['academy', 'team']);
});
