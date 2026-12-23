const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());
const styles = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Existing Team HQ market remains available alongside the dedicated negotiation centre', () => {
  assert.doesNotMatch(app, /career-driver-market-panel/, 'one market list, on the market page');
  assert.match(app, /signMarketDriver\(driver, marketNegotiationSeat\)/);
  assert.match(app, /<div class="market" aria-label="Academy and market">/);
  assert.match(app, /activeTab === 'market'/);
  assert.doesNotMatch(app, /<nav class="career-hq-tabs"/);
});

test('Market includes contracted drivers and free agents with potential, salary and buyout terms', () => {
  assert.match(app, /type CareerMarketDriver =/);
  assert.match(app, /currentTeam:'Free Agent'/);
  assert.match(app, /potential:Math\.min\(98,rating \+ 8/);
  assert.match(app, /driverMarketBuyout\(driver: CareerMarketDriver\)/);
  assert.match(app, /driverMarketSigningBonus\(driver: CareerMarketDriver\)/);
  assert.match(app, /driverMarketFilter: 'all'\|'free'\|'expiring'/);
});

test('Transfers charge buyout and signing costs, update the managed lineup and finance ledger', () => {
  assert.match(app, /signMarketDriver\(driver: CareerMarketDriver, seat: number\)/);
  assert.match(app, /Driver transfer buyout · \$\{target\.name\}/);
  assert.match(app, /Driver signing bonus · \$\{target\.name\}/);
  assert.match(app, /selectedTeam\.drivers = selectedDrivers/);
  assert.match(app, /this\.fantasyRoster = nextRoster/);
  assert.match(app, /this\.driverContracts\[target\.name\] = \{driverName:target\.name,annualSalary:target\.annualSalary,racesRemaining:termRaces/);
});

test('Transfers are only available before the race weekend and within budget', () => {
  assert.match(app, /!this\.liveRaceActive && !this\.pendingRace && this\.qualifyingRound !== this\.nextRound && !this\.qualifyingStage/);
  assert.match(app, /this\.careerBudget >= this\.driverMarketTotalCost\(driver\)/);
});

test('Market contract countdown and AI driver moves run on race and season lifecycle checkpoints', () => {
  assert.match(app, /this\.advanceCareerDriverMarket\(completed\.round\)/);
  assert.match(app, /this\.processAiDriverMarket\(\)/);
  assert.match(app, /processAiDriverMarket\(\): void/);
  assert.match(app, /team\.drivers = teamDrivers/);
  assert.match(app, /market\.racesRemaining = this.seasonRaceCount/);
});

test('Market, news and changed constructor lineups persist across local saves', () => {
  for (const field of ['careerDriverMarket','driverMarketNews','driverMarketSequence']) {
    assert.match(app, new RegExp(`${field}:this\\.${field}`));
    assert.match(app, new RegExp(`this\\.${field} =`));
  }
  assert.match(app, /constructorLineups:this\.constructors\.map/);
  assert.match(app, /this\.restoreConstructorLineups\(parsed\?\.constructorLineups\)/);
});

test('Driver market cards remain responsive and preserve the four-tab HQ layout', () => {
  assert.match(styles, /\.driver-market-grid\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(styles, /@media\(max-width:760px\)\{\.driver-market-grid\{grid-template-columns:1fr/);
});
