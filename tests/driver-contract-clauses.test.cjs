const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const component = require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts');
const models = fs.readFileSync('src/app/app.models.ts', 'utf8');
const template = appTemplate();

test('driver-specific contract clauses are typed and persisted', () => {
  for (const field of ['raceStartGuarantee','upgradePriority','numberOnePath']) {
    assert.match(models, new RegExp(field));
    assert.match(component, new RegExp(field + ':this\\.marketNegotiation'));
  }
  assert.match(component, /marketNegotiationRaceStartGuarantee=\['none','full-season','minimum-75'\]\.includes\(parsed\?\.marketNegotiationRaceStartGuarantee\)/);
  assert.match(component, /raceStartGuarantee:\['none','full-season','minimum-75'\]/);
});

test('recruitment and renewal screens expose all requested clauses', () => {
  assert.match(template, /RACE-START GUARANTEE/, 'renewal');
  assert.match(template, /\[\(ngModel\)\]="marketNegotiationRaceStartGuarantee"/, 'recruitment');
  assert.match(template, /UPGRADE ACCESS/, 'renewal');
  assert.match(template, /\[\(ngModel\)\]="marketNegotiationUpgradePriority"/, 'recruitment');
  assert.match(template, /NUMBER-ONE PATHWAY/, 'renewal');
  assert.match(template, /\[\(ngModel\)\]="marketNegotiationNumberOnePath"/, 'recruitment');
  assert.match(template, /first-call/);
  assert.match(template, /performance-review/);
});

test('season-end contract review applies start guarantees and leadership pathway', () => {
  assert.match(component, /reviewDriverSpecificContractClauses\(\)/);
  assert.match(component, /race-start guarantee was broken/);
  assert.match(component, /promoted to number-one driver under the contract clause/);
  assert.match(component, /first-call upgrade access was reviewed/);
});

test('contract clauses transfer through pre-contract agreements', () => {
  assert.match(component, /raceStartGuarantee:this\.marketNegotiationRaceStartGuarantee/);
  assert.match(component, /raceStartGuarantee:agreement\.raceStartGuarantee/);
});
