const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts');
const html = appTemplate();

test('Number-one contract promises trigger garage politics',()=>{
  assert.match(ts,/triggerDriverContractPolitics\(target\.name,this\.marketNegotiationRole==='number-one'\?'number-one':'upgrade-priority'\)/);
  assert.match(ts,/favouredContract\?\.role!=='number-one'/);
});
test('Hierarchy conflict affects teammate and race engineer relationships',()=>{
  assert.match(ts,/pair\.friction=Math\.min\(100,pair\.friction\+pressure\)/);
  assert.match(ts,/driverStaffRelationship\(affected,'raceEngineer'\)/);
  assert.match(ts,/engineer\.friction=Math\.min\(100,engineer\.friction\+8\)/);
});
test('Management can uphold, equalise, mediate or allow transfer',()=>{
  for(const choice of ['uphold','equalise','mediate','transfer']) assert.match(ts,new RegExp(`choice==='${choice}'`));
  assert.match(html,/resolveDriverContractPolitics\('uphold'\)/);
  assert.match(html,/resolveDriverContractPolitics\('equalise'\)/);
  assert.match(html,/resolveDriverContractPolitics\('mediate'\)/);
  assert.match(html,/resolveDriverContractPolitics\('transfer'\)/);
});
test('Unresolved conflict can escalate to a transfer request next season',()=>{
  assert.match(ts,/this\.seasonYear>issue\.createdYear/);
  assert.match(ts,/phase='transfer-demand'/);
  assert.match(ts,/Transfer request:/);
});
test('Politics state is saved and restored',()=>{
  assert.match(ts,/driverContractPolitics:this\.driverContractPolitics/);
  assert.match(ts,/this\.driverContractPolitics=parsed\.driverContractPolitics/);
});
