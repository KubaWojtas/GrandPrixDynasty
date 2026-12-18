const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts'));
const html = fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8');
const models = fs.readFileSync(path.join(__dirname, '../src/app/app.models.ts'), 'utf8');

test('rival teams can react to an approach with a persistent retention package', () => {
  assert.match(ts, /rival-staff-retention/);
  assert.match(ts, /target\.retentionOffer=\{/);
  assert.match(models, /retentionOffer\?:\{annualSalary:number;signingBonus:number;years:number\}/);
});

test('player can challenge the rival package or allow the employee to stay', () => {
  assert.match(ts, /challengeRivalStaffRetention\(/);
  assert.match(ts, /acceptRivalStaffRetention\(/);
  assert.match(ts, /rival-staff-retention-choice/);
  assert.match(html, /Send my offer/);
  assert.match(html, /Let them stay/);
});

test('retention offer decisions compare salary, bonus, contract and team reputation', () => {
  assert.match(ts, /ourScore=salary\+bonus/);
  assert.match(ts, /rivalScore=rival\.annualSalary\+rival\.signingBonus/);
  assert.match(ts, /target\.reputation\+3/);
});

test('retention offers persist through save and load', () => {
  assert.match(ts, /rivalStaffTargets:this\.rivalStaffTargets/);
  assert.match(ts, /retentionOffer:t\.retentionOffer/);
  assert.match(ts, /delete target\.retentionOffer/);
});

test('rival retention decision UI keeps the terms visible and offers clear actions', () => {
  assert.match(html, /want to keep them/);
  assert.match(html, /retention\.annualSalary/);
  assert.match(html, /retention\.signingBonus/);
  assert.match(html, />Withdraw</);
});
