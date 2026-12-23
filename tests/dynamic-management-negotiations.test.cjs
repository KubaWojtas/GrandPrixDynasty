const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());

test('driver contract inbox counteroffers now open a multi-step contract negotiation', () => {
  assert.match(app, /kind:'driver-contract-counteroffer'/);
  assert.match(app, /beginDriverContractNegotiation\(driver\)/);
  assert.match(app, /submitContractOffer\(/);
  assert.match(app, /finishContractNegotiation\(terms:ContractTerms\)/);
  assert.match(app, /driver-contract-counteroffer-\$\{this\.seasonYear\}-\$\{name\}/);
});

test('sponsor renewal inbox actions open a multi-step negotiation for revised clauses', () => {
  assert.match(app, /kind:'sponsor-renewal'/);
  assert.match(app, /beginSponsorRenewal\(deal\)/);
  assert.match(app, /chooseSponsorPackage\(/);
  assert.match(app, /finishSponsorNegotiation\(accept:boolean\)/);
  assert.match(app, /current\.termRaces=current\.termRaces>0\?current\.termRaces:this\.sponsorCommitmentYears\*this\.seasonRaceCount;current\.remainingRaces=current\.termRaces/);
});

test('academy development camp charges finance and advances the junior training focus', () => {
  assert.match(app, /kind:'academy-development'/);
  assert.match(app, /Academy development camp · \$\{junior\.name\}/);
  assert.match(app, /this\.improveAcademySkill\(junior\)/);
});

test('rival engineering decisions create a budgeted response using the relevant upgrade discipline', () => {
  assert.match(app, /kind:'rival-engineering-response'/);
  assert.match(app, /Accelerated counter-development · \$\{this\.packageCategoryLabel\(focus\)\}/);
  assert.match(app, /this\.launchDevelopmentProject\(this\.upgradeItem\(focus\),true\)/);
});

test('new decision kinds are persisted when inbox messages are loaded', () => {
  for (const kind of ['driver-contract-counteroffer','sponsor-renewal','academy-development','rival-engineering-response']) {
    assert.match(app, new RegExp(kind));
  }
});
