const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('season finance is tracked separately from lifetime career totals', () => {
  assert.match(app, /seasonIncome = 0/);
  assert.match(app, /seasonExpenses = 0/);
  assert.match(app, /get seasonNetChange\(\): number \{ return this\.seasonIncome - this\.seasonExpenses; \}/);
  assert.match(app, /this\.seasonIncome \+= value/);
  assert.match(app, /this\.seasonExpenses \+= value/);
  assert.match(app, /this\.seasonIncome = 0; this\.seasonExpenses = 0; this\.seasonEndBonus = 0/);
});

test('championship prize is paid once after the final round and based on final constructor position', () => {
  assert.match(app, /settleSeasonFinances\(\): void/);
  assert.match(app, /this\.seasonSettledYears\.includes\(this\.seasonYear\)/);
  assert.match(app, /const position = this\.finalFantasyStanding\?\.position \?\? 11/);
  assert.match(app, /this\.recordFinance\(`\$\{this\.seasonYear\} championship prize · P\$\{position\}`/);
  assert.match(app, /if \(this\.completedRaces\.length >= this\.seasonRaceCount\) \{ this\.settleSeasonFinances\(\); this\.showSeasonSummary = true; \}/);
});

test('season archive records season-only income, expenses, net and championship bonus', () => {
  const start = app.indexOf('  startNewYear(): void {');
  const end = app.indexOf('  hash', start);
  const method = app.slice(start, end);
  assert.match(method, /totalIncome: this\.seasonIncome/);
  assert.match(method, /totalExpenses: this\.seasonExpenses/);
  assert.match(method, /seasonEndBonus: this\.seasonEndBonus/);
  assert.match(method, /seasonNetChange: this\.seasonNetChange/);
  assert.match(app, /seasonSettledYears:this\.seasonSettledYears/);
});

test('season finale presents a financial review and responsive styling', () => {
  assert.match(app, /Season money/);
  assert.match(app, /Championship bonus/);
  assert.match(app, /this\.signedMoney\(this\.seasonNetChange\)/);
  assert.match(css, /\.season-end-money/);
  assert.match(css, /@media\(max-width:760px\)\{\.season-summary-overlay/);
});
