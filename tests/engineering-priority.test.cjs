const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts');
const html=fs.readFileSync('src/app/app.component.html','utf8');
const css=fs.readFileSync('src/styles.css','utf8');

test('Adds a once-per-season engineering priority with cost and eligibility checks',()=>{
  assert.match(ts,/developmentPriority: UpgradeKey \| 'balanced'/);
  assert.match(ts,/developmentPriorityYear !== this.seasonYear/);
  assert.match(ts,/recordFinance\('Engineering priority reallocation', 500_000, 'expense'\)/);
  assert.match(ts,/developmentPriority:this\.developmentPriority/);
});

test('engineering priority changes project quality and delivery time',()=>{
  assert.match(ts,/const priorityMatch = this\.developmentPriorityYear === this\.seasonYear && this\.developmentPriority === item\.category/);
  assert.match(ts,/priorityMatch \? 1 : 0/);
  assert.match(ts,/priorityMatch \? 0\.04/);
});

test('compact R&D priority controls are present and responsive',()=>{
  assert.match(html,/Season focus/);
  assert.match(html,/setDevelopmentPriority\(priority\.key\)/);
  assert.match(css,/\.rd-priority-panel/);
});

test('team contracts destination is part of the typed HQ navigation state',()=>{
  assert.match(ts,/isContractsDestination\(\): boolean/);
  assert.match(ts,/tab === 'contracts'.*careerHqTab = 'contracts'/);
  assert.match(ts,/section === 'team' && tab === 'contracts' \? 'team'/);
  assert.match(html,/activeTab === 'team' && isContractsDestination\(\)/);
});
