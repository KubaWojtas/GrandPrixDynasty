const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Driver contracts have per-driver salaries and persistent term data', () => {
  assert.match(app, /type DriverContract = \{ driverName: string; annualSalary: number; racesRemaining: number; originalTermRaces: number; renewals: number; termYears\?: number; contractEndYear\?: number; role\?: 'number-one'\|'equal'\|'number-two'/);
  assert.match(app, /driverContracts:this\.driverContracts/);
  assert.match(app, /parsed\.driverContracts && typeof parsed\.driverContracts === 'object'/);
  assert.match(app, /this\.ensureDriverContracts\(\)/);
});

test('New careers initialize separate calendar-length contracts for both drivers', () => {
  assert.match(app, /initialDriverSalary\(driver: FantasyAsset\)/);
  assert.match(app, /racesRemaining:this\.seasonRaceCount,originalTermRaces:this\.seasonRaceCount,renewals:0/);
  assert.match(app, /this\.driverContracts = \{\}; this\.ensureDriverContracts\(\)/);
});

test('Annual driver salaries are paid in race-calendar instalments and year-based terms count down', () => {
  assert.match(app, /settleDriverContracts\(round: number\)/);
  assert.match(app, /annual salary instalment/);
  assert.match(app, /contract\.racesRemaining -= 1/);
  assert.match(app, /this\.settleDriverContracts\(completed\.round\)/);
});

test('Contract renewals open in the final contracted season and charge a signing bonus', () => {
  assert.match(app, /contract\.racesRemaining > this\.seasonRaceCount/);
  assert.match(app, /contractRenewalCost\(driver: FantasyAsset\): number/);
  assert.match(app, /annualSalary \* 0\.15/);
  assert.match(app, /annualSalary \* 1\.08/);
  assert.match(app, /contract\.racesRemaining = this\.racesForContractYears\(years\)/);
  assert.match(app, /resolveExpiredManagedContracts\(\):void/);
  assert.match(app, /contractEndYear=this\.seasonYear\+years-1/);
});

test('Career HQ displays driver contract status, salaries and renewal actions responsively', () => {
  assert.match(app, /Driver contracts/);
  assert.match(app, /Annual salary/);
  assert.match(app, /Per race/);
  assert.match(app, /CONTRACT LENGTH/);
  assert.match(app, /contractYearsRemaining\(driver:FantasyAsset\)/);
  assert.match(app, /RENEW CONTRACT/);
  assert.match(app, /beginDriverContractNegotiation\(driver\)/);
  assert.match(css, /\.career-contract-card/);
  assert.match(css, /\.contract-metrics/);
  assert.match(css, /@media\(max-width:620px\)/);
});
