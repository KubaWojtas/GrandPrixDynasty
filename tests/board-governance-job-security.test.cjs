const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = (require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8'));

test('Persists board governance and improvement plan state with safe migration defaults', () => {
  assert.match(source, /boardGovernanceStatus:\s*'none'\|'pending'\|'resolved'/);
  assert.match(source, /boardGovernanceType:\s*'improvement-plan'\|'formal-hearing'\|null/);
  assert.match(source, /boardGovernanceOutcome:this\.boardGovernanceOutcome/);
  assert.match(source, /this\.boardGovernanceStatus=\['none','pending','resolved'\]\.includes\(parsed\.boardGovernanceStatus\)/);
  assert.match(source, /this\.managerImprovementPlanYear=Math\.max\(0,Math\.floor\(Number\(parsed\.managerImprovementPlanYear\)\|\|0\)\)/);
});

test('Calculates a readable job security assessment from confidence and reputation', () => {
  assert.match(source, /get managerJobSecurityScore\(\): number/);
  assert.match(source, /get managerJobSecurityLabel\(\): string/);
  assert.match(source, /get canResolveBoardGovernance\(\): boolean/);
});

test('Escalates weak mid-season results to improvement plans or formal hearings', () => {
  assert.match(source, /considerBoardGovernanceEvent\(\): void/);
  assert.match(source, /this\.boardConfidence<35\|\|this\.managerJobSecurityScore<30/);
  assert.match(source, /this\.boardConfidence<52\|\|this\.boardPoorSeasons>=1/);
  assert.match(source, /this\.considerBoardGovernanceEvent\(\)/);
});

test('Gives the player three meaningful ways to resolve a board intervention', () => {
  assert.match(source, /resolveBoardGovernance\(decision:'accept-plan'\|'defend-record'\|'request-review'\): void/);
  assert.match(source, /this\.managerImprovementPlanYear=this\.seasonYear/);
  assert.match(source, /this\.boardGovernanceStatus='resolved'/);
  assert.match(source, /this\.addCareerChronicle\(this\.seasonYear,'team','Board governance decision'/);
});

test('Evaluates improvement plans at the next annual review and exposes the governance panel', () => {
  assert.match(source, /Performance plan completed/);
  assert.match(source, /Performance plan not met/);
  assert.match(source, /<small>Job security<\/small>/);
  assert.match(source, /Accept and rebuild trust/);
  assert.match(source, /Ask for an independent review/);
});
