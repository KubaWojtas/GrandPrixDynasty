const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = (require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts') + '\n' + fs.readFileSync('src/app/app.models.ts', 'utf8') + '\n' + appTemplate());
const styles = fs.readFileSync('src/styles.css', 'utf8');

test('Exposes a dedicated Driver Market navigation destination', () => {
  assert.match(source, /activeTab === 'market'.*Available drivers/s);
  assert.match(source, /Talks with \{\{ target\.name \}\}/);
  assert.match(source, /activeTab: [^;]*'market'/);
});

test('market centre surfaces active contracts, deadlines, agent personality and rival interest', () => {
  assert.match(source, /marketExpiringCount/);
  assert.match(source, /marketRivalInterestCount/);
  assert.match(source, /driverAgentProfile\(driverName\(driver\)\)\.rivalInterest/);
  assert.match(source, /beginDriverContractNegotiation\(driver\)/);
});

test('external driver talks have offer, counteroffer, acceptance and walk-away stages', () => {
  for (const step of ["'offer'", "'counter'", "'ready'", "'rejected'"]) assert.ok(source.includes(step));
  assert.match(source, /submitMarketNegotiationOffer\(\)/);
  assert.match(source, /acceptMarketCounteroffer\(\)/);
  assert.match(source, /completeMarketNegotiation\(\)/);
  assert.match(source, /walkAwayMarketNegotiation\(\)/);
});

test('signing is confirmed only after budget and transfer validation', () => {
  assert.match(source, /marketNegotiationCanComplete\(driver:CareerMarketDriver\):boolean/);
  assert.match(source, /careerBudget>=this\.marketNegotiationTotalCost\(driver\)/);
  assert.match(source, /this\.signMarketDriver\(target,this\.marketNegotiationSeat\)/);
  assert.match(source, /marketNegotiationDriverId:this\.marketNegotiationDriverId/);
});

test('responsive negotiation-centre styling is included', () => {
  assert.match(styles, /Driver Market Negotiation Centre/);
  assert.match(styles, /@media\(max-width:760px\).*market-centre-summary/s);
});
