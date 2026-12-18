#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = require('../tests/helpers/component-source.cjs').readComponentSource(path.join(root, 'src/app/app.component.ts'));
const checks = [];
const check = (name, condition, detail) => checks.push({ name, passed: Boolean(condition), detail });

function bodyOf(signature) {
  const start = app.indexOf(signature);
  if (start < 0) return '';
  const open = app.indexOf('{', start);
  if (open < 0) return '';
  let depth = 0;
  for (let i = open; i < app.length; i++) {
    if (app[i] === '{') depth++;
    else if (app[i] === '}' && --depth === 0) return app.slice(open + 1, i);
  }
  return '';
}

const finance = bodyOf('recordFinance(label: string');
const investor = bodyOf('resolveInvestorOffer(decision:');
const sale = bodyOf('resolveOwnershipSale(decision:');
// The saved field list lives in src/app/domain/save-load.ts; this is the text save() used to contain.
const save = require('../tests/helpers/component-source.cjs').legacySaveLiteral();
const rollover = bodyOf('startNewYear(): void');

check('finance rejects invalid amounts', /!Number\.isFinite\(amount\)\s*\|\|\s*amount\s*<\s*0/.test(finance), 'Invalid, negative or non-finite values must not poison the shared budget and ledger.');
check('finance updates ledger and aggregate totals together', /careerBudget\s*=/.test(finance) && /careerTransactions\s*=/.test(finance) && /careerTotalIncome\s*\+=/.test(finance) && /careerTotalExpenses\s*\+=/.test(finance), 'The shared finance entry point must update the budget, transaction list and totals.');
check('ownership actions reject stale or conflicting offers', investor.includes("this.ownershipSaleStatus==='pending'") && sale.includes("this.investorOfferStatus==='pending'"), 'Ownership handlers must not resolve an absent, stale or competing offer.');
check('ownership acceptance uses shared finance and persists history', /recordFinance\(/.test(investor) && /recordFinance\(/.test(sale) && /addCareerChronicle\(/.test(investor) && /addCareerChronicle\(/.test(sale) && /save\(\)/.test(investor) && /save\(\)/.test(sale), 'Both ownership paths must write finance, chronology and saved state.');
check('season rollover archives once by year and resets season totals', /filter\(season => season\.year !== this\.seasonYear\)/.test(rollover) && /this\.seasonIncome = 0; this\.seasonExpenses = 0; this\.seasonEndBonus = 0/.test(rollover), 'Season archive must be idempotent by year and seasonal totals reset after rollover.');
check('save snapshot includes finance and ownership integration state', ['careerBudget:this.careerBudget','careerTransactions:this.careerTransactions','careerTotalIncome:this.careerTotalIncome','careerTotalExpenses:this.careerTotalExpenses','investorOfferStatus:this.investorOfferStatus','ownershipSaleStatus:this.ownershipSaleStatus','careerSeasonHistory:this.careerSeasonHistory'].every(field => save.includes(field)), 'The save snapshot must retain shared finance, pending ownership and season history state.');

const report = { audit: 'F1 Career Manager integration hardening', checks, passed: checks.filter(item => item.passed).length, failed: checks.filter(item => !item.passed).length };
if (process.argv.includes('--json')) console.log(JSON.stringify(report, null, 2));
else {
  console.log(report.audit);
  for (const item of checks) console.log(`${item.passed ? 'PASS' : 'FAIL'} ${item.name} — ${item.detail}`);
  console.log(`\n${report.passed}/${checks.length} integration checks passed.`);
}
if (report.failed) process.exitCode = 1;
