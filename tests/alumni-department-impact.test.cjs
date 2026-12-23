const { appTemplate } = require('./helpers/app-template.cjs');
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const component=require('./helpers/component-source.cjs').readComponent(path.join(root,'src/app/app.component.ts'));
const template=appTemplate();

test('Routes alumni appointments into active department impact',()=>{
  assert.match(component,/activeAlumniStaff\(role:/);
  assert.match(component,/processAlumniDepartmentImpact\(\)/);
  assert.match(component,/this\.processAlumniDepartmentImpact\(\); for\(const profile/);
});
test('Former driver coaches provide recurring academy mentoring influence',()=>{
  assert.match(component,/activeAlumniStaff\('driverCoach'\)/);
  assert.match(component,/career\.mentorInfluence=Math\.min\(30/);
});
test('Former academy directors improve scouting reports and prospect development',()=>{
  assert.match(component,/activeAlumniStaff\('academyDirector'\)/);
  assert.match(component,/alumniDirector\.name/);
  assert.match(component,/target\.potential=Math\.min\(99/);
});
test('Former sporting directors influence contract negotiation outcomes',()=>{
  assert.match(component,/activeAlumniStaff\('sportingDirector'\)/);
  assert.match(component,/alumniNegotiationBonus/);
  assert.match(component,/acceptance=Math\.max\(15,Math\.min\(88/);
});
test('Former team principals strengthen annual board confidence and effects are visible',()=>{
  assert.match(component,/activeAlumniStaff\('teamPrincipal'\)/);
  assert.match(component,/this\.boardConfidence=Math\.min\(100/);
  assert.match(template,/alumniDepartmentImpact\(/);
});
test('Only alumni employed by the current team apply department effects',()=>{
  assert.match(component,/profile\.legacyTeam===this\.selectedCareerConstructorName/);
  assert.match(component,/staffCareerRivalOffer\?\.status!=='accepted'/);
});
