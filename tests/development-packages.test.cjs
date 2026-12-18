const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'src/app/app.component.html'), 'utf8'));
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('named packages offer multiple choices for all three development disciplines', () => {
  for (const id of ['low-drag', 'high-downforce', 'active-aero', 'lightweight', 'tyre-friendly', 'stable-platform', 'reinforced', 'cooling', 'race-distance']) assert.match(app, new RegExp(`id:'${id}'`));
  assert.match(app, /type DevelopmentPackage =/);
  assert.match(app, /readonly developmentPackages: DevelopmentPackage\[\]/);
});

test('only one package per discipline is active and replacement is charged to team finance', () => {
  assert.match(app, /careerPackages: Record<UpgradeKey,string>/);
  assert.match(app, /buyDevelopmentPackage\(item: DevelopmentPackage\): void/);
  assert.match(app, /this\.recordCarSpending\(`\$\{item\.name\}/);
  assert.match(app, /this\.careerPackages\[item\.category\] = item\.id/);
  assert.match(app, /replaced \$\{active\.name\}/);
});

test('package pace, reliability and tyre wear affect the managed team simulation', () => {
  assert.match(app, /get developmentPackagePoints\(\): number/);
  assert.match(app, /get developmentPackageWearMultiplier\(\): number/);
  assert.match(app, /get developmentPackageReliabilityBonus\(\): number/);
  assert.match(app, /this\.developmentPackageWearMultiplier : 1/);
  assert.match(app, /managedTeamReliability\(baseReliability\)/);
  assert.match(app, /get developmentPackageReliabilityBonus\(\): number/);
  assert.match(app, /this\.careerUpgrades, this\.developmentPackagePoints/);
});

test('package choices persist and are archived without breaking older saves', () => {
  assert.match(app, /careerPackages:this\.careerPackages/);
  assert.match(app, /this\.careerPackages = \{engine:typeof parsed\.careerPackages\?\.engine/);
  assert.match(app, /packagesAtFinish: \{\.\.\.this\.careerPackages\}/);
});

test('career HQ exposes package costs, benefits, trade-offs and responsive styling', () => {
  assert.match(app, /Packages<\/h2>/);
  assert.match(app, /package\.tradeoff/);
  assert.match(app, /startDevelopmentProject\(package\)/);
  assert.match(css, /\.development-package-grid/);
  assert.match(css, /\.package-installed/);
});
