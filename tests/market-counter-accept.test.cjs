const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const market = fs.readFileSync('src/app/features/driver-market.feature.ts', 'utf8');

test('accepting the agent\'s own counter is a deal, even against a stronger rival package', () => {
  assert.doesNotMatch(market, /Even with the salary counter/);
  assert.match(market, /if\(this\.marketNegotiationTalk\)this\.marketNegotiationTalk\.agreedSalary=this\.marketNegotiationCounterAnnual;this\.marketNegotiationStep='ready';/);
});

test('signing at the agreed salary is not re-judged against the rival package', () => {
  assert.match(market, /const agreed=!!this\.marketNegotiationTalk\?\.agreedSalary&&this\.marketNegotiationOfferAnnual>=this\.marketNegotiationTalk\.agreedSalary;if\(!agreed&&competing&&/);
  assert.match(market, /const agreed=!!talk\.agreedSalary&&offer>=talk\.agreedSalary;if\(!agreed&&competing&&/);
});
