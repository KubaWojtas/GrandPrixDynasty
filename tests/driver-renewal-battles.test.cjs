const { appTemplate } = require('./helpers/app-template.cjs');
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts');
const html=appTemplate();

test('Evaluates renewal requests for the user team before contract expiry',()=>{
  assert.match(source,/for\(const asset of this\.fantasyDriverAssets\)/);
  assert.match(source,/contract\.racesRemaining>this\.seasonRaceCount\*2/);
  assert.match(source,/renewal-demand\|\$\{year\}\|\$\{name\}/);
});
test('Renewal pressure combines loyalty, morale, rival interest and broken promises',()=>{
  assert.match(source,/relation\.loyalty\)\*0\.55/);
  assert.match(source,/morale\)\*0\.45/);
  assert.match(source,/agent\.rivalInterest\*0\.22/);
  assert.match(source,/agent\.brokenPromises\*5/);
});
test('Sends an actionable demand without automatically changing contract terms',()=>{
  assert.match(source,/kind:'driver-demand',targetId:name/);
  assert.match(source,/No terms have been agreed/);
  assert.match(source,/respondToDriverDemand\(mailId:string,choice:'talks'\|'promise'\|'defer'\)/);
});
test('Preserves player choice and existing contract negotiation workflow',()=>{
  assert.match(source,/beginDriverContractNegotiation\(driver,true\)/);
  assert.match(html,/respondToDriverDemand\(mail\.id,'talks'\)/);
  assert.match(html,/respondToDriverDemand\(mail\.id,'promise'\)/);
  assert.match(html,/respondToDriverDemand\(mail\.id,'defer'\)/);
});
test('Renewal demands are idempotent through event keys',()=>{
  assert.match(source,/this\.addCareerActionMail\(eventKey,'Driver agent'/);
  assert.match(source,/if\(this\.careerMail\.some\(mail=>mail\.eventKey===eventKey\)\)return/);
});
