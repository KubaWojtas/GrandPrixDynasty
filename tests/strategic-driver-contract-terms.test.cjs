const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = (require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts') + '\n' + fs.readFileSync('src/app/app.models.ts', 'utf8') + '\n' + appTemplate());
const css = fs.readFileSync('src/styles.css', 'utf8');

test('Contract model persists role, bonus, target and exit clause', () => {
  assert.match(source, /role\?: 'number-one'\|'equal'\|'number-two'/);
  assert.match(source, /annualPerformanceBonus\?: number/);
  assert.match(source, /performanceTarget\?: 'points'\|'podium'\|'championship'/);
  assert.match(source, /exitClause\?: 'none'\|'missed-target'\|'no-title'/);
  assert.match(source, /marketNegotiationRole:this\.marketNegotiationRole/);
  assert.match(source, /marketNegotiationBonusPct:this\.marketNegotiationBonusPct/);
  assert.match(source, /marketNegotiationExitClause:this\.marketNegotiationExitClause/);
});

test('Offers role, performance bonus, target and exit clause choices', () => {
  for (const phrase of ['SPORTING ROLE', 'SEASON BONUS', 'PERFORMANCE TARGET', 'EXIT CLAUSE', 'number-one', 'missed-target']) assert.ok(source.includes(phrase), `missing ${phrase}`);
  assert.match(source, /roleAdjustment/);
  assert.match(source, /bonusAdjustment/);
  assert.match(source, /targetAdjustment/);
  assert.match(source, /clauseAdjustment/);
});

test('Pays performance bonus on target and evaluates exit clauses at season rollover', () => {
  assert.match(source, /reviewManagedContractPerformance\(\)/);
  assert.match(source, /performance bonus · \$\{this\.seasonYear\}/);
  assert.match(source, /contract\.exitClause==='missed-target'&&!met/);
  assert.match(source, /this\.reviewManagedContractPerformance\(\);\s*this\.reviewDriverSpecificContractClauses\(\);\s*this\.resolveExpiredManagedContracts\(\);/);
  assert.match(source, /contractState\(driver\)\.annualPerformanceBonus/);
});

test('Documents strategic contract terms and styles their display', () => {
  assert.match(css, /market-contract-terms/);
  assert.match(css, /contract-term-details/);
});
