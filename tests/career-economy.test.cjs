const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'src/app/app.component.html'), 'utf8'));
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Career economy has a starting budget and persistent financial state', () => {
  assert.match(app, /careerBudget = 20_000_000/);
  assert.match(app, /careerTotalIncome/);
  assert.match(app, /careerTotalExpenses/);
  assert.match(app, /careerBudget:this\.careerBudget/);
  assert.match(app, /careerUpgrades:this\.careerUpgrades/);
  assert.match(app, /careerTransactions:this\.careerTransactions/);
});

test('Race results award prize money and charge operating costs once at race commit', () => {
  assert.match(app, /settleRaceFinances\(race: Race\)/);
  assert.match(app, /Grand Prix prize money/);
  assert.match(app, /Grand Prix operating costs/);
  assert.match(app, /this\.settleRaceFinances\(completed\)/);
  assert.match(app, /if \(this\.completedRaces\.some\(race => race\.round === completed\.round\)\) return/);
});

test('Car upgrades have costs, level limits, and affect race simulation pace and reliability', () => {
  assert.match(app, /buyUpgrade\(key: UpgradeKey\)/);
  assert.match(app, /Aerodynamics/);
  assert.match(app, /Chassis & suspension/);
  assert.match(app, /Power-unit reliability/);
  assert.match(app, /carDesign\.carRating\(this\.carDesignOf\(this\.selectedCareerConstructorName, baseRating\), this\.careerUpgrades/);
  assert.match(app, /this\.careerUpgrades\.reliability \* 2/);
});

test('Power-unit replacements are charged to the career budget', () => {
  assert.match(app, /replacementCost = allocation\.engineReplacementCost\(state\.engineReplacements\)/);
  assert.match(app, /replacementCost = allocation\.gearboxReplacementCost\(state\.gearboxReplacements \|\| 0\)/);
  assert.match(app, /recordFinance\(`\$\{state\.driverName\} engine replacement`/);
  assert.match(app, /recordFinance\(`\$\{state\.driverName\} gearbox replacement`/);
});

test('Career HQ exposes budget and upgrade controls with responsive styling', () => {
  assert.match(app, /<dt>Budget<\/dt><dd>\{\{ shortMoney\(careerBudget\) \}\}/);
  assert.match(app, /\*ngFor="let upgrade of upgradeCards"/);
  assert.match(app, /\(click\)="buyUpgrade\(upgrade\.key\)"/);
  assert.match(css, /\.career-upgrade-row/);
  assert.match(css, /@media\(max-width:620px\)/);
});
