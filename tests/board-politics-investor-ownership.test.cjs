const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = (require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8'));

test('Adds persistent ownership and investor-pressure state with migration defaults', () => {
  assert.match(source, /investorOwnershipModel: 'founder-led'\|'strategic-investor'\|'private-equity'/);
  assert.match(source, /investorOfferStatus: 'none'\|'pending'\|'accepted'\|'rejected'/);
  assert.match(source, /investorOwnershipModel:\s*this\.investorOwnershipModel/);
  assert.match(source, /this\.investorOwnershipModel=\['founder-led','strategic-investor','private-equity'\]\.includes\(parsed\.investorOwnershipModel\)\?parsed\.investorOwnershipModel:'founder-led'/);
  assert.match(source, /this\.investorHistory=Array\.isArray\(parsed\.investorHistory\)/);
});

test('Offers a once-per-season investor briefing and prevents duplicate briefings', () => {
  assert.match(source, /get canHoldInvestorBriefing\(\): boolean/);
  assert.match(source, /this\.investorBriefingYear!==this\.seasonYear/);
  assert.match(source, /holdInvestorBriefing\(\): void/);
  assert.match(source, /this\.investorBriefingYear=this\.seasonYear/);
});

test('Investor pressure can generate a conditional majority investment offer', () => {
  assert.match(source, /this\.boardConfidence<45 \|\| this\.investorPressure>=70 \|\| this\.careerBudget<3000000/);
  assert.match(source, /this\.investorOfferStatus='pending'/);
  assert.match(source, /Majority investment proposal/);
});

test('Accepting an offer injects capital and changes ownership model', () => {
  assert.match(source, /resolveInvestorOffer\(decision:'accept'\|'reject'\): void/);
  assert.match(source, /recordFinance\(`Investor capital injection · \${this\.investorName}`,this\.investorOfferCapital,'income'\)/);
  assert.match(source, /this\.investorOwnershipModel='private-equity'/);
  assert.match(source, /this\.managerBoardPersonality='commercial'/);
});

test('Rejecting a takeover has a distinct confidence and pressure consequence', () => {
  assert.match(source, /this\.investorOfferStatus='rejected'/);
  assert.match(source, /this\.boardConfidence=Math\.max\(0,this\.boardConfidence-5\)/);
  assert.match(source, /this\.investorPressure=Math\.min\(100,this\.investorPressure\+10\)/);
});

test('Exposes ownership decisions in the career UI and records the chronicle', () => {
  assert.match(source, /<h2>Owners &amp; investors<\/h2>/);
  assert.match(source, /Brief the investors/);
  assert.match(source, /Accept the money/);
  assert.match(source, /resolveInvestorOffer\('reject'\)">Turn it down/);
  assert.match(source, /'Ownership decision'/);
});
