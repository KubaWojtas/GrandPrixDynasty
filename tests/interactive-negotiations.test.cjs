const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const app = (require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts') + '\n' + fs.readFileSync('src/app/app.models.ts', 'utf8') + '\n' + appTemplate());
const css = fs.readFileSync('src/styles.css', 'utf8');

test('Provides a multi-step driver conversation with consequential responses', () => {
  assert.match(app, /beginDriverTalk\(name:string/);
  assert.match(app, /chooseDriverTalkApproach\(/);
  assert.match(app, /finishDriverTalk\(/);
  assert.match(app, /Reassure them/);
  assert.match(app, /Agree a practical plan/);
  assert.match(app, /Demand results/);
  assert.match(app, /driverRelationsNews=\[`\$\{flow\.target\}: \$\{note\}`/);
});

test('Turns driver contract renewal into a negotiated choice of terms', () => {
  assert.match(app, /beginDriverContractNegotiation\(driver:FantasyAsset\)/);
  assert.match(app, /submitContractOffer\(/);
  assert.match(app, /acceptContractCounter\(/);
  assert.match(app, /finishContractNegotiation\(terms:ContractTerms\)/);
  assert.match(app, /contract\.annualSalary=terms\.salary/);
  assert.match(app, /contract signing bonus`/);
});

test('Makes sponsor negotiations multi-step and supports compromise', () => {
  assert.match(app, /chooseSponsorPackage\(/);
  assert.match(app, /finishSponsorNegotiation\(accept:boolean\)/);
  assert.match(app, /Higher guaranteed income/);
  assert.match(app, /Performance-heavy structure/);
  assert.match(app, /compromise terms/);
  assert.match(app, /negotiation complete/);
});

test('Includes a responsive negotiation dialog and staged choices', () => {
  assert.match(app, /negotiation-backdrop/);
  assert.match(app, /negotiation-stepper/);
  assert.match(app, /phase === 'response'/);
  assert.match(css, /\.negotiation-choice-grid/);
  assert.match(css, /@media\(max-width:640px\)\{\.negotiation-backdrop/);
});
