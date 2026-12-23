const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const source = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

function methodBody(signature) {
  const start = source.indexOf(signature);
  assert.notEqual(start, -1, `Missing method: ${signature}`);
  const open = source.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}' && --depth === 0) return source.slice(open + 1, i);
  }
  assert.fail(`Unclosed method body: ${signature}`);
}

test('Rejects invalid finance amounts before mutating budget or ledger', () => {
  const body = methodBody('recordFinance(label: string');
  assert.match(body, /!Number\.isFinite\(amount\)\s*\|\|\s*amount\s*<\s*0/);
  assert.ok(body.indexOf('Number.isFinite(amount)') < body.indexOf('const value = Math.max(0, Math.round(amount))'));
  assert.match(body, /Finance transaction rejected/);
});

test('Retains the shared finance update boundary', () => {
  const body = methodBody('recordFinance(label: string');
  for (const token of ['this.careerBudget =', 'this.careerTotalIncome += value', 'this.seasonIncome += value', 'this.careerTotalExpenses += value', 'this.seasonExpenses += value', 'this.careerTransactions =']) {
    assert.ok(body.includes(token), `Finance entry point missing ${token}`);
  }
});

test('Ownership acceptance updates finance, chronicle and saved state', () => {
  for (const signature of ['resolveInvestorOffer(decision:', 'resolveOwnershipSale(decision:']) {
    const body = methodBody(signature);
    assert.match(body, /recordFinance\(/);
    assert.match(body, /addCareerChronicle\(/);
    assert.match(body, /this\.save\(\)/);
  }
});

test('Season rollover is idempotent by season year and resets seasonal finance', () => {
  const body = methodBody('startNewYear(): void');
  assert.match(body, /filter\(season => season\.year !== this\.seasonYear\)/);
  assert.match(body, /this\.seasonIncome = 0; this\.seasonExpenses = 0; this\.seasonEndBonus = 0/);
});

test('Integration audit is exposed as an npm command', () => {
  assert.equal(pkg.scripts['audit:integration'], 'node scripts/career-integration-audit.cjs');
  assert.ok(fs.existsSync(path.join(root, 'scripts/career-integration-audit.cjs')));
});
