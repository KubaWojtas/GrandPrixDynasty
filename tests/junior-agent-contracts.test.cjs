const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const model = fs.readFileSync('src/app/app.models.ts','utf8');
const component = require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts');
const html = appTemplate();

test('academy drivers persist agent personality, ambition and contract terms',()=>{
  assert.match(model,/export type AcademyAgentProfile/);
  assert.match(model,/agent\?:AcademyAgentProfile/);
  assert.match(component,/agent:item\.agent&&\['ambitious','patient','financial','loyal'\]/);
});
test('new academy recruits receive deterministic agent profiles',()=>{
  assert.match(component,/academy-agent\|\$\{prospect\.id\}/);
  assert.match(component,/contractYearsRemaining:2\+\(agentSeed%2\)/);
});
test('agent negotiations have meaningful costs and between-weekend limits',()=>{
  assert.match(component,/academyAgentNegotiationCost\(/);
  assert.match(component,/canNegotiateAcademyAgent\(/);
  assert.match(component,/negotiateAcademyAgent\(/);
  assert.match(component,/lastNegotiationYear!==this\.seasonYear/);
});
test('annual agent reviews can cause dissatisfied juniors to leave',()=>{
  assert.match(component,/processAcademyAgentReviews\(\)/);
  assert.match(component,/contractYearsRemaining===0&&a\.mood<38/);
  assert.match(component,/has left the academy after contract talks broke down/);
});
test('academy cards expose compact agent mood and negotiation actions',()=>{
  assert.match(html,/junior\.agent as agent/);
  assert.match(html,/Fund development, €250k/);
  assert.match(html,/Promise an F1 path, €100k/);
  assert.match(html,/More support, /);
});
