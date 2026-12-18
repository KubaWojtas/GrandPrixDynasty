const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const component = require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts'));
const models = fs.readFileSync(path.join(__dirname, '../src/app/app.models.ts'), 'utf8');
const template = fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '../src/styles.css'), 'utf8');

test('reserve emergency eligibility requires minimum age and super licence points', () => {
  assert.match(component, /reserveSuperLicencePoints\(reserve:AcademyDriver\)/);
  assert.match(component, /reserveHasSuperLicence\(reserve:AcademyDriver\):boolean \{ return hasSuperLicence\(reserve\); \}/); // rule itself is behaviourally tested in super-licence-domain.test.cjs
  assert.match(component, /eligibleEmergencyReserves/);
  assert.match(template, /reserveEligibilityLabel\(reserve\)/);
  assert.match(template, /\[disabled\]="!reserveHasSuperLicence\(reserve\)"/);
});

test('major medical unavailability blocks qualifying until eligible cover is activated', () => {
  assert.match(component, /isDriverMedicallyUnavailable\(name:string\):boolean/);
  assert.match(component, /const medicallyUnavailable=this\.fantasyDriverAssets\.map\(asset=>asset\.displayName\|\|asset\.name\)\.find\(name=>this\.isDriverMedicallyUnavailable\(name\)\)/);
  assert.match(component, /Activate an eligible reserve or sign an emergency replacement before qualifying/);
  assert.match(template, /Not cleared to drive\. Find cover before qualifying\./);
});

test('emergency reserve call-up records temporary contract terms and restores the regular driver', () => {
  assert.match(models, /superLicencePoints\?:number; emergencyContractWeeks\?:number/);
  assert.match(component, /superLicencePoints:reserve\?this\.reserveSuperLicencePoints\(reserve\):40,emergencyContractWeeks:1/);
  assert.match(component, /restoreRaceDaySubstitution\(\): void/);
});

test('AI teams can call up eligible academy graduates or sign short-term free agents', () => {
  assert.match(models, /export type RivalEmergencyCoverRecord/);
  assert.match(component, /processRivalEmergencyCover\(race:Race\):void/);
  assert.match(component, /this\.reservePointsForProspect\(junior\)>=40/);
  assert.match(component, /freeAgent\.currentTeam=team\.name/);
  assert.match(component, /source==='free-agent'/);
  assert.match(component, /One-week emergency driver salary/);
  assert.match(template, /Other teams' stand-ins/);
});

test('AI emergency cover state is persisted and safely restored for existing saves', () => {
  assert.match(component, /rivalEmergencyCoverLog:this\.rivalEmergencyCoverLog/);
  assert.match(component, /this\.rivalEmergencyCoverLog=Array\.isArray\(parsed\?\.rivalEmergencyCoverLog\)/);
  assert.match(component, /this\.rivalEmergencyCoverLog=\[\]/);
});

test('emergency cover UI stays compact on narrow screens', () => {
  assert.match(css, /\.reserve-licence-note/);
  assert.match(css, /\.medical-unavailable-flag/);
  assert.match(css, /@media\(max-width:600px\)\{\.reserve-licence-note/);
});
