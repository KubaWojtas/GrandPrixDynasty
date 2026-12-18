const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = (require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8'));

test('Adds persistent investor mandate and faction state with safe migration defaults', () => {
  assert.match(source, /investorMandate: 'growth'\|'profitability'\|'rebuild'/);
  assert.match(source, /investorMandateStatus: 'active'\|'met'\|'missed'/);
  assert.match(source, /investorSportingFactionSupport = 55/);
  assert.match(source, /investorCommercialFactionSupport = 55/);
  assert.match(source, /investorMandate:this\.investorMandate/);
  assert.match(source, /this\.investorMandate=\['growth','profitability','rebuild'\]\.includes\(parsed\.investorMandate\)\?parsed\.investorMandate:'rebuild'/);
});

test('Presents three ownership agendas and board faction support in the career UI', () => {
  assert.match(source, /Their agenda: \{\{ investorMandateLabel/);
  assert.match(source, /Racing growth/);
  assert.match(source, /setInvestorMandate\('profitability'\)">Profit/);
  assert.match(source, /Long rebuild/);
  assert.match(source, /Racing side<\/small><b>\{\{ investorSportingFactionSupport \}\}/);
  assert.match(source, /Business side<\/small><b>\{\{ investorCommercialFactionSupport \}\}/);
});

test('Limits mandate changes to one decision before the first race each season', () => {
  assert.match(source, /setInvestorMandate\(mandate:'growth'\|'profitability'\|'rebuild'\): void/);
  assert.match(source, /this\.completedRaces\.length>0\|\|this\.investorMandateSetYear===this\.seasonYear/);
  assert.match(source, /this\.investorMandateSetYear=this\.seasonYear/);
});

test('Mandates create distinct sporting, profitability, and rebuild faction effects', () => {
  assert.match(source, /if\(mandate==='growth'\)/);
  assert.match(source, /else if\(mandate==='profitability'\)/);
  assert.match(source, /this\.investorMandateSummary='The board accepts a patient rebuild/);
  assert.match(source, /this\.investorPressure=Math\.min\(100,this\.investorPressure\+3\)/);
});

test('Reviews active mandates across seasons and records met or missed outcomes', () => {
  assert.match(source, /evaluateInvestorMandate\(\): void/);
  assert.match(source, /this\.investorMandateLastEvaluationYear>=this\.seasonYear/);
  assert.match(source, /this\.investorMandateStatus='met'/);
  assert.match(source, /this\.investorMandateStatus=this\.seasonYear>=this\.investorMandateDeadlineYear\?'missed':'active'/);
  assert.match(source, /'Investor mandate review'/);
});

test('Evaluates mandate history during investor briefing and persists faction state', () => {
  assert.match(source, /this\.evaluateInvestorMandate\(\);\s*this\.updateOwnershipSuccessionRisk\(\);\s*this\.ownershipLastSuccessionCheckYear=this\.seasonYear;\s*this\.investorBriefingYear=this\.seasonYear/);
  assert.match(source, /investorMandateDeadlineYear:this\.investorMandateDeadlineYear/);
  assert.match(source, /investorMandateLastEvaluationYear:this\.investorMandateLastEvaluationYear/);
  assert.match(source, /investorCommercialFactionSupport:this\.investorCommercialFactionSupport/);
  assert.match(source, /'Investor mandate agreed'/);
});
