const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = (require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts')) + '\n' + require('./helpers/component-source.cjs').readSaveLoad() + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8'));

function methodBody(signature) {
  const start = source.indexOf(signature);
  assert.notEqual(start, -1, `Missing method: ${signature}`);
  const open = source.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    if (source[i] === '{') depth++;
    if (source[i] === '}') {
      depth--;
      if (depth === 0) return source.slice(open + 1, i);
    }
  }
  assert.fail(`Unclosed method body: ${signature}`);
}

test('Routes investor capital through the shared finance ledger', () => {
  const body = methodBody('resolveInvestorOffer(decision:');
  assert.match(body, /recordFinance\(`Investor capital injection · \$\{this\.investorName\}`,this\.investorOfferCapital,'income'\)/);
  assert.doesNotMatch(body, /this\.careerBudget\+=this\.investorOfferCapital/);
  assert.match(body, /this\.investorOwnershipModel='private-equity'/);
  assert.match(body, /this\.addCareerMail\(/);
  assert.match(body, /this\.addCareerChronicle\(/);
  assert.match(body, /this\.save\(\)/);
});

test('Routes team-sale transition funding through the shared finance ledger', () => {
  const body = methodBody('resolveOwnershipSale(decision:');
  assert.match(body, /recordFinance\(`Team sale transition reserve · \$\{buyer\}`,this\.ownershipSaleOffer\*0\.08,'income'\)/);
  assert.doesNotMatch(body, /this\.careerBudget\+=this\.ownershipSaleOffer\*0\.08/);
  assert.match(body, /this\.ownershipSaleStatus='completed'/);
  assert.match(body, /this\.ownershipStartYear=this\.seasonYear/);
  assert.match(body, /this\.investorMandate='rebuild'/);
  assert.match(body, /this\.addCareerMail\(/);
  assert.match(body, /this\.addCareerChronicle\(/);
  assert.match(body, /this\.save\(\)/);
});

test('Prevents investor briefing and sale negotiations from creating competing pending deals', () => {
  assert.match(source, /get canHoldInvestorBriefing\(\): boolean \{[^}]*this\.ownershipSaleStatus!=='pending'/);
  assert.match(source, /get canOpenOwnershipSaleNegotiations\(\): boolean \{[^}]*this\.investorOfferStatus!=='pending'/);
  assert.match(methodBody('resolveInvestorOffer(decision:'), /this\.ownershipSaleStatus==='pending'\)return/);
  assert.match(methodBody('resolveOwnershipSale(decision:'), /this\.investorOfferStatus==='pending'\)return/);
});

test('Keeps ownership, mandate, finance and history state in the persisted career snapshot', () => {
  const body = require('./helpers/component-source.cjs').legacySaveLiteral();
  for (const field of [
    'careerBudget:this.careerBudget', 'careerTotalIncome:this.careerTotalIncome',
    'seasonIncome:this.seasonIncome', 'careerTransactions:this.careerTransactions',
    'investorOwnershipModel:this.investorOwnershipModel', 'investorOfferStatus:this.investorOfferStatus',
    'investorMandate:this.investorMandate', 'ownershipSaleStatus:this.ownershipSaleStatus',
    'ownershipSaleOffer:this.ownershipSaleOffer', 'investorHistory:this.investorHistory',
    'careerChronicle:this.careerChronicle', 'careerMail:this.careerMail'
  ]) assert.ok(body.includes(field), `Missing persisted integration field: ${field}`);
});

test('Uses the single finance entry point for budget, totals and transaction history', () => {
  const body = methodBody('recordFinance(label: string');
  assert.match(body, /this\.careerBudget = Math\.max\(0, this\.careerBudget \+ \(type === 'income' \? value : -value\)\)/);
  assert.match(body, /this\.careerTotalIncome \+= value/);
  assert.match(body, /this\.seasonIncome \+= value/);
  assert.match(body, /this\.careerTransactions = \[\{round,label,amount:value,type\}, \.\.\.this\.careerTransactions\]\.slice\(0,40\)/);
});
