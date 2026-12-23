const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const component = require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts');
const html = appTemplate();

test('academy promotion contract duration reflects readiness',()=>{
  assert.match(component,/const readiness=this\.academyPathwayReadiness\(junior\)/);
  assert.match(component,/readiness>=85&&junior\.rating>=75\?3:readiness>=75\?2:1/);
  assert.match(component,/contractEndYear:this\.seasonYear\+termYears-1/);
});
test('academy promotion accounts for signing bonus and finance ledger',()=>{
  assert.match(component,/Academy promotion signing bonus/);
  assert.match(component,/const signingBonus=Math\.round\(annualSalary\*/);
  assert.match(component,/recordFinance\(`Academy promotion · \$\{junior\.name\}`/);
});
test('released driver is added to the market and rival interest is deterministic',()=>{
  assert.match(component,/name:oldName,rating:current\.rating,potential:current\.rating,currentTeam:'Free Agent'/);
  assert.match(component,/academy-outgoing-interest/);
  assert.match(component,/is monitoring the free agent/);
});
test('promotion creates a performance expectation and career history entry',()=>{
  assert.match(component,/Board expectation: \$\{expectation\}/);
  assert.match(component,/title:`\$\{junior\.name\} promoted to F1`/);
  assert.match(component,/addCareerMail\('management','Academy promotion'/);
});
