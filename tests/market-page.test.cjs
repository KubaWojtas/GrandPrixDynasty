// The Academy & Market page: three tabs, talks on top, and every action the old panels had.
const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { newCareer } = require('./helpers/real-game.cjs');
const html = appTemplate();
const css = fs.readFileSync(path.join(__dirname, '../src/styles.css'), 'utf8');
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

test('the page opens on the market, and talks sit above the tabs', () => {
  const game = newCareer('Williams', 5);
  game.navigateDock('team', 'market');
  assert.equal(game.marketTab, 'drivers');
  for (const tab of ['drivers', 'academy', 'scouts']) assert.ok(page.includes(`*ngIf="marketTab === '${tab}'"`), tab);
  assert.ok(page.indexOf('market-negotiation-panel') < page.indexOf('class="ui-tabs"'));
});

test('every action of the old market, academy and scouting panels is still here', () => {
  for (const call of ['openMarketTalks(driver)', 'signMarketDriver(driver, marketNegotiationSeat)', "scoutDriver(driver, 'full')", 'beginDriverContractNegotiation(driver)',
    'sendMarketOffer()', 'acceptMarketCounteroffer()', 'reviseMarketOffer()', 'walkAwayMarketNegotiation()', 'completeMarketNegotiation()',
    'scoutAcademyProspects()', 'recruitAcademyProspect(prospect)', 'runAcademyTraining(junior)', 'promoteAcademyToReserve(junior)', 'planAcademyPromotion(junior,selectedAcademySeat)',
    'mentorAcademyJunior(junior)', "setAcademyCareerPlan(junior,'fast-track')", "negotiateAcademyAgent(junior,'salary')", "loanAcademyDriver(junior,'F2')", 'recallAcademyLoan(junior)',
    "resolveRivalAcademyOffer(offer.id,'decline')", 'recruitRivalAcademyProspect(prospect)', 'hireScout(candidate)', 'setScoutFocus(scout,$event)', "scoutDriver(target,'quick')"])
    assert.ok(page.includes(call), call);
});

test('text on the Academy & Market page is never tiny', () => {
  const market = css.slice(css.indexOf('/* Academy & Market */'), css.indexOf('/* Dock: readable labels'));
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
