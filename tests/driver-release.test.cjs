const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = appTemplate();
const contracts = fs.readFileSync('src/app/features/contracts-and-finance.feature.ts', 'utf8');

test('every driver on the contracts page can be released after a confirmation', () => {
  assert.match(html, /\(click\)="driverReleaseConfirm = driverReleaseConfirm === driverName\(driver\) \? '' : driverName\(driver\)" \[disabled\]="!canReleaseDriver\(driver\)">Release<\/button>/);
  assert.match(html, /<div class="money-note warn contracts-release" \*ngIf="driverReleaseConfirm === driverName\(driver\) && !departureAccepted\(driver\)"><b>Release \{\{ driverName\(driver\) \}\}\?<\/b>/);
  assert.match(html, /\(click\)="releaseDriverContract\(driver\)"/);
  assert.match(html, /departureAccepted\(driver\) \? 'Leaves after the season'/);
});

test('a release costs half of the salary owed after this season and ends the contract with the season', () => {
  assert.match(contracts, /return Math\.round\(contract\.annualSalary \* seasonsAfter \* 0\.5 \/ 10_000\) \* 10_000;/);
  assert.match(contracts, /contract\.racesRemaining = this\.racesLeftThisSeason\(\); contract\.contractEndYear = this\.seasonYear; contract\.departureAcceptedYear = this\.seasonYear;/);
});
