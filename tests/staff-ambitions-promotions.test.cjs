const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = (require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts') + '\n' + fs.readFileSync('src/app/app.models.ts', 'utf8') + '\n' + appTemplate());
const styles = fs.readFileSync('src/styles.css', 'utf8');

test('Persists commercial staff ambitions and annual development use', () => {
  assert.match(source, /type CommercialStaffAmbition =/);
  assert.match(source, /commercialStaffAmbitions: Partial<Record<CommercialSpecialistRole,CommercialStaffAmbition>>/);
  assert.match(source, /commercialStaffAmbitions:this\.commercialStaffAmbitions/);
  assert.match(source, /parsed\.commercialStaffAmbitions/);
  assert.match(source, /commercialStaffDevelopmentUsedYears:this\.commercialStaffDevelopmentUsedYears/);
});

test('Commercial specialists have visible career ambition and promotion readiness', () => {
  assert.match(source, /commercialStaffAmbitionTitle\(role:CommercialSpecialistRole\):string/);
  assert.match(source, /commercialStaffAmbitionHint\(role:CommercialSpecialistRole\):string/);
  assert.match(source, /Ambition: \{\{ commercialStaffAmbitionTitle\(role\.key\)/);
  assert.match(source, /PROMOTE TO COMMERCIAL LEAD/);
  assert.match(source, /PROMOTE TO COMMERCIAL DIRECTOR/);
});

test('Staff development is budgeted and limited to once per season', () => {
  assert.match(source, /canDevelopCommercialStaff\(role:CommercialSpecialistRole\):boolean/);
  assert.match(source, /developCommercialStaff\(role:CommercialSpecialistRole\):void/);
  assert.match(source, /Commercial staff development · \$\{staff\.name\}/);
  assert.match(source, /commercialStaffDevelopmentUsedYears\.includes\(this\.seasonYear\)/);
});

test('Promotion requires readiness and budget and improves salary, rating and morale', () => {
  assert.match(source, /canPromoteCommercialStaff\(role:CommercialSpecialistRole\):boolean/);
  assert.match(source, /promoteCommercialStaff\(role:CommercialSpecialistRole\):void/);
  assert.match(source, /staff\.annualSalary\*1\.15/);
  assert.match(source, /staff\.rating=Math\.min\(99,staff\.rating\+2\)/);
  assert.match(source, /commercialStaffMoraleValue\(role\)\+12/);
});

test('Annual reviews feed ambition readiness and older saves get safe defaults', () => {
  assert.match(source, /outcome==='excellent'\?20:outcome==='on-track'\?10:-12/);
  assert.match(source, /this\.commercialStaffAmbitions=\{\}/);
  assert.match(source, /this\.commercialStaffDevelopmentUsedYears=Array\.isArray\(parsed\.commercialStaffDevelopmentUsedYears\)/);
  assert.match(styles, /commercial-ambition-block/);
});
