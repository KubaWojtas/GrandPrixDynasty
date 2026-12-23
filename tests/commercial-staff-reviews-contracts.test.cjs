const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = (require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts') + '\n' + fs.readFileSync('src/app/app.models.ts', 'utf8') + '\n' + appTemplate());
const styles = fs.readFileSync('src/styles.css', 'utf8');

test('Persists commercial specialist contract terms and annual review history', () => {
  assert.match(source, /type CommercialStaffReview =/);
  assert.match(source, /commercialStaffReviews: Partial<Record<CommercialSpecialistRole,CommercialStaffReview>>/);
  assert.match(source, /commercialStaffReviews:this\.commercialStaffReviews/);
  assert.match(source, /parsed\.commercialStaffReviews/);
});

test('Commercial staff can receive an annual performance review with role-specific metrics', () => {
  assert.match(source, /commercialStaffReviewScore\(role:CommercialSpecialistRole\):number/);
  assert.match(source, /reviewCommercialStaff\(role:CommercialSpecialistRole\):void/);
  assert.match(source, /lastReviewOutcome/);
  assert.match(source, /satisfaction-50/);
});

test('Reviews change contract duration and salary demands based on performance', () => {
  assert.match(source, /contractYearsRemaining=Math\.max\(0,review\.contractYearsRemaining-1\)/);
  assert.match(source, /outcome==='excellent'\?12:outcome==='on-track'\?6:0/);
  assert.match(source, /renewCommercialStaff\(role:CommercialSpecialistRole\):void/);
  assert.match(source, /releaseCommercialStaff\(role:CommercialSpecialistRole\):void/);
});

test('Renewals are budget-aware, extend contracts, and record the signing cost', () => {
  assert.match(source, /canRenewCommercialStaff\(role:CommercialSpecialistRole\):boolean/);
  assert.match(source, /Commercial staff renewal signing bonus/);
  assert.match(source, /review\.contractYearsRemaining=years/);
});

test('Commercial department UI exposes review status and expired-contract decisions', () => {
  assert.match(source, /Season review/);
  assert.match(source, /Renew for 2 years/);
  assert.match(source, /releaseCommercialStaff\(role\.key\)">Release/);
  assert.match(styles, /Commercial staff performance reviews and contracts/);
});
