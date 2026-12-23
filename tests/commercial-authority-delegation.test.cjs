const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = (require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts') + '\n' + fs.readFileSync('src/app/app.models.ts', 'utf8') + '\n' + appTemplate());
const styles = fs.readFileSync('src/styles.css', 'utf8');

test('Defines three persistent commercial authority domains and safe defaults', () => {
  assert.match(source, /type CommercialAuthorityLevel = 'principal'\|'shared'\|'director'/);
  assert.match(source, /type CommercialDecisionDomain = 'recruitment'\|'sponsorNegotiations'\|'activationBudgets'/);
  assert.match(source, /commercialDecisionAuthority: CommercialDecisionAuthority = \{ recruitment:'principal', sponsorNegotiations:'principal', activationBudgets:'principal' \}/);
  assert.match(source, /commercialDecisionAuthority:this\.commercialDecisionAuthority/);
  assert.match(source, /parsed\.commercialDecisionAuthority/);
});

test('Authority controls are visible in the commercial department and require a director for delegation', () => {
  assert.match(source, /Who decides/);
  assert.match(source, /setCommercialDecisionAuthority\(domain,\$event\)/);
  assert.match(source, /\*ngFor="let domain of commercialAuthorityDomains\(\)"/);
  assert.match(source, /\[ngModel\]="commercialDecisionAuthority\[domain\]"/);
  assert.match(source, /Promote a specialist to Commercial Director before delegating authority/);
});

test('Commercial Director quality uses both rating and morale', () => {
  assert.match(source, /commercialDirectorRole\(\):CommercialSpecialistRole\|null/);
  assert.match(source, /staff\.rating\*\.65\+this\.commercialStaffMoraleValue\(role\)\*\.35/);
});

test('Delegated recruitment and sponsor negotiations affect real finance and contract terms', () => {
  assert.match(source, /commercialAuthorityMultiplier\('recruitment'\)/);
  assert.match(source, /commercialAuthorityMultiplier\('sponsorNegotiations'\)/);
  assert.match(source, /basePayment:Math\.max\(0,Math\.round\(current\.basePayment\*negotiationMultiplier\)\)/);
  assert.match(source, /Commercial leadership adjustment/);
});

test('Activation budget delegation changes recorded costs and sponsor satisfaction outcomes', () => {
  assert.match(source, /commercialAuthorityMultiplier\('activationBudgets'\)/);
  assert.match(source, /let satisfactionGain=kind==='social'\?5:kind==='hospitality'\?7:8/);
  assert.match(source, /Commercial Director budget judgement changed the cost/);
  assert.match(source, /class="staff-authority"/);
  assert.match(styles, /commercial-authority-panel/);
});
