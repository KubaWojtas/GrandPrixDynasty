const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Career economy has a starting budget and persistent financial state', () => {
  assert.match(app, /careerBudget = 20_000_000/);
  assert.match(app, /careerTotalIncome/);
  assert.match(app, /careerTotalExpenses/);
  assert.match(app, /careerBudget:this\.careerBudget/);
  assert.match(app, /carParts:this\.carParts/);
  assert.match(app, /careerTransactions:this\.careerTransactions/);
});

test('Race results award prize money and charge operating costs once at race commit', () => {
  assert.match(app, /settleRaceFinances\(race: Race\)/);
  assert.match(app, /race\.name\} prize money/);
  assert.match(app, /race\.name\} operating costs/);
  assert.match(app, /this\.settleRaceFinances\(completed\)/);
  assert.match(app, /if \(this\.completedRaces\.some\(race => race\.round === completed\.round\)\) return/);
});

test('New parts affect race simulation pace and reliability', () => {
  assert.match(app, /carDesign\.carRating\(this\.carDesignOf\(this\.selectedCareerConstructorName, baseRating\), this\.carWorkOf\(/);
  assert.match(app, /carWorkOf\(this\.selectedCareerConstructorName\)\.reliability \* this\.regulationEfficiency\('reliability'\)/);
});

test('Power-unit replacements are charged to the career budget', () => {
  assert.match(app, /replacementCost = allocation\.engineReplacementCost\(state\.engineReplacements\)/);
  assert.match(app, /replacementCost = allocation\.gearboxReplacementCost\(state\.gearboxReplacements \|\| 0\)/);
  assert.match(app, /recordFinance\(`\$\{state\.driverName\} engine replacement`/);
  assert.match(app, /recordFinance\(`\$\{state\.driverName\} gearbox replacement`/);
});

test('Career HQ exposes budget and upgrade controls with responsive styling', () => {
  assert.match(app, /<dt>Budget<\/dt><dd>\{\{ shortMoney\(careerBudget\) \}\}/);
  assert.match(app, /\*ngFor="let part of partCards\(\)"/);
  assert.match(app, /\(click\)="openPartChoice\(part\.key\)"/);
  assert.match(css, /@media\(max-width:620px\)/);
});
