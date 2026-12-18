const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts'));
const html = fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8');
const models = fs.readFileSync(path.join(__dirname, '../src/app/app.models.ts'), 'utf8');

test('rival staff recruitment supports salary, bonus and contract length as separate terms', () => {
  assert.match(ts, /setRivalStaffOfferSalary\(/);
  assert.match(ts, /setRivalStaffSigningBonus\(/);
  assert.match(ts, /setRivalStaffOfferYears\(/);
  assert.match(models, /RivalStaffNegotiation/);
});

test('agents can issue a counteroffer instead of an immediate rejection', () => {
  assert.match(ts, /demandedAnnualSalary/);
  assert.match(ts, /demandedSigningBonus/);
  assert.match(ts, /demandedYears/);
  assert.match(ts, /rivalStaffNegotiations\[id\]=\{/);
  assert.match(ts, /Staff contract negotiation/);
});

test('player can accept, counter or walk away and outcomes use the revised package', () => {
  assert.match(ts, /acceptRivalStaffCounter\(/);
  assert.match(ts, /counterRivalStaffOffer\(/);
  assert.match(ts, /walkAwayFromRivalStaff\(/);
  assert.match(ts, /rival-staff-counter/);
  assert.match(ts, /completeRivalStaffSigning\(/);
});

test('counteroffer terms and pending negotiations survive save/load', () => {
  assert.match(ts, /rivalStaffOfferYears:this\.rivalStaffContractYears/);
  assert.match(ts, /rivalStaffNegotiations:this\.rivalStaffNegotiations/);
  assert.match(ts, /parsed\?\.rivalStaffNegotiations/);
  assert.match(ts, /this\.rivalStaffNegotiations=\{\}/);
});

test('staff management displays concise counteroffer terms and decision controls', () => {
  assert.match(html, /Their agent wants more/);
  assert.match(html, /acceptRivalStaffCounter\(target\.id\)/);
  assert.match(html, /Send my counter/);
  assert.match(html, /Walk away/);
  assert.match(html, /CONTRACT LENGTH/);
  assert.match(ts, /canEditRivalStaffOffer\(/);
});
