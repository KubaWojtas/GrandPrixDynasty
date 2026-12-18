const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = (require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8'));

test('Persists board mid-contract demand state with safe defaults', () => {
  assert.match(source, /boardDemandStatus\?:'none'\|'pending'\|'accepted'\|'refused'/);
  assert.match(source, /boardDemandYear\?:number/);
  assert.match(source, /boardProposedTarget\?:number/);
  assert.match(source, /boardDemandReason\?:string/);
  assert.match(source, /boardDemandStatus:\['none','pending','accepted','refused'\]\.includes\(dc\.boardDemandStatus\)/);
});

test('Can open only one board renegotiation per season during an active contract', () => {
  assert.match(source, /canRequestCommercialBoardRenegotiation\(\):boolean/);
  assert.match(source, /c\.boardDemandYear!==this\.seasonYear/);
  assert.match(source, /requestCommercialBoardRenegotiation\(\):void/);
  assert.match(source, /const type:'growth'\|'cost-control'=growth\?'growth':'cost-control'/);
});

test('Offers tougher growth targets or cost-control terms', () => {
  assert.match(source, /c\.boardProposedTarget=Math\.min\(95,c\.targetScore\+10\)/);
  assert.match(source, /c\.boardProposedBonusPct=Math\.min\(25,c\.bonusPct\+5\)/);
  assert.match(source, /c\.boardProposedTarget=Math\.max\(40,c\.targetScore-5\)/);
  assert.match(source, /c\.boardProposedBonusPct=Math\.max\(3,c\.bonusPct-3\)/);
});

test('Acceptance applies terms and refusal creates a formal dispute', () => {
  assert.match(source, /acceptCommercialBoardDemand\(\):void/);
  assert.match(source, /c\.boardDemandStatus='accepted'/);
  assert.match(source, /this\.commercialDecisionAuthority\.activationBudgets='principal'/);
  assert.match(source, /refuseCommercialBoardDemand\(\):void/);
  assert.match(source, /state\.conflictLevel='formal'/);
  assert.match(source, /this\.boardConfidence=Math\.max\(0,this\.boardConfidence-8\)/);
});

test('Exposes the board review and resolution choices in the executive contract panel', () => {
  assert.match(source, /The board's view/);
  assert.match(source, /Ask for a board review/);
  assert.match(source, /Accept their terms/);
  assert.match(source, /Refuse and defend the contract/);
  assert.match(source, /ensureCommercialDirectorContract\(\)\?\.boardDemandStatus === 'pending'/);
});
