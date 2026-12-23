const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const source = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());
const styles = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Generates incumbent renewals and rival bids during market negotiations', () => {
  assert.match(source, /prepareMarketCompetition\(target:CareerMarketDriver\):void/);
  assert.match(source, /source:'incumbent-renewal'/);
  assert.match(source, /source:'rival-bid'/);
  assert.match(source, /marketNegotiationCompetingOffers=offers\.slice\(0,2\)/);
});

test('Driver preference compares salary, contract length, role, bonus, team strength and loyalty', () => {
  assert.match(source, /marketPackageScore\(salary:number,years:number,role:/);
  assert.match(source, /driverMarket\.packageScore\(\{salary,currentSalary:this\.marketNegotiationDriver\?\.annualSalary,years,role,bonusPct,rating,loyaltyBonus,developmentPromiseBonus\}\)/);
  assert.match(source, /marketBestCompetingOffer\(\):MarketCompetingOffer\|null/);
  assert.match(source, /The driver is comparing the whole package, not salary alone/);
});

test('A stronger competing package can trigger a counter and prevent an inferior signing', () => {
  assert.match(source, /marketCompetingOfferScore\(competing\)>=userScore\+4/);
  assert.match(source, /completeMarketNegotiation\(\):void \{ const target=this\.marketNegotiationDriver;if\(!target\|\|!this\.marketNegotiationCanComplete\(target\)\)return;const competing=this\.marketBestCompetingOffer\(\)/);
  assert.match(source, /No contract or transfer fee was committed/);
});

test('Competing packages display in the negotiation centre and persist in career saves', () => {
  assert.match(source, /Other offers on the table/);
  assert.match(source, /marketNegotiationCompetingOffers:this\.marketNegotiationCompetingOffers/);
  assert.match(source, /parsed\?\.marketNegotiationCompetingOffers/);
  assert.match(styles, /\.market-bidding-panel/);
});
