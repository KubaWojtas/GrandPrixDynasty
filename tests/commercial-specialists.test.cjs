const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = (require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts') + '\n' + fs.readFileSync('src/app/app.models.ts', 'utf8') + '\n' + appTemplate());
const styles = fs.readFileSync('src/styles.css', 'utf8');

test('Models three separately recruitable commercial specialist disciplines', () => {
  assert.match(source, /type CommercialSpecialistRole = 'partnershipsManager'\|'activationCoordinator'\|'marketingSpecialist'/);
  assert.match(source, /commercialSpecialistRoles/);
  assert.match(source, /refreshCommercialSpecialistOffers\(\)/);
  assert.match(source, /hireCommercialSpecialist\(candidate:CommercialSpecialistOffer\)/);
});

test('Commercial department structure limits capacity and hiring is budget-aware', () => {
  assert.match(source, /get commercialDepartmentCapacity\(\):number/);
  assert.match(source, /setCommercialDepartmentStructure\(structure:/);
  assert.match(source, /canHireCommercialSpecialist\(candidate:CommercialSpecialistOffer\):boolean/);
  assert.match(source, /commercialSpecialistHiringCost\(candidate:CommercialSpecialistOffer\)/);
  assert.match(source, /commercialSpecialistCount<this\.commercialDepartmentCapacity/);
});

test('Commercial specialists have real financial consequences and are paid per race', () => {
  assert.match(source, /Commercial specialist signing fee/);
  assert.match(source, /Commercial specialist exit fee/);
  assert.match(source, /settleCommercialSpecialistPayroll\(round:number\)/);
  assert.match(source, /commercial department salary/);
});

test('Specialists affect commercial appeal and delegated fulfilment reliability', () => {
  assert.match(source, /commercialSpecialists\?\.partnershipsManager/);
  assert.match(source, /commercialSpecialists\?\.marketingSpecialist/);
  assert.match(source, /commercialSpecialists\?\.activationCoordinator/);
  assert.match(source, /specialistBonus/);
});

test('Commercial department data is persisted and older saves receive defaults', () => {
  assert.match(source, /commercialSpecialists:this\.commercialSpecialists/);
  assert.match(source, /commercialSpecialistOffers:this\.commercialSpecialistOffers/);
  assert.match(source, /commercialDepartmentStructure:this\.commercialDepartmentStructure/);
  assert.match(source, /parsed\.commercialSpecialists/);
  assert.match(source, /parsed\.commercialSpecialistOffers/);
  assert.match(source, /commercialDepartmentStructure='balanced'/);
});

test('Staff screen exposes department structure, recruitment and specialist coverage', () => {
  assert.match(source, /Commercial department/);
  assert.match(source, /Commercial candidates/);
  assert.match(source, /shortMoney\(commercialSpecialistAnnualPayroll\)/);
  assert.match(styles, /Commercial specialists and department structure/);
});
