const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Adds a ranked retention-battle view for the current driver line-up', () => {
  assert.match(app, /get driverRetentionBattle\(\)/);
  assert.match(app, /driverRetentionFor\(name\) as item/);
  assert.match(app, /driverRetentionBattle\.filter\(item => item\.status === 'URGENT'\)/);
});

test('retention risk combines contract length, loyalty, morale, rival interest and ambition', () => {
  assert.match(app, /const contractRisk=yearsLeft===0\?35:yearsLeft===1\?26:yearsLeft===2\?12:0/);
  assert.match(app, /const trustRisk=relation\.loyalty<35\?18/);
  assert.match(app, /const moraleRisk=this\.driverMoraleValue\(name\)<35\?18/);
  assert.match(app, /const interestRisk=Math\.round\(agent\.rivalInterest\*\.28\)/);
});

test('retention talks use the existing driver contract negotiation system', () => {
  assert.match(app, /handleDriverRetentionChoice\(name:string,choice:'talks'\|'promise'\|'defer'\)/);
  assert.match(app, /this\.beginDriverContractNegotiation\(driver,true\)/);
});

test('promises become tracked commitments and deferring increases rival leverage', () => {
  assert.match(app, /this\.createDriverCommitment\(name,'contract'\)/);
  assert.match(app, /agent\.rivalInterest=Math\.min\(100,agent\.rivalInterest\+8\)/);
  assert.match(app, /you deferred retention talks/);
});

test('retention actions are blocked during race weekends and the panel is responsive', () => {
  assert.match(app, /if\(!this\.canManageTeamOrders\)\{this\.toast='Retention decisions are available between race weekends\.'/);
  assert.match(app, /handleDriverRetentionChoice\(name,'talks'\)" \[disabled\]="!canManageTeamOrders"/);
  assert.match(css, /Driver transfer negotiations and retention battles/);
  assert.match(css, /@media\(max-width:760px\)/);
  assert.match(css, /prefers-reduced-motion:reduce/);
});
