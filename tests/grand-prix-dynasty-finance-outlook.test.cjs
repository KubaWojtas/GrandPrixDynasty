const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'src/app/app.component.html'), 'utf8'));
const html = fs.readFileSync(path.join(root, 'src/index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

test('Grand Prix Dynasty branding is used for the product and browser tab', () => {
  assert.match(app, /GRAND PRIX DYNASTY/);
  assert.match(app, /supported Grand Prix Dynasty save/);
  assert.match(html, /<title>Grand Prix Dynasty — Career Control<\/title>/);
  assert.equal(pkg.name, 'grand-prix-dynasty');
});

test('finance outlook uses conservative prize floor and current known race costs', () => {
  assert.match(app, /get projectedNextRacePrizeFloor\(\): number \{ return finance\.PRIZE_FLOOR_PER_RACE; \}/);
  assert.match(app, /get projectedNextRaceOperatingCost\(\): number/);
  assert.match(app, /get projectedNextRacePayroll\(\): number/);
  assert.match(app, /get projectedNextRaceKnownCosts\(\): number \{ return this\.projectedNextRaceOperatingCost\+this\.projectedNextRacePayroll; \}/);
  assert.match(app, /get projectedNextRaceNet\(\): number \{ return finance\.netChange\(this\.projectedNextRaceKnownIncome,this\.projectedNextRaceKnownCosts\); \}/);
});

test('finance outlook preserves reserve guidance and is explicitly informational', () => {
  assert.match(app, /readonly financeReserveTarget = 5_000_000/);
  assert.match(app, /get discretionaryInvestmentHeadroom\(\): number \{ return Math\.max\(0,this\.careerBudget-this\.financeReserveTarget\); \}/);
  assert.match(app, /does not reserve or spend money automatically/);
  assert.match(app, /Bonuses, championship money/);
  assert.match(css, /\.finance-outlook-grid/);
  assert.match(css, /\.finance-reserve-warning/);
});
