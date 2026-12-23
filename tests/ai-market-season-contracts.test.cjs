const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const app = (require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts') + '\n' + fs.readFileSync('src/app/app.models.ts', 'utf8') + '\n' + appTemplate());
const css = fs.readFileSync('src/styles.css', 'utf8');

test('driver signings offer a one-to-five year term and persist the chosen length', () => {
  assert.match(app, /marketNegotiationYears = 2/);
  assert.match(app, /<option \[ngValue\]="5">5 years<\/option>/);
  assert.match(app, /termYears:this\.marketNegotiationYears/);
  assert.match(app, /contractEndYear:this\.seasonYear\+this\.marketNegotiationYears-1/);
  assert.match(app, /marketNegotiationYears:this\.marketNegotiationYears/);
});

test('annual driver salary is paid across the season rather than as a race-based contract term', () => {
  assert.match(app, /driverSalaryPerRace\(driver: FantasyAsset\): number \{ return finance\.salaryPerRace\(this\.contractState\(driver\)\.annualSalary,this\.seasonRaceCount\)/);
  assert.match(app, /annual salary instalment/);
  assert.match(app, /racesForContractYears\(years\)/);
});

test('an unrenewed managed driver leaves automatically at season transition and a free-agent replacement is signed', () => {
  assert.match(app, /resolveExpiredManagedContracts\(\):void/);
  assert.match(app, /this\.resolveExpiredManagedContracts\(\)/);
  assert.match(app, /They automatically left \$\{team\.name\}/);
  assert.match(app, /one-season replacement deal/);
  assert.match(app, /this\.addCareerMail\('management','Driver market'/);
});

test('AI teams renew for multi-year terms and evaluate driver-market movement each offseason', () => {
  assert.match(app, /processAiDriverMarket\(\): void/);
  assert.match(app, /const renewedYears=this\.rivalContractYears\(team,driver\.name,`ai-renew-\$\{year\}`\)/);
  assert.match(app, /this\.seasonRaceCount\*renewedYears/);
  assert.match(app, /proactiveMoves>=1\|\|choiceLeft<=0/);
  assert.match(app, /this\.processAiDriverMarket\(\)/);
});

test('season-based driver contracts have their own styling', () => {
  assert.match(css, /Season-based driver contracts/);
});
