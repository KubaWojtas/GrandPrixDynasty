const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const ts = require('./helpers/component-source.cjs').readComponent(path.join(root,'src/app/app.component.ts'));
const html = appTemplate();
test('driver trust history is derived from persistent relationship memories',()=>{
 assert.match(ts,/driverTrustHistory\(name:string\)/);
 assert.match(ts,/kind==='promise-broken'/);
 assert.match(ts,/kind==='contract-renewed'/);
});
test('long-term trust affects contract renewal acceptance and retention risk',()=>{
 assert.match(ts,/history\.score-50\)\*0\.12/);
 assert.match(ts,/historyRisk/);
});
test('driver relations view shows trust milestones and contract security outlook',()=>{
 assert.match(html,/driverTrustHistory\(name\) as trust/);
 assert.match(html,/driverContractSecurity\(name\)/);
});
