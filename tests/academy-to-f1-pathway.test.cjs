const { appTemplate } = require('./helpers/app-template.cjs');
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const component=require('./helpers/component-source.cjs').readComponent(path.join(root,'src/app/app.component.ts'));
const models=fs.readFileSync(path.join(root,'src/app/app.models.ts'),'utf8');
const template=appTemplate();

test('Academy drivers retain pathway stage, review year and mentoring across saves',()=>{
  assert.match(models,/pathwayStage\?:'academy'\|'development'\|'reserve-ready'\|'f1-ready'/);
  assert.match(component,/pathwayLastReviewYear:Math\.max\(2026/);
  assert.match(component,/mentorInfluence:Math\.max\(0,Math\.min\(30/);
  assert.match(component,/ageLastUpdatedYear:Math\.max\(2026/);
  assert.match(component,/junior\.age=Math\.min\(25,junior\.age\+1\)/);
});
test('Pathway readiness combines performance, age, experience, reserve status and alumni support',()=>{
  assert.match(component,/academyPathwayReadiness\(junior:AcademyDriver\):number/);
  assert.match(component,/activeAlumniStaff\('sportingDirector'\)\?3:0/);
  assert.match(component,/academyPathwayStage\(junior:AcademyDriver\):string/);
});
test('Reserve and F1 promotions require pathway readiness as well as existing eligibility',()=>{
  assert.match(component,/canPromoteToReserve\(junior: AcademyDriver\): boolean \{[^}]*academyPathwayReadiness\(junior\) >= 48/);
  assert.match(component,/canPromoteAcademy\(junior: AcademyDriver, seat: number\): boolean \{[^}]*junior\.age >= 18[^}]*academyPathwayReadiness\(junior\) >= 68-sportingSupport/);
});
test('Driver coaches provide recurring mentorship and accelerate manual academy training',()=>{
  assert.match(component,/const coach=this\.activeAlumniStaff\('driverCoach'\);if\(coach\)junior\.mentorInfluence/);
  assert.match(component,/junior\.trainingProgress \+= this\.activeAlumniStaff\('driverCoach'\) \? 1 : 0/);
});
test('Academy UI shows pathway stage, readiness and mentor influence',()=>{
  assert.match(template,/academyPathwayStage\(junior\)/);
  assert.match(template,/academyPathwayReadiness\(junior\)/);
  assert.match(template,/mentorInfluence \|\| 0/);
});
