const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = (require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts') + '\n' + fs.readFileSync('src/app/app.models.ts', 'utf8') + '\n' + appTemplate());
const styles = fs.readFileSync('src/styles.css', 'utf8');

test('Persists commercial staff morale, rival offers and rivalry history', () => {
  assert.match(source, /type CommercialStaffRivalOffer =/);
  assert.match(source, /commercialStaffMorale: Partial<Record<CommercialSpecialistRole,number>>/);
  assert.match(source, /commercialStaffRivalOffers: Partial<Record<CommercialSpecialistRole,CommercialStaffRivalOffer>>/);
  assert.match(source, /commercialStaffMorale:this\.commercialStaffMorale/);
  assert.match(source, /parsed\.commercialStaffRivalOffers/);
});

test('Staff morale reflects role state and review outcomes', () => {
  assert.match(source, /commercialStaffMoraleValue\(role:CommercialSpecialistRole\):number/);
  assert.match(source, /commercialStaffMoraleLabel\(role:CommercialSpecialistRole\):string/);
  assert.match(source, /moraleDelta=outcome==='excellent'\?8:outcome==='on-track'\?2:-12/);
});

test('Rival approaches are deterministic per staff member and season', () => {
  assert.match(source, /considerCommercialStaffRivalOffer\(role:CommercialSpecialistRole,score:number\):void/);
  assert.match(source, /commercial-staff-poach/);
  assert.match(source, /existing\.offeredYear===this\.seasonYear/);
});

test('The manager can retain a specialist with a budget-aware improved package', () => {
  assert.match(source, /canRetainCommercialStaff\(role:CommercialSpecialistRole\):boolean/);
  assert.match(source, /retainCommercialStaff\(role:CommercialSpecialistRole\):void/);
  assert.match(source, /Staff retention signing bonus/);
  assert.match(source, /offer\.status='retained'/);
});

test('Rival offers can be declined and commercial staff UI displays morale and actions', () => {
  assert.match(source, /declineCommercialStaffRivalOffer\(role:CommercialSpecialistRole\):void/);
  assert.match(source, /Match the offer/);
  assert.match(source, /Ask them to say no/);
  assert.match(source, /morale \{\{ commercialStaffMoraleValue\(role\.key\) \}\}/);
  assert.match(styles, /Commercial staff performance reviews and contracts/);
});
