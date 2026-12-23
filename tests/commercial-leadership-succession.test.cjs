const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = (require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts') + '\n' + fs.readFileSync('src/app/app.models.ts', 'utf8') + '\n' + appTemplate());
const styles = fs.readFileSync('src/styles.css', 'utf8');

test('Persists succession plans and leadership departure history', () => {
  assert.match(source, /type CommercialSuccessionPlan =/);
  assert.match(source, /commercialStaffSuccessionPlans: Partial<Record<CommercialSpecialistRole,CommercialSuccessionPlan>>/);
  assert.match(source, /commercialStaffSuccessionHistory: CommercialSuccessionHistory\[\]/);
  assert.match(source, /commercialStaffSuccessionPlans:this\.commercialStaffSuccessionPlans/);
  assert.match(source, /commercialStaffSuccessionHistory:this\.commercialStaffSuccessionHistory/);
  assert.match(source, /parsed\.commercialStaffSuccessionPlans/);
  assert.match(source, /parsed\.commercialStaffSuccessionHistory/);
});

test('Managers can designate a currently employed successor for a commercial leader', () => {
  assert.match(source, /commercialStaffSuccessionPlan\(role:CommercialSpecialistRole\):CommercialSuccessionPlan/);
  assert.match(source, /setCommercialStaffSuccessor\(role:CommercialSpecialistRole,successorValue:string\|null\):void/);
  assert.match(source, /commercialStaffSuccessionHint\(role:CommercialSpecialistRole\):string/);
  assert.match(source, /<small>Successor<\/small>/);
  assert.match(source, /setCommercialStaffSuccessor\(role\.key,\$event\)/);
});

test('Rival offers are more attractive to promoted staff and can be accepted', () => {
  assert.match(source, /leadershipPremium=ambition\.level>=2\?\.14:ambition\.level===1\?\.07:0/);
  assert.match(source, /canAcceptCommercialStaffRivalOffer\(role:CommercialSpecialistRole\):boolean/);
  assert.match(source, /acceptCommercialStaffRivalOffer\(role:CommercialSpecialistRole\):void/);
  assert.match(source, /acceptCommercialStaffRivalOffer\(role\.key\)[^>]*>Let them go/);
});

test('Departure activates the designated successor or records a leadership gap', () => {
  assert.match(source, /promoted to Commercial Director/);
  assert.match(source, /No ready successor was designated, leaving a leadership gap/);
  assert.match(source, /Commercial leadership succession/);
  assert.match(source, /commercialStaffSuccessionHistory=\[\{/);
});

test('Succession controls follow the existing management-window restrictions and have styling', () => {
  assert.match(source, /if\(!this\.canManageTeamOrders\|\|this\.seasonComplete\)/);
  assert.match(source, /setCommercialStaffSuccessor\(role\.key,\$event\)/);
  assert.match(styles, /commercial-succession-controls/);
});
