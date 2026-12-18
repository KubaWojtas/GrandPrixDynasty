const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8'));
const css = fs.readFileSync(path.join(__dirname, '../src/styles.css'), 'utf8');

test('scouting is integrated into the existing driver market and hides unscouted potential', () => {
  assert.match(app, /scoutDriver\(driver, 'quick'\)/);
  assert.match(app, /driverScoutReport\(driver\) as report/);
  assert.match(app, /scoutDriver\(driver, 'full'\)/);
});

test('quick and full scouting have distinct costs and report depth', () => {
  assert.match(app, /driverScoutCost\(level:'quick'\|'full'\): number \{ return pricing\.driverScoutCost\(level\); \}/);
  const pricing = require('./helpers/load-ts.cjs').loadTs('src/app/domain/pricing.ts');
  assert.equal(pricing.driverScoutCost('quick'), 100_000);
  assert.equal(pricing.driverScoutCost('full'), 250_000);
  assert.match(app, /const uncertainty = level === 'full' \? Math.max\(1,Math.ceil\(\(96-quality\)\/14\)\)/);
  assert.match(app, /scoutSpecialismBonus\(/);
  assert.match(app, /potentialLow:low,potentialHigh:high,potentialEstimate:estimate/);
  assert.match(app, /potentialLow/);
  assert.match(app, /potentialHigh/);
});

test('scouting charges the finance ledger and is blocked during race weekends', () => {
  assert.match(app, /recordFinance\(`Driver scouting · \$\{target\.name\}`, cost, 'expense'\)/);
  assert.match(app, /!this\.liveRaceActive && !this\.pendingRace && this\.qualifyingRound !== this\.nextRound && !this\.qualifyingStage/);
});

test('scout reports include driver interest and team fit', () => {
  assert.match(app, /interest:number; fit:number/);
  assert.match(app, /Estimated interest in joining: \$\{interest\}%/);
  assert.match(app, /Estimated potential range: \$\{low\}–\$\{high\}/);
  assert.match(app, /fit,report,scoutedYear:this.seasonYear/);
});

test('reports and scout dispatches persist across browser reloads', () => {
  assert.match(app, /driverScoutReports:this\.driverScoutReports/);
  assert.match(app, /driverScoutingNews:this\.driverScoutingNews/);
  assert.match(app, /parsed\?\.driverScoutReports/);
  assert.match(app, /parsed\?\.driverScoutingNews/);
});

test('scouting UI remains responsive inside the existing driver market', () => {
  assert.match(css, /\.driver-scout-actions/);
  assert.match(css, /@media\(max-width:760px\)\{\.driver-scout-actions\{grid-template-columns:1fr\}\}/);
});
