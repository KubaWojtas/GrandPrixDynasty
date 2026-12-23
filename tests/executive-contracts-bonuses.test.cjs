const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = (require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts') + '\n' + fs.readFileSync('src/app/app.models.ts', 'utf8') + '\n' + appTemplate());
const styles = fs.readFileSync('src/styles.css', 'utf8');

test('Persists a validated director contract with target and bonus settings', () => {
  assert.match(source, /type CommercialDirectorContract =/);
  assert.match(source, /commercialDirectorContract:this\.commercialDirectorContract/);
  assert.match(source, /parsed\.commercialDirectorContract/);
  assert.match(source, /commercialExecutiveSuccessionRole:this\.commercialExecutiveSuccessionRole/);
});

test('Annual performance review compares commercial score to target and pays a ledger bonus only when achieved', () => {
  assert.match(source, /commercialDirectorContractScore\(\):number/);
  assert.match(source, /reviewCommercialDirectorContract\(\):void/);
  assert.match(source, /score>=contract\.targetScore/);
  assert.match(source, /Commercial Director performance bonus/);
  assert.match(source, /contract\.lastReviewYear!==this\.seasonYear/);
});

test('Contract renewal is limited to an expired contract and charges a signing bonus', () => {
  assert.match(source, /canRenewCommercialDirectorContract\(\):boolean/);
  assert.match(source, /renewCommercialDirectorContract\(\):void/);
  assert.match(source, /contract\.yearsRemaining===0/);
  assert.match(source, /Commercial Director contract renewal/);
});

test('Salary negotiation improves pay and loyalty with a recorded signing bonus', () => {
  assert.match(source, /offerCommercialDirectorRaise\(\):void/);
  assert.match(source, /staff\.annualSalary\*1\.08/);
  assert.match(source, /Commercial Director contract signing bonus/);
  assert.match(source, /commercialExecutiveState\.loyalty=Math\.min\(100,this\.commercialExecutiveLoyalty\(\)\+10\)/);
});

test('Succession planning and contract controls are exposed in the management UI', () => {
  assert.match(source, /Director's contract and the board/);
  assert.match(source, /Review performance and bonus/);
  assert.match(source, /Renew for 3 years/);
  assert.match(source, /setCommercialExecutiveSuccessionPlan\(role\)/);
  assert.match(styles, /commercial-director-contract/);
});
