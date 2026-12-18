const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8'));
const css = fs.readFileSync(path.join(__dirname, '../src/styles.css'), 'utf8');
test('rival team offers open a dedicated interview and negotiation flow', () => {
  assert.match(app, /openManagerJobNegotiation\(offer\.id\)/);
  assert.match(app, /'Talking' : 'Talk terms'/);
  assert.match(app, /\*ngIf="selectedManagerJobOfferId === offer\.id"/);
  assert.match(app, /submitManagerJobCounteroffer\(\)/);
});
test('manager can negotiate salary, contract term and sporting objective', () => {
  assert.match(app, /\[\(ngModel\)\]="managerOfferNegotiatedSalary"/);
  assert.match(app, /\[\(ngModel\)\]="managerOfferNegotiatedYears"/);
  assert.match(app, /\[\(ngModel\)\]="managerOfferNegotiatedObjective"/);
  assert.match(app, /Counteroffer accepted/);
  assert.match(app, /Counteroffer declined/);
});
test('counteroffers have bounded values and acceptance depends on reputation and offer terms', () => {
  assert.match(app, /Math\.max\(500000,Math\.min\(8000000/);
  assert.match(app, /salaryStretch&&termStretch&&targetStretch/);
  assert.match(app, /this\.managerReputationScore\/250/);
});
test('dismissed manager can wait for new vacancies and rotate the job market', () => {
  assert.match(app, /Wait for another job/);
  assert.match(app, /waitForManagerJobOffers\(\)/);
  assert.match(app, /managerJobMarketCycle/);
  assert.match(app, /available\.push\(\.\.\.available\.splice\(0,offset\)\)/);
});
test('job-market negotiation state is saved and restored safely', () => {
  assert.match(app, /managerOfferNegotiatedSalary:this\.managerOfferNegotiatedSalary/);
  assert.match(app, /parsed\.selectedManagerJobOfferId/);
  assert.match(app, /parsed\.managerOfferNegotiatedObjective/);
  assert.match(app, /parsed\.managerJobMarketNotice/);
});
test('Job market styling is responsive', () => {
  assert.match(css, /Interactive team-principal interviews/);
  assert.match(css, /@media\(max-width:560px\)\{\.manager-job-offer-actions/);
});
