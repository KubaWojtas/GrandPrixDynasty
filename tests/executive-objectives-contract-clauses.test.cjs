const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = (require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8'));

test('Models negotiated objective styles and termination clauses', () => {
  assert.match(source, /targetStyle:'conservative'\|'balanced'\|'stretch'/);
  assert.match(source, /terminationClause:'standard'\|'protected'\|'flexible'/);
  assert.match(source, /lastTargetNegotiationYear:number/);
});

test('Provides conservative, balanced and stretch objective packages', () => {
  assert.match(source, /conservative:\{target:55,bonus:5\},balanced:\{target:65,bonus:10\},stretch:\{target:80,bonus:18\}/);
  assert.match(source, /negotiateCommercialDirectorTarget\(style:/);
  assert.match(source, /contract\.lastTargetNegotiationYear=this\.seasonYear/);
});

test('Exposes selectable termination clauses and applies their costs', () => {
  assert.match(source, /setCommercialDirectorTerminationClause\(clause:/);
  assert.match(source, /c\.terminationClause==='protected'\?\.20:c\.terminationClause==='standard'\?\.10:0/);
  assert.match(source, /Commercial Director early termination/);
  assert.match(source, /terminateCommercialDirectorContract\(\):void/);
});

test('Contract controls are present in the commercial leadership panel', () => {
  assert.match(source, /Safe: 55, 5%/);
  assert.match(source, /Protected, 20% fee/);
  assert.match(source, /End the contract/);
});

test('Saves new contract terms and safely migrates earlier saves', () => {
  assert.match(source, /commercialDirectorContract:this\.commercialDirectorContract/);
  assert.match(source, /\['conservative','balanced','stretch'\]\.includes\(dc\.targetStyle\)\?dc\.targetStyle:'balanced'/);
  assert.match(source, /\['standard','protected','flexible'\]\.includes\(dc\.terminationClause\)\?dc\.terminationClause:'standard'/);
  assert.match(source, /lastTargetNegotiationYear:Math\.max\(0,Math\.floor\(Number\(dc\.lastTargetNegotiationYear\)\|\|0\)\)/);
});
