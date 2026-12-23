const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts'));
const html = fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '../src/styles.css'), 'utf8');

test('rival staff recruitment accepts a manually entered annual salary, not a percentage premium', () => {
  assert.match(ts, /rivalStaffOfferSalaries: Record<string,number>/);
  assert.match(ts, /setRivalStaffOfferSalary\(id:string,value:number\|string\)/);
  assert.match(ts, /approachRivalStaff\(id:string\)/);
  assert.doesNotMatch(html, /approachRivalStaff\(target\.id,\d+\)/);
  assert.match(html, /Salary a year/);
  assert.match(html, /\[ngModel\]="rivalStaffOfferSalary\(target\)"/);
});

test('signing bonus is independently editable and actual upfront cost is shown', () => {
  assert.match(ts, /rivalStaffSigningBonuses: Record<string,number>/);
  assert.match(ts, /setRivalStaffSigningBonus\(id:string,value:number\|string\)/);
  assert.match(ts, /rivalStaffOfferTotalCost\(target:RivalStaffTarget(?:,bonus=this\.rivalStaffOfferBonus\(target\))?\)/);
  // Staff from a rival start after gardening leave; the signing bonus is paid when they sign.
  assert.match(ts, /startGardeningLeave\(target,salary,bonus,years\)/);
  assert.match(html, /Signing bonus/);
  assert.match(html, /Paid now/);
});

test('candidate response chance uses the exact salary and signing bonus values', () => {
  assert.match(ts, /salaryRatio=salary\/Math\.max\(250_000,target\.annualSalary\)/);
  assert.match(ts, /bonusRatio=bonus\/Math\.max\(250_000,target\.annualSalary\)/);
  assert.match(ts, /rival-staff-response\|\$\{id\}\|\$\{this\.seasonYear\}\|\$\{salary\}\|\$\{bonus\}\|\$\{years\}/);
});

test('fixed offer values persist and restore safely', () => {
  assert.match(ts, /rivalStaffOfferSalaries:this\.rivalStaffOfferSalaries/);
  assert.match(ts, /rivalStaffSigningBonuses:this\.rivalStaffSigningBonuses/);
  assert.match(ts, /parsed\?\.rivalStaffOfferSalaries/);
  assert.match(ts, /parsed\?\.rivalStaffSigningBonuses/);
});

test('fixed-value offer controls use compact responsive styling', () => {
  assert.match(html, /class="staff-offer"/);
  assert.match(css, /\.staff-offer\{/);
  assert.match(css, /@media\(max-width:760px\)\{[^@]*\.staff-offer\{/s);
});
